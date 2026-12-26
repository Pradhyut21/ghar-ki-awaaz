import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { POST } from "../app/api/voice/route";
import { encodeWav, MAX_WAV_BYTES } from "../lib/wav";

// Exercise the actual route, WAV validator and provider adapters. Only the
// network boundary is replaced, including on tests that expect zero calls.
const env = process.env;
const originalFetch = globalThis.fetch;
const offlineKey = "offline-test-marker";
const privateMarker = "private-provider-diagnostics";
const wav = encodeWav(new Float32Array(16000).fill(0.01));
let now = 0;
let calls: string[];
let upstream: (path: string) => Response;

beforeEach(() => {
  process.env = { NODE_ENV: "test", SARVAM_API_KEY: offlineKey };
  now += 3_600_001; // Move past both rolling limits without touching their state.
  mock.method(Date, "now", () => now);
  calls = [];
  upstream = () => {
    throw new Error("Unexpected provider call");
  };
  globalThis.fetch = async (url, init) => {
    const path = new URL(new Request(url, init).url).pathname;
    calls.push(path);
    return upstream(path);
  };
});

afterEach(() => {
  process.env = env;
  globalThis.fetch = originalFetch;
  mock.restoreAll();
});

function submit(
  query: Record<string, string> = {},
  body?: BodyInit,
  headers: Record<string, string> = {},
) {
  const params = new URLSearchParams({
    kind: "note",
    from: "hi-IN",
    to: "en-IN",
    ...query,
  });
  return POST(
    new Request("https://example.org/api/voice?" + params, {
      method: "POST",
      body,
      headers: {
        host: "example.org",
        origin: "https://example.org",
        "x-ghar": "1",
        ...headers,
      },
    }),
  );
}

async function check(response: Response, status: number) {
  assert.equal(response.status, status);
  const cache = response.headers.get("cache-control") ?? "";
  assert.match(cache, /private/);
  assert.match(cache, /no-store/);
  const body = await response.text();
  const exposed = body + JSON.stringify([...response.headers]);
  assert.ok(!exposed.includes(offlineKey));
  assert.ok(!exposed.includes(privateMarker));
  const payload = JSON.parse(body);
  if (status >= 400) {
    assert.deepEqual(Object.keys(payload), ["error"]);
    assert.ok(typeof payload.error === "string" && payload.error.trim());
  }
  return payload;
}

test("cross-origin, cross-site and unmarked submissions never reach the provider", async () => {
  const cases: Record<string, string>[] = [
    { origin: "https://elsewhere.example" },
    { "sec-fetch-site": "cross-site" },
    { "x-ghar": "" },
  ];
  for (const headers of cases) {
    await check(await submit({ sample: "maa" }, undefined, headers), 403);
  }
  assert.deepEqual(calls, []);
});

test("missing configuration fails visibly without sending audio", async () => {
  delete process.env.SARVAM_API_KEY;
  await check(await submit({ sample: "maa" }), 503);
  assert.deepEqual(calls, []);
});

test("personal notes and replies are disabled by default, even with valid WAVs", async () => {
  await check(await submit({}, wav), 403);
  await check(
    await submit({ kind: "reply", from: "en-IN", to: "hi-IN" }, wav),
    403,
  );
  assert.deepEqual(calls, []);
});

test("an enabled upload still needs bounded, valid PCM", async () => {
  process.env.PERSONAL_AUDIO_ENABLED = "true";
  await check(await submit({}), 413);
  await check(
    await submit({}, wav, { "content-length": String(MAX_WAV_BYTES + 1) }),
    413,
  );
  await check(await submit({}, new Uint8Array(MAX_WAV_BYTES + 1)), 413);
  await check(await submit({}, "invalid audio " + privateMarker), 400);
  await check(await submit({}, wav.slice(0, -2)), 400);
  assert.deepEqual(calls, []);
});

test("unsupported languages, identical languages and unknown operations fail before transcription", async () => {
  const cases: Record<string, string>[] = [
    { from: "xx-IN" },
    { to: "xx-IN" },
    { to: "hi-IN" },
    { kind: "other" },
  ];
  for (const params of cases) {
    await check(await submit({ sample: "maa", ...params }), 400);
  }
  assert.deepEqual(calls, []);
});

test("sample IDs must match the role and language and cannot be paths", async () => {
  for (const sample of ["../family.wav", "toString", "maa.wav", "reply"]) {
    await check(await submit({ sample }), 400);
  }
  await check(
    await submit({ sample: "papa", from: "en-IN", to: "hi-IN" }),
    400,
  );
  assert.deepEqual(calls, []);
});

test("the ninth local request returns a visible 429 with a rolling retry window", async () => {
  for (let i = 0; i < 8; i++)
    await check(await submit({ sample: "unknown" }), 400);
  now += 12_000;
  const response = await submit({ sample: "maa" });
  await check(response, 429);
  assert.equal(response.headers.get("retry-after"), "48");
  now += 48_000;
  await check(await submit({ sample: "unknown" }), 400);
  assert.deepEqual(calls, []);
});

test("upstream 429 preserves Retry-After without retrying or exposing provider details", async () => {
  upstream = () =>
    new Response(privateMarker + offlineKey, {
      status: 429,
      headers: { "Retry-After": "23", "x-debug": privateMarker },
    });
  const response = await submit({ sample: "papa" });
  const body = await check(response, 429);
  assert.match(body.error, /Saaras/);
  assert.equal(response.headers.get("retry-after"), "23");
  assert.deepEqual(calls, ["/speech-to-text"]);
});

test("sample note returns the selected quote and call brief without reasoning or raw audio", async () => {
  const transcript = "मैं घर पर हूँ। आज फोन करना।";
  const translated = "I am home. Call me today.";
  const brief = {
    summary: ["They are home.", "They ask for a call."],
    reminders: ["Call today."],
    questions: ["How was the trip?", "When can we talk?"],
  };
  const answers = {
    call: { type: "noul", noul: 0.91 },
    evidence: { type: "choice", choice: "L2" },
  };
  const message = {
    content: JSON.stringify(brief),
    reasoning_content: privateMarker,
  };
  const data: Record<string, unknown> = {
    "/speech-to-text": { transcript, metadata: privateMarker },
    "/translate": { translated_text: translated },
    "/v2/chat/completions": { choices: [{ finish_reason: "stop", message }] },
    "/v2/systemone": { answers },
  };
  upstream = (path) => Response.json(data[path]);
  const result = await check(await submit({ sample: "maa" }), 200);
  assert.deepEqual(result, {
    transcript,
    translated,
    ...brief,
    quote: "Call me today.",
    probability: 0.91,
    ms: 0,
  });
  assert.deepEqual(calls.sort(), Object.keys(data).sort());
});

test("sample reply only returns the transcript, translation, synthesized audio and elapsed time", async () => {
  const audio = Buffer.from(wav).toString("base64");
  const transcript = "I will call you tonight.";
  const translated = "मैं आज रात फोन करूँगा।";
  const data: Record<string, unknown> = {
    "/speech-to-text": { transcript },
    "/translate": { translated_text: translated },
    "/text-to-speech": { audios: [audio], debug: privateMarker },
  };
  upstream = (path) => Response.json(data[path]);
  const result = await check(
    await submit({
      from: "en-IN",
      to: "hi-IN",
      kind: "reply",
      sample: "reply",
    }),
    200,
  );
  assert.deepEqual(result, { transcript, translated, audio, ms: 0 });
  assert.deepEqual(calls, Object.keys(data));
});
