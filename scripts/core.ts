import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
import { POST } from "../app/api/voice/route";
import assert from "node:assert/strict";

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const origin = process.argv[2] || "http://localhost";
  for (const query of [
    "kind=note&from=hi-IN&to=en-IN&sample=maa",
    "kind=reply&from=en-IN&to=hi-IN&sample=reply",
  ]) {
    const url = origin + "/api/voice?" + query;
    const headers = { "x-ghar": "1", origin, host: new URL(url).host };
    const r = process.argv[2]
      ? await fetch(url, { method: "POST", headers })
      : await POST(new Request(url, { method: "POST", headers }));
    if (!r.headers.get("content-type")?.includes("application/json"))
      throw Error("Unexpected response HTTP " + r.status);
    const result = await r.json();
    const { audio, ...info } = result;
    console.log(r.status, info);
    assert(r.ok);
    assert(result.translated && result.transcript);
    if (query.includes("kind=note")) {
      assert(result.summary.length === 2 && result.questions.length === 2);
      assert(
        result.probability >= 0 &&
          result.probability <= 1 &&
          result.translated.includes(result.quote),
      );
    } else {
      assert(Buffer.from(audio, "base64").toString("ascii", 0, 4) === "RIFF");
    }
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
