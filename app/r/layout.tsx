import type { Metadata } from "next";

// Extracted recipes belong to their authors: never let search engines index these pages.
export const metadata: Metadata = {
  title: "Recipe · Thyme Saver",
  robots: { index: false, follow: false, nocache: true },
};

export default function RecipeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
