import type { Metadata } from "next";
import Link from "next/link";
import { Bookmarklet, CopyBookmarklet } from "@/components/Bookmarklet";

export const metadata: Metadata = { title: "About · Thyme Saver" };

export default function About() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-4 sm:pt-8">
      <h1 className="text-5xl font-extrabold tracking-[-.03em] text-brand-900">About Thyme Saver</h1>
      <div className="mt-6 space-y-8 text-lg leading-relaxed">
        <section>
          <h2 className="text-2xl font-bold">What it does</h2>
          <p className="mt-1">
            Paste a link to a recipe and Thyme Saver shows just the ingredients and steps, scaled to the number of people eating, in US or
            metric units. Cook one step at a time with timers, build a shopping list sorted by aisle, and plan the week. It&apos;s a small family
            project with no ads, tracking or accounts: your recipes, plan and list stay in your browser.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-bold">How sources are credited</h2>
          <p className="mt-1">
            Every recipe shows the site it came from, with a link to the original. We read the recipe data that sites publish for search engines,
            fetch a page only when you ask for it, keep a copy for 30 days so we don&apos;t ask twice, and keep recipe pages out of search engines.
            Please visit and support the creators whose recipes you love.
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-bold">For site owners</h2>
          <p className="mt-1">
            Our reader identifies itself as <code className="rounded bg-brand-50 px-1">ThymeSaverBot</code> and follows robots.txt. To opt out, disallow
            that user agent in your robots.txt and we&apos;ll stop reading your pages.
          </p>
        </section>
        <section id="send" className="scroll-mt-20 rounded-panel bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-bold">The Send to Thyme Saver button</h2>
          <p className="mt-1">
            Some sites, like Allrecipes and Serious Eats, turn away link readers. This button works anyway: it reads the recipe page you already
            have open and sends it here in a new tab.
          </p>
          <h3 className="mt-4 font-semibold">On a Mac (Safari or Chrome)</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              Show the bookmarks bar: in Safari, <b>View → Show Favorites Bar</b>; in Chrome, <b>⇧⌘B</b>.
            </li>
            <li>
              Drag <Bookmarklet /> onto the bar.
            </li>
            <li>On any recipe page, click it.</li>
          </ol>
          <p className="mt-2 text-sm text-muted">
            Safari tip: with iCloud bookmarks on, a button added in Safari on the Mac shows up on the same Apple ID&apos;s iPhone too.
          </p>
          <h3 className="mt-4 font-semibold">On iPhone or iPad (Safari)</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            <li>
              Tap <CopyBookmarklet />
            </li>
            <li>
              Bookmark this page: tap Share, then <b>Add Bookmark</b>, and name it <b>Send to Thyme Saver</b>.
            </li>
            <li>
              Open Bookmarks, tap <b>Edit</b>, tap the new bookmark, clear its address and paste the code. Tap Done.
            </li>
            <li>
              On a recipe page, tap the address bar, type <b>Send</b> and pick <b>Send to Thyme Saver</b>.
            </li>
          </ol>
        </section>
        <section>
          <h2 className="text-2xl font-bold">Other shortcuts</h2>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              <b>Install the app:</b> in Safari tap Share, then Add to Home Screen. On Android, use Chrome&apos;s menu, then share recipe links
              straight to Thyme Saver.
            </li>
            <li>
              <b>Any link:</b> put <code className="rounded bg-brand-50 px-1">/r?url=</code> and the recipe address after this site&apos;s address.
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
