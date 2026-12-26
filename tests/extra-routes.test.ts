import test, { beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { POST as assist } from "../app/api/assist/route";
import { POST as group } from "../app/api/group/route";
import { POST as letter } from "../app/api/letter/route";
import { cards } from "../content/cowork.json";
import { groupBrief } from "../lib/group";
import { turns } from "../content/voice-agents.json";
import { encodeWav } from "../lib/wav";

const env = process.env;
const discussion = [
  {
    speaker_id: "0",
    start_time_seconds: 0,
    end_time_seconds: 2,
    transcript: "My name is Dev. I will bring tea.",
  },
];
test("a missing 105B answer permits just one disclosed Gemma answer", async () => {
  const models: string[] = [];
  globalThis.fetch = async (_, options) => {
    const { model } = JSON.parse(String(options?.body));
    models.push(model);
    const content = model === "gemma4" ? "Dev will bring tea." : "{}";
    return Response.json({
      choices: [{ finish_reason: "stop", message: { content } }],
    });
  };
  const report = await groupBrief(discussion, "English");
  assert.deepEqual(models, ["sarvam-105b", "gemma4"]);
  assert.equal(report.answer, "Dev will bring tea.");
  assert.equal(report.people[0].name, "Dev");
  assert("warning" in report && report.warning.includes("Gemma"));
});
test("a 429 stops group analysis without another charge", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response("", { status: 429 });
  };
  await assert.rejects(groupBrief(discussion, "English"), { status: 429 });
  assert.equal(calls, 1);
});
let time = 0;
beforeEach(() => {
  process.env = { NODE_ENV: "test", SARVAM_API_KEY: "private-offline-key" };
  time += 3600001;
  mock.method(Date, "now", () => time);
  mock.method(globalThis, "fetch", async () => {
    throw Error("No outbound traffic in unit tests");
  });
});
afterEach(() => {
  process.env = env;
  mock.restoreAll();
});
function request(path: string, body?: BodyInit, consent = false) {
  return new Request("https://example.org/api/" + path, {
    method: "POST",
    body,
    headers: {
      "x-ghar": "1",
      host: "example.org",
      origin: "https://example.org",
      ...(consent ? { "x-consent": "yes" } : {}),
    },
  });
}
test("group requires both consent and audio opt-in before the diarization job", async () => {
  const path = "group?from=hi-IN&to=en-IN";
  assert.equal((await group(request(path, "invalid", true))).status, 403);
  process.env.PERSONAL_AUDIO_ENABLED = "true";
  assert.equal((await group(request(path, "invalid"))).status, 403);
  assert.equal((await group(request(path, "invalid", true))).status, 400);
  assert.equal(
    (await group(request(path + "&count=27", "invalid", true))).status,
    400,
  );
});
test("personal dictation and malformed photos never reach a model", async () => {
  assert.equal(
    (await assist(request("assist?action=dictate&language=en-IN", "bytes")))
      .status,
    403,
  );
  const path = "letter?from=hi-IN&to=en-IN";
  assert.equal((await letter(request(path, "not a JPEG"))).status, 400);
  assert.equal(
    (await letter(request(path + "&edit=1", "X".repeat(1201)))).status,
    400,
  );
});
test("saved Cowork and Voice Agents prompts feed live Translate and Bulbul in order", async () => {
  const seen: string[] = [];
  const audio = Buffer.from(
    encodeWav(new Float32Array(1600).fill(0.1)),
  ).toString("base64");
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(String(options?.body));
    if (String(url).endsWith("/translate")) {
      seen.push(body.input);
      return Response.json({ translated_text: "नमस्ते" });
    }
    assert.equal(body.text, "नमस्ते");
    assert.equal(body.model, "bulbul:v4-flash");
    return Response.json({ audios: [audio] });
  };
  for (const action of ["card", "rehearse"]) {
    const path = "assist?action=" + action + "&language=hi-IN&index=";
    const result = await assist(request(path + "0"));
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { translated: "नमस्ते", audio });
    assert.equal((await assist(request(path + "500"))).status, 400);
  }
  assert.deepEqual(seen, [cards[0].question, turns[0].assistant.split('"')[1]]);
});
test("an incomplete OCR job or API limit returns a safe, visible error", async () => {
  globalThis.fetch = async () =>
    new Response("private diagnostics", {
      status: 429,
      headers: { "Retry-After": "45" },
    });
  const result = await letter(request("letter?sample=chai&to=en-IN"));
  assert.equal(result.status, 429);
  assert.equal(result.headers.get("retry-after"), "45");
  assert.doesNotMatch(await result.text(), /diagnostics/);
});
test("built-in Dictate sample runs when personal recordings are disabled", async () => {
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /\/v2\/dictate$/);
    assert.equal((options?.body as FormData).get("model"), "dictate-v1");
    return Response.json({ text: "Who is bringing the cake?" });
  };
  const result = await assist(
    request("assist?action=dictate&sample=question&language=en-IN"),
  );
  assert.deepEqual(await result.json(), {
    text: "Who is bringing the cake?",
    degraded: false,
  });
});
