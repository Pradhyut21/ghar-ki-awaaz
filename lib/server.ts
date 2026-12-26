import { limit } from "./limit";
import { SarvamError } from "./sarvam";

export function respond(data: unknown, status = 200, retryAfter?: number) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}),
    },
  });
}
export async function guarded(req: Request, handler: () => Promise<Response>) {
  try {
    const origin = req.headers.get("origin");
    const protocol =
      process.env.VERCEL === "1" ? "https:" : new URL(req.url).protocol;
    if (
      (origin && origin !== protocol + "//" + req.headers.get("host")) ||
      req.headers.get("sec-fetch-site") === "cross-site" ||
      req.headers.get("x-ghar") !== "1"
    )
      return respond({ error: "Use the app to submit a note." }, 403);
    const wait = await limit(req);
    if (wait)
      return respond(
        { error: "Too many requests. Please wait before trying again." },
        429,
        wait,
      );
    if (!process.env.SARVAM_API_KEY?.trim())
      return respond(
        {
          error:
            "Sarvam is not configured on the server. Please contact the host.",
        },
        503,
      );
    return await handler();
  } catch (e) {
    if (e instanceof SarvamError)
      return respond({ error: e.message }, e.status, e.retryAfter);
    return respond(
      { error: "Could not finish that request. Please try again." },
      500,
    );
  }
}
export async function readBounded(req: Request, max: number) {
  const reader = req.body?.getReader();
  const invalid = new SarvamError("That file is too large or empty.", 413);
  if (!reader || Number(req.headers.get("content-length")) > max) throw invalid;
  const parts: Uint8Array[] = [];
  let n = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((n += value.length) > max) {
      await reader.cancel();
      throw invalid;
    }
    parts.push(value);
  }
  if (!n) throw invalid;
  return Buffer.concat(parts, n);
}
