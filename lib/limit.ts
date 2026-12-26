import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

type WindowState = {
  salt: Buffer;
  minute: { client: string; time: number }[];
  hour: number[];
};

// Share the allowance across route modules in one warm Node process. Cold starts
// reset it. Vercel Firewall can enforce an additional IP limit across instances.
const runtime = globalThis as typeof globalThis & { gharLimits?: WindowState };
const state: WindowState = (runtime.gharLimits ??= {
  salt: randomBytes(32),
  minute: [],
  hour: [],
});

function clientKey(request: Request): string {
  if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV === "development") {
    return "local";
  }
  // https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for
  const ip = request.headers.get("x-vercel-forwarded-for") ?? "";
  if (ip.length > 45 || !isIP(ip)) return "unknown";
  return createHmac("sha256", state.salt).update(ip).digest("hex");
}

/** Returns Retry-After in whole seconds, or zero when this action was accepted. */
export async function limit(request: Request): Promise<number> {
  const now = Date.now();
  const client = clientKey(request);
  // Only accepted actions enter the rolling windows, so each holds at most 80.
  // Keep check and insert synchronous even when several requests arrive at once.
  state.hour = state.hour.filter((time) => time > now - HOUR);
  state.minute = state.minute.filter(({ time }) => time > now - MINUTE);
  const recent = state.minute.filter((entry) => entry.client === client);
  const wait = Math.max(
    state.hour.length >= 80 ? state.hour[0] + HOUR - now : 0,
    recent.length >= 8 ? recent[0].time + MINUTE - now : 0,
  );
  if (wait > 0) return Math.ceil(wait / 1000);
  state.hour.push(now);
  state.minute.push({ client, time: now });
  return 0;
}
