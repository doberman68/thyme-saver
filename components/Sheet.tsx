"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./Icon";

/** A panel over the page: slides up from the bottom on phones, centered on bigger screens. */
export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className={`sheet no-print m-0 mt-auto max-h-[90dvh] w-full max-w-none flex-col overflow-hidden rounded-t-panel bg-white p-0 open:flex sm:m-auto sm:rounded-panel ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
    >
      <div className="flex flex-none items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 className="text-2xl font-bold">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="grid h-11 w-11 flex-none place-items-center rounded-full text-muted hover:bg-surface">
          <Icon name="close" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}
