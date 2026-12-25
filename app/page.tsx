import Link from "next/link";
import { UrlForm } from "@/components/UrlForm";
import { Bookmarklet } from "@/components/Bookmarklet";
import { RecentSaved } from "@/components/RecentSaved";

const STEPS = [
  { n: "1", title: "Copy the link", body: "From any recipe page, blog or share sheet." },
  { n: "2", title: "Paste it here", body: "We pull out the ingredients and steps." },
  { n: "3", title: "Cook", body: "Scale servings, check things off, keep the screen awake." },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-4 pb-20">
      <section className="pt-12 pb-10 text-center sm:pt-20">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-700">No ads. No life story.</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-brand-900 sm:text-5xl">
          Just the recipe.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted">
          Paste a link from any recipe site and get a clean page with ingredients and steps.
        </p>
        <div className="mx-auto mt-8 max-w-2xl text-left">
          <UrlForm autoFocus />
          <p className="mt-3 text-center text-sm text-muted">
            No link?{" "}
            <Link href="/r?paste=1" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
              Paste the recipe text instead
            </Link>
          </p>
        </div>
      </section>

      <RecentSaved />

      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="text-center text-sm font-semibold uppercase tracking-widest text-muted">
          How it works
        </h2>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-100 font-bold text-accent-800">
                {s.n}
              </span>
              <h3 className="mt-3 font-semibold text-ink">{s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-ink">On your phone</h2>
          <p className="mt-1 text-sm text-muted">
            Add Thyme Saver to your home screen: Share, then <b>Add to Home Screen</b> on iPhone, or the menu&apos;s{" "}
            <b>Install app</b> on Android. On Android you can then share recipe links straight to it.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-ink">Site won&apos;t open?</h2>
          <p className="mt-1 text-sm text-muted">
            Some sites block link readers. The Send to Thyme Saver button reads the page you have open instead.
          </p>
          <div className="mt-3 hidden sm:block">
            <Bookmarklet />
          </div>
          <Link href="/about#send" className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
            How to add it on Mac and iPhone
          </Link>
        </div>
      </section>
    </main>
  );
}
