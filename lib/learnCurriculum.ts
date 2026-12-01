import { OPENINGS_CATALOG, type CatalogOpening } from "./openingsCatalog";
import type { Lang, LearnLevel } from "./types";

export interface LearnLesson extends CatalogOpening {
  level: LearnLevel;
  kind: "opening" | "concept";
}

const CONCEPT_LESSONS: LearnLesson[] = [
  {
    id: "concept-opening-principles",
    level: "beginner",
    kind: "concept",
    category: "white_attacks",
    color: "w",
    tag: { en: "Core Concept", az: "Əsas Prinsip" },
    title: { en: "3 Golden Opening Rules", az: "Debütün 3 Qızıl Qaydası" },
    subtitle: { en: "Center, pieces out, castle early", az: "Mərkəz, fiqur inkişafı, erkən qalaqurma" },
    idea: {
      en: "Control the center with e4/d4, develop knights and bishops to active squares, and castle within your first 6 moves before launching an attack.",
      az: "e4/d4 ilə mərkəzi tut, at və filləri sürətlə oyuna çıxar və hücuma keçməzdən əvvəl ilk 6 gedişdə qalaqurma et.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O", "Nf6", "d3", "O-O", "Nc3"],
    stepNotes: {
      1: { en: "Rule 1: Claim a central square immediately with a pawn.", az: "Qayda 1: Piyada ilə dərhal mərkəz xanasını tut." },
      3: { en: "Rule 2: Develop knights toward the center before moving the queen.", az: "Qayda 2: Vəzirdən əvvəl atları mərkəzə doğru inkişaf etdir." },
      5: { en: "Aim your bishop along an open diagonal targeting f7.", az: "Fili f7-ni nişan alan açıq diaqonala yerləşdir." },
      7: { en: "Rule 3: Castle early to tuck your king safely away and activate your rook!", az: "Qayda 3: Şahı qorumaq və topu oyuna qoşmaq üçün erkən qalaqurma et!" },
      9: { en: "Protect e4 solidly and open the diagonal for your c1 bishop.", az: "e4-ü möhkəm qoru və c1 filinin yolunu aç." },
      11: { en: "Bring out your last minor piece — every piece works together!", az: "Son yüngül fiquru da oyuna çıxar — bütün ordu birlikdə işləyir!" },
    },
  },
  {
    id: "concept-prophylaxis",
    level: "advanced",
    kind: "concept",
    category: "white_attacks",
    color: "w",
    tag: { en: "Positional Plan", az: "Mövqe Planı" },
    title: { en: "Ruy Lopez: Prophylaxis & Squeeze", az: "İspan Partiyası: Profilaktika" },
    subtitle: { en: "Stop counterplay with h3 & build c3–d4", az: "h3 ilə əks-oyunu kəs və c3–d4 qur" },
    idea: {
      en: "Grandmasters use subtle prophylactic moves like Re1 and h3 to prevent ...Bg4 pins before executing the crushing c3–d4 central expansion.",
      az: "Qrossmeysterlər c3–d4 mərkəz hücumuna keçməzdən əvvəl Re1 və h3 kimi profilaktik gedişlərlə ...Bg4 əks-oyununu tam kəsirlər.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3"],
    stepNotes: {
      5: { en: "Put long-term pressure on the defender of Black's e5 pawn.", az: "e5 piyadasının müdafiəçisinə uzunmüddətli təzyiq yarat." },
      11: { en: "Defend e4 prophylactically so you threaten Bxc6 followed by Nxe5.", az: "e4-ü qabaqlayıcı qoru ki, Bxc6 və Nxe5 təhdidi yaransın." },
      15: { en: "Prepare d4 while giving the light-squared bishop a safe c2 retreat.", az: "d4-ü hazırla və ağxanalı filə təhlükəsiz c2 yuvası aç." },
      17: { en: "Pure prophylaxis! Stops ...Bg4 permanently before White pushes d4.", az: "Xalis profilaktika! Ağ d4 sürməzdən əvvəl ...Bg4 bağlamasını həmişəlik kəsir." },
    },
  },
];

const LEVEL_MAP: Record<string, LearnLevel> = {
  "white-italian": "beginner",
  "white-london": "beginner",
  "black-caro-kann": "beginner",
  "trap-fried-liver": "beginner",
  "white-queens-gambit": "intermediate",
  "white-scotch": "intermediate",
  "black-french": "intermediate",
  "legend-morphy-opera": "intermediate",
  "trap-stafford": "intermediate",
  "black-sicilian": "advanced",
  "legend-fischer-sozin": "advanced",
  "black-kid": "advanced",
  "legend-tal-kid": "advanced",
};

export const LEARN_LESSONS: LearnLesson[] = [
  CONCEPT_LESSONS[0],
  ...OPENINGS_CATALOG.map((o) => ({
    ...o,
    level: LEVEL_MAP[o.id] ?? "intermediate",
    kind: "opening" as const,
  })),
  CONCEPT_LESSONS[1],
];

export function lessonsForLevel(level: LearnLevel): LearnLesson[] {
  return LEARN_LESSONS.filter((l) => l.level === level);
}

export const LEVEL_META: Record<
  LearnLevel,
  {
    eloRange: string;
    title: Record<Lang, string>;
    desc: Record<Lang, string>;
    prompts: Record<Lang, readonly string[]>;
  }
> = {
  beginner: {
    eloRange: "0–1000",
    title: { en: "Beginner", az: "Başlanğıc" },
    desc: {
      en: "Golden opening rules, simple checkmates & stopping blunders",
      az: "Debütün əsas qaydaları, sadə matlar və kobud səhvlərin qarşısı",
    },
    prompts: {
      en: [
        "What opening should I learn first as White & Black?",
        "How do I stop hanging pieces in my games?",
        "Give me a simple 15-minute daily training plan.",
      ],
      az: [
        "Ağ və Qara ilə ilk hansı açılışı öyrənim?",
        "Oyunlarda müdafiəsiz fiqur verməyi necə dayandırım?",
        "Mənə sadə 15 dəqiqəlik gündəlik məşq planı ver.",
      ],
    },
  },
  intermediate: {
    eloRange: "1000–1600",
    title: { en: "Intermediate", az: "Orta Səviyyə" },
    desc: {
      en: "Tactical patterns, sharp openings, pawn breaks & clock discipline",
      az: "Taktiki motivlər, kəskin açılışlar, piyada yarıb-keçmələri və vaxt intizamı",
    },
    prompts: {
      en: [
        "Which opening & tactic should I focus on next?",
        "How do I calculate 2–3 moves ahead cleanly?",
        "How should I train to break past 1500 Elo?",
      ],
      az: [
        "Növbəti olaraq hansı açılış və taktikaya fokuslanım?",
        "2-3 gediş irəlini səhvsiz necə hesablayım?",
        "1500 Elo həddini keçmək üçün necə məşq etməliyəm?",
      ],
    },
  },
  advanced: {
    eloRange: "1600+",
    title: { en: "Advanced", az: "Yüksək Səviyyə" },
    desc: {
      en: "Prophylaxis, dynamic sacrifices, pawn structures & GM setups",
      az: "Profilaktika, dinamik qurbanlar, piyada strukturu və GM sistemləri",
    },
    prompts: {
      en: [
        "Review my opening repertoire and spot weak spots.",
        "How do I sharpen prophylaxis in sharp middlegames?",
        "Recommend an aggressive repertoire vs 1.e4 and 1.d4.",
      ],
      az: [
        "Açılış repertuarımı dəyərləndir və zəif nöqtələrimi göstər.",
        "Kəskin oyun ortasında profilaktikanı necə gücləndirim?",
        "1.e4 və 1.d4-ə qarşı aqressiv repertuar tövsiyə et.",
      ],
    },
  },
};
