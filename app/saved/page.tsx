import type { Metadata } from "next";
import { Library } from "@/components/Library";

export const metadata: Metadata = { title: "Recipes · Thyme Saver", robots: { index: false } };

export default function SavedPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8">
      <h1 className="text-5xl font-extrabold tracking-[-.03em] text-brand-900">Recipes</h1>
      <Library />
    </main>
  );
}
