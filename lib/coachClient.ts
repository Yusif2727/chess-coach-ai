"use client";
import type { CoachChatRequest, CoachChatResponse, CoachRequest, CoachResponse } from "./types";

export async function requestCoach(req: CoachRequest): Promise<CoachResponse> {
  const r = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("AI məşqçi cavab vermədi");
  return (await r.json()) as CoachResponse;
}

export async function requestCoachChat(req: CoachChatRequest): Promise<CoachChatResponse> {
  const r = await fetch("/api/coach/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("Məşqçi cavab vermədi");
  return (await r.json()) as CoachChatResponse;
}
