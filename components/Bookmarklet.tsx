"use client";
import { useEffect, useRef } from "react";

/** Drag-to-bookmarks link that opens the current page in Thyme Saver. */
export function Bookmarklet() {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // React blocks javascript: URLs passed as props, so set it on the element directly.
    ref.current?.setAttribute(
      "href",
      `javascript:(()=>{location.href='${window.location.origin}/r?url='+encodeURIComponent(location.href)})()`,
    );
  }, []);
  return (
    <a
      ref={ref}
      href="#"
      onClick={(e) => e.preventDefault()}
      className="inline-flex items-center gap-2 rounded-lg border-2 border-dashed border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
      title="Drag me to your bookmarks bar"
    >
      Thyme Saver it
    </a>
  );
}
