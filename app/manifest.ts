import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thyme Saver",
    short_name: "Thyme Saver",
    description: "Paste a recipe link. Get just the recipe.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#edf1f6",
    theme_color: "#edf1f6",
    categories: ["food", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    shortcuts: [
      { name: "Shopping list", url: "/list" },
      { name: "This week's plan", url: "/plan" },
    ],
    // Android: share a recipe link from any app straight into Thyme Saver.
    share_target: { action: "/r", method: "GET", params: { title: "title", text: "text", url: "url" } },
  } as MetadataRoute.Manifest;
}
