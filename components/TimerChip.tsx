"use client";
import { pauseTimer, resumeTimer, secondsLeft, startTimer, stopTimer, timerStore } from "@/lib/timers";
import { formatClock } from "@/lib/scale";
import { Icon } from "./Icon";
import { useNow } from "./TimerDock";

/** Starts the countdown a step asks for. The timer itself lives in the dock, on every page. */
export function TimerChip({ seconds, source, label, href, big = false }: { seconds: number; source: string; label: string; href: string; big?: boolean }) {
  const timer = timerStore.use().find((t) => t.source === source);
  const now = useNow(timer?.endsAt != null);
  const left = timer ? secondsLeft(timer, now) : seconds;
  const done = timer?.endsAt != null && left <= 0;
  const running = timer?.endsAt != null && !done;

  return (
    <button
      type="button"
      onClick={() => {
        if (!timer) startTimer({ source, label, seconds, href });
        else if (done) stopTimer(timer.id);
        else if (running) pauseTimer(timer.id);
        else resumeTimer(timer.id);
      }}
      aria-label={
        !timer ? `Start a ${formatClock(seconds)} timer` : done ? "Timer done, tap to clear" : running ? `Timer running, ${formatClock(left)} left. Tap to pause` : `Timer paused at ${formatClock(left)}. Tap to resume`
      }
      className={`no-print btn num ${big ? "text-xl min-h-14 px-6" : ""} ${done ? "timer-done btn-go" : timer ? "bg-accent-100 text-accent-800" : "btn-tint"}`}
    >
      <Icon name={running ? "pause" : timer && !done ? "play" : "clock"} className={big ? "h-6 w-6" : "h-5 w-5"} />
      {done ? "Time's up" : !timer ? `Start ${formatClock(seconds)}` : running ? formatClock(left) : `${formatClock(left)} paused`}
    </button>
  );
}
