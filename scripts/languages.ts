import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
import {
  speak,
  transcribe,
  translate,
  insights,
  decision,
  withEvidence,
} from "../lib/sarvam";
import assert from "node:assert/strict";
import { language } from "../lib/languages";

if (existsSync(".env.local")) loadEnvFile(".env.local");
const cases = [
  ["hi-IN", "Hindi", "हिन्दी", "roopa_hi_companion", "Devanagari"],
  ["bn-IN", "Bengali", "বাংলা", "roopa_bn_conversational", "Bengali"],
  ["gu-IN", "Gujarati", "ગુજરાતી", "pooja_gu_conversational", "Gujarati"],
  ["kn-IN", "Kannada", "ಕನ್ನಡ", "chaitra_kn_conversation", "Kannada"],
  ["ml-IN", "Malayalam", "മലയാളം", "anagha_ml_companion", "Malayalam"],
  ["mr-IN", "Marathi", "मराठी", "ishita_mr_conversational", "Devanagari"],
  ["od-IN", "Odia", "ଓଡ଼ିଆ", "rashmita_or_companion", "Oriya"],
  ["pa-IN", "Punjabi", "ਪੰਜਾਬੀ", "anand_pa_conversation", "Gurmukhi"],
  ["ta-IN", "Tamil", "தமிழ்", "meenakshi_ta_narration", "Tamil"],
  ["te-IN", "Telugu", "తెలుగు", "kavitha_te_conversation", "Telugu"],
];
async function main() {
  const selected = process.argv.slice(2);
  if (!selected.length)
    throw Error(
      "Pass one or more codes or --all. Each test makes six paid API requests.",
    );
  for (const [code, name, , speaker, script] of cases) {
    if (!selected.includes("--all") && !selected.includes(code)) continue;
    const t = Date.now();
    try {
      const pattern = new RegExp("\\p{Script=" + script + "}", "u");
      assert.equal(language(code)?.speaker, speaker);
      const text = await translate(
        "I miss you. Please call me at seven this evening.",
        "en-IN",
        code,
      );
      assert(pattern.test(text), "translation script");
      const raw = await speak(text, code, speaker);
      const bytes = Buffer.from(raw, "base64");
      const transcript = await transcribe(
        new Blob([bytes], { type: "audio/wav" }),
        code,
      );
      console.log(code, "heard", transcript);
      assert(pattern.test(transcript), "speech script");
      const english = await translate(transcript, code, "en-IN");
      console.log(code, "back-translation", english);
      assert(
        /call|phone|ring/i.test(english) && /7|seven/i.test(english),
        "call and time must survive",
      );
      const [brief, prism] = await Promise.all([
        insights(text, name),
        decision(text),
      ]);
      console.log(code, brief.summary, brief.questions, brief.reminders, prism);
      assert(
        withEvidence(brief, prism).reminders.length,
        "missing explicit reminder",
      );
      assert(
        [...brief.summary, ...brief.questions].every((s) => pattern.test(s)),
        "brief language",
      );
      assert(
        text.includes(prism.quote) && prism.probability > 0.5,
        "source sentence and call request",
      );
      console.log(code, "PASS", Date.now() - t, "ms");
    } catch (e) {
      console.error(code, "FAIL", (e as Error).message);
      process.exitCode = 1;
      if ([402, 403, 429].includes((e as { status: number }).status ?? 0))
        break;
    }
  }
}
void main();
