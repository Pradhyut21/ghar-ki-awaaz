// Validate only the two reviewed, fictional exports used in production.
// Use --cowork <file> or --voice <file> to check a candidate outside the repo.
import { readFileSync } from "node:fs";
import { z } from "zod";
const text = z
  .string()
  .trim()
  .min(4)
  .max(600)
  .refine((value) => !/(?:https?:\/\/|@|\d{7}|sk_)/.test(value));
const cards = z.object({
  cards: z
    .array(z.object({ memory: text, question: text, follow_up: text }).strict())
    .length(4),
});
const turns = z
  .object({
    turns: z
      .array(
        z
          .object({
            caller: text,
            assistant: text.refine(
              (value) =>
                value.split('"').length === 3 && value.split('"')[1].length > 8,
            ),
          })
          .strict(),
      )
      .length(2),
  })
  .strict();
function validate(schema, path) {
  try {
    const data = schema.parse(
      JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, "")),
    );
    if (
      data.cards &&
      new Set(data.cards.map((card) => card.question)).size !== 4
    )
      throw Error();
    console.log(
      "Valid",
      data.cards ? "Cowork Sunday cards" : "Voice Agents rehearsal",
    );
  } catch {
    console.error(
      "Invalid content. Check field names, question count, quotes, URLs or potential personal data.",
    );
    process.exitCode = 1;
  }
}
const [option, file] = process.argv.slice(2);
if (!option) {
  validate(cards, "content/cowork.json");
  validate(turns, "content/voice-agents.json");
} else if (option === "--cowork" && file) validate(cards, file);
else if (option === "--voice" && file) validate(turns, file);
else throw Error("Pass --cowork or --voice with an export path.");
