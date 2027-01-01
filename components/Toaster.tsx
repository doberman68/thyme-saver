"use client";
import { useEffect, useState } from "react";
import { TOAST_EVENT, type Toast } from "@/lib/toast";

export function Toaster() {
  const [t, setT] = useState<(Toast & { at: number }) | null>(null);
  useEffect(() => {
    const on = (e: Event) => setT({ ...(e as CustomEvent<Toast>).detail, at: Date.now() });
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(null), t.action ? 6000 : 3000);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <div role="status" aria-live="polite">
      {t && (
        <div key={t.at} className="flex items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-white shadow-lg">
          <span className="py-1.5 pr-2 leading-tight">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action!.run();
                setT(null);
              }}
              className="min-h-9 rounded-full bg-white/15 px-4 font-semibold hover:bg-white/25"
            >
              {t.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
