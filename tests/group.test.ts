import test from "node:test";
import assert from "node:assert/strict";
import { verifyGroup, transcriptOnly } from "../lib/group";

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
test("Hindi names stay in the script spoken even if the model returns Latin names", () => {
  const said = [
    {
      ...rows[0],
      transcript:
        "मैं मीरा बोल रही हूँ। रविवार को दादी का जन्मदिन है। चलो, तभी वीडियो कॉल करते हैं।",
    },
    { ...rows[1], transcript: "मैं रोहन हूँ। मैं केक ले आऊँगा।" },
  ];
  const data = verifyGroup(
    {
      ...report,
      speakers: [
        { id: "0", name: "Meera", introduction: "मैं मीरा बोल रही हूँ।" },
        { id: "1", name: "Rohan", introduction: "मैं रोहन हूँ।" },
      ],
      tasks: [
        { owner: "0", action: "", commitment: "" },
        {
          owner: "0",
          action: "Call",
          commitment: "चलो, तभी वीडियो कॉल करते हैं।",
        },
        {
          owner: "0",
          action: "Call",
          commitment: "रविवार को दादी का जन्मदिन है।",
        },
        { owner: "1", action: "Bring cake", commitment: "मैं केक ले आऊँगा।" },
      ],
    },
    said,
  );
  assert.deepEqual(
    data.people.map((p) => p.name),
    ["मीरा", "रोहन"],
  );
  assert.deepEqual(
    data.tasks.map((t) => t.owner),
    ["", "1"],
  );
});
test("a partial report has the real transcript and a visible error only", () => {
  const result = transcriptOnly(rows, "Service unavailable");
  assert.equal(result.warning, "Service unavailable");
  assert.equal(result.rows, rows);
  assert.deepEqual(
    result.people.map((p) => p.name),
    ["", ""],
  );
  assert.equal(result.answer, "");
});
test("explicit first-turn introductions survive a missing summary, mentions do not", () => {
  const phrases = [
    "नमस्ते, मैं मीरा बोल रही हूँ।",
    "मैं रोहन हूँ। मैं केक ले आऊँगा।",
    "Hello, my name is Maya.",
    "Is Maya there?",
    "मैं ठीक हूँ।",
  ];
  const group = phrases.map((transcript, i) => ({
    ...rows[0],
    speaker_id: String(i),
    transcript,
  }));
  const partial = transcriptOnly(group, "Try again");
  assert.deepEqual(
    partial.people.map((p) => p.name),
    ["मीरा", "रोहन", "Maya", "", ""],
  );
  const data = verifyGroup(
    {
      sourceLine: "2",
      answer: "7 PM",
      speakers: [{ id: 1, name: "Rohan", introduction: "मैं रोहन हूँ।" }],
      tasks: [null, { action: "Call", owner: 1, commitment: "मैं रोहन हूँ।" }],
    },
    group,
  );
  assert.equal(data.evidence, group[1]);
  assert.equal(data.tasks.find((t) => t.action === "Call")?.owner, "");
});
test("unassigned summaries retain only direct first-person promises", () => {
  const clip = [
    { ...rows[0], transcript: "मैं रोहन हूँ। मैं केक ले आऊँगा। मैं आइसक्रीम नहीं लाऊँगा।" },
    {
      ...rows[1],
      transcript: "I will call. I will not shop. Will you bring flowers?",
    },
  ];
  const result = verifyGroup({ ...report, tasks: [] }, clip);
  assert.deepEqual(
    result.tasks.map((t) => t.commitment),
    ["मैं केक ले आऊँगा।", "I will call."],
  );
});
