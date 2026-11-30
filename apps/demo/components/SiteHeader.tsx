"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/", label: "Chat" },
  { href: "/gallery", label: "Gallery" },
  { href: "/security", label: "Security playground" },
];

function Logo() {
  // A tiny 2x2 "quilt" of blocks.
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6">
      <rect
        x="2"
        y="2"
        width="9"
        height="9"
        rx="2.5"
        className="fill-indigo-600 dark:fill-indigo-400"
      />
      <rect
        x="13"
        y="2"
        width="9"
        height="9"
        rx="2.5"
        className="fill-cyan-600 dark:fill-cyan-400"
      />
      <rect
        x="2"
        y="13"
        width="9"
        height="9"
        rx="2.5"
        className="fill-amber-500 dark:fill-amber-400"
      />
      <rect
        x="13"
        y="13"
        width="9"
        height="9"
        rx="2.5"
        className="fill-pink-600 dark:fill-pink-400"
      />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-zinc-50/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <Logo />
          <span>blockquilt</span>
        </Link>
        <nav aria-label="Main" className="-mx-1 flex flex-1 gap-1 overflow-x-auto">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                  active
                    ? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <a
          href="https://github.com/AliRazaSaqib/blockquilt"
          className="hidden rounded-md px-2 py-1.5 text-sm text-zinc-600 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:block dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          GitHub
        </a>
        <ThemeToggle />
      </div>
    </header>
  );
}
