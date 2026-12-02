"use client";
import type {
  CoachChatRequest,
  CoachChatResponse,
  CoachRequest,
  CoachResponse,
  GmSelfPlayReviewRequest,
  GmSelfPlayReviewResponse,
  TutorChatRequest,
} from "./types";

export async function requestCoach(req: CoachRequest): Promise<CoachResponse> {
  const r = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("AI coach unavailable");
  return (await r.json()) as CoachResponse;
}

export async function requestCoachChat(req: CoachChatRequest): Promise<CoachChatResponse> {
  const r = await fetch("/api/coach/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("Coach chat unavailable");
  return (await r.json()) as CoachChatResponse;
}

export async function requestTutorChat(req: TutorChatRequest): Promise<CoachChatResponse> {
  const r = await fetch("/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("AI tutor unavailable");
  return (await r.json()) as CoachChatResponse;
}

export async function requestGmSelfPlayReview(
  req: GmSelfPlayReviewRequest,
): Promise<GmSelfPlayReviewResponse> {
  const r = await fetch("/api/gm-review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("GM review unavailable");
  return (await r.json()) as GmSelfPlayReviewResponse;
}
