import type { Metadata } from "next";
import { SavedList } from "@/components/SavedList";

export const metadata: Metadata = { title: "Saved recipes · Thyme Saver", robots: { index: false } };

export default function SavedPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-brand-900">Saved recipes</h1>
      <p className="mt-1 text-muted">Kept on this device, so they open even without a connection.</p>
      <SavedList />
    </main>
  );
}
