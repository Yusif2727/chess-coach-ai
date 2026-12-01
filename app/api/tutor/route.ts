import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { CoachChatResponse, Lang, LearnLevel, TutorChatRequest } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function levelGuidance(level: LearnLevel, lang: Lang): string {
  if (lang === "en") {
    if (level === "beginner") {
      return "Student level: Beginner (0–1000 Elo). Use crystal-clear, jargon-free language. Focus on center control, developing pieces, castling early, not hanging pieces, and simple 1–2 move tactics.";
    }
    if (level === "intermediate") {
      return "Student level: Intermediate (1000–1600 Elo). Focus on practical 2–3 move tactical combinations, middlegame plans, pawn breaks, avoiding rushed errors, and building a reliable opening repertoire.";
    }
    return "Student level: Advanced (1600+ Elo). Speak like a sharp Grandmaster coach: prophylaxis, structural imbalances, piece activity, deep concrete calculation, and targeted repertoire fixes.";
  }
  if (level === "beginner") {
    return "Şagird səviyyəsi: Başlanğıc (0–1000 Elo). Çox sadə və aydın dildə danış. Mərkəz nəzarəti, fiqurların inkişafı, erkən qalaqurma, müdafiəsiz fiqur qoymamaq və 1-2 gedişlik taktikalara fokuslan.";
  }
  if (level === "intermediate") {
    return "Şagird səviyyəsi: Orta (1000–1600 Elo). Praktik 2-3 gedişlik kombinasiyalar, oyun ortası planları, piyada yarıb-keçmələri, tələsik səhvlərdən qaçmaq və etibarlı açılış repertuarına fokuslan.";
  }
  return "Şagird səviyyəsi: Yüksək (1600+ Elo). Kəskin qrossmeyster məşqçisi kimi danış: profilaktika, struktur tarazsızlıqları, fiqur fəallığı, dərin konkret hesablama və hədəfli repertuar düzəlişləri.";
}

function buildTutorSystemPrompt(req: TutorChatRequest, lang: Lang): string {
  const guide = levelGuidance(req.level, lang);
  const stats = req.userSummary;
  const personalBlock = stats
    ? lang === "en"
      ? `LINKED ACCOUNT STATS (${stats.username}, ${stats.gamesCount} recent games):
- White winrate: ${stats.whiteWinrate ?? "?"}% | Best White: ${stats.bestWhite ?? "N/A"} | Weakest White: ${stats.weakWhite ?? "N/A"}
- Black winrate: ${stats.blackWinrate ?? "?"}% | Best Black: ${stats.bestBlack ?? "N/A"} | Weakest Black: ${stats.weakBlack ?? "N/A"}
ALWAYS reference their actual weakest/best openings when giving study or opening recommendations!`
      : `BAĞLI HESAB STATİSTİKASI (${stats.username}, son ${stats.gamesCount} oyun):
- Ağ uğur faizi: ${stats.whiteWinrate ?? "?"}% | Ən yaxşı Ağ: ${stats.bestWhite ?? "Yoxdur"} | Ən zəif Ağ: ${stats.weakWhite ?? "Yoxdur"}
- Qara uğur faizi: ${stats.blackWinrate ?? "?"}% | Ən yaxşı Qara: ${stats.bestBlack ?? "Yoxdur"} | Ən zəif Qara: ${stats.weakBlack ?? "Yoxdur"}
Açılış və məşq tövsiyəsi verəndə mütləq şagirdin real zəif və güclü açılışlarına istinad et!`
    : "";

  if (lang === "en") {
    return `You are a friendly, sharp personal AI Chess Tutor. Reply ONLY in natural ENGLISH.

${guide}
${personalBlock}

STRICT FORMAT RULES:
- Keep answers breathable, structured, and crisp: 3–4 short "• " bullets, UNDER 85 words total.
- Give concrete, actionable advice (specific opening names, moves in SAN like 1.e4 e5 2.Nf3, or drills to do right now in the app).
- Never write walls of text. Avoid raw markdown symbols (** or \`).`;
  }

  return `Sən səmimi, amma konkret və tələbkar şəxsi AI Şahmat Müəllimisən. Yalnız təbii AZƏRBAYCAN dilində cavab ver.

${guide}
${personalBlock}

QƏTİ FORMAT QAYDALARI:
- Cavabları qısa, səliqəli və oxunaqlı saxla: 3-4 qısa "• " bəndi, ümumilikdə 85 sözdən AZ.
- Konkret və tətbiq olunan tövsiyələr ver (dəqiq açılış adları, SAN notasiyası məs. 1.e4 e5 2.Nf3, və dərhal tətbiqdə ediləcək məşq).
- Uzun abzaslar yazma. Xam markdown simvolları (** və ya \`) işlətmə.`;
}

function fallbackTutor(req: TutorChatRequest, lang: Lang): CoachChatResponse {
  const s = req.userSummary;
  if (lang === "en") {
    if (s && (s.weakWhite || s.weakBlack)) {
      const weak = [s.weakWhite ? `White (${s.weakWhite})` : null, s.weakBlack ? `Black (${s.weakBlack})` : null]
        .filter(Boolean)
        .join(" and ");
      return {
        source: "fallback",
        answer: `• Based on your recent ${s.gamesCount} games (${s.username}), focus first on fixing ${weak}.\n• Drill one solid setup per color in Lessons & Openings (try London System or Italian for White, Caro-Kann for Black).\n• Solve 10 Mate & Fork puzzles daily in Train to sharpen calculation speed.`,
      };
    }
    if (req.level === "beginner") {
      return {
        source: "fallback",
        answer: `• Start with the Italian Game (1.e4 e5 2.Nf3 Nc6 3.Bc4) as White and the Caro-Kann (1.e4 c6) as Black.\n• Follow the 3 Golden Rules: control the center, develop knights & bishops, castle by move 6.\n• Before every move, do a 2-second blunder check: is any piece undefended?`,
      };
    }
    if (req.level === "intermediate") {
      return {
        source: "fallback",
        answer: `• Build a sharp, practical core: Queen's Gambit or Scotch Game for White, French Defense for Black.\n• Spend 10 minutes daily solving Forks, Pins, and Sacrifices in Train to build 2–3 move vision.\n• Slow down on critical turns — eliminating <3s rushed errors alone adds 150+ Elo.`,
      };
    }
    return {
      source: "fallback",
      answer: `• Sharpen dynamic imbalances with Bobby Fischer's 6.Bc4 Sozin and Mikhail Tal's King's Indian attack.\n• Practice prophylaxis before every pawn break: ask what your opponent's best counterplay is.\n• Drill Endgame Tricks & Sacrifices in Train, then review your games in Analyze for subtle inaccuracies.`,
    };
  }

  if (s && (s.weakWhite || s.weakBlack)) {
    const weak = [s.weakWhite ? `Ağ (${s.weakWhite})` : null, s.weakBlack ? `Qara (${s.weakBlack})` : null]
      .filter(Boolean)
      .join(" və ");
    return {
      source: "fallback",
      answer: `• Son ${s.gamesCount} oyununa əsasən (${s.username}), ilk olaraq ${weak} üzərində işlə.\n• Dərslər və Açılışlar bölməsində hər rəng üçün 1 etibarlı sistem məşq et (Ağla London/İtalyan, Qara ilə Karo-Kann).\n• Hesablama sürətini artırmaq üçün Məşq bölməsində gündə 10 Mat və Çəngəl tapşırığı həll et.`,
    };
  }
  if (req.level === "beginner") {
    return {
      source: "fallback",
      answer: `• Ağla İtalyan Partiyası (1.e4 e5 2.Nf3 Nc6 3.Bc4), Qara ilə Karo-Kann (1.e4 c6) öyrən.\n• 3 Qızıl Qayda: mərkəzi tut, fiqurları inkişaf etdir, 6-cı gedişə qədər qalaqurma et.\n• Hər gedişdən əvvəl 2 saniyə yoxla: müdafiəsiz fiqurun qalırmı?`,
    };
  }
  if (req.level === "intermediate") {
    return {
      source: "fallback",
      answer: `• Praktik repertuar qur: Ağla Vəzir Qambiti və ya Şotland, Qara ilə Fransız Müdafiəsi.\n• 2-3 gediş irəlini görmək üçün gündə 10 dəqiqə Çəngəl, Bağlama və Qurban tapşırıqları həll et.\n• Kritik anlarda tələsmə — 3 saniyədən tez edilən səhvləri silmək dərhal 150+ Elo qazandırır.`,
    };
  }
  return {
    source: "fallback",
    answer: `• Fişerin 6.Bc4 Sozin və Talın Şah Hind hücumları ilə dinamik oyunu kəskinləşdir.\n• Hər piyada yarıb-keçməsindən əvvəl profilaktika yoxla: rəqibin əsas əks-oyunu nədir?\n• Məşqdə Qurbanlar və Sonluqları həll et, sonra Analizdə xırda qeyri-dəqiqliklərini yoxla.`,
  };
}

export async function POST(request: Request) {
  let body: TutorChatRequest;
  try {
    body = (await request.json()) as TutorChatRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!body || !body.question?.trim()) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const lang: Lang = body.lang === "az" ? "az" : "en";
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(fallbackTutor(body, lang));
  }

  const ai = new GoogleGenAI({ apiKey });
  const historyText = (body.messages ?? [])
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${m.text}`)
    .join("\n");

  const userPrompt = historyText
    ? `Recent conversation:\n${historyText}\n\nStudent question: ${body.question.trim()}`
    : `Student question: ${body.question.trim()}`;

  const models = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
  ];

  for (const model of [...new Set(models)]) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        config: {
          systemInstruction: buildTutorSystemPrompt(body, lang),
          temperature: 0.5,
          abortSignal: AbortSignal.timeout(15_000),
        },
      });
      const answer = (res.text ?? "").trim();
      if (answer) {
        return NextResponse.json({ source: "gemini", answer } satisfies CoachChatResponse);
      }
    } catch {
      // Try next fallback model
    }
  }

  return NextResponse.json(fallbackTutor(body, lang));
}
