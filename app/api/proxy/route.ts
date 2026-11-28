import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Strict allow-list: this is only a CORS fallback for the public APIs the app uses.
const ALLOWED = new Set(["api.chess.com", "lichess.org", "explorer.lichess.ovh"]);

export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("url");
  if (!target) return NextResponse.json({ error: "url tələb olunur" }, { status: 400 });
  let u: URL;
  try {
    u = new URL(target);
  } catch {
    return NextResponse.json({ error: "Yanlış url" }, { status: 400 });
  }
  if (u.protocol !== "https:" || !ALLOWED.has(u.hostname)) {
    return NextResponse.json({ error: "İcazə verilməyən host" }, { status: 403 });
  }
  const accept = request.headers.get("accept") ?? "application/json";
  const r = await fetch(u.toString(), {
    headers: {
      Accept: accept,
      "User-Agent": "chess-coach-ai/1.0 (+https://github.com/Yusif2727/chess-coach-ai)",
    },
    cache: "no-store",
  });
  const body = await r.text();
  return new NextResponse(body, {
    status: r.status,
    headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" },
  });
}
