import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { CoachChatRequest, CoachChatResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_CHAT = `Sən praktik, kəskin və təcrübəli şahmat məşqçisisən. Yalnız təbii, səlis AZƏRBAYCAN dilində ("az və saz") cavab ver.
QƏTİ QAYDALAR:
- Heç vaxt uzun abzaslar və ya ümumi təriflər yazma.
- Maksimum 2-3 qısa cümlə (və ya 2-3 yığcam "• " bəndi), ümumilikdə 55 sözdən AZ olsun.
- Birbaşa oyunçunun DÜŞÜNCƏ PROSESİNƏ fokuslan: hansı xanaya, hədəyə və ya fiqura baxmalı idi və növbəti dəfə üçün sadə zehni qayda nədir.
- Gedişləri SAN notasiyası ilə göstər (məs. Nf3, Qxd4).
- Lazımsız xam markdown simvolları (**ulduz** və ya \`tərs dırnaq\`) işlətmə, təmiz düz mətn yaz.`;

function fallbackChat(req: CoachChatRequest): CoachChatResponse {
  const q = req.question.toLowerCase();
  const played = req.playedMove || "bu gediş";
  const best = req.bestMove || "aktiv inkişaf gedişi";
  const drop =
    req.evalBefore != null && req.evalAfter != null
      ? Math.abs((req.evalBefore - req.evalAfter) / 100).toFixed(1)
      : null;

  if (q.includes("necə fikirləş") || q.includes("fikir")) {
    return {
      source: "fallback",
      answer: `• Əvvəlcə rəqibin son gedişinin yaratdığı birbaşa hədəni yoxlamalı idin.\n• ${played} oynamaq əvəzinə ${best} namizədini hesablayıb fiqurlarının müdafiəsiz qalmadığına əmin ol.\n• Qayda: "Şahlar, alışlar, hücumlar" ardıcıllığını yoxlamadan əlini fiqura vurma.`,
    };
  }
  if (q.includes("hara fokus") || q.includes("fokus")) {
    return {
      source: "fallback",
      answer: `• Diqqətini mərkəz xanalarına və müdafiəsiz (asılı) fiqurlara yönəltməli idin.\n• ${best} gedişi həm təhlükəni neytrallaşdırır, həm də fiqur koordinasiyasını qoruyur.\n• Qayda: Rəqibin ən aktiv fiqurunun hədəflədiyi xananı həmişə ilk olaraq tap.`,
    };
  }
  if (q.includes("plan")) {
    return {
      source: "fallback",
      answer: `• Əsas planın ${best} ilə təşəbbüsü saxlamaq və zəif xanaları nəzarətə götürmək idi.\n• ${played}${drop ? ` (-${drop} piyada)` : ""} rəqibə əks-oyun şansı verdi.\n• Qayda: Ən passiv fiqurunu oyuna qoş və rəqibin planını qabaqla.`,
    };
  }

  return {
    source: "fallback",
    answer: `• Bu mövqedə ${best} ən dəqiq seçim idi; ${played} isə mövqe üstünlüyünü zəiflətdi.\n• Qayda: Gediş etməzdən əvvəl rəqibin ən güclü məcburi cavabını (şah və ya alış) 1 gediş irəli hesabla.`,
  };
}

async function callGeminiChat(apiKey: string, req: CoachChatRequest): Promise<CoachChatResponse> {
  const ai = new GoogleGenAI({ apiKey });
  const historyText = (req.messages ?? [])
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Oyunçu" : "Məşqçi"}: ${m.text}`)
    .join("\n");

  const contextPayload = {
    fen: req.fen,
    moveNumber: req.moveNumber,
    color: req.color === "b" ? "qara" : "ağ",
    playedMove: req.playedMove,
    bestMove: req.bestMove,
    evalBeforeCp_whitePOV: req.evalBefore,
    evalAfterCp_whitePOV: req.evalAfter,
    timeSpentSec: req.timeSpent,
    recentHistory: historyText || undefined,
    question: req.question,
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
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Mövqe məlumatı:\n${JSON.stringify(contextPayload)}\n\nOyunçunun sualı: ${req.question}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction: SYSTEM_CHAT,
          temperature: 0.45,
          abortSignal: AbortSignal.timeout(15_000),
        },
      });
      const answer = (res.text ?? "").trim();
      if (answer) {
        return { source: "gemini", answer };
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

export async function POST(request: Request) {
  let body: CoachChatRequest;
  try {
    body = (await request.json()) as CoachChatRequest;
  } catch {
    return NextResponse.json({ error: "Yanlış sorğu" }, { status: 400 });
  }

  if (!body || !body.fen || !body.question?.trim()) {
    return NextResponse.json({ error: "Yanlış sorğu" }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(fallbackChat(body));
  }

  try {
    return NextResponse.json(await callGeminiChat(apiKey, body));
  } catch (e) {
    console.error("Gemini chat error", e);
    return NextResponse.json(fallbackChat(body));
  }
}
