export class HttpError extends Error {
  constructor(public status: number, message?: string) {
    super(message ?? `HTTP ${status}`);
  }
}

/**
 * Fetch directly from the public API (client IP => no shared rate limit, zero ban risk).
 * If the browser blocks the request (CORS / network), retry through our tiny allow-listed proxy.
 */
export async function smartFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    const r = await fetch(url, init);
    if (!r.ok) throw new HttpError(r.status);
    return r;
  } catch (e) {
    if (e instanceof HttpError && e.status !== 403) throw e;
    const r = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`, {
      headers: init?.headers,
    });
    if (!r.ok) throw new HttpError(r.status);
    return r;
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
