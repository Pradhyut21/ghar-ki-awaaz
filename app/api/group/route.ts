import path from "node:path";
import { readFile } from "node:fs/promises";
import { language } from "@/lib/languages";
import { guarded, readBounded, respond } from "@/lib/server";
import { MAX_WAV_BYTES, validateWav } from "@/lib/wav";
import { separate, solveGroup, transcriptOnly } from "@/lib/group";
import { SarvamError } from "@/lib/sarvam";
export const runtime = "nodejs";
export const maxDuration = 150;

export function POST(req: Request) {
  return guarded(req, async () => {
    const p = new URL(req.url).searchParams;
    const sample = p.get("sample") === "family";
    const from = language(sample ? "hi-IN" : p.get("from") || ""),
      to = language(p.get("to") || "");
    const count = sample ? 2 : Number(p.get("count"));
    if (!from || !to || ![0, 2, 3, 4, 5, 6].includes(count))
      return respond({ error: "Check your languages and speaker count." }, 400);
    if (
      !sample &&
      (process.env.PERSONAL_AUDIO_ENABLED !== "true" ||
        req.headers.get("x-consent") !== "yes")
    )
      return respond(
        { error: "Only share a conversation with everyone’s permission." },
        403,
      );
    const data = sample
      ? await readFile(path.join(process.cwd(), "public/samples/family.wav"))
      : await readBounded(req, MAX_WAV_BYTES);
    try {
      validateWav(data);
    } catch {
      return respond({ error: "Use a voice clip up to 25 seconds." }, 400);
    }
    const rows = await separate(
      new Uint8Array(data),
      from.code,
      count || undefined,
    );
    try {
      return respond(await solveGroup(rows, to.name));
    } catch (error) {
      if (
        !(error instanceof SarvamError) ||
        error.status === 429 ||
        error.status < 500
      )
        throw error;
      return respond(transcriptOnly(rows, error.message));
    }
  });
}
