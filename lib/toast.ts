"use client";

export type Toast = { text: string; action?: { label: string; run: () => void } };
export const TOAST_EVENT = "thyme-saver:toast";

/** Short confirmation at the bottom of the screen, from anywhere in the app. */
export function toast(text: string, action?: Toast["action"]): void {
  window.dispatchEvent(new CustomEvent<Toast>(TOAST_EVENT, { detail: { text, action } }));
}
