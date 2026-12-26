"use client";
import { useState } from "react";
import { ArrowRight, MessagesSquare, RefreshCw, Volume2 } from "lucide-react";
import { cards } from "@/content/cowork.json";
import { turns } from "@/content/voice-agents.json";
import { nameOf } from "@/lib/languages";
import { Player } from "./player";
import { useRequest } from "./extra";

type Reading = { translated: string; audio: string };
export function CallCards({
  language,
  rehearse = false,
}: {
  language: string;
  rehearse?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [reading, setReading] = useState<Reading>();
  const { request, busy, feedback, setError } = useRequest();
  const count = rehearse ? turns.length : cards.length;
  const text = rehearse
    ? turns[index].assistant.split('"')[1]
    : cards[index].question;
  const title = rehearse
    ? index === 0
      ? "Open with a memory"
      : "Offer company"
    : cards[index].memory.split(" — ")[0];
  function next() {
    setIndex((index + 1) % count);
    setReading(undefined);
    setError("");
  }
  function listen() {
    const q = new URLSearchParams({
      action: rehearse ? "rehearse" : "card",
      language,
      index: String(index),
    });
    void request<Reading>(
      "assist?" + q,
      null,
      "Preparing the words in " + nameOf(language) + "…",
      setReading,
    );
  }
  return (
    <section
      className={"conversationDeck " + (rehearse ? "practice" : "sunday")}
      aria-label={rehearse ? "Call rehearsal" : "Sunday call cards"}
    >
      <div className="row">
        <p className="eyebrow">
          <MessagesSquare size={17} />
          {rehearse ? "Practise the call" : "Sunday call cards"}
        </p>
        <small>
          {index + 1} / {count}
        </small>
      </div>
      <div aria-live="polite">
        <small>{title}</small>
        <p className="cardPrompt">“{text}”</p>
        {!rehearse && (
          <details key={index}>
            <summary>One more question</summary>
            <p>{cards[index].follow_up}</p>
          </details>
        )}
      </div>
      {feedback}
      {reading && (
        <>
          <p lang={language} className="cardReading">
            {reading.translated}
          </p>
          <Player
            src={"data:audio/wav;base64," + reading.audio}
            label="call prompt"
          />
        </>
      )}
      <div className="row deckTools">
        {!reading && (
          <button disabled={!!busy} className="linky" onClick={listen}>
            <Volume2 size={17} />
            Hear in {nameOf(language)}
          </button>
        )}
        <button className="linky" disabled={!!busy} onClick={next}>
          {index === count - 1 ? (
            <>
              <RefreshCw size={15} />
              Start over
            </>
          ) : (
            <>
              {rehearse ? "Next line" : "Next card"}
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
      <small>
        {rehearse
          ? "Saved excerpts from a fictional Sarvam Voice Agents rehearsal. Try saying each line in your own words."
          : "Prepared with Sarvam Cowork. Try a question on your next call."}
      </small>
    </section>
  );
}
