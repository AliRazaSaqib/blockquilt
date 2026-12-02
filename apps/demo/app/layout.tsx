import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "blockquilt: the safe and accessible generative UI kit",
    template: "%s · blockquilt",
  },
  description:
    "Render typed, validated UI from LLM JSON with React and Tailwind. Safe against prompt injection, accessible by default, streaming-ready.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

/** Applies the saved theme before first paint to avoid a light/dark flash. */
const themeScript = `try{var t=localStorage.getItem("bq-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh">
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow dark:focus:bg-zinc-900"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-zinc-200 dark:border-zinc-800">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-zinc-500 sm:px-6 dark:text-zinc-400">
            <p>blockquilt · open source, MIT licensed</p>
            <nav aria-label="Project links" className="flex gap-4">
              <a
                href="https://github.com/AliRazaSaqib/blockquilt"
                className="hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                GitHub
              </a>
              <a
                href="https://www.npmjs.com/package/blockquilt"
                className="hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                npm
              </a>
              <a
                href="https://github.com/AliRazaSaqib/blockquilt/tree/main/docs"
                className="hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                Docs
              </a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
