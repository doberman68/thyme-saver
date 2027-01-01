"use client";
import { createStore } from "./store";

/** Kitchen timers belong to the app, not to a page: they keep going while you move around or reload. */
export type KitchenTimer = {
  id: string;
  /** Which step started it, so that step's button can show it. */
  source: string;
  label: string;
  seconds: number;
  /** Epoch ms when running. */
  endsAt?: number;
  /** Seconds left when paused. */
  left?: number;
  rang?: boolean;
  href: string;
};

export const timerStore = createStore<KitchenTimer[]>("thyme-saver:timers:v1", [], Array.isArray);

export const secondsLeft = (t: KitchenTimer, now: number): number => (t.endsAt != null ? Math.max(0, (t.endsAt - now) / 1000) : (t.left ?? 0));

export function startTimer(t: Pick<KitchenTimer, "source" | "label" | "seconds" | "href">): void {
  unlockSound();
  timerStore.update((l) => [...l.filter((x) => x.source !== t.source), { ...t, id: crypto.randomUUID(), endsAt: Date.now() + t.seconds * 1000 }]);
}
const patch = (id: string, fn: (t: KitchenTimer) => KitchenTimer) => timerStore.update((l) => l.map((t) => (t.id === id ? fn(t) : t)));

export function pauseTimer(id: string): void {
  patch(id, (t) => ({ ...t, left: secondsLeft(t, Date.now()), endsAt: undefined }));
}
export function resumeTimer(id: string): void {
  unlockSound();
  patch(id, (t) => ({ ...t, endsAt: Date.now() + (t.left ?? t.seconds) * 1000, left: undefined }));
}
export function addMinute(id: string): void {
  patch(id, (t) => ({ ...t, rang: false, left: t.endsAt == null ? (t.left ?? 0) + 60 : undefined, endsAt: t.endsAt != null ? Math.max(t.endsAt, Date.now()) + 60_000 : undefined }));
}
export const stopTimer = (id: string): void => void timerStore.update((l) => l.filter((t) => t.id !== id));
/** True for the first caller only, so a timer shown in two places rings once. */
export function claimRing(id: string): boolean {
  const t = timerStore.get().find((x) => x.id === id);
  if (!t || t.rang) return false;
  return patch(id, (x) => ({ ...x, rang: true }));
}

let ctx: AudioContext | undefined;
/** Phones only allow sound after a tap, so the audio is opened when a timer is started. */
function unlockSound(): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    /* sound is a bonus */
  }
}

export function ring(): void {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if (!ctx) unlockSound();
  const c = ctx;
  if (!c) return;
  [0, 0.35, 0.7, 1.4, 1.75, 2.1].forEach((t) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.25, c.currentTime + t);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.3);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + t);
    o.stop(c.currentTime + t + 0.3);
  });
}
