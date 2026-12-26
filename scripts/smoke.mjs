import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) loadEnvFile(".env.local");
const key = process.env.SARVAM_API_KEY?.trim();
const base = "https://api.sarvam.ai";
const catalog = await fetch(base + "/v2/models", {
  signal: AbortSignal.timeout(15000),
});
if (!catalog.ok) throw Error("Sarvam catalogue HTTP " + catalog.status);
const { data } = await catalog.json();
for (const id of ["sarvam-105b", "sarvam-prism", "gemma4"]) {
  const entry = data.find((item) => item.id === id);
  console.log(id, entry?.status ?? (entry ? "listed" : "absent"));
  if (!entry) process.exitCode = 1;
}
if (!key) {
  console.warn("Live translation skipped. Set SARVAM_API_KEY in .env.local.");
  process.exitCode = 1;
} else {
  const res = await fetch(base + "/translate", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: {
      "api-subscription-key": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sarvam-translate:v1",
      input: "बेटा, आज शाम को फोन करोगे?",
      source_language_code: "hi-IN",
      target_language_code: "en-IN",
    }),
  });
  if (!res.ok) throw Error("Translation HTTP " + res.status);
  const { translated_text } = await res.json();
  if (!translated_text?.trim()) throw Error("Translation returned no text");
  console.log("Hindi → English", translated_text);
}
