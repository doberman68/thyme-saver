"use client";
import { useSyncExternalStore } from "react";

/** Calendar days as local YYYY-MM-DD strings, so nothing shifts across time zones. */
export function isoDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export function addDays(iso: string, n: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}

/** Monday to Sunday around a day. */
export function weekOf(iso: string): string[] {
  const back = (fromIso(iso).getDay() + 6) % 7;
  const monday = addDays(iso, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export const weekday = (iso: string, style: "long" | "short" = "long") => fromIso(iso).toLocaleDateString("en-US", { weekday: style });
export const monthDay = (iso: string) => fromIso(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function everyMinute(cb: () => void) {
  const id = setInterval(cb, 60_000);
  return () => clearInterval(id);
}
/** Today's date; "" during server render, and it rolls over at midnight. */
export const useToday = (): string => useSyncExternalStore(everyMinute, () => isoDay(new Date()), () => "");
