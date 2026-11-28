import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import type { CoachMomentOutput, CoachRequest, CoachResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const PHASE_AZ: Record<string, string> = { opening: "debüt", middlegame: "oyun ortası", endgame: "sonluq" };

function pawns(cp: number) {
  return (cp / 100).toFixed(1);
}

/** Rule-based Azerbaijani explanations used when GEMINI_API_KEY is missing or the API fails. */
function fallback(req: CoachRequest, note: string): CoachResponse {
  const moments: CoachMomentOutput[] = req.moments.map((m) => {
    const severe = m.evalDrop >= 300;
    const whyBad = severe
      ? `${m.playedMove} gedişi mövqeyini kəskin pisləşdirdi (təxminən ${pawns(m.evalDrop)} piyada itkisi). Belə böyük itki adətən fiqurun müdafiəsiz qalması, taktiki zərbənin görülməməsi və ya rəqibin təhlükəli cavabının nəzərə alınmaması deməkdir.`
      : `${m.playedMove} gedişi mövqedən tam istifadə etmədi (təxminən ${pawns(m.evalDrop)} piyada itkisi). Rəqibə əlavə imkan verdin və təşəbbüs zəiflədi.`;
    const whyBest = `${m.bestMove} daha güclü idi: mühərrik bu gedişlə ${PHASE_AZ[m.phase] ?? "bu mərhələ"} üçün vacib olan fəallığı və fiqurların koordinasiyasını saxlayır. Taxtada bu gedişi özün oynayıb rəqibin ən yaxşı cavablarını yoxla.`;
    let behavior = "";
    if (m.rushed && m.timeSpentSec != null) {
      behavior = `Bu gedişə cəmi ${m.timeSpentSec.toFixed(1)} saniyə sərf etdin${
        m.clockRemainingSec != null ? `, halbuki saatında ${Math.round(m.clockRemainingSec)} saniyə var idi` : ""
      }. Kritik mövqelərdə ən azı 10 saniyə ayırıb "Rəqib nə hədələyir? Mənim bütün şahlarım, alışlarım və hücumlarım hansılardır?" sualını ver.`;
    } else if (m.timeSpentSec != null && m.timeSpentSec > 30) {
      behavior = `Bu gedişə ${Math.round(m.timeSpentSec)} saniyə sərf etdin, lakin yenə səhv etdin. Uzun düşünmək əvəzinə namizəd gedişləri sırala və hər birini qısa yoxla.`;
    } else {
      behavior = "Hər gedişdən əvvəl rəqibin son gedişinin məqsədini müəyyənləşdir — bu, səhvlərin yarısının qarşısını alır.";
    }
    return { id: m.id, whyBad, whyBest, behavior };
  });
  const rushedCount = req.moments.filter((m) => m.rushed).length;
  const mainLesson =
    rushedCount > 0
      ? `Oyunun əsas dərsi: ${rushedCount} kritik səhvini 3 saniyədən az düşünərək etdin. Vaxt olduqda, xüsusilə gərgin mövqelərdə, tələsmə — "dayan, yoxla, sonra oyna" qaydasını tətbiq et.`
      : req.moments.length
        ? "Oyunun əsas dərsi: ən böyük itkilər rəqibin hədələrini nəzərə almadan edilən gedişlərdən gəldi. Hər gedişdən əvvəl rəqibin cavablarını (şah, alış, hücum) yoxla."
        : "Oyunun əsas dərsi: bu oyunda ciddi səhv yoxdur — eyni dəqiqliklə oynamağa davam et!";
  return {
    source: "fallback",
    summary: req.moments.length
      ? `Bu oyunda ${req.moments.length} kritik an tapıldı. Aşağıda hər birinin izahı var.`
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
          whyBad: { type: Type.STRING, description: "Oynanan gediş niyə pis idi" },
          whyBest: { type: Type.STRING, description: "Ən yaxşı gediş niyə işləyir" },
          behavior: { type: Type.STRING, description: "Vaxt/davranış haqqında rəy (tələsik gedişlər üçün xüsusilə)" },
        },
        required: ["id", "whyBad", "whyBest", "behavior"],
        propertyOrdering: ["id", "whyBad", "whyBest", "behavior"],
      },
    },
  },
  required: ["summary", "mainLesson", "moments"],
  propertyOrdering: ["summary", "moments", "mainLesson"],
};

const SYSTEM = `Sən təcrübəli, mehriban şahmat məşqçisisən. Yalnız təbii, səlis AZƏRBAYCAN dilində cavab ver (türk dilində yox!).
Şagirdin oyunundan kritik anlar JSON şəklində verilir: FEN (gedişdən əvvəlki mövqe), oynanan gediş (SAN), mühərrikin ən yaxşı gedişi, qiymət itkisi (santipiyada, şagirdin baxımından), sərf olunan vaxt və qalan saat.
Hər an üçün:
- whyBad: oynanan gediş konkret olaraq niyə pis idi (taktiki motivlər, açıq qalan fiqurlar, zəif xanalar, rəqibin cavabı). FEN-ə əsaslan, uydurma variantlar vermə; əmin olmadığın detalları ümumi prinsiplə izah et.
- whyBest: ən yaxşı gediş niyə işləyir və hansı ideyanı həyata keçirir.
- behavior: vaxtdan istifadə barədə davranış rəyi. "rushed": true olanlar üçün tələsikliyi mütləq vurğula (neçə saniyə düşündü, saatda nə qədər vaxt var idi) və praktik vərdiş təklif et.
Sonda bir "mainLesson" – oyunun əsas dərsi, qısa və yadda qalan.
Hər mətn 2-4 cümlə olsun. Gedişləri SAN notasiyası ilə yaz. "id" sahələrini dəyişmədən qaytar.`;

async function callGemini(apiKey: string, req: CoachRequest): Promise<CoachResponse> {
  const ai = new GoogleGenAI({ apiKey });
  const payload = {
    userColor: req.userColor === "w" ? "ağ" : "qara",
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
          systemInstruction: SYSTEM,
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.5,
          abortSignal: AbortSignal.timeout(18_000),
        },
      });
      const text = res.text ?? "";
      const parsed = JSON.parse(text) as Omit<CoachResponse, "source">;
      const byId = new Map(parsed.moments?.map((m) => [m.id, m]) ?? []);
      // Ensure every requested moment has an explanation (fill gaps with fallback text).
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
  // Only the top 5 critical moments are ever sent to the model.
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
