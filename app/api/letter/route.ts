import { readFile } from "node:fs/promises";
import path from "node:path";
import { language } from "@/lib/languages";
import { guarded, readBounded, respond } from "@/lib/server";
import { readLetter } from "@/lib/letter";
import { translate, speak } from "@/lib/sarvam";
export const runtime = "nodejs";
export const maxDuration = 150;
export function POST(req: Request) {
  return guarded(req, async () => {
    const p = new URL(req.url).searchParams;
    const sample = p.get("sample") === "chai";
    const from = language(sample ? "hi-IN" : p.get("from") || ""),
      to = language(p.get("to") || "");
    if (!from || !to)
      return respond({ error: "Choose two supported languages." }, 400);
    if (p.get("edit") === "1") {
      const text = (await readBounded(req, 6000)).toString("utf8").trim();
      if (!text || text.length > 1200)
        return respond({ error: "Choose up to 1,200 characters." }, 400);
      const translated = await translate(text, from.code, to.code);
      return respond({
        translated,
        audio: await speak(translated, to.code, to.speaker),
      });
    }
    const bytes = sample
      ? await readFile(path.join(process.cwd(), "public/samples/chai.jpg"))
      : await readBounded(req, 3200000);
    if (
      bytes.length < 100 ||
      bytes[0] !== 255 ||
      bytes[1] !== 216 ||
      bytes[2] !== 255
    )
      return respond({ error: "Choose a clear photo of a single page." }, 400);
    const text = await readLetter(
      new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
      from.code,
    );
    return respond({ text });
  });
}
