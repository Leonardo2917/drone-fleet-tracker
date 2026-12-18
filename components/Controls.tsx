"use client";

import { clock } from "@/lib/sim";

const SPEEDS = [1, 10, 30, 120, 600];

interface Props {
  t: number;
  min: number;
  max: number;
  playing: boolean;
  speed: number;
  onTime: (t: number) => void;
  onPlaying: (p: boolean) => void;
  onSpeed: (s: number) => void;
  onLive: () => void;
}

export default function Controls({ t, min, max, playing, speed, onTime, onPlaying, onSpeed, onLive }: Props) {
  return (
    <section className="controls panel">
      <button className="primary" onClick={() => onPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
        {playing ? "❚❚ Pause" : "▶ Play"}
      </button>
      <div className="tabs">
        {SPEEDS.map((s) => (
          <button key={s} className={s === speed ? "active" : ""} onClick={() => onSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
      <input
        className="slider"
        type="range"
        min={min}
        max={max}
        step={60}
        value={Math.min(max, Math.max(min, t))}
        onChange={(e) => onTime(Number(e.target.value))}
        aria-label="Time of day"
      />
      <span className="muted small range-label">
        {clock(min)} – {clock(max)}
      </span>
      <button onClick={onLive}>Live</button>
    </section>
  );
}
