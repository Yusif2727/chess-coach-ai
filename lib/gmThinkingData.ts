import type { Color, Lang } from "./types";

export type GmDrillMode = "kotov" | "prophylaxis" | "selfplay" | "invisible";

export interface KotovExercise {
  id: string;
  fen: string;
  color: Color;
  /** Primary best move(s) in SAN (Stockfish #1) */
  bestMoves: string[];
  /** Typical GM candidate list (best move + tempting alternatives) shown in review */
  keyCandidates: string[];
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  hint: Record<Lang, string>;
  explanation: Record<Lang, string>;
}

export interface ProphylaxisExercise {
  id: string;
  /** Real position with the user to move */
  fen: string;
  color: Color;
  /** The opponent's devastating threat if it were their turn right now (SAN) */
  threatSan: string;
  /** Optional alternate valid threat SANs */
  altThreatSans?: string[];
  /** Strong prophylactic responses (SAN) that neutralize the threat cleanly */
  prophylacticMoves: string[];
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  threatHint: Record<Lang, string>;
  defenseHint: Record<Lang, string>;
  threatExplanation: Record<Lang, string>;
  defenseExplanation: Record<Lang, string>;
}

export interface SelfPlayScenario {
  id: string;
  fen: string;
  orientation: Color;
  title: Record<Lang, string>;
  theme: Record<Lang, string>;
  planPrompt: Record<Lang, string>;
}

export interface InvisibleMistakeExercise {
  id: string;
  fen: string;
  color: Color;
  /** The tempting "free piece" or "equal trade" trap move (SAN) */
  trapSan: string;
  /** Opponent's crushing refutation move right after trapSan (SAN) */
  refutationSan: string;
  /** Sound GM moves (SAN) that resist the trap */
  goodMoves: string[];
  title: Record<Lang, string>;
  prompt: Record<Lang, string>;
  trapWarning: Record<Lang, string>;
  question: Record<Lang, string>;
  options: Record<Lang, [string, string, string]>;
  correctOptionIndex: 0 | 1 | 2;
  explanation: Record<Lang, string>;
}

/** Flips the active side to move in a FEN and clears en passant so the opponent's threat can be played on the board. */
export function flipFenTurn(fen: string): string {
  const parts = fen.split(" ");
  if (parts.length < 4) return fen;
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  return parts.join(" ");
}

// ============================================================================
// 1. KOTOV'S CANDIDATE MOVES (5 Stockfish-verified positions)
// ============================================================================
export const KOTOV_EXERCISES: KotovExercise[] = [
  {
    id: "kotov-f7-deflection",
    fen: "3rr1k1/pp3ppp/1bp5/4q3/4P3/1BP2Q2/PP3PPP/3RR1K1 w - - 0 1",
    color: "w",
    bestMoves: ["Bxf7+"],
    keyCandidates: ["Bxf7+", "Qxf7+", "Rxd8"],
    title: { en: "Pick the Sharpest Strike on f7", az: "f7-də Ən Kəskin Zərbəni Seç" },
    subtitle: {
      en: "Compare 2–3 forcing moves before touching a piece.",
      az: "Fiqura toxunmazdan əvvəl 2–3 məcburi namizəd gedişi müqayisə et.",
    },
    hint: {
      en: "Both Bxf7+ and Qxf7+ attack f7, and Rxd8 trades rooks — which one also attacks e8?",
      az: "Həm Bxf7+, həm Qxf7+ f7-ni vurur, Rxd8 isə topları dəyişir — hansı biri e8 topuna da zərbə vurur?",
    },
    explanation: {
      en: "Bxf7+! wins a clean exchange: after 1...Kh8 2.Bxe8 Rxe8 White is up a full exchange, whereas Qxf7+ only wins a pawn and Rxd8 lets Black consolidate.",
      az: "Bxf7+! təmiz keyfiyyət qazanır: 1...Kh8 2.Bxe8 Rxe8 sonrası Ağ keyfiyyət üstündür, halbuki Qxf7+ yalnız piyada alır, Rxd8 isə Qaranı rahatladır.",
    },
  },
  {
    id: "kotov-backrank-pin",
    fen: "3r2k1/5ppp/p7/1p1q4/8/1P2Q3/P4PPP/3R2K1 w - - 0 1",
    color: "w",
    bestMoves: ["Rxd5"],
    keyCandidates: ["Rxd5", "Qe8+", "Qd3"],
    title: { en: "Move Order Matters Most", az: "Gediş Sırası Hər Şeyi Həll Edir" },
    subtitle: {
      en: "Calculate checks AND captures — one wins the Queen, another throws the game.",
      az: "Həm şahları, həm vurmaları hesabla — biri Vəziri qazanır, digəri oyunu uduzur.",
    },
    hint: {
      en: "Look closely at Black's rook on d8: is it truly free to recapture on d5?",
      az: "Qaranın d8-dəki topuna diqqətlə bax: d5-də geri vurmağa həqiqətən sərbəstdirmi?",
    },
    explanation: {
      en: "Rxd5! wins Black's queen on the spot because 1...Rxd5 runs into 2.Qe8#! By contrast, playing Qe8+ first is a disaster (1...Rxe8).",
      az: "Rxd5! dərhal Qaranın vəzirini qazanır, çünki 1...Rxd5 gedişinə 2.Qe8# mat gəlir! Əksinə, əvvəlcə Qe8+ oynamaq kobud səhvdir (1...Rxe8).",
    },
  },
  {
    id: "kotov-greek-gift",
    fen: "r1bq1rk1/ppp2ppp/2n1p3/b2pP3/3P4/2PB1N2/PP3PPP/R1BQ1RK1 w - - 0 1",
    color: "w",
    bestMoves: ["Bxh7+"],
    keyCandidates: ["Bxh7+", "Ng5", "b4"],
    title: { en: "The Classic Greek Gift", az: "Klassik Yunan Hədiyyəsi" },
    subtitle: {
      en: "Black's kingside has no knight defender — include bold sacrifices in your candidates!",
      az: "Qaranın şah cinahında müdafiəçi at yoxdur — namizədlərə cəsarətli qurbanı da daxil et!",
    },
    hint: {
      en: "Include the bishop sacrifice on h7 alongside quieter moves like Ng5 or b4.",
      az: "Ng5 və ya b4 kimi sakit gedişlərlə yanaşı h7-yə fil qurbanını da yoxla.",
    },
    explanation: {
      en: "Bxh7+! Kxh7 Ng5+ launches an unstoppable attack with Qh5 coming next. Kotov's rule: always list forcing sacrifices first so you never overlook a knockout.",
      az: "Bxh7+! Kxh7 Ng5+ qarşısıalınmaz hücum başladır (ardınca Qh5). Kotov qaydası: məcburi qurbanları həmişə ilk namizədlərə yaz ki, nokaut zərbəsini qaçırmayasan.",
    },
  },
  {
    id: "kotov-quiet-double-threat",
    fen: "2r3k1/pp2qppp/p1n5/8/3P4/3B1Q2/PP3PPP/3R2K1 w - - 0 1",
    color: "w",
    bestMoves: ["Qh3"],
    keyCandidates: ["Qh3", "Qf5", "Bxh7+"],
    title: { en: "Quiet Move Beats Flashy Sacrifice", az: "Sakit Gediş Parlaq Qurbanı Üstələyir" },
    subtitle: {
      en: "Don't stop calculating at the first sacrifice — check quiet double-threat moves too!",
      az: "İlk qurbanı görüb dayanma — sakit ikili təhdid gedişlərini də müqayisə et!",
    },
    hint: {
      en: "Where can White's queen threaten BOTH checkmate on h7 AND the loose rook on c8 without giving up the bishop?",
      az: "Ağın vəziri fili qurban vermədən həm h7-də mat, həm də c8-dəki boş topu haradan təhdid edə bilər?",
    },
    explanation: {
      en: "Qh3! threatens both Qxh7# and Qxc8+ at once — winning a full rook without sacrificing the bishop on h7 (whereas Bxh7+ only wins the exchange and Qf5 allows ...g6).",
      az: "Qh3! eyni anda həm Qxh7#, həm də Qxc8+ təhdid edir — fili qurban vermədən bütöv top qazanır (Bxh7+ yalnız keyfiyyət verir, Qf5 isə ...g6-ya imkan yaradır).",
    },
  },
  {
    id: "kotov-black-zwischenzug",
    fen: "r4rk1/ppp2ppp/8/3q4/3n4/2PB1N2/PP3PPP/R3QRK1 b - - 0 1",
    color: "b",
    bestMoves: ["Nxf3+"],
    keyCandidates: ["Nxf3+", "Nc6", "Qxf3"],
    title: { en: "Counter-Strike Under Fire (Black)", az: "Hücum Altında Əks-Zərbə (Qara)" },
    subtitle: {
      en: "Your knight on d4 is attacked twice. Don't retreat reflexively — list your forcing candidates!",
      az: "d4-dəki atın iki dəfə hücum altındadır. Avtomatik geri çəkilmə — məcburi namizədləri yoxla!",
    },
    hint: {
      en: "White's d3 bishop is undefended. Can you give a forcing check that pulls White's pawns apart first?",
      az: "Ağın d3 fili müdafiəsizdir. Əvvəlcə məcburi şah verib d3 filini uda bilərsənmi?",
    },
    explanation: {
      en: "Nxf3+! shatters White's kingside (2.gxf3) and immediately leaves White's d3 bishop hanging to 2...Qxd3! Retreating with Nc6 throws away the winning tactic.",
      az: "Nxf3+! Ağın şah cinahını dağıdır (2.gxf3) və dərhal d3 filini 2...Qxd3 zərbəsinə açıq qoyur! Nc6 ilə geri çəkilmək qalibiyyət taktikasını əldən verir.",
    },
  },
];

// ============================================================================
// 2. PETROSIAN'S PROPHYLAXIS — "What does the opponent want?" (5 verified)
// ============================================================================
export const PROPHYLAXIS_EXERCISES: ProphylaxisExercise[] = [
  {
    id: "proph-backrank-mate",
    fen: "3r2k1/5ppp/p3p3/1p6/4Q3/1P2P3/P4PPP/6K1 w - - 0 1",
    color: "w",
    threatSan: "Rd1#",
    prophylacticMoves: ["Kf1", "h3", "h4", "g3", "Qb1", "Qc2"],
    title: { en: "Before Grabbing Pawns, Check Your King", az: "Piyada Udmazdan Əvvəl Şahını Yoxla" },
    subtitle: {
      en: "You're up a Queen for a Rook — don't blunder into Black's one deadly trick!",
      az: "Topa qarşı Vəzir üstünsən — Qaranın yeganə ölümcül tələsinə düşmə!",
    },
    threatHint: {
      en: "Look at Black's rook on the open d-file and your trapped king on g1.",
      az: "Açıq d-xəttindəki qara topa və g1-də sıxışmış şahına bax.",
    },
    defenseHint: {
      en: "Create luft (an escape square) for your king or cover the d1 square safely.",
      az: "Şahına nəfəslik (qaçış xanası) aç və ya d1 xanasını təhlükəsiz nəzarətə al.",
    },
    threatExplanation: {
      en: "Black threatens an instant Rd1# back-rank checkmate if you get greedy with Qxa6 or Qa8!",
      az: "Əgər Qxa6 və ya Qa8 ilə acgözlük etsən, Qara dərhal Rd1# koridor matı edir!",
    },
    defenseExplanation: {
      en: "Clean prophylaxis! Giving your king air (h3/g3/Kf1) or guarding d1 kills Black's only counterplay and locks in an easy win.",
      az: "Təmiz profilaktika! Şaha nəfəslik açmaq (h3/g3/Kf1) və ya d1-i qorumaq Qaranın yeganə şansını söndürür.",
    },
  },
  {
    id: "proph-stop-h2-mate",
    fen: "r4rk1/ppp2ppp/3b4/3p3q/3P2n1/2N1P3/PPP1NPPP/R2Q1RK1 w - - 0 1",
    color: "w",
    threatSan: "Qxh2#",
    altThreatSans: ["Bxh2+"],
    prophylacticMoves: ["h3"],
    title: { en: "Defuse the Kingside Battery", az: "Şah Cinahı Batareyasını Zərərsizləşdir" },
    subtitle: {
      en: "Black's Queen, Bishop, and Knight are aiming straight at your castled king.",
      az: "Qaranın Vəziri, Fili və Atı birbaşa qalaqurmuş şahını nişan alıb.",
    },
    threatHint: {
      en: "Black's Queen on h5 and Bishop on d6 line up on one critical square near your king.",
      az: "h5 vəziri və d6 fili şahının yanındakı bir kritik xananı nişan alıb.",
    },
    defenseHint: {
      en: "Push a single pawn to block the threat AND kick Black's knight at the same time!",
      az: "Təhdidi bağlayan və eyni anda Qaranın atını qovan tək bir piyada gedişi tap!",
    },
    threatExplanation: {
      en: "Black threatens immediate checkmate with Qxh2# (backed by Bd6 and Ng4)!",
      az: "Qara dərhal Qxh2# matı təhdid edir (Bd6 və Ng4 dəstəyi ilə)!",
    },
    defenseExplanation: {
      en: "h3! is textbook prophylaxis — it blocks Qxh2# completely and kicks Black's knight back, leaving White comfortably better.",
      az: "h3! dərslik profilaktikasıdır — Qxh2# matını tam bloklayır və atı geri qovaraq Ağ üçün üstün mövqe yaradır.",
    },
  },
  {
    id: "proph-stop-bc5-pin",
    fen: "r2q1rk1/p1p1bppp/1p6/8/4PP2/4QN2/PPP3PP/R4RK1 w - - 0 1",
    color: "w",
    threatSan: "Bc5",
    prophylacticMoves: ["Kh1", "Qe2", "Qc3", "Qb3", "Qd3", "Qf2", "Nd4"],
    title: { en: "Sidestep the Deadly Diagonal Pin", az: "Ölümcül Diaqonal Bağlamasından Qaç" },
    subtitle: {
      en: "Pushing f4 opened the a7–g1 diagonal toward your King and Queen.",
      az: "f4 gedişi şahın və vəzirinin yerləşdiyi a7–g1 diaqonalını açdı.",
    },
    threatHint: {
      en: "Notice that your Queen on e3 and King on g1 sit on the same dark diagonal.",
      az: "Diqqət et: e3 vəzirin və g1 şahın eyni qara diaqonalın üstündədir.",
    },
    defenseHint: {
      en: "Step off the a7–g1 diagonal with your King (classic GM Kh1!) or move your Queen safely.",
      az: "Şahınla diaqonalı tərk et (klassik QM Kh1!) və ya vəziri təhlükəsiz xanalardan birinə çək.",
    },
    threatExplanation: {
      en: "Black threatens ...Bc5! (protected by the b6 pawn), pinning your Queen to your King on g1 and winning it!",
      az: "Qara ...Bc5! (b6 piyadası ilə qorunur) gedişi ilə vəzirini g1 şahına bağlayıb qazanmağı təhdid edir!",
    },
    defenseExplanation: {
      en: "Smart prophylaxis! Moving off the diagonal (Kh1 or Qe2) completely neutralizes ...Bc5 while keeping White's strong center intact.",
      az: "Ağıllı profilaktika! Diaqonalı tərk etmək (Kh1 və ya Qe2) ...Bc5 təhdidini sıfırlayır və Ağın güclü mərkəzini qoruyur.",
    },
  },
  {
    id: "proph-stop-c2-fork",
    fen: "2r2rk1/pppqbppp/4b3/8/1n2PQ2/2N2N2/PPP2PPP/R1B1R1K1 w - - 0 1",
    color: "w",
    threatSan: "Nxc2",
    prophylacticMoves: ["Re2", "Rd1", "Qd2"],
    title: { en: "Prevent the c2 Royal Rook Fork", az: "c2 Top Çəngəlinin Qarşısını Al" },
    subtitle: {
      en: "Black's knight on b4 is eyeing a soft spot in your camp.",
      az: "b4-dəki qara at sənin düşərgəndə zəif bir nöqtəni nişan alıb.",
    },
    threatHint: {
      en: "Which pawn near your rooks can Black's knight on b4 capture with a double attack?",
      az: "b4-dəki qara at toplarının yanındakı hansı piyadanı vurub ikili hücum yarada bilər?",
    },
    defenseHint: {
      en: "Defend c2 cleanly or step your e1 rook to safety (Re2, Rd1, or Qd2).",
      az: "c2-ni səliqəli qoru və ya e1 topunu təhlükəsizliyə çıxar (Re2, Rd1 və ya Qd2).",
    },
    threatExplanation: {
      en: "Black threatens ...Nxc2!, forking both of White's rooks on a1 and e1 at the same time!",
      az: "Qara ...Nxc2! gedişi ilə eyni anda həm a1, həm də e1 toplarını çəngələ almağı təhdid edir!",
    },
    defenseExplanation: {
      en: "Well spotted! Re2, Rd1, or Qd2 neutralizes the ...Nxc2 fork cleanly and keeps your piece coordination active.",
      az: "Əla gördün! Re2, Rd1 və ya Qd2 ...Nxc2 çəngəlini təmiz şəkildə zərərsizləşdirir və fiqur harmoniyasını qoruyur.",
    },
  },
  {
    id: "proph-stop-e4-fork",
    fen: "r1bq1rk1/ppp3pp/2n2n2/3ppp2/8/2NB1N2/PPP2PPP/R1BQ1RK1 w - - 0 1",
    color: "w",
    threatSan: "e4",
    prophylacticMoves: ["Bb5", "Be2", "Ne1", "Nd2", "Nh4", "Ng5"],
    title: { en: "Anticipate the Central Pawn Fork", az: "Mərkəzi Piyada Çəngəlini Qabaqla" },
    subtitle: {
      en: "Black's pawn center is ready to surge forward and trap two of your minor pieces.",
      az: "Qaranın piyada mərkəzi irəli atılıb iki yüngül fiqurunu tələyə salmağa hazırdır.",
    },
    threatHint: {
      en: "Look at your bishop on d3 and knight on f3 — which single Black pawn push hits both?",
      az: "d3 filinə və f3 atına bax — Qaranın hansı tək piyada sürüşü ikisinə birdən hücum edir?",
    },
    defenseHint: {
      en: "Move the bishop to an active square (Bb5 or Be2) or relocate the f3 knight before ...e4 arrives!",
      az: "...e4 gəlməzdən əvvəl fili aktiv xanaya çək (Bb5 və ya Be2) ya da f3 atının yerini dəyiş!",
    },
    threatExplanation: {
      en: "Black threatens ...e4! (backed by f5), forking your d3 bishop and f3 knight at the same time!",
      az: "Qara ...e4! (f5 dəstəyi ilə) sürüşü ilə d3 filini və f3 atını eyni anda çəngələ almağı təhdid edir!",
    },
    defenseExplanation: {
      en: "Excellent prophylaxis! Bb5 (pinning Nc6) or Be2 avoids the fork altogether while maintaining pressure against Black's center.",
      az: "Mükəmməl profilaktika! Bb5 (Nc6-nı bağlayaraq) və ya Be2 çəngəldən tam yayınır və mərkəzə təzyiqi saxlayır.",
    },
  },
];

// ============================================================================
// 3. MAGNUS'S NO-ENGINE SELF-PLAY (5 rich balanced/dynamic middlegames)
// ============================================================================
export const SELFPLAY_SCENARIOS: SelfPlayScenario[] = [
  {
    id: "magnus-iqp",
    fen: "r1bq1rk1/pp2bppp/2n1pn2/8/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 1",
    orientation: "w",
    title: { en: "Isolated Queen's Pawn Tension", az: "Təcrid Olunmuş Vəzir Piyadası (IQP)" },
    theme: { en: "Piece Activity vs. Structural Target", az: "Fiqur Fəallığı vs. Struktur Hədəfi" },
    planPrompt: {
      en: "Play 4 moves for BOTH sides without an engine: White fights for piece activity & kingside attack; Black blockades d5 and seeks trades.",
      az: "Mühərriksiz HƏR İKİ tərəf üçün 4 gediş oyna: Ağ fiqur fəallığı və şah hücumu axtarır; Qara d5-i bloklayıb dəyişməyə çalışır.",
    },
  },
  {
    id: "magnus-carlsbad",
    fen: "r1bq1rk1/pp1nbppp/2p1pn2/3p2B1/3P4/2NBPN2/PPQ2PPP/R4RK1 w - - 0 1",
    orientation: "w",
    title: { en: "Carlsbad Minority Attack", az: "Karlsbad Azlıq Hücumu" },
    theme: { en: "Queenside b4–b5 vs. Kingside Counterplay", az: "Vəzir Cinahı b4–b5 vs. Şah Cinahı Əks-Oyunu" },
    planPrompt: {
      en: "Guide both armies for 4 moves each: White prepares Rab1 & b4–b5 (or e4); Black eyes ...c5, ...Ne4, or ...Re8–Nf8.",
      az: "Hər iki ordunu 4 gediş idarə et: Ağ Rab1 və b4–b5 (və ya e4) hazırlayır; Qara ...c5, ...Ne4 və ya ...Re8 planlayır.",
    },
  },
  {
    id: "magnus-dragon",
    fen: "r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/2KR1B1R w - - 0 1",
    orientation: "w",
    title: { en: "Opposite-Side Castling Race", az: "Əks Cinah Qalaqurma Yarışı" },
    theme: { en: "Sicilian Dragon Mutual Attack", az: "Siciliya Əjdahası Qarşılıqlı Hücum" },
    planPrompt: {
      en: "Every tempo counts! Play 4 moves for White (g4–h4, Kb1, Bc4) and Black (...d5, ...Rc8, ...Ne5) — then judge who came out ahead.",
      az: "Hər temp vacibdir! Ağ (g4–h4, Kb1, Bc4) və Qara (...d5, ...Rc8, ...Ne5) üçün 4 gediş oyna, sonra kimin üstün olduğunu qiymətləndir.",
    },
  },
  {
    id: "magnus-catalan",
    fen: "r1bq1rk1/pp1nbppp/2p1pn2/3p4/2PP4/2N2NP1/PP2PPBP/R1BQ1RK1 b - - 0 1",
    orientation: "b",
    title: { en: "Catalan Strategic Battle", az: "Katalon Strateji Mübarizəsi" },
    theme: { en: "Long Diagonal Pressure vs. Solid Center", az: "Uzun Diaqonal Təzyiqi vs. Möhkəm Mərkəz" },
    planPrompt: {
      en: "Play 4 moves for both sides starting with Black: decide whether to hold the center (...b6, ...Bb7) or release tension (...dxc4), then assess!",
      az: "Qaradan başlayaraq hər iki tərəf üçün 4 gediş oyna: mərkəzi saxla (...b6, ...Bb7) yoxsa gərginliyi aç (...dxc4), sonra mövqeyi qiymətləndir!",
    },
  },
  {
    id: "magnus-endgame-squeeze",
    fen: "2r3k1/pp3ppp/2n1p3/3p4/3P4/2P1PN2/PP3PPP/2R3K1 w - - 0 1",
    orientation: "w",
    title: { en: "Carlsen Endgame Squeeze", az: "Karlsen Sonluq Sıxışdırması" },
    theme: { en: "King Activation & Minor-Piece Outposts", az: "Şah Aktivləşməsi və Fiqur Dayanaqları" },
    planPrompt: {
      en: "No tactics in sight — pure GM technique! Activate kings, contest the c-file, and improve your knight over 4 moves per side.",
      az: "Görünən taktika yoxdur — xalis QM texnikası! 4 gediş ərzində şahları aktivləşdir, c-xətti uğrunda mübarizə apar və atı yaxşılaşdır.",
    },
  },
];

// ============================================================================
// 4. INVISIBLE MISTAKES — Structure & Poisoned Pieces (5 verified scenarios)
// ============================================================================
export const INVISIBLE_MISTAKES: InvisibleMistakeExercise[] = [
  {
    id: "inv-poisoned-b2",
    fen: "r1b1kbnr/pp3ppp/1qn1p3/3p4/3P1B2/2N1PN2/PP2BPPP/R2QK2R b KQkq - 0 1",
    color: "b",
    trapSan: "Qxb2",
    refutationSan: "Nb5",
    goodMoves: ["Nf6", "Bb4", "Bd7", "a6", "Be7", "Bd6"],
    title: { en: "The Poisoned b2 Pawn", az: "Zəhərli b2 Piyadası" },
    prompt: {
      en: "White left the b2 pawn undefended. Should Black snatch it with ...Qxb2, or develop calmly?",
      az: "Ağ b2 piyadasını müdafiəsiz buraxıb. Qara ...Qxb2 ilə onu udmalıdır, yoxsa sakit inkişaf etməlidir?",
    },
    trapWarning: {
      en: "Poisoned bait! After 1...Qxb2?? 2.Nb5!, White threatens both Nc7+ (forking King & Rook) and Rb1/a3 trapping your Queen!",
      az: "Zəhərli yem! 1...Qxb2?? 2.Nb5! gedişindən sonra Ağ həm Nc7+ (Şah-Top çəngəli), həm də vəziri tələyə salan Rb1/a3 təhdid edir!",
    },
    question: {
      en: "Why does grabbing the 'free' b2 pawn backfire so badly here?",
      az: "Burada 'havayı' b2 piyadasını udmaq niyə bu qədər ağır nəticə verir?",
    },
    options: {
      en: [
        "Nb5! threatens Nc7+ and traps Black's queen far from her uncastled king",
        "White immediately wins Black's queen with Bxb2",
        "It allows an instant back-rank checkmate on e8",
      ],
      az: [
        "Nb5! həm Nc7+ təhdid edir, həm də qalaqurmamış şahdan uzaqlaşan vəziri tələyə salır",
        "Ağ dərhal Bxb2 ilə vəziri vurur",
        "Bu gediş e8-də dərhal koridor matına yol açır",
      ],
    },
    correctOptionIndex: 0,
    explanation: {
      en: "Never send your Queen pawn-hunting while your King is still uncastled and your pieces sleep on the back rank. Quiet development (Nf6, Bb4, or a6) keeps Black completely healthy.",
      az: "Şahın hələ qalaqurmamış və fiqurların yatarkən vəziri piyada ovuna göndərmə. Sakit inkişaf (Nf6, Bb4 və ya a6) Qaranı tam təhlükəsiz saxlayır.",
    },
  },
  {
    id: "inv-fischer-trapped-bishop",
    fen: "6k1/pp3ppp/2pbp3/8/3P4/2P1P3/PP1N1PPP/5K2 b - - 0 1",
    color: "b",
    trapSan: "Bxh2",
    refutationSan: "g3",
    goodMoves: ["Kf8", "f5", "e5", "c5", "b6", "f6", "g6", "Bc7", "Be7", "a6"],
    title: { en: "Fischer's Famous Poisoned h2 Pawn", az: "Fişerin Məşhur Zəhərli h2 Piyadası" },
    prompt: {
      en: "Inspired by Spassky–Fischer (1972): White's h2 pawn looks completely free for ...Bxh2. Is it safe?",
      az: "Spasski–Fişer (1972) oyunundan ilhamlanıb: Ağın h2 piyadası ...Bxh2 üçün havayı görünür. Təhlükəsizdirmi?",
    },
    trapWarning: {
      en: "Trap sprung! After 1...Bxh2?? 2.g3!, your bishop is entombed on h2 — White plays Kg2 next and wins your entire bishop!",
      az: "Tələ işə düşdü! 1...Bxh2?? 2.g3! gedişindən sonra filin h2-də tam kilidlənir — Ağ növbəti gedişdə Kg2 oynayıb bütün filini qazanır!",
    },
    question: {
      en: "What happens immediately after Black grabs ...Bxh2?",
      az: "Qara ...Bxh2 oynadıqdan dərhal sonra nə baş verir?",
    },
    options: {
      en: [
        "White traps the bishop permanently with g3! followed by Kg2",
        "White promotes the a2 pawn to a queen",
        "Black wins easily because of the extra passed h-pawn",
      ],
      az: [
        "Ağ g3! və ardınca Kg2 gedişi ilə fili həmişəlik tələyə salıb udur",
        "Ağ a2 piyadasını vəzirə çıxarır",
        "Qara əlavə keçid h-piyadası ilə asanlıqla qalib gəlir",
      ],
    },
    correctOptionIndex: 0,
    explanation: {
      en: "Always check your piece's escape squares BEFORE grabbing a rim pawn! After g3, both g3 (guarded by f2) and g1 (guarded by Kf1) are sealed, trapping the bishop completely.",
      az: "Kənar piyadanı udmazdan ƏVVƏL fiqurunun geri dönüş xanalarını yoxla! g3-dən sonra həm g3 (f2 qoruyur), həm də g1 (Kf1 qoruyur) bağlıdır və fil tam tələyə düşür.",
    },
  },
  {
    id: "inv-shattered-castle",
    fen: "r1bq1rk1/ppp2pp1/2np1n1p/2b1p3/2B1P2B/2NP1N2/PPP2PPP/R2Q1RK1 b - - 0 1",
    color: "b",
    trapSan: "g5",
    refutationSan: "Nxg5",
    goodMoves: ["Be6", "Bg4", "Na5", "a6", "Re8", "a5", "Nd4", "Kh8"],
    title: { en: "Breaking the Pin at Fatal Cost", az: "Bağlamanı Ölümcül Bədəllə Qırmaq" },
    prompt: {
      en: "White's h4 bishop is annoying your f6 knight. Should Black shove ...g5 to break the pin right now?",
      az: "Ağın h4 fili f6 atını sıxır. Qara bağlamanı qırmaq üçün dərhal ...g5 sürməlidirmi?",
    },
    trapWarning: {
      en: "King shelter destroyed! After 1...g5?? 2.Nxg5! hxg5 3.Bxg5, White shreds your castled king with a devastating pin & attack!",
      az: "Şah qalxanı dağıldı! 1...g5?? 2.Nxg5! hxg5 3.Bxg5 gedişindən sonra Ağ şah cinahını darmadağın edir!",
    },
    question: {
      en: "Why is pushing ...g5 in front of your castled king an invisible strategic blunder?",
      az: "Qalaqurmuş şahın önündə ...g5 sürmək niyə görünməz strateji səhvdir?",
    },
    options: {
      en: [
        "It tears open your king's pawn shield and invites the crushing sacrifice Nxg5!",
        "It blocks Black's own light-squared bishop on c8",
        "It loses the c5 bishop immediately to Na4",
      ],
      az: [
        "Şahın piyada qalxanını cırır və dağıdıcı Nxg5! qurbanına yol açır",
        "Qaranın c8-dəki ağxanalı filinin yolunu kəsir",
        "Na4 gedişi ilə dərhal c5 filini itirir",
      ],
    },
    correctOptionIndex: 0,
    explanation: {
      en: "Before pushing pawns in front of your castled king, verify that the opponent cannot sacrifice a piece to rip the king wide open. Calm moves like Be6, Bg4, or a6 keep Black totally solid.",
      az: "Qalaqurmuş şahın önündə piyada sürməzdən əvvəl rəqibin qurban verib şahı aça bilmədiyindən əmin ol. Be6, Bg4 və ya a6 kimi sakit gedişlər Qaranı tam möhkəm saxlayır.",
    },
  },
  {
    id: "inv-bad-fianchetto-trade",
    fen: "r1bq1rk1/pp2npbp/2np2p1/8/3NP3/2N1B3/PPPQ1PPP/R3KB1R b KQ - 0 1",
    color: "b",
    trapSan: "Bxd4",
    refutationSan: "Bxd4",
    goodMoves: ["d5", "Be6", "Re8", "a6", "Nxd4", "Qa5", "Bd7"],
    title: { en: "The Fatal 'Equal' Trade", az: "Ölümcül 'Bərabər' Dəyişmə" },
    prompt: {
      en: "Trading your g7 bishop for White's d4 knight (...Bxd4) looks like an equal 3-for-3 swap. Should you take?",
      az: "g7 filini Ağın d4 atı ilə dəyişmək (...Bxd4) bərabər 3-ə 3 dəyişmə görünür. Dəyişməyə dəyərmi?",
    },
    trapWarning: {
      en: "Invisible positional collapse! After 1...Bxd4?? 2.Bxd4, White controls every dark square around your King — Qh6 and Bf6/mate threats are looming!",
      az: "Görünməz mövqe çöküşü! 1...Bxd4?? 2.Bxd4 gedişindən sonra Ağ şahının ətrafındakı bütün qara xanaları ələ keçirir — Qh6 və mat təhdidləri yaranır!",
    },
    question: {
      en: "Material is still equal after ...Bxd4 Bxd4 — so what did Black really lose?",
      az: "...Bxd4 Bxd4 gedişindən sonra material bərabər qalır — bəs Qara əslində nəyi itirdi?",
    },
    options: {
      en: [
        "The sole defender of the weakened dark squares (f6, g7, h6) around Black's king",
        "The right to castle queenside later in the game",
        "Control of the a-file for Black's rook",
      ],
      az: [
        "Qara şahın ətrafındakı zəifləmiş qara xanaların (f6, g7, h6) yeganə müdafiəçisini",
        "Oyunun davamında uzun qalaqurma hüququnu",
        "Qara top üçün a-xəttinə nəzarəti",
      ],
    },
    correctOptionIndex: 0,
    explanation: {
      en: "Once you play ...g6, your fianchettoed g7 bishop is your king's bodyguard. Trading it for a knight leaves permanent dark-square holes forever! Play ...d5, ...Nxd4, or ...Be6 instead.",
      az: "...g6 oynadıqdan sonra g7 fili şahının mühafizəçisidir. Onu atla dəyişmək qara xanalarda sağalmaz deşiklər açır! Bunun əvəzinə ...d5, ...Nxd4 və ya ...Be6 oyna.",
    },
  },
  {
    id: "inv-petroff-poisoned-e4",
    fen: "rnbqkb1r/pppp1ppp/5n2/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 1",
    color: "b",
    trapSan: "Nxe4",
    refutationSan: "Qe2",
    goodMoves: ["d6"],
    title: { en: "The Petroff Poisoned e4 Pawn", az: "Petrovun Zəhərli e4 Piyadası" },
    prompt: {
      en: "White just took your e5 pawn. Should you copy White immediately with ...Nxe4, or kick White's knight first?",
      az: "Ağ indicə e5 piyadanı vurdu. Dərhal ...Nxe4 ilə eynisini təkrarlamalısan, yoxsa əvvəlcə atı qovmalısan?",
    },
    trapWarning: {
      en: "Classic Petroff trap! After 1...Nxe4?? 2.Qe2!, your knight is pinned to your uncastled king (2...Nf6?? 3.Nc6+ wins your Queen; 2...Qe7 3.Qxe4 loses material)!",
      az: "Klassik Petrov tələsi! 1...Nxe4?? 2.Qe2! gedişindən sonra atın şaha bağlanır (2...Nf6?? 3.Nc6+ vəzirini udur; 2...Qe7 3.Qxe4 material itirir)!",
    },
    question: {
      en: "Why must Black play ...d6 BEFORE recapturing on e4?",
      az: "Qara e4-ü geri vurmazdan ƏVVƏL niyə ...d6 oynamalıdır?",
    },
    options: {
      en: [
        "Because ...Nxe4 runs into Qe2!, pinning the knight on the open e-file against Black's uncastled king",
        "Because ...Nxe4 allows an immediate Bishop fork on b5",
        "Because ...d6 immediately wins White's knight on e5",
      ],
      az: [
        "Çünki ...Nxe4 açıq e-xəttində Qe2! bağlamasına düşür və şah hələ mərkəzdədir",
        "Çünki ...Nxe4 dərhal b5-də fil çəngəlinə imkan verir",
        "Çünki ...d6 dərhal e5-dəki ağ atı qazanır",
      ],
    },
    correctOptionIndex: 0,
    explanation: {
      en: "Open center files + an uncastled king = danger! Playing 3...d6! kicks White's knight off e5 FIRST, so 4.Nf3 Nxe4 is completely safe and equal.",
      az: "Açıq mərkəz xətləri + qalaqurmamış şah = təhlükə! 3...d6! əvvəlcə ağ atı e5-dən qovur, sonra 4.Nf3 Nxe4 tam təhlükəsiz və bərabər olur.",
    },
  },
];
