import Link from "next/link";
import { LogoMark } from "./Logo";

export function Header() {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 rounded-lg font-bold tracking-tight text-brand-900">
          <LogoMark className="h-8 w-8" />
          <span className="text-lg">
            Thyme <span className="text-accent-600">Saver</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium text-muted">
          <Link href="/saved" className="rounded-lg px-3 py-2 hover:bg-surface hover:text-ink">
            Saved
          </Link>
          <Link href="/about" className="rounded-lg px-3 py-2 hover:bg-surface hover:text-ink">
            About
          </Link>
        </nav>
      </div>
    </header>
  );
}
