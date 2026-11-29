"use client";
import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
import type {
  Classification,
  CoachMomentOutput,
  CoachRequest,
  Color,
  Deviation,
  GameAnalysis,
  GameSummary,
  Lang,
  MoveAnalysis,
  Phase,
  PhaseStat,
  PositionEval,
  Puzzle,
  PuzzleAltMove,
  PvLine,
  Score,
  TacticalTheme,
} from "./types";
import { parsePgnTiming } from "./clock";
import { explorerMasters, scoreForMover, totalGames } from "./explorer";
import { COPY } from "./i18n";

export const RUSH_SECONDS = 3;
export const RUSH_LOSS = 150;
const CLAMP = 1000;

export function scoreToCp(s: Score): number {
  if (s.mate != null) {
    if (s.mate === 0) return 0;
    return s.mate > 0 ? 10000 - s.mate * 10 : -10000 - s.mate * 10;
  }
  return s.cp ?? 0;
}
const clamp = (x: number) => Math.max(-CLAMP, Math.min(CLAMP, x));

export function winPct(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function uciToMove(fen: string, uci: string | undefined): Move | null {
  if (!uci || uci.length < 4) return null;
  const c = new Chess(fen);
  const from = uci.slice(0, 2);
  let to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  try {
    return c.move({ from, to, promotion });
  } catch {
    // Lichess cloud eval uses king-takes-rook castling notation (e1h1)
    const piece = c.get(from as never);
    if (piece?.type === "k") {
      if (to[0] === "h") to = "g" + to[1];
      else if (to[0] === "a") to = "c" + to[1];
      try {
        return c.move({ from, to });
      } catch {
        return null;
      }
    }
    return null;
  }
}

const moveUci = (m: Move) => m.from + m.to + (m.promotion ?? "");

function materialNonPawn(fen: string): number {
  const board = fen.split(" ")[0];
  let t = 0;
  for (const ch of board.toLowerCase()) {
    if (ch === "q") t += 9;
    else if (ch === "r") t += 5;
    else if (ch === "b" || ch === "n") t += 3;
  }
  return t;
}

function phaseOf(fen: string, ply: number, isBook: boolean): Phase {
  const mat = materialNonPawn(fen);
  if (mat <= 26) return "endgame";
  if (isBook || ply < 20) return "opening";
  return "middlegame";
}

function classify(loss: number, isBook: boolean): Classification {
  if (isBook) return "book";
  if (loss >= 300) return "blunder";
  if (loss >= RUSH_LOSS) return "mistake";
  if (loss >= 80) return "inaccuracy";
  if (loss <= 15) return "best";
  return "good";
}

function terminalEval(fen: string): PositionEval | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) {
    return { score: { cp: c.turn() === "w" ? -10000 : 10000 }, depth: 0, source: "terminal" };
  }
  if (c.isDraw() || c.isStalemate()) return { score: { cp: 0 }, depth: 0, source: "terminal" };
  return null;
}

/* ------------------------------------------------------------------ */
/* Tactical Motif Detection & Concise Explanations (chess.js verified) */
/* ------------------------------------------------------------------ */

const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const PIECE_AZ: Record<PieceSymbol, string> = {
  p: "piyada",
  n: "at",
  b: "fil",
  r: "top",
  q: "vəzir",
  k: "şah",
};

const THEME_PRIORITY: Record<TacticalTheme, number> = {
  back_rank_mate: 100,
  mate_attack: 95,
  fork: 90,
  discovered_attack: 88,
  pin_skewer: 85,
  hanging_piece: 82,
  defensive_resource: 75,
  tactical_strike: 65,
};

function sqToCoords(sq: string): [number, number] {
  return [7 - (Number(sq[1]) - 1), sq.charCodeAt(0) - 97];
}

function coordsToSq(r: number, c: number): Square | null {
  if (r < 0 || r > 7 || c < 0 || c > 7) return null;
  return `${String.fromCharCode(97 + c)}${8 - r}` as Square;
}

/** Returns all squares attacked by the piece located at `fromSq` on `chess`. */
function getAttackedSquaresFrom(chess: Chess, fromSq: string): Square[] {
  const piece = chess.get(fromSq as Square);
  if (!piece) return [];
  const board = chess.board();
  const [r0, c0] = sqToCoords(fromSq);
  const out: Square[] = [];

  if (piece.type === "n") {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const sq = coordsToSq(r0 + dr, c0 + dc);
      if (sq) out.push(sq);
    }
    return out;
  }

  if (piece.type === "k") {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const sq = coordsToSq(r0 + dr, c0 + dc);
        if (sq) out.push(sq);
      }
    }
    return out;
  }

  if (piece.type === "p") {
    const dir = piece.color === "w" ? -1 : 1;
    for (const dc of [-1, 1]) {
      const sq = coordsToSq(r0 + dir, c0 + dc);
      if (sq) out.push(sq);
    }
    return out;
  }

  const dirs: [number, number][] = [];
  if (piece.type === "b" || piece.type === "q") {
    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }
  if (piece.type === "r" || piece.type === "q") {
    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
  }

  for (const [dr, dc] of dirs) {
    let r = r0 + dr;
    let c = c0 + dc;
    while (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
      const sq = coordsToSq(r, c)!;
      out.push(sq);
      if (board[r][c]) break;
      r += dr;
      c += dc;
    }
  }
  return out;
}

/** Detects whether a sliding piece at `fromSq` creates a pin or skewer along any ray. */
function detectPinOrSkewer(chess: Chess, fromSq: string): "pin" | "skewer" | null {
  const piece = chess.get(fromSq as Square);
  if (!piece || (piece.type !== "b" && piece.type !== "r" && piece.type !== "q")) return null;
  const board = chess.board();
  const [r0, c0] = sqToCoords(fromSq);
  const dirs: [number, number][] = [];
  if (piece.type === "b" || piece.type === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  if (piece.type === "r" || piece.type === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);

  for (const [dr, dc] of dirs) {
    let r = r0 + dr;
    let c = c0 + dc;
    const hit: { type: PieceSymbol; color: Color }[] = [];
    while (r >= 0 && r <= 7 && c >= 0 && c <= 7 && hit.length < 2) {
      const cell = board[r][c];
      if (cell) hit.push({ type: cell.type, color: cell.color });
      r += dr;
      c += dc;
    }
    if (hit.length === 2 && hit[0].color !== piece.color && hit[1].color !== piece.color) {
      const v1 = PIECE_VALUE[hit[0].type];
      const v2 = PIECE_VALUE[hit[1].type];
      if (hit[1].type === "k" || (v2 >= 5 && v2 > v1)) return "pin";
      if (v1 > v2 && v1 >= 5 && v2 >= 3) return "skewer";
    }
  }
  return null;
}

export function buildPvSanSequence(fenBefore: string, pvUci: string[], maxPlies = 4): string[] {
  const c = new Chess(fenBefore);
  const sans: string[] = [];
  for (const u of pvUci.slice(0, maxPlies)) {
    const m = uciToMove(c.fen(), u);
    if (!m) break;
    c.move({ from: m.from, to: m.to, promotion: m.promotion });
    sans.push(m.san);
  }
  return sans;
}

export function detectTacticalTheme(
  fenBefore: string,
  bestMove: Move,
  playedSan: string,
  pvSan: string[],
  lossCp: number,
  mateMover?: number,
): {
  theme: TacticalTheme;
  themeLabel: string;
  tacticalSummary: string;
  explanation: CoachMomentOutput;
  priority: number;
} {
  const cBefore = new Chess(fenBefore);
  const cAfter = new Chess(fenBefore);
  cAfter.move({ from: bestMove.from, to: bestMove.to, promotion: bestMove.promotion });

  const moverColor = bestMove.color;
  const enemyColor: Color = moverColor === "w" ? "b" : "w";

  // Play playedSan on a clone to see what blunder the user committed in the game
  let playedCaptureVictim: PieceSymbol | null = null;
  try {
    const cPlayed = new Chess(fenBefore);
    cPlayed.move(playedSan);
    const oppReplies = cPlayed.moves({ verbose: true });
    for (const r of oppReplies) {
      if (r.captured && PIECE_VALUE[r.captured] >= 3 && !cPlayed.isAttacked(r.to as Square, moverColor)) {
        if (!playedCaptureVictim || PIECE_VALUE[r.captured] > PIECE_VALUE[playedCaptureVictim]) {
          playedCaptureVictim = r.captured;
        }
      }
    }
  } catch {
    /* ignore */
  }

  // 1. Check for immediate checkmate or forced mate line
  const isMateNow = cAfter.isCheckmate();
  const isForcedMate = isMateNow || (mateMover != null && mateMover > 0 && mateMover <= 6);
  if (isForcedMate) {
    // Check if enemy king is on back rank (rank 1 for White, rank 8 for Black)
    let enemyKingSq = "";
    for (const row of cAfter.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === enemyColor) enemyKingSq = cell.square;
      }
    }
    const backRank = enemyColor === "w" ? "1" : "8";
    const isBackRank =
      enemyKingSq.endsWith(backRank) && (bestMove.piece === "r" || bestMove.piece === "q") && bestMove.to.endsWith(backRank);
    const theme: TacticalTheme = isBackRank ? "back_rank_mate" : "mate_attack";
    const themeLabel = isBackRank ? "Koridor matı" : "Məcburi mat hücumu";
    const whyBad = `Oyunda oynadığın ${playedSan} gedişi həlledici mat imkanını əldən verdi.`;
    const whyBest = isBackRank
      ? `${bestMove.san}! rəqib şahının son üfüqdə (koridorda) sıxışmasından istifadə edərək birbaşa mat hücumu yaradır.`
      : `${bestMove.san}! məcburi şahlar ardıcıllığı ilə rəqib şahına qarşı qarşısıalınmaz mat zərbəsi endirir${pvSan.length > 1 ? ` (${pvSan.join(" → ")})` : ""}.`;
    return {
      theme,
      themeLabel,
      tacticalSummary: `${whyBad} ${whyBest}`,
      explanation: { id: "", whyBad, whyBest, behavior: "Hücum mövqelərində əvvəlcə bütün məcburi şahları axıradək hesabla." },
      priority: THEME_PRIORITY[theme],
    };
  }

  // 2. Check for Hanging Piece Capture (bestMove captures undefended or higher-value piece)
  if (bestMove.captured) {
    const capVal = PIECE_VALUE[bestMove.captured];
    const moverVal = PIECE_VALUE[bestMove.piece];
    const recapturable = cAfter.isAttacked(bestMove.to as Square, enemyColor);
    if ((capVal >= 3 && !recapturable) || capVal > moverVal) {
      const victimName = PIECE_AZ[bestMove.captured];
      const whyBad = `Oyunda ${playedSan} oynayaraq rəqibin ${bestMove.to} xanasındakı müdafiəsiz ${victimName} fiqurunu cəzasız buraxdın (-${(lossCp / 100).toFixed(1)}).`;
      const whyBest = `${bestMove.san}! birbaşa ${bestMove.to} xanasındakı ${victimName} hədəfini vuraraq təmiz material üstünlüyü qazandırır.`;
      return {
        theme: "hanging_piece",
        themeLabel: "Müdafiəsiz fiqur",
        tacticalSummary: `${whyBad} ${whyBest}`,
        explanation: {
          id: "",
          whyBad,
          whyBest,
          behavior: "Hər gedişdən əvvəl taxtada müdafiəsiz (asılı) qalan rəqib fiqurlarını yoxla.",
        },
        priority: THEME_PRIORITY.hanging_piece,
      };
    }
  }

  // 3. Check for Fork (moved piece simultaneously attacks >= 2 valuable/undefended enemy pieces)
  const attackedFromDest = getAttackedSquaresFrom(cAfter, bestMove.to);
  const moverVal = PIECE_VALUE[bestMove.piece];
  const forkTargets: { sq: Square; type: PieceSymbol }[] = [];
  for (const sq of attackedFromDest) {
    const t = cAfter.get(sq);
    if (!t || t.color !== enemyColor) continue;
    const tVal = PIECE_VALUE[t.type];
    const isDefended = cAfter.isAttacked(sq, enemyColor);
    if (t.type === "k" || tVal > moverVal || (tVal >= 3 && !isDefended)) {
      forkTargets.push({ sq, type: t.type });
    }
  }
  if (forkTargets.length >= 2) {
    const names = forkTargets.slice(0, 2).map((x) => `${x.sq}-dəki ${PIECE_AZ[x.type]}`).join(" və ");
    const whyBad = `${playedSan} gedişi mərkəzdəki taktiki çəngəl imkanını qaçırdı (-${(lossCp / 100).toFixed(1)}).`;
    const whyBest = `${bestMove.san}! güclü çəngəl zərbəsi ilə eyni anda həm ${names} hədəflərinə hücum yaradaraq material qazandırır.`;
    return {
      theme: "fork",
      themeLabel: "Çəngəl zərbəsi",
      tacticalSummary: `${whyBad} ${whyBest}`,
      explanation: {
        id: "",
        whyBad,
        whyBest,
        behavior: "Rəqibin iki qiymətli fiquru eyni həndəsi xətt və ya at sıçrayışı məsafəsindədirsə, çəngəl zərbəsini axtar.",
      },
      priority: THEME_PRIORITY.fork,
    };
  }

  // 4. Check for Discovered Attack / Discovered Check
  let discoveredTarget: { sq: Square; type: PieceSymbol } | null = null;
  for (const row of cAfter.board()) {
    for (const cell of row) {
      if (!cell || cell.color !== moverColor || cell.square === bestMove.to) continue;
      if (cell.type !== "b" && cell.type !== "r" && cell.type !== "q") continue;
      const beforeAtt = new Set(getAttackedSquaresFrom(cBefore, cell.square));
      const afterAtt = getAttackedSquaresFrom(cAfter, cell.square);
      for (const sq of afterAtt) {
        if (beforeAtt.has(sq)) continue;
        const enemy = cAfter.get(sq);
        if (enemy && enemy.color === enemyColor && PIECE_VALUE[enemy.type] >= 5) {
          discoveredTarget = { sq, type: enemy.type };
          break;
        }
      }
    }
  }
  if (discoveredTarget) {
    const whyBad = `${playedSan} gedişi xəttin açılması ilə yaranan kəşf hücumunu nəzərdən qaçırdı.`;
    const whyBest = `${bestMove.san}! gedişi ilə xətt açılır və arxadakı fiqurun rəqibin ${discoveredTarget.sq}-dəki ${PIECE_AZ[discoveredTarget.type]} fiquruna qarşı kəşf hücumu yaradır.`;
    return {
      theme: "discovered_attack",
      themeLabel: "Kəşf hücumu",
      tacticalSummary: `${whyBad} ${whyBest}`,
      explanation: {
        id: "",
        whyBad,
        whyBest,
        behavior: "Öz fiqurunu hərəkət etdirəndə arxasında dayanan fil, top və ya vəzirin hansı xətti açdığına diqqət et.",
      },
      priority: THEME_PRIORITY.discovered_attack,
    };
  }

  // 5. Check for Pin or Skewer
  const pinSkewer = detectPinOrSkewer(cAfter, bestMove.to);
  if (pinSkewer) {
    const label = pinSkewer === "pin" ? "Bağlama zərbəsi" : "Şiş zərbəsi";
    const whyBad = `${playedSan} gedişi rəqib fiqurlarının eyni xətt üzərində düzülməsindən istifadə etmədi.`;
    const whyBest =
      pinSkewer === "pin"
        ? `${bestMove.san}! rəqib fiqurunu arxadakı daha qiymətli hədəfə qarşı bağlayaraq (pin) hərəkətsiz qoyur və material qazandırır.`
        : `${bestMove.san}! şiş zərbəsi (skewer) ilə ön xətdəki qiymətli fiquru çəkilməyə məcbur edir və arxadakı hədəfi ələ keçirir.`;
    return {
      theme: "pin_skewer",
      themeLabel: label,
      tacticalSummary: `${whyBad} ${whyBest}`,
      explanation: {
        id: "",
        whyBad,
        whyBest,
        behavior: "Rəqib şahı və ya vəziri ilə digər fiqurlar eyni diaqonal və ya şaquli xətdədirsə, bağlama və şiş motivlərini yoxla.",
      },
      priority: THEME_PRIORITY.pin_skewer,
    };
  }

  // 6. Check for Defensive / Counter-Strike Resource (when playedSan hung a piece)
  if (playedCaptureVictim || cBefore.inCheck()) {
    const lostName = playedCaptureVictim ? PIECE_AZ[playedCaptureVictim] : "fiqur";
    const whyBad = `Oyunda oynadığın ${playedSan} gedişi ${lostName} itkisinə və mövqenin çökməsinə səbəb oldu (-${(lossCp / 100).toFixed(1)}).`;
    const whyBest = `${bestMove.san}! rəqibin birbaşa təhdidini dəf edir, müdafiəsiz hədəfi qoruyur və əks-oyun yaradır${pvSan.length > 1 ? ` (${pvSan.slice(0, 3).join(" → ")})` : ""}.`;
    return {
      theme: "defensive_resource",
      themeLabel: "Kritik müdafiə",
      tacticalSummary: `${whyBad} ${whyBest}`,
      explanation: {
        id: "",
        whyBad,
        whyBest,
        behavior: "Gərgin mövqedə gediş etməzdən əvvəl hansı fiqurunun hücum altında qaldığını mütləq yoxla.",
      },
      priority: THEME_PRIORITY.defensive_resource,
    };
  }

  // 7. General sharp tactical turning point
  const whyBad = `Oyunda oynadığın ${playedSan} gedişi təşəbbüsü rəqibə verdi (-${(lossCp / 100).toFixed(1)} piyada itkisi).`;
  const whyBest = `${bestMove.san}! bu mövqedə ən dəqiq taktiki həlldir — rəqibin zəif xanalarına təzyiq yaradaraq həlledici üstünlük təmin edir${pvSan.length > 1 ? ` (${pvSan.slice(0, 3).join(" → ")})` : ""}.`;
  return {
    theme: "tactical_strike",
    themeLabel: bestMove.san.includes("+") ? "Şah və təşəbbüs" : "Taktiki zərbə",
    tacticalSummary: `${whyBad} ${whyBest}`,
    explanation: {
      id: "",
      whyBad,
      whyBest,
      behavior: "Kritik dönüş nöqtələrində ən aktiv məcburi gedişləri (şah, alış, birbaşa təhdid) birinci hesabla.",
    },
    priority: THEME_PRIORITY.tactical_strike,
  };
}

/** Validates any stored/legacy puzzle with chess.js and backfills tactical theme & 1-2 sentence explanation. */
export function validateAndEnrichPuzzle(p: Puzzle): Puzzle | null {
  try {
    // Reject trivially already-won puzzles where 2nd/3rd move is >= +3.0 without a forced mate
    const isBestForcedMate = p.bestMateMover != null && p.bestMateMover > 0;
    if (!isBestForcedMate && p.altMoves?.some((a) => a.cpMover >= 300)) {
      return null;
    }

    // Fast path for puzzles already verified by MultiPV >= 2 (avoids blocking hydration with redundant Chess parsing)
    if (p.verified && p.bestCpMover !== undefined && p.themeLabel && p.tacticalSummary && p.explanation) {
      return p;
    }

    const c = new Chess(p.fen);
    if (c.isGameOver()) return null;
    if (c.turn() !== p.color) return null;
    const legals = c.moves({ verbose: true });
    if (legals.length < 2) return null;

    const bestMove = uciToMove(p.fen, p.bestUci);
    if (!bestMove) return null;
    if (bestMove.san === p.playedSan) return null;

    // Reject positions where the player was already dead lost (< -380cp) or trivially won (>= +350cp without mate)
    const sign = p.color === "w" ? 1 : -1;
    const moverEvalBefore = sign * p.evalBefore;
    if (moverEvalBefore < -380) return null;
    if (!p.verified && moverEvalBefore >= 350) return null;

    const pvSan = p.pvSan?.length ? p.pvSan : [bestMove.san];
    const det = detectTacticalTheme(p.fen, bestMove, p.playedSan, pvSan, p.loss);
    return {
      ...p,
      bestSan: bestMove.san,
      bestUci: moveUci(bestMove),
      pvSan,
      theme: p.theme ?? det.theme,
      themeLabel: p.themeLabel ?? det.themeLabel,
      tacticalSummary: p.tacticalSummary ?? det.tacticalSummary,
      explanation: p.explanation ?? { ...det.explanation, id: p.id },
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Opening Deviation Detection                                         */
/* ------------------------------------------------------------------ */

interface DeviationResult {
  deviation: Deviation | null;
  bookUntil: number;
}

async function findDeviation(
  hist: Move[],
  userColor: Color,
  game: GameSummary,
  onStep?: (i: number) => void,
): Promise<DeviationResult> {
  const maxPly = Math.min(hist.length, 30);
  let openingName: string | undefined = game.opening;
  for (let i = 0; i < maxPly; i++) {
    onStep?.(i);
    const m = hist[i];
    const res = await explorerMasters(m.before);
    if (!res) {
      const bookUntil = i > 0 ? i : Math.min(game.openingPly ?? 8, hist.length);
      if (i > 0) return { deviation: null, bookUntil };
      const d = hist[bookUntil];
      return {
        bookUntil,
        deviation: d
          ? {
              ply: bookUntil,
              moveNumber: Math.floor(bookUntil / 2) + 1,
              color: d.color,
              san: d.san,
              byUser: d.color === userColor,
              fenBefore: d.before,
              openingName,
              alternatives: [],
              source: "heuristic",
            }
          : null,
      };
    }
    if (res.opening?.name) openingName = res.opening.name;
    const found = res.moves.find((x) => x.san === m.san);
    if (!found || totalGames(found) < 3) {
      const moverWhite = m.color === "w";
      return {
        bookUntil: i,
        deviation: {
          ply: i,
          moveNumber: Math.floor(i / 2) + 1,
          color: m.color,
          san: m.san,
          byUser: m.color === userColor,
          fenBefore: m.before,
          openingName,
          alternatives: res.moves
            .filter((x) => x.san !== m.san)
            .slice(0, 3)
            .map((x) => ({ san: x.san, games: totalGames(x), scoreForMover: scoreForMover(x, moverWhite) })),
          source: "explorer",
        },
      };
    }
  }
  return { deviation: null, bookUntil: maxPly };
}

/* ------------------------------------------------------------------ */
/* MultiPV >= 2 Verified Puzzle Extraction                             */
/* ------------------------------------------------------------------ */

async function verifyAndBuildPuzzles(
  gameId: string,
  game: GameSummary,
  moves: MoveAnalysis[],
  onProgress?: ProgressFn,
  lang: Lang = "en",
): Promise<Puzzle[]> {
  const userColor = game.userColor;
  const opp = userColor === "w" ? game.black : game.white;
  const sign = userColor === "w" ? 1 : -1;

  // Candidate mistakes/blunders/rushed errors by the user
  const candidates = moves
    .filter((m) => {
      if (m.color !== userColor || m.isBook || m.isOnlyMove || !m.bestUci || !m.bestSan) return false;
      if (m.loss < RUSH_LOSS && !m.rushed) return false;
      // Reject positions that were already hopelessly lost before the move (< -380cp mover POV)
      const moverBefore = sign * m.evalBefore;
      if (moverBefore < -380) return false;
      return true;
    })
    .sort((a, b) => {
      // Prioritize true turning points (where position before the move was competitive/winning, not noisy blowout)
      const aTurning = Math.abs(a.evalBefore) <= 350 ? 1 : 0;
      const bTurning = Math.abs(b.evalBefore) <= 350 ? 1 : 0;
      if (bTurning !== aTurning) return bTurning - aTurning;
      if (Number(b.rushed) !== Number(a.rushed)) return Number(b.rushed) - Number(a.rushed);
      return b.loss - a.loss;
    })
    .slice(0, 6);

  if (candidates.length === 0) return [];

  const { cloudEvalMultiPv, defaultDepth, getEngine } = await import("./engine");
  const engine = getEngine();
  const verifyDepth = Math.max(12, defaultDepth());
  const strictVerified: { puzzle: Puzzle; priority: number }[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const m = candidates[i];
    onProgress?.(
      92 + Math.round(((i + 1) / candidates.length) * 7),
      COPY[lang].progVerifyPuzzle(i + 1, candidates.length),
    );

    // 1. Validate position in chess.js
    let pos: Chess;
    try {
      pos = new Chess(m.fenBefore);
    } catch {
      continue;
    }
    if (pos.isGameOver() || pos.turn() !== m.color) continue;
    const legalMoves = pos.moves({ verbose: true });
    if (legalMoves.length < 2) continue;

    // 2. MultiPV >= 2 verification at depth >= 12 (Cloud MultiPV first, Stockfish WASM MultiPV=3 fallback)
    let pvs: PvLine[] | null = await cloudEvalMultiPv(m.fenBefore, 3);
    if (!pvs || pvs.length < 2 || pvs[0].depth < 12) {
      try {
        pvs = await engine.evaluateMultiPv(m.fenBefore, verifyDepth, 3);
      } catch {
        pvs = null;
      }
    }

    if (!pvs || pvs.length < 2) continue;
    const pv1 = pvs[0];
    const pv2 = pvs[1];
    const pv3 = pvs[2];

    const bestUci = pv1.uci || m.bestUci!;
    const bestMove = uciToMove(m.fenBefore, bestUci);
    if (!bestMove) continue;
    if (bestMove.san === m.san) continue; // Best move cannot equal the mistake played

    const rawCp1 = sign * scoreToCp(pv1.score);
    const rawCp2 = sign * scoreToCp(pv2.score);
    const rawCp3 = pv3 ? sign * scoreToCp(pv3.score) : rawCp2 - 100;
    const mate1 = pv1.score.mate != null ? sign * pv1.score.mate : undefined;
    const mate2 = pv2.score.mate != null ? sign * pv2.score.mate : undefined;
    const isBestForcedMate = mate1 != null && mate1 > 0;
    const spreadCp = Math.max(0, Math.round(rawCp1 - rawCp2));

    // Reject positions where even the #1 best move leaves the player dead lost (< -300cp)
    if (!isBestForcedMate && rawCp1 < -300) continue;

    // Reject trivially already-won positions where even the 2nd or 3rd best move is already >= +3.0 (unless best is forced mate)
    if (!isBestForcedMate && (rawCp2 >= 300 || (pv3 && rawCp3 >= 300))) continue;

    // Require clear unambiguous winning/saving tactic: forced mate OR >= 150cp (+1.5) gap over 2nd best move
    const isUnambiguousMate =
      isBestForcedMate && (mate2 == null || mate2 <= 0 || mate2 > mate1);
    const isUnambiguousSpread = isUnambiguousMate || spreadCp >= 150;
    if (!isUnambiguousSpread) continue;

    // Build validated PV sequence in SAN
    const pvSan = buildPvSanSequence(m.fenBefore, pv1.pv ?? [bestUci], 4);
    if (pvSan.length === 0) pvSan.push(bestMove.san);

    // Collect alternative moves from MultiPV with exact mover-POV scores
    const altMoves: PuzzleAltMove[] = [];
    for (const altPv of pvs.slice(1)) {
      const mv = uciToMove(m.fenBefore, altPv.uci);
      if (!mv || mv.san === bestMove.san || mv.san === m.san) continue;
      const altCpMover = sign * scoreToCp(altPv.score);
      const altMateMover = altPv.score.mate != null ? sign * altPv.score.mate : undefined;
      altMoves.push({
        uci: moveUci(mv),
        san: mv.san,
        cpMover: altCpMover,
        mateMover: altMateMover,
      });
    }

    const det = detectTacticalTheme(m.fenBefore, bestMove, m.san, pvSan, m.loss, mate1);
    const id = momentId(gameId, m.ply);

    const puzzle: Puzzle = {
      id,
      gameId,
      fen: m.fenBefore,
      bestUci: moveUci(bestMove),
      bestSan: bestMove.san,
      playedSan: m.san,
      loss: m.loss,
      rushed: m.rushed,
      timeSpent: m.timeSpent,
      clockAfter: m.clockAfter,
      moveNumber: m.moveNumber,
      color: m.color,
      phase: m.phase,
      opponent: opp,
      url: game.url,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      bestCpMover: rawCp1,
      bestMateMover: mate1,
      spreadCp,
      altMoves,
      pvSan,
      theme: det.theme,
      themeLabel: det.themeLabel,
      tacticalSummary: det.tacticalSummary,
      verified: true,
      explanation: { ...det.explanation, id },
      createdAt: Date.now(),
      status: "new",
      attempts: 0,
    };

    const scorePriority = det.priority + Math.min(40, Math.round(m.loss / 20)) + (m.rushed ? 12 : 0);
    strictVerified.push({ puzzle, priority: scorePriority });
  }

  strictVerified.sort((a, b) => b.priority - a.priority);
  return strictVerified.map((x) => x.puzzle);
}

/* ------------------------------------------------------------------ */
/* Main Game Analysis Pipeline                                         */
/* ------------------------------------------------------------------ */

export type ProgressFn = (pct: number, label: string) => void;

/** Returns a crisp localized 2-sentence explanation for any puzzle based on active language (`en` | `az`). */
export function getLocalizedPuzzleNotes(
  puzzle: Puzzle,
  lang: Lang,
): { whyBad: string; whyBest: string } {
  const drop = (puzzle.loss / 100).toFixed(1);
  const pvText = puzzle.pvSan && puzzle.pvSan.length > 1 ? ` (${puzzle.pvSan.slice(0, 3).join(" → ")})` : "";
  if (lang === "az") {
    if (puzzle.explanation?.whyBad && puzzle.explanation?.whyBest) {
      return { whyBad: puzzle.explanation.whyBad, whyBest: puzzle.explanation.whyBest };
    }
    return {
      whyBad: `Oyunda oynadığın ${puzzle.playedSan} gedişi təşəbbüsü rəqibə verdi (-${drop} piyada itkisi).`,
      whyBest: `${puzzle.bestSan}! bu mövqedə ən kəskin taktiki həlldir${pvText}.`,
    };
  }

  // English tactical explanation based on detected motif
  const theme = puzzle.theme ?? "tactical_strike";
  const whyBadByTheme: Record<TacticalTheme, string> = {
    back_rank_mate: `Playing ${puzzle.playedSan} missed a decisive back-rank mating attack.`,
    mate_attack: `Playing ${puzzle.playedSan} missed a forced checkmating sequence.`,
    fork: `${puzzle.playedSan} missed a tactical fork (-${drop} pawns).`,
    hanging_piece: `Playing ${puzzle.playedSan} left an undefended enemy piece unpunished (-${drop} pawns).`,
    discovered_attack: `${puzzle.playedSan} overlooked a powerful discovered attack (-${drop} pawns).`,
    pin_skewer: `${puzzle.playedSan} missed a tactical pin/skewer along an open line (-${drop} pawns).`,
    defensive_resource: `Playing ${puzzle.playedSan} left a critical threat unanswered (-${drop} pawns).`,
    tactical_strike: `Playing ${puzzle.playedSan} surrendered the initiative (-${drop} pawns).`,
  };
  const whyBestByTheme: Record<TacticalTheme, string> = {
    back_rank_mate: `${puzzle.bestSan}! exploits the opponent's trapped back-rank king for a winning mate attack${pvText}.`,
    mate_attack: `${puzzle.bestSan}! launches a forcing sequence of checks leading to checkmate${pvText}.`,
    fork: `${puzzle.bestSan}! hits two high-value targets at once to win material${pvText}.`,
    hanging_piece: `${puzzle.bestSan}! immediately punishes the loose piece for a clean material gain${pvText}.`,
    discovered_attack: `${puzzle.bestSan}! clears the line to unleash a decisive discovered attack${pvText}.`,
    pin_skewer: `${puzzle.bestSan}! pins or skewers aligned enemy pieces to force material loss${pvText}.`,
    defensive_resource: `${puzzle.bestSan}! parries the direct threat while keeping your pieces active${pvText}.`,
    tactical_strike: `${puzzle.bestSan}! is the sharpest turning-point resource, seizing decisive pressure${pvText}.`,
  };
  return {
    whyBad: whyBadByTheme[theme],
    whyBest: whyBestByTheme[theme],
  };
}

export async function analyzeGame(
  game: GameSummary,
  onProgress: ProgressFn,
  lang: Lang = "en",
): Promise<GameAnalysis> {
  const t = COPY[lang];
  const chess = new Chess();
  try {
    chess.loadPgn(game.pgn);
  } catch {
    throw new Error(t.errBadPgn);
  }
  const hist = chess.history({ verbose: true });
  const n = hist.length;
  if (n === 0) throw new Error(t.errNoMoves);
  const userColor = game.userColor;
  const timing = parsePgnTiming(game.pgn, n);

  onProgress(2, t.progTheory);
  const { deviation, bookUntil } = await findDeviation(hist, userColor, game, (i) =>
    onProgress(2 + Math.round((i / 30) * 8), t.progTheory),
  );

  // Evaluate every position (start + after each ply) — Stockfish engine module loaded lazily on demand
  const { cloudEval, defaultDepth, getEngine } = await import("./engine");
  const fens = [hist[0].before, ...hist.map((m) => m.after)];
  const evals: PositionEval[] = [];
  const depth = defaultDepth();
  const engine = getEngine();
  engine.newGame();
  let cloudMisses = 0;
  let cloudHits = 0;
  let engineHits = 0;
  for (let i = 0; i < fens.length; i++) {
    onProgress(10 + Math.round((i / fens.length) * 80), t.progPosition(i + 1, fens.length));
    const fen = fens[i];
    let ev = terminalEval(fen);
    if (!ev && cloudMisses < 2) {
      ev = await cloudEval(fen);
      if (ev) {
        cloudHits++;
        cloudMisses = 0;
      } else cloudMisses++;
    }
    if (!ev) {
      ev = await engine.evaluate(fen, depth);
      engineHits++;
    }
    evals.push(ev);
  }

  const moves: MoveAnalysis[] = hist.map((m, i) => {
    const before = clamp(scoreToCp(evals[i].score));
    const after = clamp(scoreToCp(evals[i + 1].score));
    const best = uciToMove(m.before, evals[i].bestUci);
    const playedIsBest = best ? best.san === m.san : false;
    let loss = m.color === "w" ? before - after : after - before;
    loss = playedIsBest ? 0 : Math.max(0, Math.round(loss));
    const isBook = i < bookUntil;
    const pos = new Chess(m.before);
    const legal = pos.moves({ verbose: true });
    const isOnlyMove = legal.length === 1;
    const prev = hist[i - 1];
    const isRecapture = !!(prev && prev.captured && m.captured && prev.to === m.to);
    const isForcedRecapture =
      isRecapture && (playedIsBest || legal.filter((x) => x.to === m.to && x.captured).length === 1);
    const spent = timing.spent[i];
    const rushed =
      spent != null && spent < RUSH_SECONDS && loss > RUSH_LOSS && !isBook && !isForcedRecapture && !isOnlyMove;
    return {
      ply: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: m.color,
      san: m.san,
      uci: moveUci(m),
      fenBefore: m.before,
      fenAfter: m.after,
      evalBefore: before,
      evalAfter: after,
      loss,
      bestUci: best ? moveUci(best) : undefined,
      bestSan: best?.san,
      timeSpent: spent,
      clockAfter: timing.clocks[i],
      phase: phaseOf(m.before, i, isBook),
      isBook,
      isForcedRecapture,
      isOnlyMove,
      classification: classify(loss, isBook),
      rushed,
    };
  });

  if (deviation) {
    deviation.engineSuggestion = deviation.byUser
      ? moves[deviation.ply]?.bestSan
      : moves[deviation.ply + 1]?.bestSan;
  }

  const mine = moves.filter((m) => m.color === userColor);
  const acc = (list: MoveAnalysis[]) => {
    if (!list.length) return 0;
    const vals = list.map((m) => {
      const sign = m.color === "w" ? 1 : -1;
      const wb = winPct(sign * m.evalBefore);
      const wa = winPct(sign * m.evalAfter);
      const a = 103.1668 * Math.exp(-0.04354 * Math.max(0, wb - wa)) - 3.1669;
      return Math.max(0, Math.min(100, a));
    });
    return Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10;
  };

  const phaseStats: PhaseStat[] = (["opening", "middlegame", "endgame"] as Phase[]).map((phase) => {
    const list = mine.filter((m) => m.phase === phase);
    const timed = list.filter((m) => m.timeSpent != null);
    return {
      phase,
      moves: list.length,
      avgTime: timed.length ? timed.reduce((s, m) => s + (m.timeSpent ?? 0), 0) / timed.length : null,
      inaccuracies: list.filter((m) => m.classification === "inaccuracy").length,
      mistakes: list.filter((m) => m.classification === "mistake").length,
      blunders: list.filter((m) => m.classification === "blunder").length,
      rushed: list.filter((m) => m.rushed).length,
      accuracy: acc(list),
    };
  });

  // Top 3-5 critical & notable timing moments (rushed errors + biggest eval drops + notable fast/thoughtful good moves)
  let critical = mine
    .filter((m) => (m.loss >= RUSH_LOSS || m.rushed) && m.bestSan && !m.isBook)
    .sort((a, b) => Number(b.rushed) - Number(a.rushed) || b.loss - a.loss)
    .slice(0, 4);
  if (critical.length < 3) {
    const extra = mine
      .filter((m) => m.loss >= 80 && m.bestSan && !m.isBook && !critical.includes(m))
      .sort((a, b) => b.loss - a.loss)
      .slice(0, 3 - critical.length);
    critical = [...critical, ...extra];
  }
  const notableTimingMove = mine.find(
    (m) =>
      !critical.includes(m) &&
      !m.isBook &&
      !m.isForcedRecapture &&
      !m.isOnlyMove &&
      m.timeSpent != null &&
      ((m.loss <= 20 && m.timeSpent < 2.5 && m.phase !== "opening") ||
        m.timeSpent > 60 ||
        (m.loss <= 15 && m.timeSpent >= 12)),
  );
  if (notableTimingMove && critical.length < 5) {
    critical.push(notableTimingMove);
  }
  critical.sort((a, b) => a.ply - b.ply);

  // Verify tactical puzzles with MultiPV >= 2 and detect tactical themes
  const puzzles = await verifyAndBuildPuzzles(game.id, game, moves, onProgress, lang);

  onProgress(100, t.progReady);
  return {
    gameId: game.id,
    game,
    moves,
    deviation,
    phaseStats,
    accuracy: acc(mine),
    critical,
    puzzles,
    analyzedAt: Date.now(),
    cloudHits,
    engineHits,
    hasClock: timing.hasClock,
  };
}

export const momentId = (gameId: string, ply: number) => `${gameId}-${ply}`;

export function getPlayerElo(game: GameSummary): number {
  const raw = game.userColor === "w" ? game.whiteElo : game.blackElo;
  return raw && isFinite(raw) && raw > 100 ? raw : 1200;
}

export function buildCoachRequest(
  a: GameAnalysis,
  list: MoveAnalysis[] = a.critical,
  lang: Lang = "en",
): CoachRequest {
  return {
    lang,
    userColor: a.game.userColor,
    playerElo: getPlayerElo(a.game),
    opening: a.game.opening,
    outcome: a.game.outcome,
    timeControl: a.game.timeControl,
    moments: list.map((m) => ({
      id: momentId(a.gameId, m.ply),
      moveNumber: m.moveNumber,
      color: m.color,
      fen: m.fenBefore,
      playedMove: m.san,
      bestMove: m.bestSan ?? m.san,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      evalDrop: m.loss,
      timeSpentSec: m.timeSpent,
      clockRemainingSec: m.clockAfter,
      phase: m.phase,
      rushed: m.rushed,
      classification: m.classification,
    })),
  };
}

export function puzzlesFromAnalysis(a: GameAnalysis): Puzzle[] {
  if (a.puzzles !== undefined) {
    return a.puzzles.map(validateAndEnrichPuzzle).filter((p): p is Puzzle => p !== null);
  }
  const opp = a.game.userColor === "w" ? a.game.black : a.game.white;
  const raw: Puzzle[] = a.moves
    .filter(
      (m) =>
        m.color === a.game.userColor &&
        m.bestUci &&
        m.bestSan &&
        !m.isBook &&
        !m.isOnlyMove &&
        (m.rushed || m.classification === "mistake" || m.classification === "blunder"),
    )
    .map((m) => ({
      id: momentId(a.gameId, m.ply),
      gameId: a.gameId,
      fen: m.fenBefore,
      bestUci: m.bestUci!,
      bestSan: m.bestSan!,
      playedSan: m.san,
      loss: m.loss,
      rushed: m.rushed,
      timeSpent: m.timeSpent,
      clockAfter: m.clockAfter,
      moveNumber: m.moveNumber,
      color: m.color,
      phase: m.phase,
      opponent: opp,
      url: a.game.url,
      evalBefore: m.evalBefore,
      evalAfter: m.evalAfter,
      createdAt: Date.now(),
      status: "new" as const,
      attempts: 0,
    }));
  return raw.map(validateAndEnrichPuzzle).filter((p): p is Puzzle => p !== null);
}

/* ------------------------------------------------------------------ */
/* Opening statistics over last games                                  */
/* ------------------------------------------------------------------ */

export interface OpeningRow {
  family: string;
  color: Color;
  games: number;
  win: number;
  draw: number;
  loss: number;
  score: number; // 0-100
  lastGame: GameSummary;
}

export interface ColorStat {
  color: Color;
  games: number;
  win: number;
  draw: number;
  loss: number;
  winrate: number;
}

export function openingStats(games: GameSummary[]): { colors: ColorStat[]; rows: OpeningRow[] } {
  const last = games.slice(0, 20);
  const colors: ColorStat[] = (["w", "b"] as Color[]).map((color) => {
    const g = last.filter((x) => x.userColor === color);
    const win = g.filter((x) => x.outcome === "win").length;
    const draw = g.filter((x) => x.outcome === "draw").length;
    const loss = g.length - win - draw;
    return { color, games: g.length, win, draw, loss, winrate: g.length ? Math.round((win / g.length) * 100) : 0 };
  });
  const map = new Map<string, OpeningRow>();
  for (const g of last) {
    const k = `${g.userColor}|${g.openingFamily}`;
    let r = map.get(k);
    if (!r) {
      r = { family: g.openingFamily, color: g.userColor, games: 0, win: 0, draw: 0, loss: 0, score: 0, lastGame: g };
      map.set(k, r);
    }
    r.games++;
    r[g.outcome]++;
    if (g.endTime > r.lastGame.endTime) r.lastGame = g;
  }
  const rows = [...map.values()]
    .map((r) => ({ ...r, score: Math.round(((r.win + r.draw / 2) / r.games) * 100) }))
    .sort((a, b) => b.games - a.games || b.score - a.score);
  return { colors, rows };
}

const deviationMemCache = new Map<string, Deviation | null>();

/** Lightweight deviation check (explorer only, no engine) for the openings tab, cached in memory. */
export async function quickDeviation(game: GameSummary): Promise<Deviation | null> {
  if (deviationMemCache.has(game.id)) {
    return deviationMemCache.get(game.id) ?? null;
  }
  const c = new Chess();
  try {
    c.loadPgn(game.pgn);
  } catch {
    return null;
  }
  const hist = c.history({ verbose: true });
  const { deviation } = await findDeviation(hist, game.userColor, game);
  if (deviation) {
    const fen = deviation.byUser ? deviation.fenBefore : hist[deviation.ply]?.after;
    if (fen) {
      const { cloudEval } = await import("./engine");
      const ev = await cloudEval(fen);
      const mv = ev ? uciToMove(fen, ev.bestUci) : null;
      if (mv) deviation.engineSuggestion = mv.san;
    }
  }
  deviationMemCache.set(game.id, deviation);
  return deviation;
}
