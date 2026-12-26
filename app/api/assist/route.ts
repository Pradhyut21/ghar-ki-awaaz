import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { language } from "@/lib/languages";
import { guarded, readBounded, respond } from "@/lib/server";
import { sarvamPost, speak, translate } from "@/lib/sarvam";
import { cards } from "@/content/cowork.json";
import { turns } from "@/content/voice-agents.json";
import { MAX_WAV_BYTES, validateWav } from "@/lib/wav";
import { answerQuestion } from "@/lib/group";
export const maxDuration = 45;
export const runtime = "nodejs";

export function POST(req: Request) {
  return guarded(req, async () => {
    const p = new URL(req.url).searchParams;
    const action = p.get("action"),
      lang = language(p.get("language") || "");
    if (!lang) return respond({ error: "Choose a supported language." }, 400);
    if (action === "card" || action === "rehearse") {
      const i = Number(p.get("index"));
      const text =
        action === "card"
          ? cards[i]?.question
          : turns[i]?.assistant.split('"')[1];
      if (!Number.isInteger(i) || !text)
        return respond({ error: "Choose a conversation card." }, 400);
      const translated = await translate(text, "en-IN", lang.code);
      return respond({
        translated,
        audio: await speak(translated, lang.code, lang.speaker),
      });
    }
    if (action === "dictate") {
      const sample = p.get("sample") === "question" && lang.code === "en-IN";
      if (!sample && process.env.PERSONAL_AUDIO_ENABLED !== "true")
        return respond({ error: "Personal audio is disabled." }, 403);
      const bytes = sample
        ? await readFile(
            path.join(process.cwd(), "public/samples/question.wav"),
          )
        : await readBounded(req, MAX_WAV_BYTES);
      try {
        validateWav(bytes);
      } catch {
        return respond({ error: "Use a short, clear recording." }, 400);
      }
      const body = new FormData();
      body.set(
        "file",
        new Blob([new Uint8Array(bytes)], { type: "audio/wav" }),
        "question.wav",
      );
      body.set("model", "dictate-v1");
      body.set("mode", "transcribe");
      body.set("language_code", lang.code === "od-IN" ? "or-IN" : lang.code);
      body.set("style", JSON.stringify({ preset: "clean" }));
      const draft = await sarvamPost(
        "Dictate",
        "/v2/dictate",
        body,
        z.object({
          text: z.string().trim().min(1).max(600),
          degraded: z.string().nullish(),
        }),
        20000,
      );
      return respond({ text: draft.text, degraded: !!draft.degraded });
    }
    let input: unknown;
    const bytes = await readBounded(req, 18000);
    try {
      input = JSON.parse(bytes.toString());
    } catch {
      return respond({ error: "Invalid request." }, 400);
    }
    if (action === "speak") {
      const content = z
        .object({ text: z.string().trim().min(1).max(1200) })
        .safeParse(input);
      if (!content.success)
        return respond({ error: "Choose a shorter answer." }, 400);
      return respond({
        audio: await speak(content.data.text, lang.code, lang.speaker),
      });
    }
    const args = z
      .object({
        discussion: z.string().trim().min(1).max(4000),
        question: z.string().trim().min(1).max(600),
      })
      .safeParse(input);
    if (!args.success || action !== "ask")
      return respond(
        { error: "Write a short question about this conversation." },
        400,
      );
    return respond({
      answer: await answerQuestion(
        args.data.discussion,
        args.data.question,
        lang.name,
      ),
    });
  });
}
