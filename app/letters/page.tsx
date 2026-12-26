"use client";
import { useRef, useState } from "react";
import { ArrowRight, Camera, FilePenLine, Upload, Volume2 } from "lucide-react";
import { Picker, Header } from "../family";
import { useRequest } from "../extra";
import { Player } from "../player";

async function photo(f: File) {
  if (!f.size || f.size > 15000000) throw Error("Choose an image under 15 MB.");
  const bitmap = await createImageBitmap(f);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(Error("Choose a smaller photo.")),
        "image/jpeg",
        0.85,
      ),
    );
  } finally {
    bitmap.close();
  }
}
export default function Letters() {
  const { request, busy, setError, feedback } = useRequest();
  const [from, setFrom] = useState("hi-IN"),
    [to, setTo] = useState("en-IN");
  const [image, setImage] = useState<Blob>(),
    [src, setSrc] = useState(""),
    [draft, setDraft] = useState("");
  const [out, setOut] = useState<{ translated: string; audio: string }>();
  const camera = useRef<HTMLInputElement>(null),
    upload = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false),
    [scanned, setScanned] = useState(false);
  async function pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    setError("");
    setPreparing(true);
    try {
      const converted = await photo(file);
      if (src.startsWith("blob:")) URL.revokeObjectURL(src);
      setImage(converted);
      setSrc(URL.createObjectURL(converted));
    } catch {
      setError("Could not read the photo. Choose a JPG or PNG under 15 MB.");
    } finally {
      setPreparing(false);
    }
  }
  function scan(sample = false) {
    void request<{ text: string }>(
      "letter?" +
        new URLSearchParams({
          from: sample ? "hi-IN" : from,
          to,
          sample: sample ? "chai" : "",
        }),
      sample ? null : image!,
      "Reading handwriting with Sarvam Vision…",
      (r) => {
        if (sample) {
          if (src.startsWith("blob:")) URL.revokeObjectURL(src);
          setSrc("/samples/chai.jpg");
          setFrom("hi-IN");
          setImage(undefined);
        }
        setScanned(true);
        setDraft(r.text);
        window.scrollTo({ top: 0 });
      },
    );
  }
  function listen() {
    void request<{ translated: string; audio: string }>(
      "letter?" + new URLSearchParams({ from, to, edit: "1" }),
      draft,
      "Translating and recording the reading…",
      (r) => setOut(r),
    );
  }
  return (
    <>
      <Header page="letters" />
      <main>
        <section className="intro">
          <h1>
            In their <em>handwriting.</em>
          </h1>
          <p>Turn a family letter or recipe into words you can hear.</p>
        </section>
        {feedback}
        <div className="grid start" inert={!!busy || preparing}>
          <section className="card box capture letters">
            {!scanned ? (
              <>
                <h2>Photograph a page</h2>
                <div className="duo">
                  <Picker title="Written in" value={from} set={setFrom} />
                  <Picker title="Read in" value={to} set={setTo} />
                </div>
                {image ? (
                  <>
                    <img
                      className="preview"
                      src={src}
                      alt="Your selected page"
                    />
                    <button className="primary" onClick={() => scan()}>
                      Read this page <ArrowRight size={17} />
                    </button>
                    <button
                      className="linky"
                      onClick={() => {
                        URL.revokeObjectURL(src);
                        setImage(undefined);
                        setSrc("");
                      }}
                    >
                      Choose a different page
                    </button>
                  </>
                ) : (
                  <>
                    <input
                      ref={camera}
                      type="file"
                      capture="environment"
                      accept="image/*"
                      hidden
                      onChange={(e) => pick(e.target)}
                    />
                    <input
                      ref={upload}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={(e) => pick(e.target)}
                    />
                    <button
                      className="camera"
                      onClick={() => camera.current?.click()}
                    >
                      <span className="mic">
                        <Camera size={32} />
                      </span>
                      Take a photo
                    </button>
                    <button
                      className="outline"
                      onClick={() => upload.current?.click()}
                    >
                      <Upload size={16} />
                      Upload a photo
                    </button>
                  </>
                )}
                <small>
                  One clear page. Use a photo you have permission to share.
                  Sarvam processes it as a document job.
                </small>
              </>
            ) : (
              <>
                <div className="row">
                  <h2>Check the words</h2>
                  <a className="linky" href="/letters">
                    New page
                  </a>
                </div>
                <p className="hint">
                  Correct any handwriting mistakes before listening.
                </p>
                <textarea
                  value={draft}
                  lang={from}
                  aria-label="Editable transcription"
                  rows={8}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setOut(undefined);
                  }}
                />
                <small>{draft.length} / 1,200 characters</small>
                <Picker
                  title="Read in"
                  value={to}
                  set={(v) => {
                    setTo(v);
                    setOut(undefined);
                  }}
                />
                <button
                  className="primary"
                  disabled={!draft.trim() || draft.length > 1200}
                  onClick={listen}
                >
                  <Volume2 size={18} />{" "}
                  {from === to ? "Read aloud" : "Translate & read aloud"}
                </button>
              </>
            )}
          </section>
          {out ? (
            <section className="card box">
              <p className="eyebrow">
                <Volume2 size={16} /> Your reading
              </p>
              <p className="translated lines" lang={to}>
                {out.translated}
              </p>
              <Player
                src={"data:audio/wav;base64," + out.audio}
                label="the page"
              />
              <small>
                Bulbul v4 Flash · Double-check names and measurements against
                the original.
              </small>
            </section>
          ) : scanned ? (
            <div className="card original">
              <img src={src} alt="Page being transcribed" />
            </div>
          ) : (
            <article className="card sample">
              <div className="art chai">
                <img
                  src="/samples/chai.jpg"
                  alt="Handwritten Hindi ginger tea recipe"
                />
              </div>
              <div className="sampleBody">
                <h2>Adrak wali chai</h2>
                <p className="hint">
                  Try a handwritten Hindi recipe. Check the words and hear the
                  steps in your language.
                </p>
                <button className="primary" onClick={() => scan(true)}>
                  <FilePenLine size={17} /> Try the sample recipe
                </button>
              </div>
            </article>
          )}
        </div>
        <p className="assistHint">Document AI · Sarvam Translate · Bulbul</p>
      </main>
    </>
  );
}
