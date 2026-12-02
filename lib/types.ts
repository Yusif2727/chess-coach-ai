export type Lang = "en" | "az";
export type Theme = "dark" | "light";
export type LearnLevel = "beginner" | "intermediate" | "advanced";
export type Platform = "chesscom" | "lichess" | "bot";

export interface CoachProfile {
  name: string;
  avatar: string | null; // compressed data URL
}

export interface PuzzleProgress {
  xp: number;
  streak: number;
  bestStreak: number;
  solvedPackIds: string[];
}

export interface OpeningMastery {
  [openingId: string]: {
    completions: number;
    bestStreak: number;
    masteredAt: number;
  };
}
export type Color = "w" | "b";
export type Outcome = "win" | "loss" | "draw";
export type Phase = "opening" | "middlegame" | "endgame";
export type Classification = "book" | "best" | "good" | "inaccuracy" | "mistake" | "blunder";

export type TacticalTheme =
  | "back_rank_mate"
  | "mate_attack"
  | "fork"
  | "hanging_piece"
  | "discovered_attack"
  | "pin_skewer"
  | "defensive_resource"
  | "tactical_strike";

export interface GameSummary {
  id: string;
  platform: Platform;
  url: string;
  pgn: string;
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  userColor: Color;
  outcome: Outcome;
  opening: string;
  openingFamily: string;
  eco?: string;
  openingPly?: number;
  endTime: number; // ms epoch
  timeControl: string;
  timeClass?: string;
}

/** Score always from White's point of view. */
export interface Score {
  cp?: number;
  mate?: number;
}

export interface PvLine {
  multipv: number;
  score: Score; // White POV
  uci: string; // first move UCI
  pv: string[]; // UCI continuation sequence
  depth: number;
}

export interface PositionEval {
  score: Score;
  bestUci?: string;
  depth: number;
  source: "cloud" | "stockfish" | "terminal";
}

export interface MoveAnalysis {
  ply: number; // 0-based half-move index
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: number; // white POV centipawns (clamped)
  evalAfter: number;
  loss: number; // centipawns lost from mover POV (>= 0)
  bestUci?: string;
  bestSan?: string;
  timeSpent: number | null; // seconds
  clockAfter: number | null; // seconds remaining after the move
  phase: Phase;
  isBook: boolean;
  isForcedRecapture: boolean;
  isOnlyMove: boolean;
  classification: Classification;
  rushed: boolean;
}

export interface PhaseStat {
  phase: Phase;
  moves: number;
  avgTime: number | null;
  inaccuracies: number;
  mistakes: number;
  blunders: number;
  rushed: number;
  accuracy: number;
}

export interface ExplorerMove {
  san: string;
  uci: string;
  white: number;
  draws: number;
  black: number;
}

export interface Deviation {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  byUser: boolean;
  fenBefore: string;
  openingName?: string;
  alternatives: { san: string; games: number; scoreForMover: number }[];
  engineSuggestion?: string;
  source: "explorer" | "heuristic";
}

export interface GameAnalysis {
  gameId: string;
  game: GameSummary;
  moves: MoveAnalysis[];
  deviation: Deviation | null;
  phaseStats: PhaseStat[];
  accuracy: number;
  critical: MoveAnalysis[];
  puzzles?: Puzzle[];
  analyzedAt: number;
  cloudHits: number;
  engineHits: number;
  hasClock: boolean;
}

export interface CoachMomentInput {
  id: string;
  moveNumber: number;
  color: Color;
  fen: string;
  playedMove: string;
  bestMove: string;
  evalBefore: number;
  evalAfter: number;
  evalDrop: number;
  timeSpentSec: number | null;
  clockRemainingSec: number | null;
  phase: Phase;
  rushed: boolean;
  classification?: Classification;
}

export interface CoachRequest {
  lang?: Lang;
  userColor: Color;
  playerElo?: number;
  opening?: string;
  outcome?: Outcome;
  timeControl?: string;
  moments: CoachMomentInput[];
}

export interface CoachMomentOutput {
  id: string;
  whyBad: string;
  whyBest: string;
  behavior: string;
}

export interface CoachResponse {
  source: "gemini" | "fallback";
  summary: string;
  mainLesson: string;
  moments: CoachMomentOutput[];
  note?: string;
}

export interface CoachChatMessage {
  role: "user" | "assistant";
  text: string;
  mode?: "chat" | "thought_diagnosis";
}

export interface CoachChatRequest {
  lang?: Lang;
  fen: string;
  moveNumber?: number;
  color?: Color;
  playerElo?: number;
  playedMove?: string;
  bestMove?: string;
  evalBefore?: number;
  evalAfter?: number;
  timeSpent?: number | null;
  clockRemaining?: number | null;
  classification?: Classification;
  mode?: "chat" | "thought_diagnosis";
  messages?: CoachChatMessage[];
  question: string;
}

export interface CoachChatResponse {
  source: "gemini" | "fallback";
  answer: string;
}

export interface TutorUserSummary {
  username: string;
  gamesCount: number;
  whiteWinrate?: number;
  blackWinrate?: number;
  bestWhite?: string;
  weakWhite?: string;
  bestBlack?: string;
  weakBlack?: string;
}

export interface TutorChatRequest {
  lang?: Lang;
  level: LearnLevel;
  question: string;
  messages?: CoachChatMessage[];
  userSummary?: TutorUserSummary;
}

export interface GmSelfPlayReviewRequest {
  lang?: Lang;
  scenarioTitle: string;
  startFen: string;
  finalFen: string;
  movesSan: string[];
  userVerdict: "white" | "equal" | "black";
  engineEvalCp: number;
  engineMate?: number | null;
  bestSan?: string;
}

export interface GmSelfPlayReviewResponse {
  source: "gemini" | "fallback";
  critique: string;
}

export interface PuzzleAltMove {
  uci: string;
  san: string;
  cpMover: number;
  mateMover?: number;
}

export interface Puzzle {
  id: string;
  gameId: string;
  fen: string;
  bestUci: string;
  bestSan: string;
  playedSan: string;
  loss: number;
  rushed: boolean;
  timeSpent: number | null;
  clockAfter: number | null;
  moveNumber: number;
  color: Color;
  phase: Phase;
  opponent: string;
  url: string;
  evalBefore: number;
  evalAfter: number;
  /** Exact mover-POV centipawns for bestMove from MultiPV (depth >= 12) */
  bestCpMover?: number;
  /** Exact mover-POV mate distance for bestMove (> 0 means mover forces mate) */
  bestMateMover?: number;
  spreadCp?: number;
  altMoves?: PuzzleAltMove[];
  pvSan?: string[];
  theme?: TacticalTheme;
  themeLabel?: string;
  tacticalSummary?: string;
  verified?: boolean;
  explanation?: CoachMomentOutput;
  createdAt: number;
  status: "new" | "solved" | "failed";
  attempts: number;
}
