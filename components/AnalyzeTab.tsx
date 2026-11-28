"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./store";
import Board from "./Board";
import EvalChart from "./EvalChart";
import { Badge, Button, Card, Progress, Spinner, Stat } from "./ui";
import { fetchAllGames } from "@/lib/fetchGames";
import { analyzeGame, buildCoachRequest, momentId, puzzlesFromAnalysis } from "@/lib/analyzer";
import { requestCoach } from "@/lib/coachClient";
import type { CoachResponse, GameAnalysis, GameSummary, MoveAnalysis } from "@/lib/types";
import {
  CLASS_COLOR,
  CLASS_LABEL,
  COLOR_LABEL,
  OUTCOME_LABEL,
  PHASE_LABEL,
  fmtClock,
  fmtDate,
  fmtEval,
  fmtSec,
  moveLabel,
} from "@/lib/format";

export default function AnalyzeTab() {
  const { usernames, setUsernames, games, setGames, current, setCurrent, getCached, addPuzzles, attachExplanations, hydrated } = useStore();
  const [editing, setEditing] = useState(false);
  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const [loadingGames, setLoadingGames] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [showList, setShowList] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!hydrated) return;
    setCc(usernames.chesscom);
    setLi(usernames.lichess);
    if (!usernames.chesscom && !usernames.lichess) setEditing(true);
  }, [hydrated, usernames]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const hasNames = !!(usernames.chesscom || usernames.lichess);

  async function loadGames(names = usernames): Promise<GameSummary[]> {
    setLoadingGames(true);
    setErrors([]);
    try {
      const { games: list, errors: errs } = await fetchAllGames(names);
      setErrors(errs);
      setGames(list);
      if (!list.length && !errs.length) setErrors(["Son oyun tapılmadı"]);
      return list;
    } finally {
      setLoadingGames(false);
    }
  }

  async function runAnalysis(game: GameSummary) {
    if (busy.current) return;
    const cached = getCached(game.id);
    if (cached) {
      setCurrent(cached);
      setShowList(false);
      return;
    }
    busy.current = true;
    setShowList(false);
    setErrors([]);
    setProgress({ pct: 0, label: "Başlanır…" });
    try {
      const analysis = await analyzeGame(game, (pct, label) => setProgress({ pct, label }));
      setCurrent({ analysis });
      const added = addPuzzles(puzzlesFromAnalysis(analysis));
      if (added > 0) setToast(`${added} tapşırıq "Məşq" bölməsinə əlavə edildi`);
      // Fire the AI coach request (top 3-5 moments only)
      if (analysis.critical.length) {
        requestCoach(buildCoachRequest(analysis))
          .then((coach) => {
            setCurrent({ analysis, coach });
            attachExplanations(coach);
          })
          .catch(() => setErrors(["AI məşqçi ilə əlaqə alınmadı"]));
      } else {
        setCurrent({
          analysis,
          coach: { source: "fallback", summary: "Kritik səhv tapılmadı. Əla oyun!", mainLesson: "Oyunun əsas dərsi: eyni diqqətlə oynamağa davam et.", moments: [] },
        });
      }
    } catch (e) {
      setErrors([(e as Error).message || "Analiz alınmadı"]);
    } finally {
      setProgress(null);
      busy.current = false;
    }
  }

  async function analyzeLatest() {
    let list = games;
    if (!list.length || Date.now() - (list[0]?.endTime ?? 0) > 0) list = await loadGames();
    if (list[0]) await runAnalysis(list[0]);
  }

  function saveNames() {
    const n = { chesscom: cc.trim(), lichess: li.trim() };
    setUsernames(n);
    setEditing(false);
    if (n.chesscom || n.lichess) loadGames(n);
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-3 inset-x-3 z-50 mx-auto max-w-md rounded-xl bg-emerald-500 text-slate-950 px-4 py-3 text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <Card
        title="Hesablar"
        icon="👤"
        right={
          !editing && (
            <button className="text-sm text-emerald-400 px-2 py-1" onClick={() => setEditing(true)}>
              Dəyiş
            </button>
          )
        }
      >
        {editing ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveNames();
            }}
          >
            <label className="block">
              <span className="text-xs text-slate-400">Chess.com istifadəçi adı</span>
              <input
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="məs. hikaru"
                className="mt-1 w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-3 text-base outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Lichess istifadəçi adı</span>
              <input
                value={li}
                onChange={(e) => setLi(e.target.value)}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="məs. DrNykterstein"
                className="mt-1 w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-3 text-base outline-none focus:border-emerald-500"
              />
            </label>
            <Button type="submit" className="w-full">
              Yadda saxla
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2 text-sm">
            {usernames.chesscom && <Badge tone="green">♟ Chess.com: {usernames.chesscom}</Badge>}
            {usernames.lichess && <Badge tone="sky">♞ Lichess: {usernames.lichess}</Badge>}
          </div>
        )}
      </Card>

      {hasNames && !editing && (
        <div className="space-y-2">
          <Button onClick={analyzeLatest} disabled={!!progress || loadingGames} className="w-full text-lg py-4">
            {loadingGames || progress ? <Spinner /> : "⚡"} Son oyunu analiz et
          </Button>
          <button
            className="w-full text-sm text-slate-400 py-2"
            onClick={() => {
              setShowList((s) => !s);
              if (!games.length) loadGames();
            }}
          >
            {showList ? "Siyahını gizlət ▲" : `Son oyunlardan seç (${games.length || "…"}) ▼`}
          </button>
        </div>
      )}

      {errors.length > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-300 space-y-1">
          {errors.map((e, i) => (
            <p key={i}>⚠️ {e}</p>
          ))}
        </div>
      )}

      {progress && (
        <Card>
          <Progress value={progress.pct} label={progress.label} />
          <p className="text-[11px] text-slate-500 mt-2">Əvvəlcə Lichess Cloud Eval, sonra cihazında Stockfish WASM istifadə olunur.</p>
        </Card>
      )}

      {showList && (
        <Card title="Son oyunlar" icon="📜" right={loadingGames ? <Spinner className="text-emerald-400" /> : <button className="text-xs text-emerald-400" onClick={() => loadGames()}>Yenilə</button>}>
          <ul className="divide-y divide-slate-800 -mx-1">
            {games.map((g) => (
              <li key={g.id}>
                <button className="w-full text-left px-1 py-2.5 flex items-center gap-3 active:bg-slate-800 rounded-lg" onClick={() => runAnalysis(g)}>
                  <span className={`w-2 h-8 rounded-full ${g.outcome === "win" ? "bg-emerald-500" : g.outcome === "loss" ? "bg-red-500" : "bg-slate-400"}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium truncate">
                      {g.userColor === "w" ? "⚪" : "⚫"} vs {g.userColor === "w" ? g.black : g.white}
                    </span>
                    <span className="block text-xs text-slate-400 truncate">
                      {g.opening} · {g.timeControl}
                    </span>
                  </span>
                  <span className="text-right text-[11px] text-slate-500">
                    {g.platform === "lichess" ? "Lichess" : "Chess.com"}
                    <br />
                    {fmtDate(g.endTime)}
                    {getCached(g.id) && <span className="text-emerald-400"> ✓</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {current && !progress && <AnalysisView analysis={current.analysis} coach={current.coach} />}

      {!current && !progress && hasNames && !editing && (
        <p className="text-center text-sm text-slate-500 py-8">Son oyununu təhlil etmək üçün yuxarıdakı düyməyə toxun.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function AnalysisView({ analysis, coach }: { analysis: GameAnalysis; coach?: CoachResponse }) {
  const { game, moves } = analysis;
  const [ply, setPly] = useState<number>(-1);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => setPly(-1), [analysis.gameId]);

  const cur: MoveAnalysis | undefined = ply >= 0 ? moves[ply] : undefined;
  const fen = cur ? cur.fenAfter : moves[0]?.fenBefore;
  const next = moves[ply + 1];
  const arrows = useMemo(() => {
    const a = [];
    if (cur) a.push({ from: cur.uci.slice(0, 2), to: cur.uci.slice(2, 4), color: cur.loss >= 150 ? "rgba(239,68,68,.8)" : "rgba(148,163,184,.6)" });
    if (cur && cur.loss >= 80 && cur.bestUci)
      a.push({ from: cur.bestUci.slice(0, 2), to: cur.bestUci.slice(2, 4), color: "rgba(16,185,129,.85)" });
    return a;
  }, [cur]);
  // when showing a mistake, best arrow is relative to fenBefore; show position before mistake for clarity
  const showBefore = !!(cur && cur.loss >= 80 && cur.bestUci);
  const boardFen = showBefore ? cur!.fenBefore : fen;

  const userMoves = moves.filter((m) => m.color === game.userColor);
  const rushed = userMoves.filter((m) => m.rushed);
  const mistakes = userMoves.filter((m) => m.classification === "mistake").length;
  const blunders = userMoves.filter((m) => m.classification === "blunder").length;
  const opp = game.userColor === "w" ? game.black : game.white;
  const evalNow = cur ? cur.evalAfter : moves[0]?.evalBefore ?? 0;
  const coachById = new Map(coach?.moments.map((m) => [m.id, m]) ?? []);

  const jump = (p: number) => {
    setPly(p);
    boardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm text-slate-400">
              {game.platform === "lichess" ? "Lichess" : "Chess.com"} · {game.timeControl} · {fmtDate(game.endTime)}
            </div>
            <div className="font-semibold truncate">
              {COLOR_LABEL[game.userColor]} ilə vs {opp}
            </div>
            <div className="text-xs text-slate-400 truncate">{game.opening}</div>
          </div>
          <Badge tone={game.outcome === "win" ? "green" : game.outcome === "loss" ? "red" : "slate"}>{OUTCOME_LABEL[game.outcome]}</Badge>
        </div>
        <div className="grid grid-cols-4 gap-2 mt-3">
          <Stat label="Dəqiqlik" value={`${analysis.accuracy}%`} />
          <Stat label="Səhv" value={mistakes} />
          <Stat label="Kobud" value={blunders} />
          <Stat label="Tələsik" value={rushed.length} />
        </div>
        <div className="text-[11px] text-slate-500 mt-2 flex justify-between">
          <span>☁️ Bulud: {analysis.cloudHits} · 🐟 Stockfish: {analysis.engineHits}</span>
          <a href={game.url} target="_blank" rel="noreferrer" className="text-emerald-400">
            Oyunu aç ↗
          </a>
        </div>
      </Card>

      {/* Board + navigation */}
      <div ref={boardRef} className="space-y-2">
        <div className="flex gap-2 items-stretch">
          <EvalBar cp={evalNow} flip={game.userColor === "b"} />
          <div className="flex-1">
            <Board fen={boardFen} orientation={game.userColor === "w" ? "white" : "black"} arrows={arrows} id="analysis-board" />
          </div>
        </div>
        <div className="flex items-center justify-between text-sm min-h-6 px-1">
          {cur ? (
            <span>
              <b>{moveLabel(cur.moveNumber, cur.color, cur.san)}</b>{" "}
              <span className={CLASS_COLOR[cur.classification]}>{CLASS_LABEL[cur.classification]}</span>
              {cur.rushed && <span className="text-violet-400"> · Tələsik</span>}
              {cur.loss >= 80 && cur.bestSan && <span className="text-emerald-400"> · Ən yaxşı: {cur.bestSan}</span>}
            </span>
          ) : (
            <span className="text-slate-400">Başlanğıc mövqe</span>
          )}
          <span className="text-slate-400 tabular-nums">{fmtEval(evalNow)}</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <Button variant="secondary" onClick={() => setPly(-1)}>⏮</Button>
          <Button variant="secondary" onClick={() => setPly((p) => Math.max(-1, p - 1))}>◀</Button>
          <Button variant="secondary" onClick={() => setPly((p) => Math.min(moves.length - 1, p + 1))} disabled={!next}>▶</Button>
          <Button variant="secondary" onClick={() => setPly(moves.length - 1)}>⏭</Button>
        </div>
        <EvalChart moves={moves} current={ply} onSelect={setPly} />
        <p className="text-[11px] text-slate-500 text-center">🟣 Tələsik səhv · 🔴 Kobud səhv · 🟠 Səhv</p>
      </div>

      {/* AI coach */}
      <Card title="AI Məşqçi" icon="🤖" right={coach ? <Badge tone={coach.source === "gemini" ? "violet" : "slate"}>{coach.source === "gemini" ? "Gemini" : "Sadə rejim"}</Badge> : <Spinner className="text-violet-400" />}>
        {!coach ? (
          <p className="text-sm text-slate-400">Məşqçi ən kritik {analysis.critical.length} anı təhlil edir…</p>
        ) : (
          <div className="space-y-3">
            {coach.note && <p className="text-xs text-amber-300/90">ℹ️ {coach.note}</p>}
            <p className="text-sm text-slate-300">{coach.summary}</p>
            {analysis.critical.map((m) => {
              const ex = coachById.get(momentId(analysis.gameId, m.ply));
              return (
                <div key={m.ply} className="rounded-xl bg-slate-800/60 p-3 space-y-2">
                  <button className="w-full flex items-center justify-between gap-2" onClick={() => jump(m.ply)}>
                    <span className="font-semibold text-left">
                      {moveLabel(m.moveNumber, m.color, m.san)} <span className="text-slate-500">→</span> <span className="text-emerald-400">{m.bestSan}</span>
                    </span>
                    <span className="flex gap-1 shrink-0">
                      {m.rushed && <Badge tone="violet">⏱ {fmtSec(m.timeSpent)}</Badge>}
                      <Badge tone={m.loss >= 300 ? "red" : "orange"}>-{(m.loss / 100).toFixed(1)}</Badge>
                    </span>
                  </button>
                  {ex ? (
                    <div className="text-sm space-y-1.5 text-slate-300">
                      <p><span className="text-red-400 font-medium">Niyə pis: </span>{ex.whyBad}</p>
                      <p><span className="text-emerald-400 font-medium">Niyə {m.bestSan}: </span>{ex.whyBest}</p>
                      {ex.behavior && <p><span className="text-violet-300 font-medium">Davranış: </span>{ex.behavior}</p>}
                    </div>
                  ) : null}
                </div>
              );
            })}
            <div className="rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-300 mb-1">🎯 Oyunun əsas dərsi</div>
              <p className="text-sm text-slate-100">{coach.mainLesson.replace(/^Oyunun əsas dərsi:\s*/i, "")}</p>
            </div>
          </div>
        )}
      </Card>

      {/* Rushed errors */}
      <Card title="Düşünmədən edilən səhvlər" icon="⏱" right={<Badge tone="violet">{rushed.length}</Badge>}>
        {!analysis.hasClock ? (
          <p className="text-sm text-slate-400">Bu oyunda saat məlumatı ([%clk]) yoxdur — tələsik səhvlər hesablanmadı.</p>
        ) : rushed.length === 0 ? (
          <p className="text-sm text-slate-400">👏 3 saniyədən az düşünərək edilən ciddi səhv yoxdur.</p>
        ) : (
          <ul className="space-y-2">
            {rushed.map((m) => (
              <li key={m.ply}>
                <button className="w-full rounded-xl bg-violet-500/10 border border-violet-500/20 p-3 text-left active:bg-violet-500/20" onClick={() => jump(m.ply)}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Gediş {m.moveNumber}: {m.san}</span>
                    <Badge tone="red">-{(m.loss / 100).toFixed(1)}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 text-xs text-slate-300">
                    <span>⏱ Sərf: <b>{fmtSec(m.timeSpent)}</b></span>
                    <span>⌛ Qalan: <b>{fmtClock(m.clockAfter)}</b></span>
                    <span>📍 {PHASE_LABEL[m.phase]}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-slate-500 mt-2">Meyar: &lt; 3 san düşünmə + &gt; 1.5 piyada itki (nəzəriyyə gedişləri və məcburi geri alışlar istisna).</p>
      </Card>

      {/* Phase breakdown */}
      <Card title="Mərhələlər üzrə" icon="📊">
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-400">
                <th className="text-left font-normal px-1 pb-2">Mərhələ</th>
                <th className="font-normal pb-2">Dəqiq.</th>
                <th className="font-normal pb-2">Orta vaxt</th>
                <th className="font-normal pb-2">Səhv</th>
                <th className="font-normal pb-2">Tələsik</th>
              </tr>
            </thead>
            <tbody>
              {analysis.phaseStats.map((p) => (
                <tr key={p.phase} className="border-t border-slate-800 text-center">
                  <td className="text-left px-1 py-2 font-medium">{PHASE_LABEL[p.phase]}</td>
                  <td>{p.moves ? `${p.accuracy}%` : "—"}</td>
                  <td>{fmtSec(p.avgTime)}</td>
                  <td>
                    {p.mistakes + p.blunders}
                    {p.blunders > 0 && <span className="text-red-400 text-xs"> ({p.blunders}!)</span>}
                  </td>
                  <td className={p.rushed ? "text-violet-400 font-semibold" : ""}>{p.rushed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Deviation */}
      {analysis.deviation && <DeviationCard analysis={analysis} onJump={jump} />}

      {/* Move list */}
      <Card title="Gedişlər" icon="📝">
        <div className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 gap-y-1 text-sm">
          {Array.from({ length: Math.ceil(moves.length / 2) }).map((_, i) => (
            <MoveRow key={i} n={i + 1} w={moves[i * 2]} b={moves[i * 2 + 1]} ply={ply} onSelect={setPly} />
          ))}
        </div>
      </Card>
    </div>
  );
}

function MoveRow({ n, w, b, ply, onSelect }: { n: number; w?: MoveAnalysis; b?: MoveAnalysis; ply: number; onSelect: (p: number) => void }) {
  const cell = (m?: MoveAnalysis) =>
    m ? (
      <button
        onClick={() => onSelect(m.ply)}
        className={`text-left rounded px-1.5 py-0.5 ${ply === m.ply ? "bg-emerald-500/25" : ""} ${CLASS_COLOR[m.classification]}`}
      >
        {m.san}
        {m.classification === "blunder" ? "??" : m.classification === "mistake" ? "?" : m.classification === "inaccuracy" ? "?!" : ""}
        {m.rushed && " ⏱"}
        {m.timeSpent != null && <span className="text-[10px] text-slate-500 ml-1">{m.timeSpent < 10 ? m.timeSpent.toFixed(1) : Math.round(m.timeSpent)}s</span>}
      </button>
    ) : (
      <span />
    );
  return (
    <>
      <span className="text-slate-500 py-0.5">{n}.</span>
      {cell(w)}
      {cell(b)}
    </>
  );
}

function EvalBar({ cp, flip }: { cp: number; flip: boolean }) {
  const pct = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
  return (
    <div className={`w-3 rounded-full overflow-hidden bg-slate-700 flex ${flip ? "flex-col" : "flex-col-reverse"}`}>
      <div className="bg-slate-100 transition-all duration-300" style={{ height: `${pct}%` }} />
    </div>
  );
}

function DeviationCard({ analysis, onJump }: { analysis: GameAnalysis; onJump: (p: number) => void }) {
  const d = analysis.deviation!;
  return (
    <Card title="Nəzəriyyədən çıxdığın an" icon="📖">
      <button className="w-full text-left" onClick={() => onJump(d.ply)}>
        <p className="text-sm">
          <b>{moveLabel(d.moveNumber, d.color, d.san)}</b> —{" "}
          {d.byUser ? <span className="text-amber-300">sən nəzəriyyədən çıxdın</span> : <span className="text-sky-300">rəqib nəzəriyyədən çıxdı</span>}
          {d.openingName && <span className="text-slate-400"> ({d.openingName})</span>}
        </p>
      </button>
      {d.alternatives.length > 0 && (
        <div className="mt-2">
          <p className="text-xs text-slate-400 mb-1">{d.byUser ? "Ustad oyunlarında oynanan praktik alternativlər:" : "Ustadların bu mövqedə oynadıqları:"}</p>
          <div className="flex flex-wrap gap-2">
            {d.alternatives.map((a) => (
              <Badge key={a.san} tone="green">
                {a.san} · {a.games.toLocaleString()} oyun · {a.scoreForMover}%
              </Badge>
            ))}
          </div>
        </div>
      )}
      {d.engineSuggestion && (
        <p className="text-sm mt-2 text-slate-300">
          🐟 Mühərrik tövsiyəsi{d.byUser ? "" : " (sənin cavabın)"}: <b className="text-emerald-400">{d.engineSuggestion}</b>
        </p>
      )}
      {d.source === "heuristic" && <p className="text-[11px] text-slate-500 mt-2">Açılış bazası əlçatan olmadı — təxmini nəticə.</p>}
    </Card>
  );
}
