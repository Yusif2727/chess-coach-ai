import { Chess } from "chess.js";
import type { Color, Lang } from "./types";

export interface LegendOpening {
  id: string;
  legend: string;
  era: string;
  color: Color;
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  idea: Record<Lang, string>;
  moves: string[];
}

export const LEGEND_OPENINGS: LegendOpening[] = [
  {
    id: "fischer-sozin",
    legend: "Bobby Fischer",
    era: "1960s–70s",
    color: "w",
    title: {
      en: "Sicilian Najdorf: 6.Bc4 Sozin",
      az: "Siciliya Najdorf: 6.Bc4 Sozin",
    },
    subtitle: {
      en: "Fischer's favorite weapon vs 1...c5",
      az: "Fişerin 1...c5-ə qarşı sevimli silahı",
    },
    idea: {
      en: "Fischer aimed the light-squared bishop straight at Black's vulnerable e6 and f7 squares, creating relentless kingside pressure. With Qf3–Qg3 and f4–f5 breaks, White turns rapid piece development into a direct mating attack.",
      az: "Fişer ağxanalı fili birbaşa Qaranın həssas e6 və f7 xanalarına yönəldərək şah cinahında fasiləsiz təzyiq yaradırdı. Qf3–Qg3 və f4–f5 yarıb-keçmələri ilə Ağ sürətli inkişafı birbaşa mat hücumuna çevirir.",
    },
    moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6", "Bc4", "e6", "Bb3", "b5", "O-O", "Be7", "Qf3", "Qc7", "Qg3"],
  },
  {
    id: "tal-kid",
    legend: "Mikhail Tal",
    era: "1950s–60s",
    color: "b",
    title: {
      en: "King's Indian: Mar del Plata Attack",
      az: "Şah Hind Müdafiəsi: Hücum Xətti",
    },
    subtitle: {
      en: "Fearless kingside pawn storm & sacrifices",
      az: "Qorxmaz şah cinahı hücumu və qurbanlar",
    },
    idea: {
      en: "Tal let White grab queenside space while Black locked the center with e5 and unleashed an unstoppable ...f5–f4 pawn storm. With knights hopping to g6–f4 and the g7 bishop breathing fire, Black sacrifices pieces to rip open White's king.",
      az: "Tal Ağın vəzir cinahında ərazi götürməsinə icazə verir, özü isə mərkəzi e5 ilə bağlayıb ...f5–f4 piyada fırtınasını başladır. Atlar və g7 fili birləşərək taktiki qurbanlarla Ağ şahın qalasını dağıdır.",
    },
    moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6", "Nf3", "O-O", "Be2", "e5", "O-O", "Nc6", "d5", "Ne7", "Ne1", "Nd7", "Be3", "f5"],
  },
  {
    id: "kasparov-scotch",
    legend: "Garry Kasparov",
    era: "1990s",
    color: "w",
    title: {
      en: "Scotch Game",
      az: "Şotland Partiyası",
    },
    subtitle: {
      en: "Immediate central tension & space edge",
      az: "Dərhal mərkəz gərginliyi və məkan üstünlüyü",
    },
    idea: {
      en: "Kasparov revived the Scotch Game in World Championship matches to shatter Black's center on move 3. By trading on c6 and pushing e5, White seizes a lasting space advantage and forces Black into sharp, uncomfortable positions.",
      az: "Kasparov Dünya Çempionatı matçlarında Şotland Partiyasını dirildərək artıq 3-cü gedişdə mərkəzi açırdı. c6-da dəyişib e5 irəliləməsi ilə Ağ davamlı məkan üstünlüyü ələ keçirir və rəqibi kəskin oyuna məcbur edir.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Nf6", "Nxc6", "bxc6", "e5", "Qe7", "Qe2", "Nd5", "c4", "Ba6"],
  },
  {
    id: "morphy-opera",
    legend: "Paul Morphy",
    era: "1858",
    color: "w",
    title: {
      en: "Opera Game: Rapid Development",
      az: "Opera Partiyası: Sürətli İnkişaf",
    },
    subtitle: {
      en: "Classic lesson in tempo, pins & open lines",
      az: "Temp, bağlama və açıq xətlərin klassik dərsi",
    },
    idea: {
      en: "Morphy's immortal Opera Game shows why rapid development beats greedy pawn grabbing. After sacrificing the knight on b5, White castles queenside with tempo, bringing every single piece into a crushing pin along the d-file.",
      az: "Morfinin ölməz Opera Partiyası sürətli inkişafın acgöz piyada toplamaqdan necə üstün olduğunu göstərir. b5-də atı qurban verdikdən sonra uzun qalaqurma ilə bütün fiqurlar d-xətti boyu dağıdıcı hücuma qoşulur.",
    },
    moves: ["e4", "e5", "Nf3", "d6", "d4", "Bg4", "dxe5", "Bxf3", "Qxf3", "dxe5", "Bc4", "Nf6", "Qb3", "Qe7", "Nc3", "c6", "Bg5", "b5", "Nxb5", "cxb5", "Bxb5+", "Nbd7", "O-O-O"],
  },
  {
    id: "carlsen-ruy",
    legend: "Magnus Carlsen",
    era: "2010s–20s",
    color: "w",
    title: {
      en: "Ruy Lopez (Spanish Opening)",
      az: "İspan Partiyası (Ruy Lopez)",
    },
    subtitle: {
      en: "Timeless positional squeeze & central control",
      az: "Əbədi mövqe təzyiqi və mərkəz nəzarəti",
    },
    idea: {
      en: "A cornerstone of world champions for over a century, the Ruy Lopez puts long-term pressure on Black's e5 defender. White builds a rock-solid c3–d4 pawn center while maneuvering pieces smoothly toward a persistent endgame edge.",
      az: "Bir əsrdən çoxdur dünya çempionlarının əsas silahı olan İspan Partiyası e5 piyadasının müdafiəçisinə uzunmüddətli təzyiq göstərir. Ağ möhkəm c3–d4 mərkəzi qurub fiqurları sonluq üstünlüyünə doğru ustalıqla yönəldir.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3"],
  },
];

export interface LegendLinePosition {
  fens: string[]; // length = moves.length + 1 (0 = start)
  lastMoves: ({ from: string; to: string } | null)[];
}

const computedCache = new Map<string, LegendLinePosition>();

export function buildLegendPositions(line: LegendOpening): LegendLinePosition {
  const hit = computedCache.get(line.id);
  if (hit) return hit;

  const c = new Chess();
  const fens: string[] = [c.fen()];
  const lastMoves: ({ from: string; to: string } | null)[] = [null];
  for (const san of line.moves) {
    try {
      const m = c.move(san);
      fens.push(c.fen());
      lastMoves.push({ from: m.from, to: m.to });
    } catch {
      break;
    }
  }
  const out = { fens, lastMoves };
  computedCache.set(line.id, out);
  return out;
}
