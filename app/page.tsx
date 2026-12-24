// Milestone 1 placeholder: a bare form that calls the extractor. The real landing page is Milestone 2.
export default function Home() {
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-3xl font-bold text-brand-900">
        Thyme <span className="text-accent-500">Saver</span>
      </h1>
      <p className="mt-2 text-muted">Paste a recipe link. Get just the recipe.</p>
      <form action="/api/extract" method="get" className="mt-8 flex gap-2">
        <input
          name="url"
          type="url"
          required
          placeholder="https://…"
          aria-label="Recipe link"
          className="min-w-0 flex-1 rounded-lg border border-line px-4 py-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
        />
        <button className="rounded-lg bg-accent-500 px-5 py-3 font-semibold text-white hover:bg-accent-600">Get recipe</button>
      </form>
    </main>
  );
}
