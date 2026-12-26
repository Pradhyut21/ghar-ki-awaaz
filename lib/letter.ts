import { z } from "zod";
import { setTimeout as wait } from "node:timers/promises";
import { sarvamPost, SarvamError } from "./sarvam";

const stage = "Document AI";
const page = z.object({
  blocks: z.array(
    z.object({ text: z.string(), reading_order: z.number().optional() }),
  ),
});
export async function readLetter(image: Blob, language: string) {
  const data = new FormData();
  data.set("file", image, "letter.jpg");
  data.set("model", "sarvam-vision-v1");
  data.set("language", language);
  data.set("content_type", "handwritten");
  data.set("output_format", "json");
  const job = await sarvamPost(
    stage,
    "/doc-ai/v1/job/parse",
    data,
    z.object({ job_id: z.string().min(1) }),
    20000,
  );
  const id = encodeURIComponent(job.job_id);
  for (let i = 0; i < 12; i++) {
    await wait(5000);
    const { status } = await sarvamPost(
      stage,
      `/doc-ai/v1/job/${id}/status`,
      undefined,
      z.object({ status: z.string() }),
    );
    if (["failed", "partially_completed", "rejected"].includes(status))
      throw new SarvamError(
        "Document AI could not read the whole photo. Try a brighter, closer crop.",
        422,
      );
    if (status !== "completed") continue;
    const r = await sarvamPost(
      stage,
      `/doc-ai/v1/job/${id}/results`,
      undefined,
      z.object({ documents: z.array(z.object({ pages: z.array(page) })) }),
    );
    const text = r.documents
      .flatMap((d) => d.pages)
      .flatMap((p) =>
        p.blocks.sort(
          (a, b) => (a.reading_order || 0) - (b.reading_order || 0),
        ),
      )
      .map((b) => b.text.trim())
      .filter(Boolean)
      .join("\n");
    if (!text)
      throw new SarvamError("No handwriting found. Try a closer photo.", 422);
    return text;
  }
  throw new SarvamError(
    "Document AI is still busy. Try a smaller photo later.",
    504,
  );
}
