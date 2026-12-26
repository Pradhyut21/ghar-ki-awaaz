import { readFile } from "node:fs/promises";
import path from "node:path";
import { language } from "@/lib/languages";
import {
  transcribe,
  translate,
  speak,
  decision,
  insights,
  withEvidence,
} from "@/lib/sarvam";
import { validateWav } from "@/lib/wav";
import { guarded, respond, readBounded } from "@/lib/server";
import type { Note, Reply } from "@/lib/types";

export const maxDuration = 90;
export const runtime = "nodejs";
const samples = {
  maa: () => readFile(path.join(process.cwd(), "public/samples/maa.wav")),
  papa: () => readFile(path.join(process.cwd(), "public/samples/papa.wav")),
  reply: () => readFile(path.join(process.cwd(), "public/samples/reply.wav")),
};
export async function POST(req: Request) {
  return guarded(req, async () => {
    const t = Date.now();
    const p = new URL(req.url).searchParams;
    const source = language(p.get("from") ?? ""),
      target = language(p.get("to") ?? "");
    const kind = p.get("kind"),
      sample = p.get("sample");
    if (
      !source ||
      !target ||
      source === target ||
      !["note", "reply"].includes(kind ?? "")
    )
      return respond({ error: "Pick two different supported languages." }, 400);
    let data;
    if (sample) {
      if (
        (kind === "note" &&
          source.code === "hi-IN" &&
          (sample === "maa" || sample === "papa")) ||
        (kind === "reply" && sample === "reply" && source.code === "en-IN")
      ) {
        data = await samples[sample]();
      } else return respond({ error: "Choose a matching sample." }, 400);
    } else {
      if (process.env.PERSONAL_AUDIO_ENABLED !== "true")
        return respond(
          { error: "Personal audio is off. Please try a sample." },
          403,
        );
      data = await readBounded(req, 800044);
    }
    try {
      validateWav(data);
    } catch {
      return respond(
        { error: "Choose a clear voice note up to 25 seconds long." },
        400,
      );
    }
    const wav = new Blob([new Uint8Array(data)], { type: "audio/wav" });
    const transcript = await transcribe(wav, source.code);
    const translated = await translate(transcript, source.code, target.code);
    if (kind === "reply") {
      const audio = await speak(translated, target.code, target.speaker);
      return respond({
        transcript,
        translated,
        audio,
        ms: Date.now() - t,
      } satisfies Reply);
    }
    const [memo, call] = await Promise.all([
      insights(translated, target.name),
      decision(translated),
    ]);
    return respond({
      transcript,
      translated,
      ...withEvidence(memo, call),
      ms: Date.now() - t,
    } satisfies Note);
  });
}
