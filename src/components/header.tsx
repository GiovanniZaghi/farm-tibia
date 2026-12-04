"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import { Moon, Sun, Plus, Coins } from "lucide-react";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/sessoes", label: "Sessões" },
  { href: "/personagens", label: "Personagens" },
  { href: "/bags", label: "Bags" },
  { href: "/monstros", label: "Monstros" },
  { href: "/itens", label: "Itens" },
];

function DesktopNavActive() {
  return <DesktopNav pathname={usePathname()} />;
}

function DesktopNav({ pathname }: { pathname: string }) {
  return (
    <nav className="hidden h-full items-stretch gap-1 md:flex">
      {NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center border-b-2 px-3 text-sm font-medium tracking-wide transition-colors ${
              active
                ? "border-current opacity-100 dark:border-primary dark:text-primaryHighlight"
                : "border-transparent opacity-75 hover:opacity-100"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  return () => themeListeners.delete(cb);
}

export function Header({ userMenu }: { userMenu?: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme ?? "dark", () => "dark");

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    themeListeners.forEach((l) => l());
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <header className="sticky top-0 z-30 bg-header text-onPrimary shadow-md dark:text-onSurface">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-wide">
          <Coins className="h-6 w-6 text-alert" />
          <span>
            Spliter <span className="font-light">Tibia</span>
          </span>
        </Link>

        <Suspense fallback={<DesktopNav pathname="" />}>
          <DesktopNavActive />
        </Suspense>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/nova"
            className="flex items-center gap-1.5 rounded-md bg-onPrimary/15 px-3 py-1.5 text-sm font-bold uppercase tracking-wide transition hover:bg-onPrimary/25 dark:bg-primary dark:text-onPrimary dark:hover:bg-darkerPrimary"
          >
            <Plus className="h-4 w-4" /> Novo split
          </Link>
          <button
            onClick={toggleTheme}
            aria-label="Alternar tema"
            className="rounded-full p-2 transition hover:bg-onPrimary/15 dark:hover:bg-onSurface/10"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          {userMenu}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-2 pb-1 md:hidden">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="whitespace-nowrap px-3 py-1 text-sm opacity-80">
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
