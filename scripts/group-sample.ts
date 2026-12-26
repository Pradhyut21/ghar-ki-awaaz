import { speak } from "../lib/sarvam";
import { validateWav, encodeWav } from "../lib/wav";
import { existsSync, writeFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
if (existsSync(".env.local")) loadEnvFile(".env.local");
async function seed() {
  const path = "public/samples/family.wav";
  if (existsSync(path)) return;
  const lines = [
    [
      "roopa_hi_companion",
      "नमस्ते, मैं मीरा बोल रही हूँ। रविवार को दादी का जन्मदिन है। केक कौन लाएगा?",
    ],
    [
      "aditya_hi_conversational",
      "मैं रोहन हूँ। मैं केक ले आऊँगा। हम दादी को कितने बजे फ़ोन करें?",
    ],
    [
      "roopa_hi_companion",
      "शाम को सात बजे सब खाली हैं। चलो तभी वीडियो कॉल करते हैं।",
    ],
  ];
  const chunks: Buffer[] = [];
  for (const [speaker, text] of lines) {
    const data = Buffer.from(await speak(text, "hi-IN", speaker), "base64");
    validateWav(data);
    chunks.push(data.subarray(44), Buffer.alloc(14080));
  }
  const pcm = Buffer.concat(chunks);
  const samples = new Float32Array(pcm.length / 2);
  for (let i = 0; i < samples.length; i++)
    samples[i] = pcm.readInt16LE(i * 2) / 32768;
  const bytes = encodeWav(samples);
  console.log("Family sample", validateWav(bytes), "s");
  writeFileSync(path, bytes);
}
seed().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
