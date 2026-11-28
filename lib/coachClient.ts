"use client";
import type { CoachRequest, CoachResponse } from "./types";

export async function requestCoach(req: CoachRequest): Promise<CoachResponse> {
  const r = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!r.ok) throw new Error("AI məşqçi cavab vermədi");
  return (await r.json()) as CoachResponse;
}
