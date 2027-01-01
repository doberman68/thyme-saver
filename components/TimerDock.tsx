"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { addMinute, claimRing, pauseTimer, resumeTimer, ring, secondsLeft, stopTimer, timerStore } from "@/lib/timers";
import { formatClock } from "@/lib/scale";
import { Icon } from "./Icon";
import { Plate } from "./Plate";

/** A clock that ticks only while something is running. */
export function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [on]);
  return now;
}

/** Running timers, on every page. Rings once when one is up. `except` leaves out one that is already on screen. */
export function TimerDock({ except }: { except?: string }) {
  const timers = timerStore.use();
  const now = useNow(timers.some((t) => t.endsAt != null));

  useEffect(() => {
    for (const t of timers) {
      // One that ran out long ago, while the app was closed, is shown but doesn't ring.
      if (t.endsAt != null && !t.rang && t.endsAt <= Date.now() && claimRing(t.id) && Date.now() - t.endsAt < 10 * 60_000) ring();
    }
  }, [timers, now]);

  const shown = timers.filter((t) => t.source !== except);
  if (!shown.length) return null;
  return (
    <ul aria-label="Timers" className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-1">
      {shown.map((t) => {
        const left = secondsLeft(t, now);
        const done = t.endsAt != null && left <= 0;
        const running = t.endsAt != null && !done;
        return (
          <li key={t.id} className={`flex flex-none items-center gap-2 rounded-full py-1.5 pl-1.5 pr-2 shadow-lg ${done ? "bg-accent-500" : "bg-white"}`}>
            <Plate rim={4} progress={done ? 1 : left / t.seconds} className={`w-11 ${done ? "timer-done" : ""}`}>
              <span className="grid h-full place-items-center text-brand-700">
                <Icon name="clock" className="h-5 w-5" />
              </span>
            </Plate>
            <Link href={t.href} className="max-w-32 leading-tight">
              <span className="num block min-w-12 text-lg font-bold">{done ? "Time's up" : formatClock(left)}</span>
              <span className={`block truncate text-sm ${done ? "" : "text-muted"}`}>{t.label}</span>
            </Link>
            {done ? (
              <button type="button" onClick={() => addMinute(t.id)} className="min-h-10 rounded-full px-2 text-sm font-semibold" aria-label={`Add a minute to ${t.label}`}>
                +1 min
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (running ? pauseTimer(t.id) : resumeTimer(t.id))}
                aria-label={`${running ? "Pause" : "Resume"} ${t.label}`}
                className="grid h-10 w-10 place-items-center rounded-full text-brand-700 hover:bg-brand-50"
              >
                <Icon name={running ? "pause" : "play"} />
              </button>
            )}
            <button type="button" onClick={() => stopTimer(t.id)} aria-label={`Stop ${t.label}`} className="grid h-10 w-10 place-items-center rounded-full hover:bg-black/5">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
