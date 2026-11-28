import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import type { CoachMomentOutput, CoachRequest, CoachResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const PHASE_AZ: Record<string, string> = { opening: "debüt", middlegame: "oyun ortası", endgame: "sonluq" };

function pawns(cp: number) {
  return (cp / 100).toFixed(1);
}

function getEloTierPrompt(elo = 1200): string {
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

/** Rule-based Azerbaijani explanations used when GEMINI_API_KEY is missing or the API fails. */
function fallback(req: CoachRequest, note: string): CoachResponse {
  const elo = req.playerElo ?? 1200;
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
          : `${m.playedMove} ${PHASE_AZ[m.phase] ?? "bu mərhələ"} üçün fiqur koordinasiyasını və mərkəz nəzarətini saxlayır.`;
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
        : `${m.bestMove} daha güclü idi: ${PHASE_AZ[m.phase] ?? "bu mərhələ"} üçün vacib olan fəallığı və profilaktik müdafiəni təmin edir.`;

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
    summary: { type: Type.STRING, description: "Oyunun 1-2 cümləlik ümumi qiymətləndirməsi (Azərbaycan dilində)" },
    mainLesson: { type: Type.STRING, description: "Oyunun əsas dərsi – bir praktik tövsiyə (Azərbaycan dilində)" },
    moments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          whyBad: { type: Type.STRING, description: "Oynanan gedişin qiymətləndirilməsi (səhvdirsə niyə pis idi, yaxşı gedişdirsə qısa qeyd)" },
          whyBest: { type: Type.STRING, description: "Ən yaxşı gediş niyə işləyir və hansı ideyanı daşıyır" },
          behavior: { type: Type.STRING, description: "Vaxt/davranış və şans şübhəçiliyi barədə kəskin Sovet məşqçisi rəyi" },
        },
        required: ["id", "whyBad", "whyBest", "behavior"],
        propertyOrdering: ["id", "whyBad", "whyBest", "behavior"],
      },
    },
  },
  required: ["summary", "mainLesson", "moments"],
  propertyOrdering: ["summary", "moments", "mainLesson"],
};

function buildSystemInstruction(elo = 1200): string {
  return `Sən təcrübəli, tələbkar Sovet şahmat məktəbi məşqçisisən. Yalnız təbii, səlis AZƏRBAYCAN dilində cavab ver (türk dilində yox!).

${getEloTierPrompt(elo)}

VAXT VƏ ŞANS ŞÜBHƏÇİLİYİ QAYDALARI (KOR-KORANƏ TƏRİFLƏMƏ!):
1. Sürətli Yaxşı Gediş (timeSpentSec < 2.5s və evalDrop <= 25, qeyri-kitab mövqeyində): Kor-koranə tərifləmə! Şübhə ilə soruş ki, rəqibin cavabını həqiqətən hesablamışdı, yoxsa təsadüf oldu (məs.: "Gediş güclüdür, amma 1.4 saniyəyə oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu?").
2. Düşünülmüş Yaxşı Gediş (timeSpentSec >= 12s və evalDrop <= 25): Nadir, təmkinli məşqçi hörməti göstər ("Vaxt ayırdın, dəqiq hesabladın").
3. Həddən Artıq Düşünmə (timeSpentSec > 60s): Vaxt qıtlığı (seytnot) və saat intizamı barədə xəbərdarlıq et.
4. Tələsik Səhv (rushed: true və ya timeSpentSec < 3s və evalDrop >= 150): Saatda qalan vaxtı xatırladaraq tələsikliyi kəskin tənqid et.

Hər mətn 2-3 qısa cümlə olsun. Gedişləri SAN notasiyası ilə yaz. "id" sahələrini dəyişmədən qaytar.`;
}

async function callGemini(apiKey: string, req: CoachRequest): Promise<CoachResponse> {
  const ai = new GoogleGenAI({ apiKey });
  const elo = req.playerElo ?? 1200;
  const payload = {
    userColor: req.userColor === "w" ? "ağ" : "qara",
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
      phase: PHASE_AZ[m.phase],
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
          systemInstruction: buildSystemInstruction(elo),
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
    return NextResponse.json({ error: "Yanlış sorğu" }, { status: 400 });
  }
  if (!body || !Array.isArray(body.moments)) {
    return NextResponse.json({ error: "Yanlış sorğu" }, { status: 400 });
  }
  body.moments = body.moments.slice(0, 5);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      fallback(body, "GEMINI_API_KEY təyin olunmayıb – qayda əsaslı məşqçi izahları göstərilir."),
    );
  }
  if (body.moments.length === 0) return NextResponse.json(fallback(body, ""));
  try {
    return NextResponse.json(await callGemini(apiKey, body));
  } catch (e) {
    console.error("Gemini error", e);
    return NextResponse.json(fallback(body, "AI məşqçi hazırda əlçatan deyil – sadələşdirilmiş izahlar göstərilir."));
  }
}
