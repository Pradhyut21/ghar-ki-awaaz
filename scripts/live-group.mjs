// Public sample only, no credentials required. Uses the deployed host's credits.
import assert from "node:assert/strict";
const origin = new URL(process.argv[2] || "http://localhost:3000").origin;
async function post(path, data) {
  const res = await fetch(origin + "/api/" + path, {
    method: "POST",
    headers: { "X-Ghar": "1", origin, connection: "close" },
    body: data ? JSON.stringify(data) : null,
    redirect: "error",
    signal: AbortSignal.timeout(145000),
  });
  const body = await res.json();
  if (!res.ok) throw Error("HTTP " + res.status + " " + body.error);
  assert.match(res.headers.get("cache-control") || "", /no-store/);
  return body;
}
const r = await post("group?sample=family&from=hi-IN&to=en-IN&count=2");
console.log(r.people, r.question, r.answer, r.tasks, r.warning || "");
assert.deepEqual(r.people.map((p) => p.name).sort(), ["मीरा", "रोहन"].sort());
assert(
  r.people.every((p) =>
    r.rows.some(
      (row) => row.speaker_id === p.id && row.transcript.includes(p.intro),
    ),
  ),
);
const discussion = r.rows
  .map(
    (row) =>
      r.people.find((p) => p.id === row.speaker_id).name +
      " — " +
      row.transcript,
  )
  .join("\n");
const { text: question } = await post(
  "assist?action=dictate&sample=question&language=en-IN",
);
assert.match(question, /cake/i);
const { answer } = await post("assist?action=ask&language=en-IN", {
  question,
  discussion,
});
console.log(question, answer);
assert.match(answer, /Rohan|रोहन/i);
const { audio } = await post("assist?action=speak&language=en-IN", {
  text: answer,
});
assert.equal(Buffer.from(audio, "base64").toString("ascii", 0, 4), "RIFF");
assert(/7|seven/i.test(r.answer));
if (r.alternate)
  console.warn("105B answer incomplete. Gemma returned the displayed summary.");
console.log(
  "Verified group report, dictated question, follow-up and spoken answer.",
);
