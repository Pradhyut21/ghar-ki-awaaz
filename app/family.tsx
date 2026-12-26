"use client";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Download,
  Headphones,
  Heart,
  Languages,
  LoaderCircle,
  LockKeyhole,
  MessageCircleHeart,
  Mic,
  Phone,
  Share2,
  Square,
  Upload,
  X,
  UsersRound,
  MailOpen,
} from "lucide-react";
import { languages, nameOf } from "@/lib/languages";
import type { Note, Reply, Action } from "@/lib/types";
import { useRecorder } from "@/lib/use-recorder";
import { Player, time } from "./player";
import { CallCards } from "./call-cards";

export function Picker({
  title,
  value,
  set,
}: {
  title: string;
  value: string;
  set: (s: string) => void;
}) {
  return (
    <label className="picker">
      {title}
      <span>
        <select
          value={value}
          onChange={(e) => set(e.target.value)}
          aria-label={title}
        >
          {languages.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
              {l.name !== l.native ? " · " + l.native : ""}
            </option>
          ))}
        </select>
        <ChevronDown size={17} />
      </span>
    </label>
  );
}
const levels = [
  5, 8, 6, 12, 19, 11, 6, 14, 18, 29, 19, 10, 20, 38, 26, 16, 29, 45, 30, 22,
  11, 19, 13, 7,
];
function Ribbon({ level }: { level: number }) {
  return (
    <span className="ribbon" aria-hidden>
      {levels.map((h, i) => (
        <i key={i} style={{ height: h * (level < 0 ? 1 : 0.35 + level * 2) }} />
      ))}
    </span>
  );
}
type Recorder = ReturnType<typeof useRecorder>;
export function Input({
  r,
  submit,
  reply,
  personal,
  group = false,
}: {
  r: Recorder;
  submit: () => void;
  reply: boolean;
  personal: boolean;
  group?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!r.file) {
      setUrl("");
      return;
    }
    const src = URL.createObjectURL(r.file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [r.file]);
  if (!personal)
    return (
      <p className="notice">
        Personal recordings are off. Try a sample to explore the app.
      </p>
    );
  if (r.pending)
    return (
      <div className="center">
        <LoaderCircle className="spin" />
        <p>Preparing audio…</p>
        <button className="linky" onClick={r.clear}>
          Cancel
        </button>
      </div>
    );
  if (r.file)
    return (
      <div className="review">
        <strong>
          {reply ? "Listen to your reply" : "Review your voice note"}
        </strong>
        {url && <Player src={url} label="your recording" />}
        <button className="primary" onClick={submit}>
          {group
            ? "Find speakers & answers"
            : reply
              ? "Translate & speak"
              : "Understand this note"}{" "}
          <ArrowRight size={18} />
        </button>
        <button className="linky muted" onClick={r.clear}>
          Discard recording
        </button>
      </div>
    );
  return (
    <div className={"record " + (r.recording ? "live" : "")}>
      <button
        className="recordTarget"
        onClick={() => {
          if (r.recording) r.stop();
          else {
            document.querySelectorAll("audio").forEach((a) => a.pause());
            void r.start();
          }
        }}
      >
        <span className="visual">
          <Ribbon level={r.recording ? r.level : -1} />
          <span className="mic">
            {r.recording ? (
              <Square size={26} fill="currentColor" />
            ) : (
              <Mic size={35} />
            )}
          </span>
          <Ribbon level={r.recording ? r.level : -1} />
        </span>
        <strong>
          {r.recording
            ? "Tap to stop"
            : reply
              ? "Record a reply"
              : "Tap to record"}
        </strong>
        <small>
          {r.recording ? time(r.seconds) + " / 0:25" : "Up to 25 seconds"}
        </small>
      </button>
      {!r.recording && (
        <>
          <div className="or">or</div>
          <input
            hidden
            ref={input}
            type="file"
            accept="audio/*,.m4a,.ogg,.mp3,.wav,.webm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void r.load(f);
              e.target.value = "";
            }}
          />
          <button className="outline" onClick={() => input.current?.click()}>
            <Upload size={18} /> Upload{" "}
            {group ? "a conversation" : reply ? "a reply" : "a voice note"}
          </button>
        </>
      )}
      {r.error && <p role="alert">{r.error}</p>}
    </div>
  );
}

function Sample({ use, to }: { use: (id: string) => void; to: string }) {
  const [dad, setDad] = useState(false);
  const id = dad ? "papa" : "maa",
    who = dad ? "Papa" : "Maa";
  return (
    <article className="card sample">
      <div className="art">
        <img
          src={"/" + id + ".webp"}
          alt={who + " speaking into a phone on the terrace"}
        />
        <span className="sampleTag">
          <Headphones size={15} /> Try a sample
        </span>
      </div>
      <div className="sampleBody">
        <div className="row">
          <div aria-live="polite">
            <h2>A note from {who}</h2>
            <small>
              Hindi <ArrowRight size={13} /> {nameOf(to)}
            </small>
          </div>
          <div className="arrows">
            {[false, true].map((next) => (
              <button
                key={String(next)}
                className="round"
                aria-label={next ? "Next sample" : "Previous sample"}
                onClick={() => setDad(!dad)}
              >
                {next ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            ))}
          </div>
        </div>
        <Player
          key={id}
          src={"/samples/" + id + ".wav"}
          label={who + "’s Hindi sample"}
        />
        <button className="primary" onClick={() => use(id)}>
          Understand this note <ArrowRight size={18} />
        </button>
      </div>
    </article>
  );
}
function CallCard({ note, to }: { note: Note; to: string }) {
  const yes = note.probability >= 0.5;
  return (
    <div className="call">
      <p className="eyebrow">
        <Phone size={16} /> Should I call today?
      </p>
      <div className="row">
        <h2>{yes ? "Yes, give them a call." : "It can wait."}</h2>
        <strong className="confidence">
          {Math.round(100 * note.probability)}% yes
        </strong>
      </div>
      <blockquote lang={to}>“{note.quote}”</blockquote>
      <small>Prism’s estimate from the wording. You know them best.</small>
    </div>
  );
}
function Brief({
  note,
  from,
  to,
  sample,
}: {
  note: Note;
  from: string;
  to: string;
  sample: string;
}) {
  return (
    <article className="card box brief">
      <p className="eyebrow">
        <Languages size={17} /> In {nameOf(to)}
      </p>
      <p className="translated" lang={to}>
        {note.translated}
      </p>
      {sample === "maa" && to === "en-IN" && (
        <details className="dub">
          <summary>Hear Maa’s sample in English</summary>
          <Player src="/samples/maa-dub.wav" label="English dub" />
          <small>
            Pre-dubbed by Content Studio with a preset voice. Wording may
            differ.
          </small>
        </details>
      )}
      <details>
        <summary>Original {nameOf(from)} transcript</summary>
        <p lang={from}>{note.transcript}</p>
      </details>
      <hr />
      <h3>
        <AudioLines /> In two lines
      </h3>
      <div lang={to}>
        {note.summary.map((s, i) => (
          <p key={i}>{s}</p>
        ))}
      </div>
      <h3>
        <Bookmark /> Things to remember
      </h3>
      {note.quotedReminder && <small>Direct request picked by Prism</small>}
      {note.reminders.length ? (
        <ul lang={to}>
          {note.reminders.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      ) : (
        <p>No specific reminders in this note.</p>
      )}
      <small>
        Health mentions are reminders only. Check details with your family.
      </small>
      <h3>
        <MessageCircleHeart /> Ask on your call
      </h3>
      <ol lang={to}>
        {note.questions.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      {sample === "maa" && <CallCards language={from} rehearse />}
      <details>
        <summary>How this was made · {(note.ms / 1000).toFixed(1)}s</summary>
        <p>
          Saaras v4 transcribed the audio. Sarvam Translate translated it.
          Sarvam 105B wrote your summary, reminders and questions. Prism
          estimated the chance of a “yes” and picked a line from the
          translation.
        </p>
      </details>
    </article>
  );
}
function Playback({
  reply,
  from,
  to,
  reset,
}: {
  reply: Reply;
  from: string;
  to: string;
  reset: () => void;
}) {
  const [src, setSrc] = useState(""),
    [message, setMessage] = useState("");
  const file = useRef<File | null>(null);
  useEffect(() => {
    const f = new File(
      [Uint8Array.from(atob(reply.audio), (x) => x.charCodeAt(0))],
      "family-reply.wav",
      { type: "audio/wav" },
    );
    const url = URL.createObjectURL(f);
    file.current = f;
    setSrc(url);
    return () => {
      URL.revokeObjectURL(url);
      file.current = null;
    };
  }, [reply.audio]);
  return (
    <div className="card box">
      <p className="eyebrow">
        <Check size={17} /> Your reply in {nameOf(from)}
      </p>
      <p className="translated" lang={from}>
        {reply.translated}
      </p>
      {src && <Player src={src} label="translated reply" />}
      <details>
        <summary>Your words in {nameOf(to)}</summary>
        <p lang={to}>{reply.transcript}</p>
      </details>
      <p className="hint">Spoken by Bulbul v4 Flash. Listen before sharing.</p>
      <div className="row buttons">
        <a className="primary" href={src} download="family-reply.wav">
          <Download size={17} />
          Save audio
        </a>
        {src &&
          file.current &&
          typeof navigator !== "undefined" &&
          navigator.canShare?.({ files: [file.current] }) && (
            <button
              className="outline"
              onClick={async () => {
                try {
                  await navigator.share({ files: [file.current!] });
                } catch (e) {
                  if ((e as Error).name !== "AbortError")
                    setMessage(
                      "Sharing failed. Save the file and share it in your messaging app.",
                    );
                }
              }}
            >
              <Share2 size={17} />
              Share
            </button>
          )}
      </div>
      {message && <p role="alert">{message}</p>}
      <button className="linky" onClick={reset}>
        Record another reply
      </button>
    </div>
  );
}
function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="help" onClick={() => ref.current?.showModal()}>
        <CircleHelp size={18} /> How it works
      </button>
      <dialog ref={ref} aria-labelledby="how">
        <div className="row">
          <h2 id="how">How it works</h2>
          <button
            className="round"
            onClick={() => ref.current?.close()}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>
        <ol>
          <li>
            Choose the language you hear and the one you read. Record or upload
            up to 25 seconds, or try a synthetic sample.
          </li>
          <li>
            Review the translation and two questions for your next call. The
            highlighted sentence comes directly from the translation.
          </li>
          <li>
            Reply in your language. Listen to the translated audio, then save or
            share it yourself.
          </li>
        </ol>
        <p>
          In Group talk, introduce yourselves and take turns. Check the
          suggested names and ask a follow-up. In Letters, check the handwriting
          before playing the reading.
        </p>
        <h3>
          <LockKeyhole /> Your family’s privacy
        </h3>
        <p>
          Only share a note with permission. Your audio goes to Sarvam when you
          submit it. This app keeps no recording history. Starting over clears
          the current note.
        </p>
        <small>
          Uploads up to 8 MB. WAV or MP3 works best. AI can mishear names, dates
          and tone.
        </small>
      </dialog>
    </>
  );
}

export function Header({ page }: { page: "voice" | "group" | "letters" }) {
  return (
    <header>
      <div className="nav">
        <a className="brand" href="/">
          <img src="/icon.svg" alt="" width={41} height={41} />
          Ghar Ki Awaaz
        </a>
        <nav aria-label="Family tools">
          <a href="/" aria-current={page === "voice" ? "page" : undefined}>
            <AudioLines size={17} />
            Voice notes
          </a>
          <a href="/group" aria-current={page === "group" ? "page" : undefined}>
            <UsersRound size={17} />
            Group talk
          </a>
          <a
            href="/letters"
            aria-current={page === "letters" ? "page" : undefined}
          >
            <MailOpen size={17} />
            Letters
          </a>
        </nav>
        <Help />
      </div>
    </header>
  );
}
export default function Family({ personal }: { personal: boolean }) {
  const r = useRecorder();
  const [from, setFrom] = useState("hi-IN"),
    [to, setTo] = useState("en-IN");
  const [note, setNote] = useState<Note>(),
    [reply, setReply] = useState<Reply>();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState<Action>(),
    [sample, setSample] = useState("");
  const [lock, setLock] = useState(0);
  const pending = useRef(false);
  const responseRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!lock) return;
    const id = setInterval(() => setLock((s) => Math.max(s - 1, 0)), 1000);
    return () => clearInterval(id);
  }, [lock > 0]);
  function reset() {
    r.clear();
    setNote(undefined);
    setReply(undefined);
    setSample("");
    setError("");
    window.scrollTo({ top: 0 });
  }
  function swap() {
    setFrom(to);
    setTo(from);
  }
  async function processNote(kind: Action, id = "") {
    if (pending.current || lock) return;
    pending.current = true;
    setError("");
    setBusy(kind);
    document.querySelectorAll("audio").forEach((a) => a.pause());
    const isNote = kind === "note";
    let a = isNote ? from : to,
      b = isNote ? to : from;
    if (isNote && id) {
      a = "hi-IN";
      b = to === "hi-IN" ? "en-IN" : to;
      setFrom(a);
      setTo(b);
      r.clear();
    }
    try {
      const params = new URLSearchParams({ from: a, to: b, kind, sample: id });
      const res = await fetch("/api/voice?" + params, {
        method: "POST",
        headers: { "X-Ghar": "1" },
        body: id ? null : r.file,
        signal: AbortSignal.timeout(93000),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 429)
        setLock(
          Math.min(
            3600,
            Math.max(1, Number(res.headers.get("Retry-After")) || 60),
          ),
        );
      if (!res.ok || !body) {
        setError(
          body?.error || "The service is unavailable. Please try again later.",
        );
        return;
      }
      r.clear();
      if (isNote) {
        setSample(id);
        setNote(body);
        window.scrollTo({ top: 0 });
      } else {
        setReply(body);
        requestAnimationFrame(() =>
          responseRef.current?.scrollIntoView({ block: "center" }),
        );
      }
    } catch {
      setError(
        "The connection was interrupted. Please check your network and try again.",
      );
    } finally {
      setBusy(undefined);
      pending.current = false;
    }
  }
  const alert =
    error || lock ? (
      <p role="alert">
        {error} {lock > 0 && "Try again in " + lock + "s."}
      </p>
    ) : null;
  const loading = (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={32} />
      <h2>
        {busy === "note" ? "Listening to the note…" : "Preparing your reply…"}
      </h2>
      <p>
        {busy === "note"
          ? "Transcribing, translating and finding things to talk about."
          : "Translating your words and creating spoken audio."}
      </p>
    </div>
  );
  const tools = (
    <Input
      personal={personal}
      r={r}
      reply={!!note}
      submit={() => processNote(note ? "reply" : "note")}
    />
  );
  return (
    <>
      <Header page="voice" />
      <main>
        {!note ? (
          <>
            <section className="intro">
              <h1>
                A little closer to <em>home.</em>
              </h1>
              <p>
                Understand a family voice note in your language. Reply in
                theirs.
              </p>
            </section>
            {alert}
            {busy ? (
              loading
            ) : (
              <div className="grid start">
                <section className="card box capture">
                  <h2>Translate a voice note</h2>
                  <div className="pair">
                    <Picker
                      title="They speak"
                      value={from}
                      set={(s) => (s === to ? swap() : setFrom(s))}
                    />
                    <button
                      className="swap"
                      aria-label="Swap languages"
                      onClick={swap}
                    >
                      <ArrowLeftRight size={18} />
                    </button>
                    <Picker
                      title="I understand"
                      value={to}
                      set={(s) => (s === from ? swap() : setTo(s))}
                    />
                  </div>
                  {tools}
                </section>
                <div
                  inert={r.recording || r.pending || !!lock}
                  className="sampleWrap"
                >
                  <Sample
                    use={(id) => processNote("note", id)}
                    to={to === "hi-IN" ? "en-IN" : to}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="resultTitle">
              <button className="linky" onClick={reset} disabled={!!busy}>
                <ArrowLeft size={17} /> New note
              </button>
              <h1>
                {sample
                  ? "A note from " + (sample === "maa" ? "Maa" : "Papa")
                  : "Your family note"}
              </h1>
              <span>
                {nameOf(from)} → {nameOf(to)}
              </span>
            </div>
            <div className="grid results">
              <Brief note={note} from={from} to={to} sample={sample} />
              <div className="rightCol">
                <CallCard note={note} to={to} />
                <div ref={responseRef} className="response">
                  {alert}
                  {busy ? (
                    loading
                  ) : reply ? (
                    <Playback
                      reply={reply}
                      from={from}
                      to={to}
                      reset={() => setReply(undefined)}
                    />
                  ) : (
                    <div className="card box reply">
                      <h2>Reply in {nameOf(to)}</h2>
                      <small>They’ll hear it in {nameOf(from)}.</small>
                      {to === "en-IN" &&
                        sample === "maa" &&
                        !r.recording &&
                        !r.pending &&
                        !r.file && (
                          <button
                            className="sampleReply"
                            onClick={() => processNote("reply", "reply")}
                          >
                            <Headphones size={16} /> Try a sample reply{" "}
                            <ArrowRight size={16} />
                          </button>
                        )}
                      {tools}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
        {!note && !busy && (
          <div inert={r.recording || r.pending || !!lock}>
            <CallCards key={from} language={from} />
          </div>
        )}
        <footer>
          <span>
            <LockKeyhole size={14} /> No recordings saved by this app
          </span>
          <span>
            Made with <Heart size={14} fill="currentColor" /> using Sarvam AI
          </span>
        </footer>
      </main>
    </>
  );
}
