"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { encodeWav, MAX_SECONDS, WAV_RATE } from "./wav";

const MAX_UPLOAD = 8_000_000;
const TOO_LONG = "Choose a voice note up to 25 seconds long.";
const NO_MIC =
  "Microphone unavailable. Open this page over HTTPS or upload a voice note.";
const NO_SOUND =
  "No sound detected. Check the microphone or try a different note.";
const initial = {
  recording: false,
  pending: false,
  seconds: 0,
  level: 0,
  file: null as File | null,
  error: "",
};

// Capture raw PCM, avoiding platform-specific MediaRecorder container padding.
// The output stays silent, so the speaker never echoes the microphone.
const processor = `
  class VoiceCapture extends AudioWorkletProcessor {
    constructor() {
      super();
      this.remaining = sampleRate * ${MAX_SECONDS};
    }
    process(inputs) {
      const mono = inputs[0]?.[0];
      if (mono) {
        this.port.postMessage(mono.subarray(0, this.remaining));
        this.remaining -= mono.length;
      }
      return this.remaining > 0;
    }
  }
  registerProcessor("voice-capture", VoiceCapture);
`;

async function setupCapture(
  context: AudioContext,
  receive: (chunk: Float32Array) => void,
) {
  if (context.audioWorklet && typeof AudioWorkletNode !== "undefined") {
    const url = URL.createObjectURL(
      new Blob([processor], { type: "text/javascript" }),
    );
    try {
      await context.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(context, "voice-capture", {
        channelCount: 1,
        channelCountMode: "explicit",
        outputChannelCount: [1],
      });
      node.port.onmessage = (event) => receive(event.data);
      return node;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // Older browsers implement the original Web Audio processor only.
  const node = context.createScriptProcessor(1024, 1, 1);
  node.onaudioprocess = (event) => receive(event.inputBuffer.getChannelData(0));
  return node;
}

async function normalize(input: AudioBuffer) {
  if (input.duration > MAX_SECONDS) throw new Error(TOO_LONG);
  if (!input.length) throw new Error(NO_SOUND);
  const samples = Math.round(input.duration * WAV_RATE);
  const render = new OfflineAudioContext(1, samples, WAV_RATE);
  const source = render.createBufferSource();
  source.buffer = input;
  source.connect(render.destination);
  source.start();
  const mono = (await render.startRendering()).getChannelData(0);
  if (!mono.some((sample) => Math.abs(sample) > 0.0001))
    throw new Error(NO_SOUND);
  return {
    file: new File([encodeWav(mono)], "voice-note.wav", { type: "audio/wav" }),
    seconds: Math.ceil(samples / WAV_RATE),
  };
}

export function useRecorder() {
  const [state, update] = useState(initial);
  const generation = useRef(0);
  const release = useRef<() => void>(() => {});
  const finish = useRef<(() => void) | null>(null);

  // Invalidate work that could resolve after clear, unmount or a new recording.
  const cancel = useCallback(() => {
    generation.current++;
    finish.current = null;
    release.current();
    release.current = () => {};
  }, []);
  useEffect(() => cancel, [cancel]);

  const clear = useCallback(() => {
    cancel();
    update(initial);
  }, [cancel]);
  const stop = useCallback(() => {
    finish.current?.();
  }, []);

  const prepare = useCallback(async (id: number, input: AudioBuffer) => {
    if (id !== generation.current) return;
    try {
      const result = await normalize(input);
      if (id === generation.current) update({ ...initial, ...result });
    } catch (error) {
      if (id !== generation.current) return;
      const message = error instanceof Error ? error.message : "";
      update({
        ...initial,
        error: [NO_SOUND, TOO_LONG].includes(message)
          ? message
          : "Couldn’t prepare the recording. Please try a different file.",
      });
    }
  }, []);

  const load = useCallback(
    async (input: File) => {
      cancel();
      const id = generation.current;
      if (!input.size || input.size > MAX_UPLOAD) {
        update({
          ...initial,
          error: "Choose a non-empty audio file up to 8 MB.",
        });
        return;
      }
      update({ ...initial, pending: true });
      try {
        const bytes = await input.arrayBuffer();
        if (id !== generation.current) return;
        // Native decoder supports MP4/M4A on Safari and WebM on Chromium.
        const decoder = new OfflineAudioContext(1, 1, WAV_RATE);
        const decoded = await decoder.decodeAudioData(bytes);
        await prepare(id, decoded);
      } catch {
        if (id === generation.current)
          update({
            ...initial,
            error:
              "This browser couldn’t read the audio. Try a WAV or MP3 file.",
          });
      }
    },
    [cancel, prepare],
  );

  const start = useCallback(async () => {
    cancel();
    const id = generation.current;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof AudioContext === "undefined"
    ) {
      update({ ...initial, error: NO_MIC });
      return;
    }
    update({ ...initial, pending: true });
    let stream: MediaStream | undefined;
    let node: AudioWorkletNode | ScriptProcessorNode | undefined;
    let source: MediaStreamAudioSourceNode | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const context = new AudioContext();
      const cleanup = () => {
        clearTimeout(timer);
        for (const track of stream?.getTracks() ?? []) {
          track.onended = null;
          track.stop();
        }
        source?.disconnect();
        if (node && "port" in node) node.port.close();
        if (node && "onaudioprocess" in node) node.onaudioprocess = null;
        node?.disconnect();
        void context.close().catch(() => {});
      };
      release.current = cleanup;
      const resume = context.resume().catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (id !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      // A suspended tab can leave resume() pending even after permission is
      // granted. Release the microphone if capture cannot actually start.
      timer = setTimeout(() => {
        if (id !== generation.current) return;
        cancel();
        update({
          ...initial,
          error: "Microphone start timed out. Reopen the tab and try again.",
        });
      }, 8000);
      await resume;
      if (id !== generation.current) return;
      if (context.state !== "running") throw new Error(NO_MIC);
      const samples = new Float32Array(context.sampleRate * MAX_SECONDS);
      let count = 0;
      let last = 0;
      const complete = () => {
        if (id !== generation.current || !finish.current) return;
        cancel();
        if (count < 0.25 * context.sampleRate) {
          update({
            ...initial,
            error: "That was too short. Please record a few words.",
          });
          return;
        }
        update({ ...initial, pending: true });
        try {
          const buffer = context.createBuffer(1, count, context.sampleRate);
          buffer.copyToChannel(samples.subarray(0, count), 0);
          void prepare(generation.current, buffer);
        } catch {
          update({
            ...initial,
            error: "Couldn’t read your recording. Please try again.",
          });
        }
      };
      node = await setupCapture(context, (chunk) => {
        if (id !== generation.current || !finish.current) return;
        const n = Math.min(chunk.length, samples.length - count);
        samples.set(chunk.subarray(0, n), count);
        count += n;
        if (count === samples.length) return complete();
        if (count - last < context.sampleRate / 15) return;
        let power = 0;
        for (let i = last; i < count; i++) power += samples[i] ** 2;
        const level = Math.min(1, 5 * Math.sqrt(power / (count - last)));
        last = count;
        update({
          ...initial,
          recording: true,
          seconds: Math.floor(count / context.sampleRate),
          level,
        });
      });
      if (id !== generation.current) {
        node.disconnect();
        if ("port" in node) node.port.close();
        return;
      }
      source = context.createMediaStreamSource(stream);
      stream.getAudioTracks().forEach((track) => {
        track.onended = complete;
      });
      source.connect(node).connect(context.destination);
      finish.current = complete;
      clearTimeout(timer);
      timer = setTimeout(complete, MAX_SECONDS * 1000);
      update({ ...initial, recording: true });
    } catch (error) {
      if (id !== generation.current) return;
      cancel();
      const message =
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Allow microphone access in browser settings or upload a voice note."
          : "Couldn’t start the microphone. Check the device or upload a voice note.";
      update({ ...initial, error: message });
    }
  }, [cancel, prepare]);

  return { ...state, start, stop, clear, load };
}
