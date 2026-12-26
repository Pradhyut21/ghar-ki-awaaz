"use client";
import { useState } from "react";
import {
  ArrowRight,
  Headphones,
  ListChecks,
  Mic,
  PencilLine,
  Square,
  UsersRound,
  Volume2,
  X,
} from "lucide-react";
import { Header, Input, Picker } from "../family";
import { Player, time } from "../player";
import { useRequest } from "../extra";
import { useRecorder } from "@/lib/use-recorder";
import { nameOf } from "@/lib/languages";
import type { verifyGroup } from "@/lib/group";
type Report = ReturnType<typeof verifyGroup> & {
  warning?: string;
  alternate?: boolean;
  sample?: boolean;
};

function Conversation({
  report,
  to,
  from,
  personal,
}: {
  report: Report;
  to: string;
  from: string;
  personal: boolean;
}) {
  const [people, setPeople] = useState(report.people),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(""),
    [audio, setAudio] = useState(""),
    [warning, setWarning] = useState("");
  const { request, busy, feedback } = useRequest();
  const r = useRecorder();
  function who(id: string) {
    const i = people.findIndex((p) => p.id === id);
    return i < 0 ? "Unassigned" : people[i].name.trim() || "Speaker " + (i + 1);
  }
  function dictate(sample = false) {
    if (!sample && !r.file) return;
    void request<{ text: string; degraded: boolean }>(
      "assist?action=dictate&language=" +
        to +
        (sample ? "&sample=question" : ""),
      sample ? null : r.file,
      "Cleaning up your question…",
      (res) => {
        setQuestion(res.text);
        setAnswer("");
        setAudio("");
        setWarning(
          res.degraded
            ? "Dictate returned raw speech. Check the wording."
            : "Dictate prepared a draft. Edit it before asking.",
        );
        r.clear();
      },
    );
  }
  function ask(prompt = question) {
    const discussion = report.rows
      .map((e) => who(e.speaker_id) + " — " + e.transcript)
      .join("\n");
    void request<{ answer: string }>(
      "assist?action=ask&language=" + to,
      JSON.stringify({ discussion, question: prompt }),
      "Checking what everyone said…",
      (res) => {
        setAnswer(res.answer);
        setAudio("");
        setWarning("");
      },
    );
  }
  function listen() {
    void request<{ audio: string }>(
      "assist?action=speak&language=" + to,
      JSON.stringify({ text: answer || report.answer }),
      "Preparing spoken answer…",
      (res) => setAudio("data:audio/wav;base64," + res.audio),
    );
  }
  return (
    <>
      <div className="resultTitle">
        <a className="linky" href="/group">
          ← New conversation
        </a>
        <h1>Who said what?</h1>
        <span>
          {people.length} {people.length === 1 ? "voice" : "voices"} ·{" "}
          {nameOf(from)}
        </span>
      </div>
      <div className="grid results groupResults">
        <section className="card box">
          <p className="eyebrow">
            <UsersRound size={17} /> Speakers
          </p>
          <p className="hint">
            Names come from introductions. Edit a label to correct it throughout
            the transcript.
          </p>
          {people.map((p, i) => (
            <label key={p.id} className="person">
              <span className="number">{i + 1}</span>
              <span>
                <input
                  aria-label={"Name for speaker " + (i + 1)}
                  value={p.name}
                  placeholder={"Speaker " + (i + 1)}
                  maxLength={45}
                  disabled={!!busy}
                  onChange={(e) => {
                    setAnswer("");
                    setAudio("");
                    setPeople(
                      people.map((x) =>
                        x.id === p.id ? { ...x, name: e.target.value } : x,
                      ),
                    );
                  }}
                />
                <small lang={from}>
                  {p.intro ? "“" + p.intro + "”" : "No clear introduction"}
                </small>
              </span>
              <PencilLine size={16} />
            </label>
          ))}
          <h3>Conversation</h3>
          {report.rows.map((e, i) => (
            <div className="bubble" key={i}>
              <div className="row">
                <strong>{who(e.speaker_id)}</strong>
                <small>{time(e.start_time_seconds)}</small>
              </div>
              <p lang={from}>{e.transcript}</p>
            </div>
          ))}
          <small>
            Saaras separates voices in this clip. Overlapping speech can merge
            speakers.
          </small>
        </section>
        <div className="rightCol">
          {report.warning && (
            <p role="alert">
              {report.warning}{" "}
              {!report.answer &&
                "You can still edit the speaker labels and ask about the transcript."}
            </p>
          )}
          {report.answer && (
            <section className="call">
              <p className="eyebrow">
                A possible answer ·{" "}
                {report.alternate ? "Token Factory · Gemma" : "Sarvam 105B"}
              </p>
              <h2 lang={to}>{report.question || "Your next step"}</h2>
              <p lang={to}>{report.answer}</p>
              {report.evidence && (
                <blockquote lang={from}>
                  “{report.evidence.transcript}”
                </blockquote>
              )}
            </section>
          )}
          <section className="card box follow">
            {report.tasks.length > 0 && (
              <>
                <h3>
                  <ListChecks /> Suggested actions
                </h3>
                {report.tasks.map((task, i) => (
                  <label className="task" key={i}>
                    <input type="checkbox" />
                    <span>
                      <b>{who(task.owner)}</b> ·{" "}
                      {task.action ? (
                        <span lang={to}>{task.action}</span>
                      ) : (
                        <span>In their words</span>
                      )}
                      {task.commitment && (
                        <small lang={from}>“{task.commitment}”</small>
                      )}
                    </span>
                  </label>
                ))}
                <small>
                  Confirm who volunteered. Checks last until you leave.
                </small>
                <hr />
              </>
            )}
            <h3>Ask about the conversation</h3>
            <p className="muted">
              Ask in {nameOf(to)}. Gemma checks the transcript for an answer.
            </p>
            {report.sample &&
              to === "en-IN" &&
              !question &&
              !r.file &&
              !r.recording &&
              !r.pending && (
                <div className="sampleQuestion">
                  <Player src="/samples/question.wav" label="sample question" />
                  <button
                    className="linky"
                    disabled={!!busy}
                    onClick={() => dictate(true)}
                  >
                    <Headphones size={16} /> Try sample dictation
                  </button>
                </div>
              )}
            {!report.answer && !question && to === "en-IN" && (
              <button
                className="linky"
                disabled={!!busy || r.recording || r.pending}
                onClick={() => {
                  const q = "What did we decide and who volunteered?";
                  setQuestion(q);
                  ask(q);
                }}
              >
                Ask Gemma what was decided
              </button>
            )}
            <textarea
              rows={2}
              maxLength={600}
              placeholder={
                report.warning
                  ? "What did we decide and who volunteered?"
                  : "Who’s bringing the cake?"
              }
              aria-label="Follow-up question"
              disabled={!!busy}
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                setAnswer("");
                setAudio("");
                setWarning("");
              }}
            />
            {warning && <small>{warning}</small>}
            <div className="row buttons">
              {personal &&
                (!r.file ? (
                  <button
                    disabled={!!busy}
                    className="outline"
                    onClick={() =>
                      r.pending ? r.clear() : r.recording ? r.stop() : r.start()
                    }
                  >
                    {r.recording ? (
                      <>
                        <Square size={14} />
                        Stop {time(r.seconds)}
                      </>
                    ) : r.pending ? (
                      "Cancel"
                    ) : (
                      <>
                        <Mic size={17} />
                        Dictate
                      </>
                    )}
                  </button>
                ) : (
                  <>
                    <button
                      className="outline"
                      disabled={!!busy}
                      onClick={() => dictate()}
                    >
                      Use recording
                    </button>
                    <button aria-label="Discard question" onClick={r.clear}>
                      <X size={18} />
                    </button>
                  </>
                ))}
              <button
                className="primary"
                disabled={
                  !!busy || r.recording || r.pending || !question.trim()
                }
                onClick={() => ask()}
              >
                Ask <ArrowRight size={15} />
              </button>
            </div>
            {r.error && <p role="alert">{r.error}</p>}
            {feedback}
            {answer && (
              <div className="bubble">
                <b>Token Factory · Gemma</b>
                <p lang={to}>{answer}</p>
              </div>
            )}
            {audio ? (
              <Player src={audio} label="spoken answer" />
            ) : (
              <button
                className="linky"
                disabled={
                  !!busy ||
                  r.recording ||
                  r.pending ||
                  !(answer || report.answer)
                }
                onClick={listen}
              >
                <Volume2 size={18} />
                Listen to {answer ? "follow-up" : "answer"}
              </button>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
export default function Group({ personal }: { personal: boolean }) {
  const [from, setFrom] = useState("hi-IN"),
    [to, setTo] = useState("en-IN"),
    [count, setCount] = useState("0"),
    [ok, setOk] = useState(false);
  const [report, setReport] = useState<Report>();
  const { request, busy, setError, feedback } = useRequest();
  const r = useRecorder();
  function processGroup(sample = false) {
    if (!sample && !ok) {
      setError("Check that everyone has agreed before sharing this recording.");
      return;
    }
    if (sample) setFrom("hi-IN");
    void request<Report>(
      "group?" +
        new URLSearchParams({
          from,
          to,
          count,
          sample: sample ? "family" : "",
        }),
      sample ? null : r.file,
      "Separating voices and finding answers. This can take a minute…",
      (data) => {
        r.clear();
        setReport({ ...data, sample });
        window.scrollTo({ top: 0 });
      },
      ok,
    );
  }
  return (
    <>
      <Header page="group" />
      <main>
        {report ? (
          <Conversation
            report={report}
            from={from}
            to={to}
            personal={personal}
          />
        ) : (
          <>
            <section className="intro">
              <h1>
                Everyone gets a <em>say.</em>
              </h1>
              <p>Find who said what, what’s settled, and what to ask next.</p>
            </section>
            {feedback}
            {!busy && (
              <div className="grid start">
                <section className="card box capture groupCapture">
                  <h2>Record a group conversation</h2>
                  <div className="duo">
                    <Picker title="We speak" value={from} set={setFrom} />
                    <Picker title="Answer in" value={to} set={setTo} />
                  </div>
                  <label className="count">
                    Speakers{" "}
                    <select
                      value={count}
                      onChange={(e) => setCount(e.target.value)}
                    >
                      <option value="0">Auto-detect</option>
                      {[2, 3, 4, 5, 6].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  {personal && (
                    <label className="task consent">
                      <input
                        type="checkbox"
                        checked={ok}
                        onChange={(e) => {
                          if (!e.target.checked) r.clear();
                          setOk(e.target.checked);
                          setError("");
                        }}
                      />{" "}
                      Everyone agrees to recording and temporary processing by
                      Sarvam.
                    </label>
                  )}
                  <div inert={personal && !ok} className="stretch">
                    <Input
                      r={r}
                      personal={personal}
                      reply={false}
                      group
                      submit={() => processGroup()}
                    />
                  </div>
                </section>
                <article
                  className="card sample"
                  inert={r.pending || r.recording}
                >
                  <div className="art">
                    <img
                      src="/group.webp"
                      alt="Two siblings planning a birthday call"
                    />
                    <span className="sampleTag">
                      <Headphones size={15} /> Try a sample
                    </span>
                  </div>
                  <div className="sampleBody">
                    <h2>Dadi’s birthday</h2>
                    <p className="hint">
                      Two siblings, one cake, and a time to agree on. Listen for
                      their introductions in Hindi.
                    </p>
                    <Player
                      src="/samples/family.wav"
                      label="birthday conversation"
                    />
                    <button
                      className="primary"
                      onClick={() => processGroup(true)}
                    >
                      Find speakers & answers <ArrowRight size={18} />
                    </button>
                  </div>
                </article>
              </div>
            )}
            <p className="assistHint">
              For best results, say “I’m…” at the start and take turns. Use one
              phone in the room or upload a clip you have permission to share.
            </p>
          </>
        )}
      </main>
    </>
  );
}
