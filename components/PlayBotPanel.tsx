"use client";
import { Chess } from "chess.js";
import {
  Bot,
  Flag,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BotElo } from "@/lib/engine";
import { COPY } from "@/lib/i18n";
import { playChessSound, playMoveSanSound } from "@/lib/sound";
import type { Color, GameSummary, Outcome } from "@/lib/types";
import Board from "./Board";
import { useStore } from "./store";
import { Badge, Button, Card, ColorDot, Spinner } from "./ui";

const BOT_ELOS: BotElo[] = [800, 1450, 2200, 2900];
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

type ColorPref = "w" | "b" | "random";

interface MatchResult {
  outcome: Outcome;
  reason: string;
}

export default function PlayBotPanel({ goAnalyze }: { goAnalyze: () => void }) {
  const { lang, usernames, queueAnalyzeGame } = useStore();
  const t = COPY[lang];

  const [selectedElo, setSelectedElo] = useState<BotElo>(1450);
  const [colorPref, setColorPref] = useState<ColorPref>("w");
  const [started, setStarted] = useState(false);

  const [userColor, setUserColor] = useState<Color>("w");
  const [movesSan, setMovesSan] = useState<string[]>([]);
  const [fen, setFen] = useState(START_FEN);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);

  const chessRef = useRef<Chess>(new Chess());
  const matchTokenRef = useRef(0);

  const botName = `${t.botLevels[selectedElo].name} Bot (${selectedElo})`;
  const playerName = usernames.chesscom || usernames.lichess || (lang === "en" ? "You" : "Sən");

  const evaluateGameEnd = useCallback(
    (chess: Chess, uColor: Color): MatchResult | null => {
      if (chess.isCheckmate()) {
        // Side currently to move is checkmated
        const userWon = chess.turn() !== uColor;
        return {
          outcome: userWon ? "win" : "loss",
          reason: userWon ? t.botCheckmateWin : t.botCheckmateLoss,
        };
      }
      if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
        return { outcome: "draw", reason: t.botDrawReason };
      }
      return null;
    },
    [t.botCheckmateLoss, t.botCheckmateWin, t.botDrawReason],
  );

  const requestBotMove = useCallback(
    (elo: BotElo, uColor: Color, token: number) => {
      const chess = chessRef.current;
      if (chess.isGameOver() || chess.turn() === uColor) return;

      const currentFen = chess.fen();
      setBotThinking(true);
      const startedAt = Date.now();

      (async () => {
        try {
          const { getEngine } = await import("@/lib/engine");
          const uci = await getEngine().getBotMove(currentFen, elo);
          if (token !== matchTokenRef.current) return;

          // Natural ~400ms minimum cadence before the bot places its piece
          const waitMs = Math.max(0, 400 - (Date.now() - startedAt));
          if (waitMs > 0) {
            await new Promise((r) => setTimeout(r, waitMs));
          }
          if (token !== matchTokenRef.current) return;

          const live = chessRef.current;
          let moved = null;
          if (uci && uci.length >= 4) {
            try {
              moved = live.move({
                from: uci.slice(0, 2),
                to: uci.slice(2, 4),
                promotion: uci.length > 4 ? uci[4] : undefined,
              });
            } catch {
              moved = null;
            }
          }
          if (!moved) {
            const fallbackLegal = live.moves({ verbose: true })[0];
            if (fallbackLegal) {
              moved = live.move(fallbackLegal);
            }
          }
          if (moved) {
            setFen(live.fen());
            setLastMove({ from: moved.from, to: moved.to });
            setMovesSan(live.history());
            playMoveSanSound(moved.san);
            const end = evaluateGameEnd(live, uColor);
            if (end) setResult(end);
          }
        } catch {
          // Ignore if worker was interrupted
        } finally {
          if (token === matchTokenRef.current) {
            setBotThinking(false);
          }
        }
      })();
    },
    [evaluateGameEnd],
  );

  const startNewMatch = useCallback(
    (elo = selectedElo, pref = colorPref) => {
      const token = ++matchTokenRef.current;
      const chosenColor: Color = pref === "random" ? (Math.random() < 0.5 ? "w" : "b") : pref;
      const fresh = new Chess();
      chessRef.current = fresh;
      setUserColor(chosenColor);
      setFen(fresh.fen());
      setMovesSan([]);
      setLastMove(null);
      setResult(null);
      setBotThinking(false);
      setStarted(true);
      playChessSound("move");

      if (chosenColor === "b") {
        requestBotMove(elo, chosenColor, token);
      }
    },
    [colorPref, requestBotMove, selectedElo],
  );

  useEffect(() => {
    return () => {
      matchTokenRef.current++;
    };
  }, []);

  const handleUserMove = useCallback(
    (from: string, to: string, promotion?: string) => {
      if (!started || result || botThinking) return false;
      const chess = chessRef.current;
      if (chess.turn() !== userColor) return false;
      let moved;
      try {
        moved = chess.move({ from, to, promotion });
      } catch {
        return false;
      }

      setFen(chess.fen());
      setLastMove({ from: moved.from, to: moved.to });
      setMovesSan(chess.history());
      playMoveSanSound(moved.san);

      const end = evaluateGameEnd(chess, userColor);
      if (end) {
        setResult(end);
        return true;
      }

      requestBotMove(selectedElo, userColor, matchTokenRef.current);
      return true;
    },
    [botThinking, evaluateGameEnd, requestBotMove, result, selectedElo, started, userColor],
  );

  const handleUndo = useCallback(() => {
    if (!started || movesSan.length === 0) return;
    const token = ++matchTokenRef.current;
    setBotThinking(false);
    setResult(null);

    const chess = chessRef.current;
    // Revert back to the user's previous turn
    if (chess.turn() === userColor && chess.history().length >= 2) {
      chess.undo();
      chess.undo();
    } else if (chess.history().length >= 1) {
      chess.undo();
    }

    const hist = chess.history({ verbose: true });
    const prev = hist[hist.length - 1];
    setFen(chess.fen());
    setMovesSan(hist.map((m) => m.san));
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    playChessSound("move");

    if (chess.turn() !== userColor && !chess.isGameOver()) {
      requestBotMove(selectedElo, userColor, token);
    }
  }, [movesSan.length, requestBotMove, selectedElo, started, userColor]);

  const handleResign = useCallback(() => {
    if (!started || result) return;
    matchTokenRef.current++;
    setBotThinking(false);
    setResult({ outcome: "loss", reason: t.botResigned });
  }, [result, started, t.botResigned]);

  const handleAnalyzeBotGame = useCallback(() => {
    const chess = chessRef.current;
    const hist = chess.history();
    if (hist.length === 0) return;

    const pgnResult =
      result?.outcome === "win"
        ? userColor === "w"
          ? "1-0"
          : "0-1"
        : result?.outcome === "loss"
          ? userColor === "w"
            ? "0-1"
            : "1-0"
          : "1/2-1/2";

    const white = userColor === "w" ? playerName : botName;
    const black = userColor === "b" ? playerName : botName;
    const movesText = hist
      .map((san, idx) => (idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ${san}` : san))
      .join(" ");
    const fullPgn = [
      `[Event "Bot Match (${selectedElo} Elo)"]`,
      `[Site "Chess Coach AI"]`,
      `[Date "${new Date().toISOString().slice(0, 10).replace(/-/g, ".")}"]`,
      `[White "${white.replace(/"/g, "")}"]`,
      `[Black "${black.replace(/"/g, "")}"]`,
      `[WhiteElo "${userColor === "w" ? 1200 : selectedElo}"]`,
      `[BlackElo "${userColor === "b" ? 1200 : selectedElo}"]`,
      `[Result "${pgnResult}"]`,
      "",
      `${movesText} ${pgnResult}`,
    ].join("\n");

    const summary: GameSummary = {
      id: `bot-${selectedElo}-${Date.now()}`,
      platform: "bot",
      url: "https://chess-coach-ai-liard.vercel.app",
      pgn: fullPgn,
      white,
      black,
      whiteElo: userColor === "w" ? 1200 : selectedElo,
      blackElo: userColor === "b" ? 1200 : selectedElo,
      userColor,
      outcome: result?.outcome ?? "draw",
      opening: lang === "en" ? `Bot Match (${selectedElo} Elo)` : `Bot Oyunu (${selectedElo} Elo)`,
      openingFamily: "Bot Match",
      endTime: Date.now(),
      timeControl: "-",
      timeClass: "rapid",
    };

    queueAnalyzeGame(summary);
    goAnalyze();
  }, [botName, goAnalyze, lang, playerName, queueAnalyzeGame, result, selectedElo, userColor]);

  const movePairs = useMemo(() => {
    const pairs: { n: number; w: string; b?: string }[] = [];
    for (let i = 0; i < movesSan.length; i += 2) {
      pairs.push({ n: i / 2 + 1, w: movesSan[i], b: movesSan[i + 1] });
    }
    return pairs;
  }, [movesSan]);

  const setupCard = (
    <Card title={t.botSelectTitle} icon={<Bot className="w-4 h-4 text-[#81B64C]" />} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {BOT_ELOS.map((elo) => {
          const active = selectedElo === elo;
          const info = t.botLevels[elo];
          return (
            <button
              key={elo}
              type="button"
              onClick={() => setSelectedElo(elo)}
              className={`rounded-2xl p-3 text-left border transition-all active:scale-[0.98] ${
                active
                  ? "bg-[#383531] border-[#81B64C]/70 ring-1 ring-[#81B64C]/40 shadow-sm"
                  : "bg-[#262421] border-white/[0.06] hover:border-white/[0.15]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num text-sm font-extrabold text-[#A3D96C]">{elo}</span>
                <Badge tone={elo >= 2200 ? "yellow" : "green"} className="text-[10px]">
                  Elo
                </Badge>
              </div>
              <div className="text-xs font-extrabold text-[#F3F1EC] mt-1">{info.name}</div>
              <p className="text-[11px] text-[#9E9992] mt-0.5 leading-snug">{info.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Color Picker */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-[#D1CCC4]">{t.playAsLabel}</div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: "w", label: t.colorWhite },
              { id: "b", label: t.colorBlack },
              { id: "random", label: t.colorRandom },
            ] as const
          ).map((c) => {
            const active = colorPref === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setColorPref(c.id)}
                className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                  active
                    ? "bg-[#3B3834] border-[#81B64C]/70 text-[#F3F1EC]"
                    : "bg-[#262421] border-white/[0.06] text-[#9E9992] hover:text-[#F3F1EC]"
                }`}
              >
                {c.id === "random" ? (
                  <Shuffle className="w-3.5 h-3.5 text-[#58B4EE]" />
                ) : (
                  <ColorDot color={c.id} />
                )}
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Button className="w-full" onClick={() => startNewMatch(selectedElo, colorPref)}>
        <Play className="w-4 h-4 fill-current" />
        <span>{t.startMatch}</span>
      </Button>
    </Card>
  );

  // Mobile Setup Screen (before starting a match)
  if (!started) {
    return (
      <div className="lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:items-start">
        <div className="hidden lg:block space-y-2.5">
          <div className="w-full max-w-[min(460px,calc(100dvh-14.5rem))] mx-auto opacity-85 pointer-events-none">
            <Board
              fen={START_FEN}
              orientation={colorPref === "b" ? "black" : "white"}
              id="bot-preview-board"
            />
          </div>
        </div>
        <div className="max-w-md mx-auto lg:max-w-none w-full">{setupCard}</div>
      </div>
    );
  }

  // Active Match Layout (Mobile single-col, Desktop 2-col)
  return (
    <div className="space-y-2.5 lg:grid lg:grid-cols-[minmax(420px,500px)_1fr] lg:gap-6 lg:space-y-0 lg:items-start">
      {/* LEFT: Status Header + Interactive Board */}
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-[#302E2B] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bot className="w-4 h-4 text-[#81B64C] shrink-0" />
            <span className="text-xs font-extrabold text-[#F3F1EC] truncate">
              {t.botLevels[selectedElo].name} · <span className="font-mono-num">{selectedElo}</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {botThinking ? (
              <Badge tone="yellow">
                <Spinner className="!h-3 !w-3" />
                <span>{t.botThinking}</span>
              </Badge>
            ) : result ? (
              <Badge tone={result.outcome === "win" ? "green" : result.outcome === "loss" ? "red" : "slate"}>
                {result.outcome === "win"
                  ? t.botResultWin
                  : result.outcome === "loss"
                    ? t.botResultLoss
                    : t.botResultDraw}
              </Badge>
            ) : (
              <Badge tone="green">{t.yourTurn}</Badge>
            )}
          </div>
        </div>

        <div className="w-full max-w-[min(100%,46dvh)] lg:max-w-[min(460px,calc(100dvh-14.5rem))] mx-auto">
          <Board
            fen={fen}
            orientation={userColor === "w" ? "white" : "black"}
            onMove={!result && !botThinking ? handleUserMove : undefined}
            lastMove={lastMove}
            id="play-bot-board"
          />
        </div>
      </div>

      {/* RIGHT: Match Result Banner, Minimal Controls, Move List */}
      <div className="space-y-2.5">
        {result && (
          <Card className="!p-3.5 space-y-3 border-[#81B64C]/35">
            <div className="flex items-center gap-2.5">
              <div
                className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                  result.outcome === "win"
                    ? "bg-[#81B64C]/20 text-[#A3D96C]"
                    : result.outcome === "loss"
                      ? "bg-[#E05A47]/20 text-[#F58273]"
                      : "bg-white/[0.08] text-[#D1CCC4]"
                }`}
              >
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-[#F3F1EC]">
                  {result.outcome === "win"
                    ? t.botResultWin
                    : result.outcome === "loss"
                      ? t.botResultLoss
                      : t.botResultDraw}
                </div>
                <p className="text-xs text-[#B2ADA6]">{result.reason}</p>
              </div>
            </div>

            {movesSan.length > 0 && (
              <Button className="w-full" onClick={handleAnalyzeBotGame}>
                <Sparkles className="w-4 h-4" />
                <span>{t.analyzeGameBtn}</span>
              </Button>
            )}
          </Card>
        )}

        {/* Minimal Controls: Undo, Restart, Resign */}
        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" onClick={handleUndo} disabled={movesSan.length === 0}>
            <Undo2 className="w-4 h-4" />
            <span>{t.undoBtn}</span>
          </Button>
          <Button variant="secondary" onClick={() => startNewMatch(selectedElo, colorPref)}>
            <RotateCcw className="w-4 h-4" />
            <span>{t.restartBtn}</span>
          </Button>
          <Button variant="danger" onClick={handleResign} disabled={!!result}>
            <Flag className="w-4 h-4" />
            <span>{t.resignBtn}</span>
          </Button>
        </div>

        {/* Compact Move List */}
        <Card
          title={t.subMoves}
          right={
            <button
              type="button"
              onClick={() => {
                matchTokenRef.current++;
                setBotThinking(false);
                setStarted(false);
              }}
              className="text-xs font-bold text-[#58B4EE] hover:underline inline-flex items-center gap-1"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.changeBotBtn}</span>
            </button>
          }
          className="!p-3"
        >
          {movePairs.length === 0 ? (
            <p className="text-xs text-[#9E9992] py-2">{t.noMovesYet}</p>
          ) : (
            <div className="max-h-44 lg:max-h-72 overflow-y-auto no-scrollbar grid grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-1 text-xs font-mono-num">
              {movePairs.map((pair) => (
                <div key={pair.n} className="contents">
                  <span className="text-[#858079] font-semibold">{pair.n}.</span>
                  <span className="text-[#F3F1EC] font-bold">{pair.w}</span>
                  <span className="text-[#D1CCC4] font-bold">{pair.b ?? ""}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
