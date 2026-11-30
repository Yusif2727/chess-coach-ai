import { Chess } from "chess.js";
import type { Color, Lang } from "./types";

export type OpeningCategory = "white_attacks" | "black_defenses" | "legends_traps";

export interface CatalogOpening {
  id: string;
  category: OpeningCategory;
  color: Color;
  tag: Record<Lang, string>;
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  idea: Record<Lang, string>;
  /** Full SAN move sequence */
  moves: string[];
  /** Optional concise 1-sentence notes keyed by 1-based ply index (e.g. 1 = White's 1st move) */
  stepNotes: Record<number, Record<Lang, string>>;
}

export const OPENINGS_CATALOG: CatalogOpening[] = [
  // ==================== WHITE ATTACKS (4) ====================
  {
    id: "white-italian",
    category: "white_attacks",
    color: "w",
    tag: { en: "Classic Attack", az: "Klassik Hücum" },
    title: { en: "Italian Game", az: "İtalyan Partiyası" },
    subtitle: { en: "Rapid development & central d4 strike", az: "Sürətli inkişaf və d4 mərkəz zərbəsi" },
    idea: {
      en: "Control the center immediately, aim the bishop at f7, and prepare c3 + d4 to blast open the e-file against Black's king.",
      az: "Mərkəzi dərhal ələ al, fili f7-yə yönəlt və c3 + d4 ilə mərkəzi yararaq qara şaha hücum hazırla.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4", "cxd4"],
    stepNotes: {
      1: { en: "Claim the center and open lines for your bishop and queen.", az: "Mərkəzi tut və fil ilə vəzirin yolunu aç." },
      3: { en: "Develop with tempo by attacking Black's e5 pawn.", az: "Qaranın e5 piyadasına hücum edərək templə inkişaf et." },
      5: { en: "Aim straight at Black's weakest square: f7.", az: "Fili Qaranın ən zəif xanası olan f7-yə yönəlt." },
      7: { en: "Prepare the strong d4 central push supported by a pawn.", az: "Piyada dəstəyi ilə güclü d4 mərkəz zərbəsini hazırla." },
      9: { en: "Strike the center while Black's king is still uncastled!", az: "Qara şah hələ qalaqurma etməmiş mərkəzi yar!" },
      11: { en: "Build a commanding two-pawn center attacking Black's bishop.", az: "Filə hücum edən möhtəşəm iki piyadalı mərkəz qur." },
    },
  },
  {
    id: "white-london",
    category: "white_attacks",
    color: "w",
    tag: { en: "Rock Solid", az: "Möhkəm Sistem" },
    title: { en: "London System", az: "London Sistemi" },
    subtitle: { en: "Reliable pyramid setup & kingside attack", az: "Etibarlı piramida və şah cinahı hücumu" },
    idea: {
      en: "Develop the dark-squared bishop outside the pawn chain before locking in a rock-solid d4–e3–c3 pyramid that works against almost anything.",
      az: "Tündxanalı fili piyada zəncirindən çölə çıxar, sonra demək olar hər cavaba qarşı işləyən möhkəm d4–e3–c3 piramidası qur.",
    },
    moves: ["d4", "d5", "Bf4", "Nf6", "e3", "e6", "Nf3", "c5", "c3", "Nc6", "Nbd2"],
    stepNotes: {
      1: { en: "Stake out central space with the queen's pawn.", az: "Vəzir piyadası ilə mərkəzdə ərazi tut." },
      3: { en: "Bring out the dark-squared bishop BEFORE playing e3.", az: "e3 oynamazdan əvvəl tündxanalı fili oyuna çıxar." },
      5: { en: "Solidify d4 and open the diagonal for the light-squared bishop.", az: "d4-ü möhkəmlət və ağxanalı filin yolunu aç." },
      7: { en: "Guard the key e5 outpost and prepare kingside castling.", az: "Mühüm e5 xanasını nəzarətdə saxla və qalaqurmaya hazırlaş." },
      9: { en: "Complete the signature London triangle defending d4.", az: "d4-ü qoruyan klassik London üçbucağını tamamla." },
      11: { en: "Reinforce e4/e5 control without blocking the c3 pawn.", az: "c3 piyadasını kəsmədən e4/e5 nəzarətini gücləndir." },
    },
  },
  {
    id: "white-queens-gambit",
    category: "white_attacks",
    color: "w",
    tag: { en: "Grandmaster", az: "Qrossmeyster" },
    title: { en: "Queen's Gambit", az: "Vəzir Qambiti" },
    subtitle: { en: "Fight for central dominance from move 2", az: "2-ci gedişdən mərkəz üstünlüyü uğrunda mübarizə" },
    idea: {
      en: "Offer the c4 wing pawn to deflect Black's d5 center pawn, seizing long-term space and active piece diagonals.",
      az: "c4 cinah piyadasını təklif edərək Qaranın d5 mərkəz piyadasını yayındır və uzunmüddətli aktivlik qazan.",
    },
    moves: ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Be7", "e3", "O-O", "Nf3"],
    stepNotes: {
      1: { en: "Take central territory immediately.", az: "Dərhal mərkəzdə ərazi götür." },
      3: { en: "Challenge Black's d5 pawn with the Queen's Gambit!", az: "Vəzir Qambiti ilə Qaranın d5 piyadasına zərbə vur!" },
      5: { en: "Increase pressure on d5 while preparing e4.", az: "d5-ə təzyiqi artır və e4-ü hazırla." },
      7: { en: "Pin the f6 knight to weaken Black's hold on d5.", az: "d5 nəzarətini zəiflətmək üçün f6 atını bağla." },
      9: { en: "Defend c4 and clear the way for your kingside bishop.", az: "c4-ü qoru və şah cinahı filinin yolunu aç." },
      11: { en: "Complete harmonious development toward e5 and castling.", az: "e5 nəzarəti və qalaqurma ilə harmonik inkişafı tamamla." },
    },
  },
  {
    id: "white-scotch",
    category: "white_attacks",
    color: "w",
    tag: { en: "Sharp Center", az: "Kəskin Mərkəz" },
    title: { en: "Scotch Game", az: "Şotland Partiyası" },
    subtitle: { en: "Kasparov's early d4 break for space", az: "Kasparovun erkən d4 mərkəz yarıb-keçməsi" },
    idea: {
      en: "Crack open the center on move 3 to avoid slow maneuvering, trade on c6, and squeeze Black with e5.",
      az: "Ləng manevrlərdən qaçaraq 3-cü gedişdə mərkəzi aç, c6-da dəyiş və e5 ilə rəqibi sıxışdır.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Nf6", "Nxc6", "bxc6", "e5"],
    stepNotes: {
      1: { en: "Occupy the center and unleash both diagonal pieces.", az: "Mərkəzi tut və fiqurların yolunu aç." },
      3: { en: "Attack e5 immediately.", az: "Dərhal e5 piyadasına hücum et." },
      5: { en: "Break open the center on move 3 — the Scotch Game!", az: "Artıq 3-cü gedişdə mərkəzi aç — Şotland Partiyası!" },
      7: { en: "Recapture centrally with an active knight.", az: "Aktiv atla mərkəz piyadasını geri al." },
      9: { en: "Double Black's c-pawns before pushing e5.", az: "e5 sürməzdən əvvəl Qaranın c-piyadalarını qoşalaşdır." },
      11: { en: "Grab a lasting space edge and kick the f6 knight!", az: "Davamlı məkan üstünlüyü al və f6 atını qov!" },
    },
  },

  // ==================== BLACK DEFENSES (4) ====================
  {
    id: "black-sicilian",
    category: "black_defenses",
    color: "b",
    tag: { en: "Counterattack", az: "Əks-hücum" },
    title: { en: "Sicilian Najdorf", az: "Siciliya Najdorf" },
    subtitle: { en: "Asymmetrical fight for the win as Black", az: "Qara ilə qələbə uğrunda kəskin mübarizə" },
    idea: {
      en: "Trade your c-pawn for White's central d-pawn to gain a 2-to-1 center majority, then stop Bb5/Nb5 with a6 before striking back with ...e5.",
      az: "c-piyadasını Ağın mərkəzi d-piyadasına dəyişib mərkəz üstünlüyü qazan, a6 ilə b5-i bağlayıb ...e5 ilə əks-hücuma keç.",
    },
    moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6", "Be3", "e5"],
    stepNotes: {
      2: { en: "Fight for d4 asymmetrically — refusing a dull mirror game.", az: "d4 uğrunda asimmetrik mübarizə apar — darıxdırıcı simmetriyadan qaç." },
      4: { en: "Control e5 and prepare to bring out the c8 bishop.", az: "e5-ə nəzarət et və c8 filinin yolunu aç." },
      6: { en: "Swap your flank pawn for White's central d-pawn.", az: "Cinah piyadasını Ağın mərkəzi d-piyadasına dəyiş." },
      8: { en: "Develop with tempo by hitting White's e4 pawn.", az: "Ağın e4 piyadasına hücum edərək inkişaf et." },
      10: { en: "The Najdorf trademark! Stops Bb5/Nb5 and prepares ...e5 or ...b5.", az: "Najdorfun imzası! Bb5/Nb5-i kəsir və ...e5 / ...b5 hazırlayır." },
      12: { en: "Seize central space and drive White's knight off d4.", az: "Mərkəzdə ərazi götür və Ağ atı d4-dən qov." },
    },
  },
  {
    id: "black-french",
    category: "black_defenses",
    color: "b",
    tag: { en: "Pawn Chain Strike", az: "Zəncir Zərbəsi" },
    title: { en: "French Defense", az: "Fransız Müdafiəsi" },
    subtitle: { en: "Counterattack White's d4 base with ...c5", az: "...c5 ilə Ağın d4 bazasına əks-zərbə" },
    idea: {
      en: "Invite White to overextend with e5, then systematically tear down the d4 base of White's pawn chain using ...c5, ...Nc6, and ...Qb6.",
      az: "Ağı e5 ilə irəli çək, sonra ...c5, ...Nc6 və ...Qb6 ilə Ağın piyada zəncirinin d4 bazasını dağıt.",
    },
    moves: ["e4", "e6", "d4", "d5", "e5", "c5", "c3", "Nc6", "Nf3", "Qb6"],
    stepNotes: {
      2: { en: "Prepare a rock-solid ...d5 challenge to White's center.", az: "Ağın mərkəzinə qarşı möhkəm ...d5 zərbəsini hazırla." },
      4: { en: "Counterattack e4 immediately.", az: "Dərhal e4 piyadasına əks-hücum et." },
      6: { en: "Strike the base of White's pawn chain on d4 right away!", az: "Ağın piyada zəncirinin d4 bazasına dərhal zərbə endir!" },
      8: { en: "Pile another attacker onto d4.", az: "d4 xanasındakı təzyiqi daha da artır." },
      10: { en: "Attack both d4 and b2 simultaneously — classic French pressure!", az: "Eyni anda həm d4-ə, həm b2-yə təzyiq göstər — klassik Fransız oyunu!" },
    },
  },
  {
    id: "black-caro-kann",
    category: "black_defenses",
    color: "b",
    tag: { en: "Bulletproof", az: "Keçilməz Struktur" },
    title: { en: "Caro-Kann Defense", az: "Karo-Kann Müdafiəsi" },
    subtitle: { en: "Free your light-squared bishop & crush endgames", az: "Ağxanalı fili azad et və sonluqlarda üstün ol" },
    idea: {
      en: "Support ...d5 with c6 instead of e6 so your c8 bishop escapes cleanly to f5, leaving Black with an ultra-solid structure and zero weaknesses.",
      az: "...d5-i e6 yerinə c6 ilə dəstəklə ki, c8 fili sərbəst şəkildə f5-ə çıxsın və strukturun tam möhkəm qalsın.",
    },
    moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5", "Ng3", "Bg6", "h4", "h6"],
    stepNotes: {
      2: { en: "Support ...d5 while keeping the c8 bishop's diagonal open.", az: "c8 filinin yolunu bağlamadan ...d5-i dəstəklə." },
      4: { en: "Challenge White's e4 pawn head-on.", az: "Ağın e4 piyadasına birbaşa müqavimət göstər." },
      6: { en: "Open the center cleanly to activate your pieces.", az: "Fiqurları aktivləşdirmək üçün mərkəzi aç." },
      8: { en: "Develop the c8 bishop actively with tempo on the e4 knight!", az: "e4 atına hücum edərək c8 filini aktiv oyuna çıxar!" },
      10: { en: "Tuck the bishop on the safe g6–b1 diagonal.", az: "Fili təhlükəsiz g6–b1 diaqonalına çək." },
      12: { en: "Create an escape square on h7 before White traps your bishop with h5.", az: "Ağ h5 ilə filini tutmazdan əvvəl h7 qaçış xanası aç." },
    },
  },
  {
    id: "black-kid",
    category: "black_defenses",
    color: "b",
    tag: { en: "Dynamic", az: "Dinamik Hücum" },
    title: { en: "King's Indian Defense", az: "Şah Hind Müdafiəsi" },
    subtitle: { en: "Fianchetto the g7 dragon & strike the center", az: "g7 filini aktivləşdir və mərkəzə zərbə vur" },
    idea: {
      en: "Let White build a big center, castle swiftly behind a fianchettoed g7 bishop, then blow up the position with ...e5 and a kingside ...f5 attack.",
      az: "Ağa böyük mərkəz qurmağa icazə ver, g7 fili ilə tez qalaqurma et, sonra ...e5 və ...f5 ilə partlayıcı hücuma başla.",
    },
    moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6", "Nf3", "O-O", "Be2", "e5"],
    stepNotes: {
      2: { en: "Stop e4 immediately and stay flexible.", az: "e4-ün qarşısını al və çevik qal." },
      4: { en: "Prepare the powerhouse g7 fianchetto bishop.", az: "Güclü g7 fiançetto filini hazırla." },
      6: { en: "Activate the dragon bishop eyeing the long diagonal.", az: "Uzun diaqonala nəzarət edən güclü fili yerləşdir." },
      8: { en: "Prevent e5 and support your own ...e5 break.", az: "Ağın e5-ini kəs və öz ...e5 yarıb-keçməni hazırla." },
      10: { en: "Tuck the king away safely before launching the counterattack.", az: "Əks-hücuma başlamazdan əvvəl şahı təhlükəsiz yerə çək." },
      12: { en: "Strike White's center with ...e5 — the King's Indian springs to life!", az: "...e5 ilə mərkəzə zərbə endir — Şah Hind canlanır!" },
    },
  },

  // ==================== LEGENDS & TRAPS (5) ====================
  {
    id: "legend-fischer-sozin",
    category: "legends_traps",
    color: "w",
    tag: { en: "Bobby Fischer", az: "Bobbi Fişer" },
    title: { en: "Fischer's 6.Bc4 Sozin", az: "Fişerin 6.Bc4 Sozin Hücumu" },
    subtitle: { en: "Relentless e6/f7 kingside mating attack", az: "e6 və f7-yə qarşı fasiləsiz mat hücumu" },
    idea: {
      en: "Bobby Fischer aimed Bc4–Bb3 straight at Black's e6 and f7 squares, swinging Qf3–Qg3 to turn fast development into a direct kingside storm.",
      az: "Bobbi Fişer Bc4–Bb3 filini birbaşa e6 və f7-yə tuşlayıb Qf3–Qg3 ilə sürətli inkişafı mat fırtınasına çevirirdi.",
    },
    moves: ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6", "Bc4", "e6", "Bb3", "b5", "O-O"],
    stepNotes: {
      11: { en: "Fischer's signature 6.Bc4! Zeroing straight in on e6 and f7.", az: "Fişerin imzası 6.Bc4! Birbaşa e6 və f7 xanalarını nişan alır." },
      13: { en: "Step back preemptively to stay deadly on the a2–g8 diagonal.", az: "a2–g8 diaqonalında təhlükəli qalmaq üçün qabaqlayıcı geri çəkil." },
      15: { en: "Castle swiftly to bring the f1 rook into the f4–f5 storm.", az: "f4–f5 hücumuna f1 topunu qoşmaq üçün tez qalaqurma et." },
    },
  },
  {
    id: "legend-tal-kid",
    category: "legends_traps",
    color: "b",
    tag: { en: "Mikhail Tal", az: "Mixail Tal" },
    title: { en: "Tal's Mar del Plata Attack", az: "Talın Mar del Plata Hücumu" },
    subtitle: { en: "Fearless ...f5 kingside pawn storm", az: "Qorxmaz ...f5 şah cinahı piyada fırtınası" },
    idea: {
      en: "Mikhail Tal locked the center with ...e5, rerouted ...Ne7 and ...Nd7, then launched ...f5–f4 to rip open White's king with fearless sacrifices.",
      az: "Mixail Tal mərkəzi ...e5 ilə bağlayıb atları yenidən qruplaşdırır və ...f5–f4 fırtınası ilə qorxmaz qurbanlara gedir.",
    },
    moves: ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6", "Nf3", "O-O", "Be2", "e5", "O-O", "Nc6", "d5", "Ne7", "Ne1", "Nd7", "Be3", "f5"],
    stepNotes: {
      12: { en: "Lock the central tension to prepare the wing attack.", az: "Cinah hücumunu hazırlamaq üçün mərkəzdə gərginlik yarat." },
      16: { en: "Swing the knight toward the kingside while clearing the c-file.", az: "Atı şah cinahına yönəlt." },
      18: { en: "Unblock the f-pawn — the hallmark King's Indian maneuver!", az: "f-piyadasının yolunu aç — Şah Hindin ən klassik manevri!" },
      20: { en: "Unleash ...f5! Tal's kingside pawn storm officially begins.", az: "...f5-i başlat! Talın şah cinahı fırtınası rəsmi olaraq başlayır." },
    },
  },
  {
    id: "legend-morphy-opera",
    category: "legends_traps",
    color: "w",
    tag: { en: "Paul Morphy", az: "Pol Morfi" },
    title: { en: "Morphy's Opera Game", az: "Morfinin Opera Partiyası" },
    subtitle: { en: "Tempo, knight sacrifice & crushing d-file pin", az: "Temp, at qurbanı və dağıdıcı d-xətti bağlaması" },
    idea: {
      en: "Morphy showed why rapid development beats pawn grabbing — sacrificing the knight on b5 and castling long to pin Black's army to its king.",
      az: "Morfi sürətli inkişafın acgöz piyada toplamaqdan üstün olduğunu göstərdi — b5 qurbanı və uzun qalaqurma ilə oyunu əzdi.",
    },
    moves: ["e4", "e5", "Nf3", "d6", "d4", "Bg4", "dxe5", "Bxf3", "Qxf3", "dxe5", "Bc4", "Nf6", "Qb3", "Qe7", "Nc3", "c6", "Bg5", "b5", "Nxb5", "cxb5", "Bxb5+", "Nbd7", "O-O-O"],
    stepNotes: {
      11: { en: "Threaten Qxf7# immediately while developing fast.", az: "Sürətli inkişafla dərhal Qxf7# matı təhdid et." },
      13: { en: "Double-attack f7 and b7 at once!", az: "Eyni anda həm f7-yə, həm b7-yə zərbə vur!" },
      19: { en: "Morphy's famous sacrifice! Rip open lines against the stuck king.", az: "Morfinin məşhur qurbanı! Mərkəzdə qalan şaha qarşı bütün xətləri aç." },
      23: { en: "Castle long with tempo — bringing the rook straight into the killing pin!", az: "Templə uzun qalaqurma — topu birbaşa ölümcül bağlamaya qoş!" },
    },
  },
  {
    id: "trap-fried-liver",
    category: "legends_traps",
    color: "w",
    tag: { en: "Lethal Trap", az: "Ölümcül Tələ" },
    title: { en: "Fried Liver Attack", az: "Fried Liver Hücumu" },
    subtitle: { en: "Punish 5...Nxd5 with a devastating Nxf7 sac", az: "5...Nxd5 səhvini dağıdıcı Nxf7 qurbanı ilə cəzalandır" },
    idea: {
      en: "After 4.Ng5 d5 5.exd5 Nxd5?, smash f7 with 6.Nxf7! dragging Black's king into the middle of the board under a double-attacking Qf3+.",
      az: "4.Ng5 d5 5.exd5 Nxd5? gedişindən sonra 6.Nxf7! ilə f7-ni dağıt və Qf3+ ikili zərbəsi ilə qara şahı mərkəzə çək.",
    },
    moves: ["e4", "e5", "Nf3", "Nc6", "Bc4", "Nf6", "Ng5", "d5", "exd5", "Nxd5", "Nxf7", "Kxf7", "Qf3+"],
    stepNotes: {
      5: { en: "Aim the Italian bishop right at f7.", az: "İtalyan filini birbaşa f7-yə tuşla." },
      7: { en: "Double up on f7 immediately — testing whether Black knows the refutation!", az: "Dərhal f7-yə ikinci hücumu qoş — rəqibin biliklərini yoxla!" },
      9: { en: "Capture d5 and reopen the bishop's beam onto f7.", az: "d5-i vur və filin f7-yə yolunu yenidən aç." },
      11: { en: "BOOM! Sacrifice the knight on f7 to rip the king out into the open!", az: "BUM! Şahı açıq sahəyə çıxarmaq üçün atı f7-də qurban ver!" },
      13: { en: "Fork the exposed king and pinned d5 knight with Qf3+!", az: "Qf3+ ilə açıq şahı və bağlanmış d5 atını eyni anda hədəfə al!" },
    },
  },
  {
    id: "trap-stafford",
    category: "legends_traps",
    color: "b",
    tag: { en: "Blitz Trap", az: "Blits Tələsi" },
    title: { en: "Stafford Gambit Trap", az: "Stafford Qambiti Tələsi" },
    subtitle: { en: "The viral queen-sacrifice checkmate trap!", az: "Məşhur vəzir qurbanı ilə mat tələsi!" },
    idea: {
      en: "Gambit a pawn on move 3 for lightning-fast piece play — if White greedily pins your knight with 6.Bg5, unleash 6...Nxe4! sacrificing the queen for a stunning mate.",
      az: "3-cü gedişdə piyada qurban verib sürətli inkişaf al — Ağ acgözlüklə 6.Bg5 oynasa, 6...Nxe4! vəzir qurbanı ilə möhtəşəm mat qur.",
    },
    moves: ["e4", "e5", "Nf3", "Nf6", "Nxe5", "Nc6", "Nxc6", "dxc6", "d3", "Bc5", "Bg5", "Nxe4", "Bxd8", "Bxf2+", "Ke2", "Bg4#"],
    stepNotes: {
      4: { en: "Invite Nxe5 to set up the razor-sharp Stafford Gambit.", az: "Kəskin Stafford Qambitini qurmaq üçün Nxe5-ə dəvət et." },
      6: { en: "Offer the pawn with ...Nc6 to accelerate all your pieces.", az: "Bütün fiqurları sürətlə açmaq üçün ...Nc6 ilə piyada qurban ver." },
      8: { en: "Capture toward the center to free both your queen and c8 bishop!", az: "Vəzirin və c8 filinin yolunu açmaq üçün d-piyadası ilə vur!" },
      10: { en: "Aim straight at f2 — setting up the deadly trap.", az: "Birbaşa f2-ni nişan al — ölümcül tələni qur." },
      12: { en: "SPRING THE TRAP! Ignore the pin and take e4 — daring White to grab your queen!", az: "TƏLƏNİ İŞƏ SAL! Bağlamanı sayma və e4-ü vur — vəziri təklif et!" },
      14: { en: "Force White's king to e2 with a crushing bishop check.", az: "Ağ şahı e2-yə məcbur edən güclü fil şahı ver." },
      16: { en: "Bg4# — CHECKMATE in 8 moves!", az: "Bg4# — cəmi 8 gedişdə MAT!" },
    },
  },
];

export interface OpeningPositions {
  fens: string[];
  lastMoves: ({ from: string; to: string } | null)[];
  ucis: string[];
}

const posCache = new Map<string, OpeningPositions>();

export function buildOpeningPositions(opening: CatalogOpening): OpeningPositions {
  const hit = posCache.get(opening.id);
  if (hit) return hit;

  const c = new Chess();
  const fens: string[] = [c.fen()];
  const lastMoves: ({ from: string; to: string } | null)[] = [null];
  const ucis: string[] = [];

  for (const san of opening.moves) {
    try {
      const m = c.move(san);
      fens.push(c.fen());
      lastMoves.push({ from: m.from, to: m.to });
      ucis.push(m.from + m.to + (m.promotion ?? ""));
    } catch {
      break;
    }
  }

  const out = { fens, lastMoves, ucis };
  posCache.set(opening.id, out);
  return out;
}
