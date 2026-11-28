import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { CoachChatRequest, CoachChatResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function getEloTierRule(elo = 1200): string {
  if (elo < 1000) {
    return `Şagirdin reytinqi ${elo} (< 1000 Elo). Həddən artıq sadə və konkret danış: müdafiəsiz fiqurlar, 1 gedişlik təhdidlər və şahın təhlükəsizliyi. Strateji terminlər işlətmə.`;
  }
  if (elo <= 1500) {
    return `Şagirdin reytinqi ${elo} (1000–1500 Elo). Saat intizamı (tələsik qərarlar), 2 gedişlik taktiki motivlər və sadə profilaktika üzərində fokuslan.`;
  }
  return `Şagirdin reytinqi ${elo} (1500+ Elo). Sovet şahmat məktəbi ciddiyyəti ilə danış: piyada strukturu, profilaktika, yarımçıq qalmış 3-4 gedişlik hesablama və strateji plan.`;
}

function buildChatSystemPrompt(req: CoachChatRequest): string {
  const eloRule = getEloTierRule(req.playerElo ?? 1200);
  const modeRule =
    req.mode === "thought_diagnosis"
      ? `REJİM: DÜŞÜNCƏ PROSESİNİN DİAQNOZU ("thought_diagnosis").
Şagird səsli olaraq bu gedişi NİYƏ oynadığını və nə düşündüyünü izah edib.
Sənin vəzifən: Şagirdin dediyi düşüncəni taxtadakı real mövqe (FEN), oynanan gediş (${req.playedMove ?? "?"}), ən yaxşı gediş (${req.bestMove ?? "?"}) və sərf olunan vaxtla (${req.timeSpent ?? "?"} san) müqayisə etmək və DƏQİQ ZEHNİ QÜSURU 2-3 kəskin Azərbaycan cümləsində diaqnoz etməkdir:
- Tunel görməsi (yalnız öz hücumuna baxıb rəqibin təhdidini görməmək),
- Ümid şahmatı (rəqibin ən güclü cavabı görməyəcəyinə ümid etmək),
- Hesablamanı 1 gediş tez dayandırmaq,
- Yaxud sürətli yaxşı gedişdirsə (< 2.5s), həqiqətən doğru hesablayıb-hesablamadığını və ya şanslı intuisiya olduğunu üzə çıxarmaq.`
      : `REJİM: MÖVQE SÖHBƏTİ.
Birbaşa oyunçunun düşüncə prosesinə fokuslan: hansı xanaya, hədəyə və ya fiqura baxmalı idi və növbəti dəfə üçün sadə zehni qayda nədir.`;

  return `Sən praktik, tələbkar Sovet şahmat məktəbi məşqçisisən. Yalnız təbii, səlis AZƏRBAYCAN dilində ("az və saz") cavab ver.

${eloRule}

${modeRule}

VAXT VƏ ŞANS ŞÜBHƏÇİLİYİ QAYDALARI:
- Sürətli Yaxşı Gediş (timeSpent < 2.5s və gediş güclüdürsə): Kor-koranə tərifləmə! Şübhə ilə soruş ki, rəqibin cavabını həqiqətən hesabladımı, yoxsa təsadüf oldu (məs.: "Gediş güclüdür, amma 1.4 saniyəyə oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu?").
- Düşünülmüş Yaxşı Gediş (timeSpent >= 12s və dəqiq gediş): Nadir, təmkinli hörmət göstər ("Vaxt ayırdın, dəqiq hesabladın").
- Həddən Artıq Düşünmə (timeSpent > 60s): Saat intizamı və vaxt itkisi barədə xəbərdarlıq et.

QƏTİ FORMAT QAYDALARI:
- Heç vaxt uzun abzaslar və ya ümumi təriflər yazma.
- Maksimum 2-3 qısa cümlə (və ya 2-3 yığcam "• " bəndi), ümumilikdə 55 sözdən AZ olsun.
- Gedişləri SAN notasiyası ilə göstər (məs. Nf3, Qxd4).
- Lazımsız xam markdown simvolları (**ulduz** və ya \`tərs dırnaq\`) işlətmə, təmiz düz mətn yaz.`;
}

function fallbackChat(req: CoachChatRequest): CoachChatResponse {
  const q = req.question.toLowerCase();
  const played = req.playedMove || "bu gediş";
  const best = req.bestMove || played;
  const isGood =
    req.classification === "best" ||
    req.classification === "good" ||
    (req.playedMove && req.bestMove && req.playedMove === req.bestMove);
  const spent = req.timeSpent;

  if (req.mode === "thought_diagnosis") {
    if (isGood && spent != null && spent < 2.5) {
      return {
        source: "fallback",
        answer: `• İdeyan maraqlıdır, amma ${played} gedişini cəmi ${spent.toFixed(1)} saniyəyə oynadın — bu, dərin hesablamadan çox təsadüfi intuisiyaya bənzəyir.\n• Qayda: Hətta gediş gözünə ilk baxışdan parlaq görünəndə də rəqibin ən kəskin əks-zərbəsini yoxla.`,
      };
    }
    if (isGood && spent != null && spent >= 12) {
      return {
        source: "fallback",
        answer: `• Vaxt ayırdın (${Math.round(spent)}s) və mövqenin tələbini dəqiq qiymətləndirdin.\n• ${played} rəqibin əks-oyununu məhdudlaşdıran ən sağlam qərar idi.`,
      };
    }
    return {
      source: "fallback",
      answer: `• Diaqnoz: Tunel görməsi — yalnız öz planına (${played}) fokuslanıb rəqibin cavab təhdidini hesablamadan 1 gediş tez dayanmısan.\n• Burada ${best} mütləq idi. Qayda: Öz ideyanı oynamazdan əvvəl "Rəqibin ən təhlükəli cavabı nədir?" sualını ver.`,
    };
  }

  if (isGood && spent != null && spent < 2.5) {
    return {
      source: "fallback",
      answer: `• ${played} güclüdür, amma cəmi ${spent.toFixed(1)} saniyəyə oynadın — rəqibin cavabını həqiqətən hesabladın, yoxsa təsadüf oldu?\n• Qayda: Taktiki mövqelərdə intuisiyaya güvənməzdən əvvəl ən azı 1 məcburi cavabı yoxla.`,
    };
  }

  if (isGood && spent != null && spent >= 12) {
    return {
      source: "fallback",
      answer: `• Vaxt ayırdın (${Math.round(spent)}s), dəqiq hesabladın.\n• ${played} fiqurların koordinasiyasını və mərkəz nəzarətini tam saxlayır.`,
    };
  }

  if (spent != null && spent > 60) {
    return {
      source: "fallback",
      answer: `• Bu gedişə ${Math.round(spent)} saniyə sərf etdin — seytnot (vaxt qıtlığı) təhlükəsi yaradır.\n• Qayda: 2 əsas namizəd gedişi (${best} və ${played}) müqayisə et və qərarı 20-30 saniyə içində ver.`,
    };
  }

  if (q.includes("necə fikirləş") || q.includes("fikir")) {
    return {
      source: "fallback",
      answer: `• Əvvəlcə rəqibin son gedişinin yaratdığı birbaşa hədəni yoxlamalı idin.\n• ${played} əvəzinə ${best} namizədini hesablayıb fiqurlarının müdafiəsiz qalmadığına əmin ol.\n• Qayda: "Şahlar, alışlar, hücumlar" ardıcıllığını yoxlamadan əlini fiqura vurma.`,
    };
  }
  if (q.includes("hara fokus") || q.includes("fokus")) {
    return {
      source: "fallback",
      answer: `• Diqqətini mərkəz xanalarına və müdafiəsiz (asılı) fiqurlara yönəltməli idin.\n• ${best} gedişi həm təhlükəni neytrallaşdırır, həm də fiqur koordinasiyasını qoruyur.`,
    };
  }
  if (q.includes("plan")) {
    return {
      source: "fallback",
      answer: `• Əsas planın ${best} ilə təşəbbüsü saxlamaq və zəif xanaları nəzarətə götürmək idi.\n• Qayda: Ən passiv fiqurunu oyuna qoş və rəqibin planını qabaqla.`,
    };
  }

  return {
    source: "fallback",
    answer: `• Bu mövqedə ${best} ən dəqiq seçim idi; ${played} isə mövqe üstünlüyünü zəiflətdi.\n• Qayda: Gediş etməzdən əvvəl rəqibin ən güclü məcburi cavabını 1 gediş irəli hesabla.`,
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
    playerElo: req.playerElo ?? 1200,
    moveNumber: req.moveNumber,
    color: req.color === "b" ? "qara" : "ağ",
    playedMove: req.playedMove,
    bestMove: req.bestMove,
    classification: req.classification,
    evalBeforeCp_whitePOV: req.evalBefore,
    evalAfterCp_whitePOV: req.evalAfter,
    timeSpentSec: req.timeSpent,
    clockRemainingSec: req.clockRemaining,
    mode: req.mode ?? "chat",
    recentHistory: historyText || undefined,
    playerInput: req.question,
  };

  const models = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
  ];

  const promptPrefix =
    req.mode === "thought_diagnosis"
      ? `Mövqe məlumatı:\n${JSON.stringify(contextPayload)}\n\nOyunçunun bu gedişi oynayarkən səsli ifadə etdiyi düşüncəsi: "${req.question}"\nBu düşüncəni taxtadakı reallıq və Stockfish qiyməti ilə müqayisə et, dəqiq zehni qüsuru (və ya şanslı intuisiyanı) 2-3 kəskin cümlədə diaqnoz et.`
      : `Mövqe məlumatı:\n${JSON.stringify(contextPayload)}\n\nOyunçunun sualı: ${req.question}`;

  let lastErr: unknown;
  for (const model of [...new Set(models)]) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [{ text: promptPrefix }],
          },
        ],
        config: {
          systemInstruction: buildChatSystemPrompt(req),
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
