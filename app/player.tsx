"use client";
import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

export const time = (n: number) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
export function Player({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false),
    [at, setAt] = useState(0),
    [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]),
    [failure, setFailure] = useState(false);
  useEffect(() => {
    let ignore = false;
    setPlaying(false);
    setAt(0);
    setDuration(0);
    setFailure(false);
    setPeaks([]);
    fetch(src)
      .then((r) => r.arrayBuffer())
      .then(async (bytes) => {
        const audio = await new OfflineAudioContext(
          1,
          1,
          16000,
        ).decodeAudioData(bytes);
        if (ignore) return;
        const pcm = audio.getChannelData(0),
          stride = Math.floor(pcm.length / 60);
        const values = Array.from({ length: 60 }, (_, i) => {
          let power = 0;
          for (let j = i * stride; j < (i + 1) * stride; j++)
            power += pcm[j] ** 2;
          return Math.pow(power, 0.29);
        });
        const max = Math.max(0.001, ...values);
        setPeaks(values.map((v) => v / max));
      })
      .catch(() => {
        /* The play control and seek slider still work without an envelope. */
      });
    return () => {
      ignore = true;
    };
  }, [src]);
  function toggle() {
    const audio = ref.current!;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    document.querySelectorAll("audio").forEach((a) => {
      if (a !== audio) a.pause();
    });
    void audio.play().catch(() => setFailure(true));
  }
  return (
    <div className="player">
      <audio
        key={src}
        ref={ref}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setFailure(true)}
        onEnded={() => {
          setAt(0);
          setPlaying(false);
        }}
      />
      <button
        className="play"
        onClick={toggle}
        aria-label={(playing ? "Pause " : "Play ") + label}
      >
        {playing ? (
          <Pause fill="currentColor" size={17} />
        ) : (
          <Play fill="currentColor" size={17} />
        )}
      </button>
      {failure ? (
        <small role="alert">Playback unavailable in this browser.</small>
      ) : (
        <>
          <div className="seek">
            {(peaks.length ? peaks : Array(60).fill(0)).map((p, i) => (
              <i
                key={i}
                style={{
                  height: 4 + p * 29,
                  opacity: at > (i * duration) / 60 ? 1 : 0.45,
                }}
              />
            ))}
            <input
              aria-label={"Seek " + label}
              type="range"
              min={0}
              max={duration || 1}
              step={0.01}
              value={at}
              onChange={(e) => {
                ref.current!.currentTime = Number(e.target.value);
                setAt(Number(e.target.value));
              }}
            />
          </div>
          <span>{time(playing || at ? at : Math.round(duration))}</span>
        </>
      )}
    </div>
  );
}
