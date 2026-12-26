import { SarvamAIClient } from "sarvamai";
import { loadEnvFile } from "node:process";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";
if (existsSync(".env.local")) loadEnvFile(".env.local");
if (!process.env.SARVAM_API_KEY) throw Error("Missing SARVAM_API_KEY");
const client = new SarvamAIClient({
  apiSubscriptionKey: process.env.SARVAM_API_KEY,
});
mkdirSync("public/samples", { recursive: true });
for (const [id, speaker, text] of [
  [
    "maa",
    "roopa_hi_companion",
    "बेटा, आज मैंने तुम्हारी पसंद के आलू के पराठे बनाए। कल मेरी डॉक्टर से मुलाकात है। आज शाम को फोन करोगे?",
  ],
  [
    "papa",
    "aditya_hi_conversational",
    "बेटा, छत पर पहला गुलाब खिला है। रविवार को घर आओगे तो साथ में चाय पिएँगे।",
  ],
]) {
  const path = "public/samples/" + id + ".wav";
  if (existsSync(path)) continue;
  try {
    const { audios } = await client.textToSpeech.convert(
      {
        text,
        speaker,
        language_code: "hi-IN",
        model: "bulbul:v4-flash",
        speech_sample_rate: 16000,
      },
      { maxRetries: 0, timeoutInSeconds: 20 },
    );
    const bytes = Buffer.from(audios[0], "base64");
    if (
      bytes.subarray(0, 4).toString() !== "RIFF" ||
      bytes.subarray(36, 40).toString() !== "data"
    )
      throw Error("WAV header");
    console.log(id, (bytes.length - 44) / 32000, "s");
    writeFileSync(path, bytes);
  } catch (e) {
    console.error("Sample generation failed", e.statusCode ?? e.name);
    process.exitCode = 1;
    break;
  }
}
