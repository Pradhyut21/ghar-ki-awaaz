import { readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { POST as letter } from "../app/api/letter/route";
import { POST as assist } from "../app/api/assist/route";
import assert from "node:assert/strict";

loadEnvFile(".env.local");
async function call(route: typeof letter, path: string, body?: BodyInit) {
  const res = await route(
    new Request("http://localhost/api/" + path, {
      method: "POST",
      headers: { "x-ghar": "1" },
      body,
    }),
  );
  const data = await res.json();
  const { audio, ...details } = data;
  console.log(path, res.status, details, audio?.length);
  assert(res.ok);
  return data;
}
async function main() {
  if (process.argv[2] !== "letter")
    await call(
      assist,
      "assist?action=dictate&language=en-IN",
      new Uint8Array(readFileSync("public/samples/question.wav")),
    );
  if (process.argv[2] === "dictate") return;
  const { text } = await call(letter, "letter?sample=chai&to=en-IN");
  const { translated, audio } = await call(
    letter,
    "letter?from=hi-IN&to=en-IN&edit=1",
    text,
  );
  assert(/tea/i.test(translated));
  assert(audio?.startsWith("UklG"));
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
