import type { Metadata } from "next";
import Link from "next/link";
import { Bookmarklet } from "@/components/Bookmarklet";

export const metadata: Metadata = { title: "About · Thyme Saver" };

export default function About() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight text-brand-900">About Thyme Saver</h1>
      <div className="mt-6 space-y-6 leading-relaxed text-ink">
        <section>
          <h2 className="text-lg font-bold">What it does</h2>
          <p className="mt-1">
            Paste a link to a recipe and Thyme Saver shows just the ingredients and steps, with a serving scaler, check-off lists, step timers and
            a cook mode that keeps your screen on. It&apos;s a small family project with no ads, tracking or accounts.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">How sources are credited</h2>
          <p className="mt-1">
            Every recipe shows the site it came from, with a link to the original. We read the recipe data that sites publish for search engines,
            fetch a page only when you ask for it, keep a copy for 30 days so we don&apos;t ask twice, and keep recipe pages out of search engines.
            Please visit and support the creators whose recipes you love.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">For site owners</h2>
          <p className="mt-1">
            Our reader identifies itself as <code className="rounded bg-surface px-1">ThymeSaverBot</code> and follows robots.txt. To opt out, disallow
            that user agent in your robots.txt and we&apos;ll stop reading your pages.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-bold">Handy shortcuts</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              <b>iPhone and iPad:</b> open Thyme Saver in Safari, tap Share, then Add to Home Screen. To send a recipe over, copy its link and tap
              Paste on the home page.
            </li>
            <li>
              <b>Android:</b> install it from Chrome&apos;s menu, then use Share on any recipe page and pick Thyme Saver.
            </li>
            <li>
              <b>Computer:</b> drag <Bookmarklet /> to your bookmarks bar and click it on any recipe page.
            </li>
            <li>
              <b>Any link:</b> put <code className="rounded bg-surface px-1">/r?url=</code> and the recipe address after this site&apos;s address.
            </li>
          </ul>
        </section>
        <p>
          <Link href="/" className="font-semibold text-brand-700 underline">
            Back to Thyme Saver
          </Link>
        </p>
      </div>
    </main>
  );
}
