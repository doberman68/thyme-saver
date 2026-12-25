"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Drag-to-bookmarks link that opens the current page in Thyme Saver. */
export function Bookmarklet() {
  const origin = useSyncExternalStore(subscribe, () => window.location.origin, () => "");
  const href = origin
    ? `javascript:(()=>{location.href='${origin}/r?url='+encodeURIComponent(location.href)})()`
    : "#";
  return (
    <a
      href={href}
      onClick={(e) => e.preventDefault()}
      className="inline-flex items-center gap-2 rounded-lg border-2 border-dashed border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
      title="Drag me to your bookmarks bar"
    >
      Thyme Saver it
    </a>
  );
}
