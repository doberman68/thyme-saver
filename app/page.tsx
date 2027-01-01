import Link from "next/link";
import { HeroPlate, HomeTable } from "@/components/HomeTable";
import { UrlForm } from "@/components/UrlForm";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid items-center gap-10 pt-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-16 md:pt-12">
        <div>
          <h1 className="text-[clamp(3.25rem,9vw,6rem)] font-extrabold leading-[.92] tracking-[-.035em] text-brand-900">Just the recipe.</h1>
          <p className="mt-5 max-w-md text-xl leading-relaxed text-muted">
            Paste a link from a recipe site. You get the ingredients and the steps, without the ads and the life story.
          </p>
          <div className="mt-7 max-w-xl">
            <UrlForm autoFocus />
            <p className="mt-4 text-muted">
              No link?{" "}
              <Link href="/r?paste=1" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
                Paste the recipe text instead
              </Link>
            </p>
          </div>
        </div>
        <HeroPlate />
      </section>
      <HomeTable />
    </main>
  );
}
