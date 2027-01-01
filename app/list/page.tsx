import type { Metadata } from "next";
import { ShoppingList } from "@/components/ShoppingList";

export const metadata: Metadata = { title: "Shopping list · Thyme Saver", robots: { index: false } };

export default function ListPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8">
      <ShoppingList />
    </main>
  );
}
