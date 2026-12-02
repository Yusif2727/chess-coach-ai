import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { GmSelfPlayReviewRequest, GmSelfPlayReviewResponse, Lang } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function formatEvalText(cp: number, mate?: number | null): string {
  if (mate != null) {
    return mate > 0 ? `White mates in ${mate}` : `Black mates in ${Math.abs(mate)}`;
  }
  const pawns = (cp / 100).toFixed(1);
  if (cp > 75) return `+${pawns} (White better)`;
  if (cp < -75) return `${pawns} (Black better)`;
  return `${cp >= 0 ? "+" : ""}${pawns} (Equal)`;
}

function trueVerdictFromEval(cp: number, mate?: number | null): "white" | "equal" | "black" {
  if (mate != null) return mate > 0 ? "white" : "black";
  if (cp >= 85) return "white";
  if (cp <= -85) return "black";
  return "equal";
}

function buildFallbackReview(req: GmSelfPlayReviewRequest, lang: Lang): GmSelfPlayReviewResponse {
  const trueSide = trueVerdictFromEval(req.engineEvalCp, req.engineMate);
  const matched = req.userVerdict === trueSide;
  const evalLabel = formatEvalText(req.engineEvalCp, req.engineMate);
  const moveStr = req.movesSan.join(" ");
  const bestHint = req.bestSan ? req.bestSan : null;

  if (lang === "en") {
    const verdictLine = matched
      ? `• Strong positional intuition! Your call matched Stockfish (${evalLabel}).`
      : `• Calibrate your intuition: Stockfish scores this ${evalLabel} after your 4-move sparring sequence.`;
    const planLine = `• In your line (${moveStr || "4 moves each"}), check whether both sides improved their worst-placed piece and respected king safety before pushing pawns.`;
    const nextLine = bestHint
      ? `• Next GM step: Stockfish prefers ${bestHint} from here — notice how it fights for initiative and central squares.`
      : `• Try replaying the same position with a sharper counter-plan for the defending side to stretch your strategic feel.`;
    return { source: "fallback", critique: `${verdictLine}\n${planLine}\n${nextLine}` };
  }

  const verdictLine = matched
    ? `• Güclü mövqe intuisiyası! Sənin qiymətləndirmən Stockfish ilə üst-üstə düşdü (${evalLabel}).`
    : `• İntuisiyanı kalibrlə: 4 gedişlik özünlə oyundan sonra Stockfish mövqeni ${evalLabel} kimi qiymətləndirir.`;
  const planLine = `• Oynadığın variantda (${moveStr || "hər tərəf 4 gediş"}) hər iki tərəfin ən passiv fiqurunu aktivləşdirib-aktivləşdirmədiyini və şah təhlükəsizliyini yoxla.`;
  const nextLine = bestHint
    ? `• Növbəti QM addımı: Stockfish buradan ${bestHint} gedişini üstün tutur — onun mərkəz və təşəbbüs uğrunda necə işlədiyinə diqqət et.`
    : `• Strateji hissini gücləndirmək üçün eyni mövqedə müdafiə olunan tərəf üçün daha kəskin əks-plan yoxla.`;
  return { source: "fallback", critique: `${verdictLine}\n${planLine}\n${nextLine}` };
}

export async function POST(request: Request) {
  let body: GmSelfPlayReviewRequest;
  try {
    body = (await request.json()) as GmSelfPlayReviewRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const lang: Lang = body.lang === "az" ? "az" : "en";
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(buildFallbackReview(body, lang));
  }

  const evalLabel = formatEvalText(body.engineEvalCp, body.engineMate);
  const systemInstruction =
    lang === "en"
      ? `You are a Grandmaster Chess Coach critiquing a student's "Magnus-style No-Engine Self-Play" exercise. Reply ONLY in natural ENGLISH.
FORMAT:
- Exactly 3 crisp "• " bullet points, UNDER 85 words total:
  1) Evaluate their blind judgment (they guessed "${body.userVerdict}" vs Stockfish "${evalLabel}").
  2) Critique White's and Black's plans across the 4-move sequence (what worked, what missed a better strategic idea).
  3) Explain why Stockfish's top continuation (${body.bestSan || "the best move"}) is strong from the resulting position.
- No raw markdown (** or \`). Clear, motivating, GM-level insight.`
      : `Sən şagirdin "Maqnus üslubunda Mühərriksiz Özünlə Oyun" məşqini dəyərləndirən Qrossmeyster Məşqçisən. Yalnız təbii AZƏRBAYCAN dilində cavab ver.
FORMAT:
- Dəqiq 3 qısa "• " bəndi, ümumilikdə 85 sözdən AZ:
  1) Şagirdin kor qiymətləndirməsini dəyərləndir (təxmini: "${body.userVerdict}", Stockfish: "${evalLabel}").
  2) 4 gedişlik ardıcıllıqda Ağ və Qaranın planlarını təhlil et (nə yaxşı işlədi, hansı daha güclü strateji ideya qaçırıldı).
  3) Yekun mövqedən Stockfish-in ən güclü davamının (${body.bestSan || "ən yaxşı gediş"}) niyə güclü olduğunu izah et.
- Xam markdown (** və ya \`) işlətmə. Aydın, ruhlandırıcı QM səviyyəsində rəy ver.`;

  const userPrompt = `Scenario: ${body.scenarioTitle}
Start FEN: ${body.startFen}
Self-Play Moves (White & Black): ${body.movesSan.join(" ")}
Resulting FEN: ${body.finalFen}
Student's blind evaluation: ${body.userVerdict}
Stockfish evaluation: ${evalLabel}
Stockfish top continuation: ${body.bestSan || "N/A"}`;

  const ai = new GoogleGenAI({ apiKey });
  const envModel = process.env.GEMINI_MODEL?.trim();
  const modelsToTry = [
    ...(envModel ? [envModel] : []),
    "gemini-2.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.1-flash-lite",
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction,
          temperature: 0.35,
          maxOutputTokens: 260,
        },
      });
      const text = (response.text ?? "").trim();
      if (text) {
        return NextResponse.json<GmSelfPlayReviewResponse>({
          source: "gemini",
          critique: text,
        });
      }
    } catch {
      // Try next fallback model
    }
  }

  return NextResponse.json(buildFallbackReview(body, lang));
}
