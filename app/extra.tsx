"use client";
import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";

export function useRequest() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const pending = useRef(false);
  async function request<T>(
    path: string,
    body: BodyInit | null,
    label: string,
    done: (r: T) => void,
    consent = false,
  ) {
    if (pending.current) return;
    pending.current = true;
    setBusy(label);
    setError("");
    document.querySelectorAll("audio").forEach((a) => a.pause());
    try {
      const response = await fetch("/api/" + path, {
        method: "POST",
        headers: { "X-Ghar": "1", ...(consent ? { "X-Consent": "yes" } : {}) },
        body,
        signal: AbortSignal.timeout(148000),
      });
      const data = await response.json().catch(() => null);
      if (!data || !response.ok) {
        const wait = Number(response.headers.get("Retry-After")) || 60;
        setError(
          (data?.error || "The service could not complete your request.") +
            (response.status === 429 ? " Try again in " + wait + "s." : ""),
        );
        return;
      }
      done(data);
    } catch {
      setError(
        "Could not finish the request. Check your connection and try again.",
      );
    } finally {
      pending.current = false;
      setBusy("");
    }
  }
  const feedback = (
    <>
      {error && <p role="alert">{error}</p>}
      {busy && (
        <div className="waiting" role="status">
          <LoaderCircle className="spin" />
          {busy}
        </div>
      )}
    </>
  );
  return { request, busy, error, setError, feedback };
}
