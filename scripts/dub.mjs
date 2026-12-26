// One offline Content Studio job. Only the bundled synthetic Maa note is accepted.
import { loadEnvFile } from "node:process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
if (existsSync(".env.local")) loadEnvFile(".env.local");
const out = "public/samples/maa-dub.wav";
const state = ".dub-job";
const key = process.env.SARVAM_API_KEY;
async function step(path, method = "GET", payload) {
  const r = await fetch("https://api.sarvam.ai/dubbing/jobs" + path, {
    method,
    headers: {
      "api-subscription-key": key,
      "content-type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("Content Studio HTTP " + r.status);
  return (await r.json()).data;
}
async function main() {
  if (existsSync(out) || !key)
    throw Error("Output already exists or no key set.");
  let id;
  if (existsSync(state)) id = readFileSync(state, "utf8").trim();
  else {
    const job = await step("", "POST", {
      src_lang: "hi-IN",
      target_langs: ["en-IN"],
      export_options: ["audio"],
      voice_cloning: false,
      num_speakers: 1,
      voice_id: "ishita",
      editor_flow: false,
      job_name: "Ghar Ki Awaaz • Maa sample",
    });
    if (!job.upload_url.startsWith("https://"))
      throw Error("Missing signed upload.");
    const put = await fetch(job.upload_url, {
      method: "PUT",
      body: readFileSync("public/samples/maa.wav"),
      headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "audio/wav" },
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (!put.ok) throw Error("Studio upload HTTP " + put.status);
    id = job.job_id;
    writeFileSync(state, id);
    await step("/" + encodeURIComponent(id) + "/start", "POST");
  }
  for (let i = 0; i < 20; i++) {
    await delay(15000);
    const job = await step("/" + encodeURIComponent(id) + "/live-status");
    console.log("Studio", job.status);
    if (job.status === "failed")
      throw Error("Dub failed. See Indus for details.");
    if (job.status !== "completed") continue;
    const { exports } = await step(
      "/" + encodeURIComponent(id) + "/export-status",
    );
    const audio = exports.find(
      (a) =>
        a.export_type === "audio" &&
        a.status === "completed" &&
        a.target_language === "en-IN" &&
        !a.is_stale,
    );
    if (!audio?.download_url?.startsWith("https://")) continue;
    const r = await fetch(audio.download_url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw Error("Download failed.");
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.toString("ascii", 0, 4) !== "RIFF")
      throw Error("Studio did not return WAV.");
    writeFileSync(out, bytes);
    console.log(
      "Saved synthetic dub.",
      r.headers.get("Content-Type"),
      bytes.length,
    );
    return;
  }
  throw Error("Timed out. Run again to resume this job.");
}
main().catch((e) => {
  console.error(e.message.split("https:")[0]);
  process.exitCode = 1;
});
