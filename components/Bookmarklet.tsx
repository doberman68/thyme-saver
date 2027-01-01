"use client";
import { useEffect, useRef, useState } from "react";
import { bookmarkletCode } from "@/lib/bookmarklet";

/** Drag-to-bookmarks "Send to Thyme Saver" button. */
export function Bookmarklet() {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // React blocks javascript: URLs passed as props, so set it on the element directly.
    ref.current?.setAttribute("href", bookmarkletCode(window.location.origin));
  }, []);
  return (
    <a
      ref={ref}
      href="#"
      onClick={(e) => e.preventDefault()}
      className="btn border-2 border-dashed border-brand-600 bg-white text-brand-700"
      title="Drag me to your bookmarks bar"
    >
      Send to Thyme Saver
    </a>
  );
}

/** For iPhone and iPad, where you can't drag: copy the code into a bookmark's address. */
export function CopyBookmarklet() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(bookmarkletCode(window.location.origin));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button type="button" onClick={copy} className="btn btn-blue">
      {copied ? "Copied" : "Copy the button's code"}
    </button>
  );
}
