"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV: { href: string; label: string }[] = [
  { href: "/", label: "Today" },
  { href: "/nissan", label: "Nissan Intel" },
  { href: "/market", label: "Market Pulse" },
  { href: "/buys", label: "My Buys" },
  { href: "/pay", label: "Pay" },
  { href: "/appraisal", label: "Appraisal" },
  { href: "/appraisal/printout", label: "VIN decoder" },
  { href: "/comps", label: "Market comps" },
  { href: "/scripts", label: "Scripts" },
  { href: "/desk", label: "Desk Prep" },
  { href: "/learn", label: "Learn" },
  { href: "/lotradar", label: "LotRadar" },
  { href: "/settings", label: "Settings" },
  { href: "/settings/connections", label: "Connections" },
  { href: "/admin", label: "Admin" },
];

export function Nav({ appName }: { appName: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && !NAV.some((n) => n.href !== href && n.href.startsWith(href) && path.startsWith(n.href))));
  return (
    <nav aria-label="Main" className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex items-center justify-between px-4 py-3 md:py-5">
        <Link href="/" className="text-lg font-semibold no-underline">
          <span className="text-brand">●</span> {appName}
        </Link>
        <ThemeToggle />
      </div>
      <ul className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
        {NAV.map((n) => (
          <li key={n.href}>
            <Link
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`block whitespace-nowrap rounded-md px-3 py-1.5 text-sm no-underline ${active(n.href) ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900" : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}
            >
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="Switch dark or light mode"
      className="rounded-md border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-700"
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        localStorage.setItem("bd-theme", dark ? "dark" : "light");
      }}
    >
      Theme
    </button>
  );
}
