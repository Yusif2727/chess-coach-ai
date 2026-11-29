import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { CoachChatRequest, CoachChatResponse, Lang } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function getEloTierRule(lang: Lang, elo = 1200): string {
  if (lang === "en") {
    if (elo < 1000) {
      return `Student rating is ${elo} (< 1000 Elo). Speak ultra-simply and concretely: hanging pieces, 1-move threats, and king safety. Avoid advanced positional jargon.`;
    }
    if (elo <= 1500) {
      return `Student rating is ${elo} (1000–1500 Elo). Focus on clock discipline (rushed choices), 2-move tactical motifs, and practical prophylaxis.`;
    }
    return `Student rating is ${elo} (1500+ Elo). Coach with sharp Soviet chess school precision: pawn structure, prophylaxis, incomplete 3–4 move calculation, and strategic plans.`;
  }
  if (elo < 1000) {
    return `Şagirdin reytinqi ${elo} (< 1000 Elo). Həddən artıq sadə və konkret danış: müdafiəsiz fiqurlar, 1 gedişlik təhdidlər və şahın təhlükəsizliyi. Strateji terminlər işlətmə.`;
  }
  if (elo <= 1500) {
    return `Şagirdin reytinqi ${elo} (1000–1500 Elo). Saat intizamı (tələsik qərarlar), 2 gedişlik taktiki motivlər və sadə profilaktika üzərində fokuslan.`;
  }
  return `Şagirdin reytinqi ${elo} (1500+ Elo). Sovet şahmat məktəbi ciddiyyəti ilə danış: piyada strukturu, profilaktika, yarımçıq qalmış 3-4 gedişlik hesablama və strateji plan.`;
}

function buildChatSystemPrompt(req: CoachChatRequest, lang: Lang): string {
  const eloRule = getEloTierRule(lang, req.playerElo ?? 1200);

  if (lang === "en") {
    const modeRule =
      req.mode === "thought_diagnosis"
        ? `MODE: THOUGHT-PROCESS DIAGNOSIS ("thought_diagnosis").
The student explained aloud WHY they played this move.
Compare their reasoning against the actual board (FEN), played move (${req.playedMove ?? "?"}), best move (${req.bestMove ?? "?"}), and time spent (${req.timeSpent ?? "?"}s) to diagnose the EXACT mental flaw in 2-3 sharp sentences:
- Tunnel vision (looking only at their own attack while ignoring an opponent threat),
- Hope chess (hoping the opponent misses the sharpest reply),
- Stopping calculation 1 ply too early,
- Or for a fast good move (< 2.5s), checking whether they truly calculated or got lucky.`
        : `MODE: POSITION CHAT.
Focus directly on the player's thought process: which square, threat, or piece they should have noticed, and one simple mental rule for next time.`;

    return `You are a practical, demanding chess coach. Reply ONLY in crisp, natural ENGLISH.

${eloRule}

${modeRule}

TIME & LUCK SKEPTICISM RULES:
- Fast Good Move (timeSpent < 2.5s and strong move): Don't blindly praise! Ask skeptically whether they calculated the reply or got lucky.
- Thoughtful Good Move (timeSpent >= 12s and accurate): Show earned, measured respect ("You took your time and calculated accurately").
- Overthinking (timeSpent > 60s): Warn about time management.

STRICT FORMAT RULES:
- Never write long paragraphs or generic fluff.
- Maximum 2–3 concise sentences (or 2–3 compact "• " bullets), UNDER 55 words total.
- Use SAN notation for moves (e.g., Nf3, Qxd4).
- Avoid raw markdown symbols (** or \`); write clean plain text.`;
  }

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
- Sürətli Yaxşı Gediş (timeSpent < 2.5s və gediş güclüdürsə): Kor-koranə tərifləmə! Şübhə ilə soruş ki, rəqibin cavabını həqiqətən hesabladımı, yoxsa təsadüf oldu.
- Düşünülmüş Yaxşı Gediş (timeSpent >= 12s və dəqiq gediş): Nadir, təmkinli hörmət göstər ("Vaxt ayırdın, dəqiq hesabladın").
- Həddən Artıq Düşünmə (timeSpent > 60s): Saat intizamı və vaxt itkisi barədə xəbərdarlıq et.

QƏTİ FORMAT QAYDALARI:
- Heç vaxt uzun abzaslar və ya ümumi təriflər yazma.
- Maksimum 2-3 qısa cümlə (və ya 2-3 yığcam "• " bəndi), ümumilikdə 55 sözdən AZ olsun.
- Gedişləri SAN notasiyası ilə göstər (məs. Nf3, Qxd4).
- Lazımsız xam markdown simvolları (**ulduz** və ya \`tərs dırnaq\`) işlətmə, təmiz düz mətn yaz.`;
}

function fallbackChat(req: CoachChatRequest, lang: Lang): CoachChatResponse {
  const q = req.question.toLowerCase();
  const played = req.playedMove || (lang === "en" ? "this move" : "bu gediş");
  const best = req.bestMove || played;
  const isGood =
    req.classification === "best" ||
    req.classification === "good" ||
    (req.playedMove && req.bestMove && req.playedMove === req.bestMove);
  const spent = req.timeSpent;

  if (lang === "en") {
    if (req.mode === "thought_diagnosis") {
      if (isGood && spent != null && spent < 2.5) {
        return {
          source: "fallback",
          answer: `• Good instinct, yet you played ${played} in ${spent.toFixed(1)}s — that looks more like intuition than full calculation.\n• Rule: Even when a move looks obvious, check the opponent's sharpest counter-threat first.`,
        };
      }
      if (isGood && spent != null && spent >= 12) {
        return {
          source: "fallback",
          answer: `• You invested time (${Math.round(spent)}s) and read the position accurately.\n• ${played} was the cleanest choice to restrict counterplay.`,
        };
      }
      return {
        source: "fallback",
        answer: `• Diagnosis: Tunnel vision — you focused on your own idea (${played}) and stopped calculating 1 move before seeing the opponent's reply.\n• ${best} was needed here. Rule: Ask "What is my opponent's most dangerous reply?" before moving.`,
      };
    }

    if (isGood && spent != null && spent < 2.5) {
      return {
        source: "fallback",
        answer: `• ${played} is strong, but you played it in ${spent.toFixed(1)}s — did you really calculate the reply, or get lucky?\n• Rule: Always check at least one forcing opponent reply before trusting intuition.`,
      };
    }
    if (isGood && spent != null && spent >= 12) {
      return {
        source: "fallback",
        answer: `• You took your time (${Math.round(spent)}s) and calculated accurately.\n• ${played} keeps your pieces coordinated and controls the center.`,
      };
    }
    if (spent != null && spent > 60) {
      return {
        source: "fallback",
        answer: `• Spending ${Math.round(spent)}s here invites time trouble later.\n• Rule: Compare your top 2 candidates (${best} and ${played}) and decide within 20–30 seconds.`,
      };
    }
    if (q.includes("thought") || q.includes("think")) {
      return {
        source: "fallback",
        answer: `• First inspect the direct threat from your opponent's last move.\n• Compare ${played} against ${best} and verify none of your pieces are left undefended.\n• Rule: Always scan checks, captures, and attacks before moving.`,
      };
    }
    if (q.includes("focus")) {
      return {
        source: "fallback",
        answer: `• Focus on central squares and any loose or undefended pieces.\n• ${best} neutralizes the threat while keeping your pieces active.`,
      };
    }
    if (q.includes("plan")) {
      return {
        source: "fallback",
        answer: `• Your main plan was to keep the initiative with ${best} and target weak squares.\n• Rule: Improve your worst-placed piece while anticipating your opponent's plan.`,
      };
    }
    return {
      source: "fallback",
      answer: `• ${best} was the sharpest choice here; ${played} loosened your position.\n• Rule: Always calculate your opponent's strongest forcing reply 1 move ahead.`,
    };
  }

  // Azerbaijani fallback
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

async function callGeminiChat(apiKey: string, req: CoachChatRequest, lang: Lang): Promise<CoachChatResponse> {
  const ai = new GoogleGenAI({ apiKey });
  const historyText = (req.messages ?? [])
    .slice(-4)
    .map((m) => `${m.role === "user" ? (lang === "en" ? "Player" : "Oyunçu") : lang === "en" ? "Coach" : "Məşqçi"}: ${m.text}`)
    .join("\n");

  const contextPayload = {
    responseLanguage: lang === "en" ? "English" : "Azerbaijani",
    fen: req.fen,
    playerElo: req.playerElo ?? 1200,
    moveNumber: req.moveNumber,
    color: req.color === "b" ? (lang === "en" ? "black" : "qara") : lang === "en" ? "white" : "ağ",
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
    lang === "en"
      ? req.mode === "thought_diagnosis"
        ? `Position context:\n${JSON.stringify(contextPayload)}\n\nPlayer's spoken thought process: "${req.question}"\nCompare this against the board reality and Stockfish evaluation, and diagnose the exact mental flaw (or lucky intuition) in 2-3 sharp English sentences.`
        : `Position context:\n${JSON.stringify(contextPayload)}\n\nPlayer question: ${req.question}`
      : req.mode === "thought_diagnosis"
        ? `Mövqe məlumatı:\n${JSON.stringify(contextPayload)}\n\nOyunçunun bu gedişi oynayarkən səsli ifadə etdiyi düşüncəsi: "${req.question}"\nBu düşüncəni taxtadakı reallıq və Stockfish qiyməti ilə müqayisə et, dəqiq zehni qüsuru (və ya şanslı intuisiyanı) 2-3 kəskin cümlədə diaqnoz et.`
        : `Mövqe məlumatı:\n${JSON.stringify(contextPayload)}\n\nOyunçunun sualı: ${req.question}`;

  let lastErr: unknown;
  for (const model of [...new Set(models)]) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: promptPrefix }] }],
        config: {
          systemInstruction: buildChatSystemPrompt(req, lang),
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
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!body || !body.fen || !body.question?.trim()) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const lang: Lang = body.lang === "az" ? "az" : "en";
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(fallbackChat(body, lang));
  }

  try {
    return NextResponse.json(await callGeminiChat(apiKey, body, lang));
  } catch (e) {
    console.error("Gemini chat error", e);
    return NextResponse.json(fallbackChat(body, lang));
  }
}
