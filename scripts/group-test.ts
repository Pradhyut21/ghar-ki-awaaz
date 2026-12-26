import { readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { separate, solveGroup, answerQuestion } from "../lib/group";
import assert from "node:assert/strict";
loadEnvFile(".env.local");
async function main() {
  const rows = await separate(
    new Uint8Array(readFileSync("public/samples/family.wav")),
    "hi-IN",
    2,
  );
  console.log(rows);
  const report = await solveGroup(rows, "English");
  console.log(
    report.people,
    report.tasks,
    report.question,
    report.answer,
    report.evidence,
  );
  assert(report.people.length === 2);
  assert(report.people.every((p) => p.name));
  const discussion = rows
    .map(
      (r) =>
        report.people.find((p) => p.id === r.speaker_id)?.name +
        " — " +
        r.transcript,
    )
    .join("\n");
  const answer = await answerQuestion(
    discussion,
    "Who is bringing the cake?",
    "English",
  );
  console.log(answer);
  assert.match(answer, /Rohan|रोहन/i);
}
main().catch((e) => {
  console.log(e.message);
  process.exitCode = 1;
});
