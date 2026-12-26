import test from "node:test";
import assert from "node:assert/strict";
import { verifyGroup } from "../lib/group";

const rows = [
  {
    speaker_id: "0",
    transcript: "I'm Meera. Will you call?",
    start_time_seconds: 0,
    end_time_seconds: 3,
  },
  {
    speaker_id: "1",
    transcript: "Sure, I'll call at seven.",
    start_time_seconds: 4,
    end_time_seconds: 6,
  },
];
const report = {
  speakers: [
    { id: "0", name: "Meera", introduction: "I'm Meera" },
    { id: "1", name: "Meera", introduction: "I'm Meera" },
  ],
  question: "Who will call?",
  answer: "The second speaker",
  sourceLine: 2,
  tasks: [
    { owner: "1", action: "Call at seven", commitment: "I'll call at seven" },
    { owner: "0", action: "Help", commitment: "I'll call at seven" },
  ],
};
test("names and commitments require a verbatim phrase from that speaker", () => {
  const checked = verifyGroup(report, rows);
  assert.deepEqual(
    checked.people.map((p) => p.name),
    ["Meera", ""],
  );
  assert.deepEqual(
    checked.tasks.map((t) => t.owner),
    ["1", ""],
  );
  assert.deepEqual(checked.evidence, rows[1]);
});
test("no extra speakers or invented quotes in group evidence", () => {
  const checked = verifyGroup(
    {
      ...report,
      speakers: [{ id: "x", name: "Sid", introduction: "This is Sid" }],
      sourceLine: 100,
    },
    rows,
  );
  assert.deepEqual(
    checked.people.map((p) => p.name),
    ["", ""],
  );
  assert.equal(checked.evidence, null);
  assert.throws(() => verifyGroup({ ...report, answer: "" }, rows));
});
