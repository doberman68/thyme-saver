import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/gabarito/index.css";
import "@fontsource-variable/atkinson-hyperlegible-next/index.css";
import { Header, TabBar } from "@/components/Nav";
import { ServiceWorker } from "@/components/ServiceWorker";
import { TimerDock } from "@/components/TimerDock";
import { Toaster } from "@/components/Toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thyme Saver",
  description: "Paste a recipe link. Get just the recipe, a shopping list and a plan for the week.",
  applicationName: "Thyme Saver",
  appleWebApp: { capable: true, title: "Thyme Saver", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#edf1f6", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] font-sans antialiased sm:pb-0">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
          Skip to content
        </a>
        <Header />
        <div id="main" className="flex-1">
          {children}
        </div>
        <footer className="no-print mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 pb-8 pt-16 text-sm text-muted sm:px-6">
          <span>No ads, no tracking, no accounts.</span>
          <Link href="/about" className="font-semibold text-brand-700 hover:underline">
            About and setup
          </Link>
        </footer>
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-2 *:pointer-events-auto sm:bottom-5 print:hidden">
          <Toaster />
          <TimerDock />
        </div>
        <TabBar />
        <ServiceWorker />
      </body>
    </html>
  );
}
