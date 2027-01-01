"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { shoppingStore } from "@/lib/shopping";
import { groupByAisle } from "@/lib/shopping";
import { Icon, type IconName } from "./Icon";
import { LogoMark } from "./Logo";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/saved", label: "Recipes", icon: "plate" },
  { href: "/plan", label: "Plan", icon: "calendar" },
  { href: "/list", label: "Shopping", icon: "basket" },
];

/** Things still to buy, so the list is never forgotten. */
function useToBuy(): number {
  const lines = shoppingStore.use();
  return groupByAisle(lines).reduce((n, g) => n + g.items.filter((i) => !i.done).length, 0);
}

export function Header() {
  const path = usePathname();
  const toBuy = useToBuy();
  return (
    <header className="no-print">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="display flex items-center gap-2.5 rounded-full text-[1.35rem] font-bold tracking-tight text-brand-900">
          <LogoMark className="h-9 w-9" />
          Thyme Saver
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
          {TABS.slice(1).map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={path === t.href ? "page" : undefined}
              className="flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold text-muted hover:text-brand-700 aria-[current=page]:bg-white aria-[current=page]:text-brand-700"
            >
              {t.label}
              {t.href === "/list" && toBuy > 0 && <Count n={toBuy} />}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function TabBar() {
  const path = usePathname();
  const toBuy = useToBuy();
  return (
    <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const on = path === t.href;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-[.8rem] font-semibold ${on ? "text-brand-700" : "text-muted"}`}>
                <span className="relative">
                  <Icon name={t.icon} className="h-6 w-6" />
                  {t.href === "/list" && toBuy > 0 && (
                    <span className="absolute -right-3.5 -top-2">
                      <Count n={toBuy} />
                    </span>
                  )}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Count({ n }: { n: number }) {
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent-500 px-1.5 text-xs font-bold tabular-nums text-ink">
      {n}
      <span className="sr-only"> to buy</span>
    </span>
  );
}
