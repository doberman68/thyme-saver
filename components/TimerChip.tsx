"use client";
import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/scale";

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    /* sound is a bonus */
  }
  navigator.vibrate?.([300, 150, 300, 150, 300]);
}

/** Tap to start a countdown for a step; tap again to pause, long label resets when done. */
export function TimerChip({ seconds }: { seconds: number }) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(seconds);
  const [done, setDone] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    if (endsAt == null) return;
    const tick = () => {
      const remaining = Math.max(0, (endsAt - Date.now()) / 1000);
      setLeft(remaining);
      if (remaining <= 0 && !fired.current) {
        fired.current = true;
        setDone(true);
        setEndsAt(null);
        beep();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endsAt]);

  const running = endsAt != null;
  function toggle(e: React.MouseEvent) {
    e.stopPropagation();
    if (done) {
      setDone(false);
      setLeft(seconds);
      fired.current = false;
      return;
    }
    if (running) {
      setEndsAt(null); // pause, keep what's left
    } else {
      fired.current = false;
      setEndsAt(Date.now() + left * 1000);
    }
  }

  const label = done ? "Time's up" : running ? formatClock(left) : left < seconds ? `${formatClock(left)} paused` : formatClock(seconds);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={done ? "Timer done, tap to reset" : running ? `Timer running, ${formatClock(left)} left. Tap to pause` : `Start a ${formatClock(left)} timer`}
      className={`no-print mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums ${
        done
          ? "timer-done border-accent-600 bg-accent-600 text-white"
          : running
            ? "border-accent-600 bg-accent-50 text-accent-800"
            : "border-line bg-white text-brand-700 hover:border-brand-600"
      }`}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2h6" />
      </svg>
      {label}
    </button>
  );
}
