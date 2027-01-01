"use client";
import { useSyncExternalStore } from "react";
import { toast } from "./toast";

/**
 * One JSON value in this browser's localStorage, shared by every component and
 * tab that reads it. Snapshots are cached by raw string, so reads are stable.
 */
export function createStore<T>(key: string, empty: T, isValid: (v: unknown) => boolean) {
  const event = `store:${key}`;
  let lastRaw: string | null | undefined;
  let lastValue: T = empty;

  function get(): T {
    if (typeof localStorage === "undefined") return empty;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return empty;
    }
    if (raw === lastRaw) return lastValue;
    lastRaw = raw;
    try {
      const v = raw == null ? empty : (JSON.parse(raw) as unknown);
      lastValue = isValid(v) ? (v as T) : empty;
    } catch {
      lastValue = empty;
    }
    return lastValue;
  }

  /** False when the browser has no room left (the old value is kept). */
  function set(value: T): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      toast("This browser is out of storage, so that wasn't saved.");
      return false;
    }
    window.dispatchEvent(new Event(event));
    return true;
  }

  function subscribe(cb: () => void): () => void {
    const onStorage = (e: StorageEvent) => (e.key === key || e.key === null) && cb();
    window.addEventListener(event, cb);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(event, cb);
      window.removeEventListener("storage", onStorage);
    };
  }

  /** The value as React state. `empty` during server render. */
  const use = (): T => useSyncExternalStore(subscribe, get, () => empty);

  return { key, get, set, use, update: (fn: (v: T) => T) => set(fn(get())) };
}

const never = () => () => {};
/** False in the server-rendered page, true once this browser's own data can be read. */
export const useHydrated = (): boolean => useSyncExternalStore(never, () => true, () => false);
