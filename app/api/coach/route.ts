import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import type { CoachMomentOutput, CoachRequest, CoachResponse, Lang } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const PHASE_NAMES: Record<Lang, Record<string, string>> = {
  en: { opening: "opening", middlegame: "middlegame", endgame: "endgame" },
  az: { opening: "debüt", middlegame: "oyun ortası", endgame: "sonluq" },
};

function pawns(cp: number) {
  return (cp / 100).toFixed(1);
}

function getEloTierPrompt(lang: Lang, elo = 1200): string {
  if (lang === "en") {
    if (elo < 1000) {
      return `STUDENT LEVEL: ${elo} Elo (< 1000 — Beginner).
- Keep explanations ULTRA-SIMPLE and concrete: hanging/undefended pieces, 1-move direct threats, and king safety.
- Never use advanced positional jargon (prophylaxis, pawn structure complex, outposts).`;
    }
    if (elo <= 1500) {
      return `STUDENT LEVEL: ${elo} Elo (1000–1500 — Club level).
- Core focus: clock discipline (rushed moves), 2-move tactical motifs (forks, pins, discovered attacks), and practical development/prophylaxis.`;
    }
    return `STUDENT LEVEL: ${elo} Elo (1500+ — Advanced).
- Use rigorous Soviet chess school precision: pawn structure, prophylaxis (anticipating opponent plans), incomplete 3–4 move calculation, and long-term strategy.`;
  }

  if (elo < 1000) {
    return `ŞAGİRDİN SƏVİYYƏSİ: ${elo} Elo (< 1000 — Başlanğıc).
- İzahları HƏDDƏN ARTIQ SADƏ və konkret saxla: yalnız müdafiəsiz (asılı) qalan fiqurlar, 1 gedişlik birbaşa təhdidlər və şahın təhlükəsizliyi.
- Dərin strateji terminlərdən (profilaktika, piyada strukturu, zəif xana kompleksi) qətiyyən istifadə etmə.`;
  }
  if (elo <= 1500) {
    return `ŞAGİRDİN SƏVİYYƏSİ: ${elo} Elo (1000–1500 — Orta klub səviyyəsi).
- Əsas fokus: saat intizamı (tələsik gedişlər), 2 gedişlik taktiki zərbələr (çəngəl, bağlama, kəşf hücumu) və sadə inkişaf/profilaktika.`;
  }
  return `ŞAGİRDİN SƏVİYYƏSİ: ${elo} Elo (1500+ — İrəli səviyyə).
- Tam Sovet şahmat məktəbi ciddiyyəti ilə təhlil et: piyada strukturu, profilaktika (rəqibin planını qabaqlamaq), yarımçıq qalmış 3-4 gedişlik hesablamalar və uzunmüddətli strateji planlar.`;
}

function fallback(req: CoachRequest, note: string): CoachResponse {
  const lang: Lang = req.lang === "az" ? "az" : "en";
  const elo = req.playerElo ?? 1200;

  if (lang === "en") {
    const moments: CoachMomentOutput[] = req.moments.map((m) => {
      const isGoodMove = m.evalDrop <= 25;
      const isFastGood = isGoodMove && m.timeSpentSec != null && m.timeSpentSec < 2.5;
      const isThoughtfulGood = isGoodMove && m.timeSpentSec != null && m.timeSpentSec >= 12;
      const isOverthinking = m.timeSpentSec != null && m.timeSpentSec > 60;

      if (isGoodMove) {
        const whyBad = isFastGood
          ? `${m.playedMove} is a strong move, but you played it in just ${m.timeSpentSec!.toFixed(1)}s.`
          : `${m.playedMove} is an accurate move for this position.`;
        const whyBest =
          elo < 1000
            ? `${m.playedMove} keeps your pieces protected and denies your opponent easy threats.`
            : `${m.playedMove} maintains piece coordination and central control in the ${PHASE_NAMES.en[m.phase] ?? "game"}.`;
        const behavior = isFastGood
          ? `Strong move, yet you spent only ${m.timeSpentSec!.toFixed(1)}s — did you truly calculate the opponent's reply, or get lucky?`
          : isOverthinking
            ? `Accurate choice, but spending ${Math.round(m.timeSpentSec!)}s risks time trouble later — guard your clock.`
            : isThoughtfulGood
              ? "You took your time and calculated accurately. Great discipline in a key position."
              : "Solid practical decision.";
        return { id: m.id, whyBad, whyBest, behavior };
      }

      const severe = m.evalDrop >= 300;
      const whyBad =
        elo < 1000
          ? severe
            ? `${m.playedMove} is a blunder (-${pawns(m.evalDrop)} pawns): it left a piece undefended or missed a direct tactical threat.`
            : `${m.playedMove} gave your opponent an easy tactical target (-${pawns(m.evalDrop)} pawns).`
          : severe
            ? `${m.playedMove} severely damaged your position (-${pawns(m.evalDrop)} pawns) by overlooking a forcing tactical reply.`
            : `${m.playedMove} surrendered the initiative (-${pawns(m.evalDrop)} pawns) and loosened your piece coordination.`;

      const whyBest =
        elo < 1000
          ? `${m.bestMove} was much safer — it keeps your pieces guarded and your king out of trouble.`
          : `${m.bestMove} was stronger, preserving activity and prophylaxis for the ${PHASE_NAMES.en[m.phase] ?? "position"}.`;

      let behavior = "";
      if (m.rushed && m.timeSpentSec != null) {
        behavior = `You spent only ${m.timeSpentSec.toFixed(1)}s${
          m.clockRemainingSec != null ? ` with ${Math.round(m.clockRemainingSec)}s left on your clock` : ""
        }. Slow down and check checks, captures, and threats before moving.`;
      } else if (isOverthinking) {
        behavior = `You spent ${Math.round(m.timeSpentSec!)}s and still missed the best line. Compare 2 clear candidate moves instead of drifting in long lines.`;
      } else {
        behavior = "Before moving, identify what square or piece your opponent's last move targeted.";
      }
      return { id: m.id, whyBad, whyBest, behavior };
    });

    const rushedCount = req.moments.filter((m) => m.rushed).length;
    const mainLesson =
      rushedCount > 0
        ? `Key lesson: You committed ${rushedCount} critical error${rushedCount === 1 ? "" : "s"} in under 3 seconds. When you have clock time, pause to spot your opponent's threat before moving.`
        : req.moments.length
          ? elo < 1000
            ? "Key lesson: Before touching a piece, do a 1-second blunder check for any undefended piece."
            : "Key lesson: The biggest swings came from skipping your opponent's forcing replies (checks, captures, attacks)."
          : "Clean game! Keep playing with the same clock discipline and focus.";

    return {
      source: "fallback",
      summary: req.moments.length
        ? `Analyzed ${req.moments.length} key moments from your game.`
        : "No critical mistakes found. Great game!",
      mainLesson,
      moments,
      note,
    };
  }

  // Azerbaijani fallback
  const moments: CoachMomentOutput[] = req.moments.map((m) => {
    const isGoodMove = m.evalDrop <= 25;
    const isFastGood = isGoodMove && m.timeSpentSec != null && m.timeSpentSec < 2.5;
    const isThoughtfulGood = isGoodMove && m.timeSpentSec != null && m.timeSpentSec >= 12;
    const isOverthinking = m.timeSpentSec != null && m.timeSpentSec > 60;

    if (isGoodMove) {
      const whyBad = isFastGood
        ? `${m.playedMove} güclü gedişdir, amma cəmi ${m.timeSpentSec!.toFixed(1)} saniyəyə oynadın.`
        : `${m.playedMove} mövqeyə uyğun dəqiq gedişdir.`;
      const whyBest =
        elo < 1000
          ? `${m.playedMove} fiqurlarını qoruyur və rəqibə asan hücum şansı vermir.`
          : `${m.playedMove} ${PHASE_NAMES.az[m.phase] ?? "bu mərhələ"} üçün fiqur koordinasiyasını və mərkəz nəzarətini saxlayır.`;
      const behavior = isFastGood
        ? `Gediş güclüdür, amma ${m.timeSpentSec!.toFixed(1)} saniyəyə oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu?`
        : isOverthinking
          ? `Gediş düzgündür, lakin ${Math.round(m.timeSpentSec!)} saniyə sərf etdin — rutin mövqelərdə saat intizamını qoru.`
          : isThoughtfulGood
            ? "Vaxt ayırdın, dəqiq hesabladın. Belə kritik məqamlarda təmkinli olmaq düzgün vərdişdir."
            : "Yaxşı qərar qəbul etdin.";
      return { id: m.id, whyBad, whyBest, behavior };
    }

    const severe = m.evalDrop >= 300;
    const whyBad =
      elo < 1000
        ? severe
          ? `${m.playedMove} kobud səhvdir (-${pawns(m.evalDrop)} piyada): fiqurun müdafiəsiz qaldı və ya rəqibin birbaşa zərbəsini görmədin.`
          : `${m.playedMove} rəqibə asan təhdid yaratmaq imkanı verdi (-${pawns(m.evalDrop)} piyada).`
        : severe
          ? `${m.playedMove} mövqeyini kəskin pisləşdirdi (-${pawns(m.evalDrop)} piyada). Taktiki zərbəni və rəqibin məcburi cavabını nəzərdən qaçırdın.`
          : `${m.playedMove} təşəbbüsü rəqibə verdi (-${pawns(m.evalDrop)} piyada) və fiqur koordinasiyasını zəiflətdi.`;

    const whyBest =
      elo < 1000
        ? `${m.bestMove} oynamaqla həm öz fiqurunu qoruyur, həm də şahını təhlükədən uzaq tuturdun.`
        : `${m.bestMove} daha güclü idi: ${PHASE_NAMES.az[m.phase] ?? "bu mərhələ"} üçün vacib olan fəallığı və profilaktik müdafiəni təmin edir.`;

    let behavior = "";
    if (m.rushed && m.timeSpentSec != null) {
      behavior = `Cəmi ${m.timeSpentSec.toFixed(1)} saniyə düşündün${
        m.clockRemainingSec != null ? ` (saatda ${Math.round(m.clockRemainingSec)}s var idi)` : ""
      }. Tələsmə: hər gedişdən əvvəl rəqibin şah, alış və hücumlarını yoxla.`;
    } else if (isOverthinking) {
      behavior = `Bu gedişə ${Math.round(m.timeSpentSec!)} saniyə sərf etdin, amma yenə də səhv seçdin. Uzun düşünəndə variantlarda azmamaq üçün 2 əsas namizəd gediş seç və saat intizamını unutma.`;
    } else {
      behavior = "Gediş etməzdən əvvəl rəqibin son gedişinin hansı xananı hədəflədiyini yoxla.";
    }
    return { id: m.id, whyBad, whyBest, behavior };
  });

  const rushedCount = req.moments.filter((m) => m.rushed).length;
  const mainLesson =
    rushedCount > 0
      ? `Oyunun əsas dərsi: ${rushedCount} kritik səhvi 3 saniyədən az düşünərək etdin. Saatında vaxt varkən tələsmə — əvvəlcə rəqibin təhdidini tap, sonra oyna.`
      : req.moments.length
        ? elo < 1000
          ? "Oyunun əsas dərsi: əlini fiqura vurmazdan əvvəl hansı fiqurunun müdafiəsiz qaldığını 1 dəfə yoxla."
          : "Oyunun əsas dərsi: ən böyük itkilər rəqibin məcburi cavablarını (şah, alış, hücum) hesablamamaqdan qaynaqlandı."
        : "Təmiz oyun! Eyni saat intizamı və diqqətlə oynamağa davam et.";

  return {
    source: "fallback",
    summary: req.moments.length
      ? `Bu oyunda ${req.moments.length} əsas məqam təhlil edildi.`
      : "Kritik səhv tapılmadı. Əla oyun!",
    mainLesson,
    moments,
    note,
  };
}

const schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: "1-2 sentence overall game assessment in the requested language" },
    mainLesson: { type: Type.STRING, description: "One practical takeaway lesson from the game in the requested language" },
    moments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          whyBad: { type: Type.STRING, description: "Evaluation of played move (why it failed, or brief note if good)" },
          whyBest: { type: Type.STRING, description: "Why the best move works and its tactical/strategic idea" },
          behavior: { type: Type.STRING, description: "Sharp coach feedback on clock usage, rushed play, or luck skepticism" },
        },
        required: ["id", "whyBad", "whyBest", "behavior"],
        propertyOrdering: ["id", "whyBad", "whyBest", "behavior"],
      },
    },
  },
  required: ["summary", "mainLesson", "moments"],
  propertyOrdering: ["summary", "moments", "mainLesson"],
};

function buildSystemInstruction(lang: Lang, elo = 1200): string {
  if (lang === "en") {
    return `You are an experienced, demanding, practical chess coach (Soviet school clarity, warm and direct). Respond ONLY in natural, crisp ENGLISH.

${getEloTierPrompt("en", elo)}

TIME & LUCK SKEPTICISM RULES (DO NOT BLINDLY PRAISE):
1. Fast Good Move (timeSpentSec < 2.5s and evalDrop <= 25 in a non-book position): Do NOT blindly praise! Question skeptically whether they truly calculated the reply or got lucky (e.g., "Strong move, yet played in 1.4s — did you actually calculate the reply, or was it luck?").
2. Thoughtful Good Move (timeSpentSec >= 12s and evalDrop <= 25): Show rare, earned respect ("You invested time and calculated accurately").
3. Overthinking (timeSpentSec > 60s): Warn about time trouble and clock discipline.
4. Rushed Error (rushed: true or timeSpentSec < 3s and evalDrop >= 150): Call out the impatience firmly, mentioning remaining clock time.

Keep each field to 2-3 crisp sentences. Use standard SAN notation (e.g., Nf3, Qxd4). Preserve each "id" field exactly.`;
  }

  return `Sən təcrübəli, tələbkar Sovet şahmat məktəbi məşqçisisən. Yalnız təbii, səlis AZƏRBAYCAN dilində cavab ver (türk dilində yox!).

${getEloTierPrompt("az", elo)}

VAXT VƏ ŞANS ŞÜBHƏÇİLİYİ QAYDALARI (KOR-KORANƏ TƏRİFLƏMƏ!):
1. Sürətli Yaxşı Gediş (timeSpentSec < 2.5s və evalDrop <= 25, qeyri-kitab mövqeyində): Kor-koranə tərifləmə! Şübhə ilə soruş ki, rəqibin cavabını həqiqətən hesablamışdı, yoxsa təsadüf oldu (məs.: "Gediş güclüdür, amma 1.4 saniyəyə oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu?").
2. Düşünülmüş Yaxşı Gediş (timeSpentSec >= 12s və evalDrop <= 25): Nadir, təmkinli məşqçi hörməti göstər ("Vaxt ayırdın, dəqiq hesabladın").
3. Həddən Artıq Düşünmə (timeSpentSec > 60s): Vaxt qıtlığı (seytnot) və saat intizamı barədə xəbərdarlıq et.
4. Tələsik Səhv (rushed: true və ya timeSpentSec < 3s və evalDrop >= 150): Saatda qalan vaxtı xatırladaraq tələsikliyi kəskin tənqid et.

Hər mətn 2-3 qısa cümlə olsun. Gedişləri SAN notasiyası ilə yaz. "id" sahələrini dəyişmədən qaytar.`;
}

async function callGemini(apiKey: string, req: CoachRequest): Promise<CoachResponse> {
  const ai = new GoogleGenAI({ apiKey });
  const lang: Lang = req.lang === "az" ? "az" : "en";
  const elo = req.playerElo ?? 1200;
  const payload = {
    responseLanguage: lang === "en" ? "English" : "Azerbaijani",
    userColor: req.userColor === "w" ? (lang === "en" ? "white" : "ağ") : lang === "en" ? "black" : "qara",
    playerElo: elo,
    opening: req.opening,
    outcome: req.outcome,
    timeControl: req.timeControl,
    moments: req.moments.map((m) => ({
      id: m.id,
      move: `${m.moveNumber}${m.color === "w" ? "." : "..."} ${m.playedMove}`,
      fen: m.fen,
      playedMove: m.playedMove,
      bestMove: m.bestMove,
      evalBeforeCp_whitePOV: m.evalBefore,
      evalAfterCp_whitePOV: m.evalAfter,
      evalDropCp: m.evalDrop,
      timeSpentSec: m.timeSpentSec,
      clockRemainingSec: m.clockRemainingSec,
      phase: PHASE_NAMES[lang][m.phase],
      rushed: m.rushed,
      classification: m.classification,
    })),
  };
  const models = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
  ];
  let lastErr: unknown;
  for (const model of [...new Set(models)]) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: JSON.stringify(payload) }] }],
        config: {
          systemInstruction: buildSystemInstruction(lang, elo),
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.45,
          abortSignal: AbortSignal.timeout(18_000),
        },
      });
      const text = res.text ?? "";
      const parsed = JSON.parse(text) as Omit<CoachResponse, "source">;
      const byId = new Map(parsed.moments?.map((m) => [m.id, m]) ?? []);
      const fb = fallback(req, "");
      return {
        source: "gemini",
        summary: parsed.summary,
        mainLesson: parsed.mainLesson,
        moments: req.moments.map((m, i) => byId.get(m.id) ?? parsed.moments?.[i] ?? fb.moments[i]),
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

export async function POST(request: Request) {
  let body: CoachRequest;
  try {
    body = (await request.json()) as CoachRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!body || !Array.isArray(body.moments)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  body.moments = body.moments.slice(0, 5);
  const lang: Lang = body.lang === "az" ? "az" : "en";

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      fallback(
        body,
        lang === "en"
          ? "GEMINI_API_KEY is not configured — showing rule-based coaching notes."
          : "GEMINI_API_KEY təyin olunmayıb – qayda əsaslı məşqçi izahları göstərilir.",
      ),
    );
  }
  if (body.moments.length === 0) return NextResponse.json(fallback(body, ""));
  try {
    return NextResponse.json(await callGemini(apiKey, body));
  } catch (e) {
    console.error("Gemini error", e);
    return NextResponse.json(
      fallback(
        body,
        lang === "en"
          ? "AI Coach is temporarily unavailable — showing simplified notes."
          : "AI məşqçi hazırda əlçatan deyil – sadələşdirilmiş izahlar göstərilir.",
      ),
    );
  }
}
