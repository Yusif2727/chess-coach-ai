import type { Color, Lang } from "./types";

export type TacticsCategory = "mate" | "forks_pins" | "sacrifices" | "endgame";

export interface TacticsPuzzle {
  id: string;
  category: TacticsCategory;
  difficulty: 1 | 2 | 3; // 1 = Easy, 2 = Medium, 3 = Sharp
  fen: string;
  color: Color;
  /** Forced solution sequence in SAN: length 1 (1-move) or 3 ([player1, oppReply, player2]) */
  line: string[];
  title: Record<Lang, string>;
  idea: Record<Lang, string>;
}

export const TACTICS_PACK: TacticsPuzzle[] = [
  // ==================== MATE IN 1–2 (10) ====================
  {
    id: "tp-m1-backrank",
    category: "mate",
    difficulty: 1,
    fen: "6k1/5ppp/8/8/8/8/1r3PPP/4R1K1 w - - 0 1",
    color: "w",
    line: ["Re8#"],
    title: { en: "Back-Rank Mate", az: "Koridor Matı" },
    idea: {
      en: "Black's own pawns trap the king on the 8th rank, allowing an instant rook checkmate.",
      az: "Qaranın öz piyadaları şahı 8-ci üfüqdə sıxışdırıb və top dərhal mat edir.",
    },
  },
  {
    id: "tp-m1-queen-kiss",
    category: "mate",
    difficulty: 1,
    fen: "5rk1/5ppp/1q6/8/8/2B3Q1/5PPP/5RK1 w - - 0 1",
    color: "w",
    line: ["Qxg7#"],
    title: { en: "Battery Checkmate", az: "Batareya Matı" },
    idea: {
      en: "The c3 bishop backs up the queen on g7 for an unstoppable checkmate right in front of the king.",
      az: "c3 fili vəziri g7 xanasında qoruyur və şahın qarşısında qarşısıalınmaz mat alınır.",
    },
  },
  {
    id: "tp-m1-arabian",
    category: "mate",
    difficulty: 1,
    fen: "7k/6pp/5N2/8/8/5b2/1r4P1/6KR w - - 0 1",
    color: "w",
    line: ["Rxh7#"],
    title: { en: "Arabian Mate", az: "Ərəb Matı" },
    idea: {
      en: "The knight on f6 seals g8 while protecting the rook's lethal strike on h7.",
      az: "f6-dakı at həm g8 qaçış xanasını bağlayır, həm də topun h7 zərbəsini qoruyur.",
    },
  },
  {
    id: "tp-m1-smothered",
    category: "mate",
    difficulty: 1,
    fen: "6rk/6pp/7N/8/8/2q5/5PPP/4R1K1 w - - 0 1",
    color: "w",
    line: ["Nf7#"],
    title: { en: "Smothered Mate", az: "Boğma Matı" },
    idea: {
      en: "Black's king is completely boxed in by its own rook and pawns — the knight delivers checkmate alone.",
      az: "Qara şah öz topu və piyadaları arasında tam sıxılıb — at təkbaşına mat elan edir.",
    },
  },
  {
    id: "tp-m1-black-corridor",
    category: "mate",
    difficulty: 1,
    fen: "3r2k1/R4ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
    color: "b",
    line: ["Rd1#"],
    title: { en: "Back-Rank Finish", az: "Birinci Üfüq Matı" },
    idea: {
      en: "White forgot to open an escape square for the king — drop the rook to d1 for checkmate.",
      az: "Ağ şah üçün qaçış pəncərəsi açmayıb — top d1-ə düşərək dərhal mat edir.",
    },
  },
  {
    id: "tp-m2-deflect-backrank",
    category: "mate",
    difficulty: 2,
    fen: "2r3k1/5ppp/8/q7/8/8/4QPPP/4R1K1 w - - 0 1",
    color: "w",
    line: ["Qe8+", "Rxe8", "Rxe8#"],
    title: { en: "Queen Decoy Mate", az: "Vəzir Fədakarlığı ilə Mat" },
    idea: {
      en: "Sacrifice the queen on e8 to deflect Black's lone back-rank defender, then finish with Rxe8#.",
      az: "Arxa üfüqün yeganə müdafiəçisini yayındırmaq üçün vəziri e8-də qurban ver, ardınca Rxe8# ilə mat et.",
    },
  },
  {
    id: "tp-m2-philidor",
    category: "mate",
    difficulty: 2,
    fen: "5r1k/6pp/7N/8/8/1Q6/r5PP/6K1 w - - 0 1",
    color: "w",
    line: ["Qg8+", "Rxg8", "Nf7#"],
    title: { en: "Philidor's Legacy", az: "Filidor İrsi (Boğma Matı)" },
    idea: {
      en: "Qg8+ forces Rxg8 (since Nh6 guards g8), entombing the king for the classic Nf7# smothered mate.",
      az: "Qg8+ rəqibi Rxg8 oynamağa məcbur edir (Nh6 g8-i qoruyur) və klassik Nf7# boğma matı açılır.",
    },
  },
  {
    id: "tp-m2-anastasia",
    category: "mate",
    difficulty: 2,
    fen: "5r1k/4Nppp/8/7Q/8/4R3/1q4PP/7K w - - 0 1",
    color: "w",
    line: ["Qxh7+", "Kxh7", "Rh3#"],
    title: { en: "Anastasia's Mate", az: "Anastasiya Matı" },
    idea: {
      en: "Sacrifice the queen on h7 to drag the king onto the h-file while Ne7 seals the g-file.",
      az: "Şahı h-xəttinə çəkmək üçün vəziri h7-də qurban ver — Ne7 isə g-xəttini tam bağlayır.",
    },
  },
  {
    id: "tp-m2-black-overload",
    category: "mate",
    difficulty: 2,
    fen: "4r1k1/5ppp/8/8/8/4q3/5PPP/3QR1K1 b - - 0 1",
    color: "b",
    line: ["Qxe1+", "Qxe1", "Rxe1#"],
    title: { en: "Overloaded Queen", az: "Həddən Artıq Yüklənmiş Vəzir" },
    idea: {
      en: "White's queen is the sole defender of e1 — sacrifice on e1 with check so the rook delivers mate.",
      az: "Ağ vəzir e1-in yeganə müdafiəçisidir — e1-də qurban verib topla matı tamamla.",
    },
  },
  {
    id: "tp-m2-boden",
    category: "mate",
    difficulty: 3,
    fen: "2kr3r/pp1n1ppp/2p5/8/5B2/2Q5/PPP2PPP/2KR1B2 w - - 0 1",
    color: "w",
    line: ["Qxc6+", "bxc6", "Ba6#"],
    title: { en: "Boden's Mate", az: "Boden Matı" },
    idea: {
      en: "Qxc6+ rips open the a6–c8 diagonal so the two bishops crisscross for a textbook checkmate.",
      az: "Qxc6+ a6–c8 diaqonalını açır və iki fil çarpaz hücumla klassik mat yaradır.",
    },
  },

  // ==================== FORKS & PINS (8) ====================
  {
    id: "tp-fp-royal-knight",
    category: "forks_pins",
    difficulty: 1,
    fen: "4k3/pp3ppp/5n2/1N1q4/8/8/PPP2PPP/3Q2K1 w - - 0 1",
    color: "w",
    line: ["Nc7+"],
    title: { en: "Royal Knight Fork", az: "Kral Çəngəli" },
    idea: {
      en: "Nc7+ forks Black's king on e8 and queen on d5 simultaneously, winning the queen outright.",
      az: "Nc7+ eyni anda e8 şahına və d5 vəzirinə hücum edərək vəziri qazanır.",
    },
  },
  {
    id: "tp-fp-queen-double",
    category: "forks_pins",
    difficulty: 1,
    fen: "4k3/ppp2ppp/3q4/n7/8/5N2/PPP2PPP/3Q2K1 w - - 0 1",
    color: "w",
    line: ["Qe1+"],
    title: { en: "Queen Double Attack", az: "Vəzirin İkili Zərbəsi" },
    idea: {
      en: "Qe1+ gives check while attacking the undefended knight on a5 — winning a full piece.",
      az: "Qe1+ şah verərək eyni anda a5-dəki müdafiəsiz ata hücum edir və təmiz fiqur qazanır.",
    },
  },
  {
    id: "tp-fp-pawn-fork",
    category: "forks_pins",
    difficulty: 1,
    fen: "r2q1rk1/ppp1bppp/2n1b3/4p3/3PP3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 1",
    color: "w",
    line: ["d5"],
    title: { en: "Central Pawn Fork", az: "Mərkəzi Piyada Çəngəli" },
    idea: {
      en: "Pushing d5 attacks both the c6 knight and e6 bishop at once — Black can only save one.",
      az: "d5 irəliləməsi eyni anda həm c6 atına, həm e6 filinə hücum edir — Qara yalnız birini xilas edə bilər.",
    },
  },
  {
    id: "tp-fp-rook-pin",
    category: "forks_pins",
    difficulty: 2,
    fen: "r3k3/ppp2ppp/4q3/8/8/8/PPP2PPP/3Q1RK1 w - - 0 1",
    color: "w",
    line: ["Re1"],
    title: { en: "Absolute E-File Pin", az: "Mütləq e-Xətti Bağlaması" },
    idea: {
      en: "Re1 pins the black queen directly to the king on e8 — Black loses the queen for the rook.",
      az: "Re1 qara vəziri e8 şahına bağlayır — Qara vəzirini top qarşılığında itirməkdən qaça bilmir.",
    },
  },
  {
    id: "tp-fp-bishop-pin",
    category: "forks_pins",
    difficulty: 2,
    fen: "2b1r1k1/7p/6p1/3q4/8/6Q1/P4PPP/3B1RK1 w - - 0 1",
    color: "w",
    line: ["Bb3"],
    title: { en: "Diagonal Queen Pin", az: "Diaqonal Vəzir Bağlaması" },
    idea: {
      en: "Bb3 (protected by the a2 pawn) pins Black's queen straight to the g8 king, winning decisive material.",
      az: "a2 piyadasının qoruduğu Bb3 gedişi qara vəziri g8 şahına bağlayıb həlledici üstünlük qazanır.",
    },
  },
  {
    id: "tp-fp-black-knight-fork",
    category: "forks_pins",
    difficulty: 2,
    fen: "6k1/2q2ppp/8/4n3/8/6P1/3Q1P1P/2B3K1 b - - 0 1",
    color: "b",
    line: ["Nf3+"],
    title: { en: "Black Royal Fork", az: "Qaranın Kral Çəngəli" },
    idea: {
      en: "Because White pushed g3, f3 is weak — Nf3+ forks the king and queen cleanly.",
      az: "Ağ g3 oynadığı üçün f3 xanası zəifləyib — Nf3+ şah və vəziri eyni anda çəngələ alır.",
    },
  },
  {
    id: "tp-fp-discovered-attack",
    category: "forks_pins",
    difficulty: 3,
    fen: "2b1rrk1/ppp2ppp/3q4/3B4/8/1Q6/PPP2PPP/3R1RK1 w - - 0 1",
    color: "w",
    line: ["Bxf7+"],
    title: { en: "Discovered Check Wins Queen", az: "Kəşf Hücumu Vəziri Qazanır" },
    idea: {
      en: "Bxf7+ gives check with the bishop while uncovering the d1 rook directly onto Black's queen on d6.",
      az: "Bxf7+ fillə şah verərkən eyni anda d1 topunun d6-dakı qara vəzirə yolunu açır.",
    },
  },
  {
    id: "tp-fp-black-pin",
    category: "forks_pins",
    difficulty: 2,
    fen: "4rbk1/2q2ppp/1p6/8/3Q4/2N5/4P1PP/5RK1 b - - 0 1",
    color: "b",
    line: ["Bc5"],
    title: { en: "Diagonal Queen Pin", az: "Diaqonal Vəzir Bağlaması" },
    idea: {
      en: "Bc5 (supported by the b6 pawn) pins White's queen to the king on g1, winning the queen for a bishop.",
      az: "b6 piyadasının qoruduğu Bc5 gedişi ağ vəziri g1 şahına bağlayaraq vəziri qazanır.",
    },
  },

  // ==================== SACRIFICES (8) ====================
  {
    id: "tp-sac-opera",
    category: "sacrifices",
    difficulty: 2,
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1",
    color: "w",
    line: ["Qb8+", "Nxb8", "Rd8#"],
    title: { en: "Morphy's Opera Sacrifice", az: "Morfinin Opera Qurbanı" },
    idea: {
      en: "The immortal Qb8+! lures Black's knight off d7 so Rd8# delivers checkmate supported by Bg5.",
      az: "Ölməz Qb8+! qurbanı atı d7-dən uzaqlaşdırır və Bg5-in dəstəyi ilə Rd8# matı baş tutur.",
    },
  },
  {
    id: "tp-sac-h7-rook",
    category: "sacrifices",
    difficulty: 2,
    fen: "5r1k/6pp/2qp4/5P2/2B1R3/7Q/6PP/6K1 w - - 0 1",
    color: "w",
    line: ["Qxh7+", "Kxh7", "Rh4#"],
    title: { en: "Queen Sac on h7", az: "h7-də Vəzir Qurbanı" },
    idea: {
      en: "Qxh7+ drags the king into the corner trap where Bc4, f5, and Rh4# seal every escape square.",
      az: "Qxh7+ şahı tələyə çəkir — Bc4, f5 piyadası və Rh4# bütün qaçış yollarını bağlayır.",
    },
  },
  {
    id: "tp-sac-black-anastasia",
    category: "sacrifices",
    difficulty: 2,
    fen: "6k1/5ppp/4r3/8/7q/8/4nPPP/Q3R2K b - - 0 1",
    color: "b",
    line: ["Qxh2+", "Kxh2", "Rh6#"],
    title: { en: "Black's h2 Sacrifice", az: "Qaranın h2 Qurbanı" },
    idea: {
      en: "Qxh2+ sacrifices the queen to pull White's king onto the h-file so Rh6# delivers Anastasia's mate.",
      az: "Qxh2+ vəziri qurban verərək ağ şahı h-xəttinə çəkir və Rh6# Anastasiya matını tamamlayır.",
    },
  },
  {
    id: "tp-sac-f8-decoy",
    category: "sacrifices",
    difficulty: 2,
    fen: "5rk1/5ppp/8/6B1/8/Q7/2q2PPP/3R2K1 w - - 0 1",
    color: "w",
    line: ["Qxf8+", "Kxf8", "Rd8#"],
    title: { en: "Queen Sac on f8", az: "f8-də Vəzir Qurbanı" },
    idea: {
      en: "Qxf8+ lures Black's king onto the back rank where Bg5 seals e7 and Rd8# finishes immediately.",
      az: "Qxf8+ qara şahı arxa üfüqə çəkir — Bg5 e7-ni bağlayır və Rd8# dərhal mat edir.",
    },
  },
  {
    id: "tp-sac-clearance-nf6",
    category: "sacrifices",
    difficulty: 2,
    fen: "r4rk1/ppq1bppp/2p5/7Q/4N3/3B4/PPP2PPP/R4RK1 w - - 0 1",
    color: "w",
    line: ["Nf6+", "gxf6", "Qxh7#"],
    title: { en: "Clearance Knight Sac", az: "Diaqonal Açan At Qurbanı" },
    idea: {
      en: "Nf6+! clears the b1–h7 diagonal with check — no matter how Black responds, Qxh7# is unstoppable.",
      az: "Nf6+! şahla b1–h7 diaqonalını açır — Qara nə oynasa da Qxh7# matının qarşısı alınmır.",
    },
  },
  {
    id: "tp-sac-rook-h7-mate",
    category: "sacrifices",
    difficulty: 2,
    fen: "5r1k/6pp/2qp4/5P2/2B4R/8/6PP/3Q2K1 w - - 0 1",
    color: "w",
    line: ["Rxh7+", "Kxh7", "Qh5#"],
    title: { en: "Rook Sac on h7", az: "h7-də Top Qurbanı" },
    idea: {
      en: "Rxh7+! forces Kxh7, letting the queen swing to h5 for checkmate while Bc4 and f5 cut off every escape.",
      az: "Rxh7+! şahı Kxh7 oynamağa məcbur edir, ardınca Qh5# Bc4 və f5 dəstəyi ilə matı tamamlayır.",
    },
  },
  {
    id: "tp-sac-f7-attraction",
    category: "sacrifices",
    difficulty: 2,
    fen: "r1bqkb1r/ppp1nppp/1n6/4p3/2B1P3/2N2N2/PPP2PPP/R1BQ1RK1 w kq - 0 1",
    color: "w",
    line: ["Bxf7+"],
    title: { en: "f7 Attraction Wins Queen", az: "f7 Qurbanı Vəziri Qazanır" },
    idea: {
      en: "Black's king is the sole defender of d8 — Bxf7+! deflects the king so Qxd8 wins Black's queen.",
      az: "Qara şah d8 vəzirinin yeganə qoruyucusudur — Bxf7+! şahı yayındırıb Qxd8 ilə vəziri qazanır.",
    },
  },
  {
    id: "tp-sac-rook-f8-mate",
    category: "sacrifices",
    difficulty: 2,
    fen: "5rk1/r5pp/4P3/6B1/2q5/8/3Q2PP/5RK1 w - - 0 1",
    color: "w",
    line: ["Rxf8+", "Kxf8", "Qd8#"],
    title: { en: "Rook Sac on f8", az: "f8-də Top Qurbanı" },
    idea: {
      en: "Rxf8+ drags the king onto the 8th rank while Bg5 and e6 seal e7 and f7 — letting Qd8# mate instantly.",
      az: "Rxf8+ şahı 8-ci üfüqə çəkir, Bg5 və e6 isə e7/f7-ni bağlayır — Qd8# dərhal mat edir.",
    },
  },

  // ==================== ENDGAME TRICKS (8) ====================
  {
    id: "tp-end-breakthrough",
    category: "endgame",
    difficulty: 2,
    fen: "8/ppp5/8/PPP5/8/4k3/8/4K3 w - - 0 1",
    color: "w",
    line: ["b6"],
    title: { en: "3-vs-3 Pawn Breakthrough", az: "3-ə 3 Piyada Yarıb-Keçməsi" },
    idea: {
      en: "b6! sacrifices a pawn to blow open a lane — whichever way Black takes, White promotes first.",
      az: "b6! piyada qurbanı ilə yolu yarır — Qara hansı tərəfdən alsa da, əks piyada vəzirə çıxır.",
    },
  },
  {
    id: "tp-end-rook-skewer",
    category: "endgame",
    difficulty: 1,
    fen: "r4k2/8/8/4K3/8/8/8/7R w - - 0 1",
    color: "w",
    line: ["Rh8+"],
    title: { en: "8th-Rank Rook Skewer", az: "8-ci Üfüq Top Şişi" },
    idea: {
      en: "Rh8+ checks the king and skewers Black's undefended rook on a8 right behind it.",
      az: "Rh8+ şah verərək onun arxasındakı a8 topunu şişə keçirib qazanır.",
    },
  },
  {
    id: "tp-end-black-rook-skewer",
    category: "endgame",
    difficulty: 1,
    fen: "7r/8/4k3/8/8/8/8/R4K2 b - - 0 1",
    color: "b",
    line: ["Rh1+"],
    title: { en: "1st-Rank Rook Skewer", az: "1-ci Üfüq Top Şişi" },
    idea: {
      en: "Drop the rook to h1 with check to force the king aside and scoop up White's rook on a1.",
      az: "Topu h1-ə şahla salaraq şahı kənara çək və a1-dəki ağ topu pulsuz götür.",
    },
  },
  {
    id: "tp-end-queen-skewer",
    category: "endgame",
    difficulty: 2,
    fen: "8/7Q/5k2/8/8/3K4/8/q7 w - - 0 1",
    color: "w",
    line: ["Qh8+"],
    title: { en: "Long-Diagonal Queen Skewer", az: "Uzun Diaqonal Vəzir Şişi" },
    idea: {
      en: "Qh8+ checks on the long a1–h8 diagonal, winning Black's queen on a1 on the very next move.",
      az: "Qh8+ uzun a1–h8 diaqonalında şah verir və növbəti gedişdə a1-dəki qara vəziri qazanır.",
    },
  },
  {
    id: "tp-end-knight-fork",
    category: "endgame",
    difficulty: 1,
    fen: "5k2/6pp/8/2r1N3/8/8/6PP/6K1 w - - 0 1",
    color: "w",
    line: ["Nd7+"],
    title: { en: "Endgame Knight Fork", az: "Sonluqda At Çəngəli" },
    idea: {
      en: "Nd7+ forks Black's king on f8 and rook on c5 cleanly, turning an endgame deficit into a win.",
      az: "Nd7+ f8 şahı ilə c5 topunu çəngələ alaraq oyunu dərhal qələbəyə çevirir.",
    },
  },
  {
    id: "tp-end-bishop-skewer",
    category: "endgame",
    difficulty: 2,
    fen: "8/5k2/8/8/2r5/8/4PK2/7B w - - 0 1",
    color: "w",
    line: ["Bd5+"],
    title: { en: "Endgame Bishop Fork", az: "Sonluqda Fil Çəngəli" },
    idea: {
      en: "Bd5+ checks Black's king on f7 while attacking the c4 rook simultaneously — winning the rook.",
      az: "Bd5+ f7-dəki qara şaha şah verərək eyni anda c4-dəki topa hücum edib topu qazanır.",
    },
  },
  {
    id: "tp-end-rook-pin-promote",
    category: "endgame",
    difficulty: 2,
    fen: "1r4k1/1P3ppp/8/8/8/2p4P/5PP1/R5K1 w - - 0 1",
    color: "w",
    line: ["Ra8"],
    title: { en: "Pin to Force Promotion", az: "Vəzirə Çıxış üçün Bağlama" },
    idea: {
      en: "Ra8 pins the blockading rook on b8 to the king — if Black trades, White promotes with check.",
      az: "Ra8 b8-dəki topu şaha bağlayır — top dəyişilsə də piyada vəzirə çıxır.",
    },
  },
  {
    id: "tp-end-black-breakthrough",
    category: "endgame",
    difficulty: 3,
    fen: "4k3/8/8/4K3/5ppp/8/5PPP/8 b - - 0 1",
    color: "b",
    line: ["g3"],
    title: { en: "Black Pawn Breakthrough", az: "Qaranın Piyada Yarıb-Keçməsi" },
    idea: {
      en: "g3! sacrifices the center pawn to shatter White's pawn wall — either recapture lets a passed pawn queen.",
      az: "g3! piyada qurbanı ağ piyada divarını dağıdır — istənilən alışdan sonra sərbəst piyada vəzirə çıxır.",
    },
  },
];
