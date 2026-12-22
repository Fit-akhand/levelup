"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { UserIcon } from "./Icons";
import { accountsEnabled, paymentsEnabled } from "@/lib/features";

const NAV_ITEMS = [
  { href: "/plan", label: "Plan" },
  { href: "/diet", label: "Nutrition" },
  { href: "/library", label: "Movements" },
  { href: "/progress", label: "Progress" },
];

export default function Header() {
  const pathname = usePathname();
  const inWorkout = pathname?.startsWith("/workout/");

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-background/90 pt-[var(--safe-top)] backdrop-blur-md">
      <div className="mx-auto flex h-15 w-full max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/" aria-label="Level Up home" className="py-1">
          <Logo />
        </Link>

        <div className="flex items-center gap-2">
          {!inWorkout && (
            <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                      active
                        ? "bg-foreground text-background"
                        : "text-muted hover:bg-surface-2 hover:text-foreground",
                    ].join(" ")}
                  >
                    {item.label}
                  </Link>
                );
              })}
              {paymentsEnabled() && (
                <Link
                  href="/pricing"
                  aria-current={pathname === "/pricing" ? "page" : undefined}
                  className={[
                    "ml-1 rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition",
                    pathname === "/pricing"
                      ? "border-primary bg-primary text-on-primary"
                      : "border-primary/40 bg-primary-soft text-accent hover:border-primary",
                  ].join(" ")}
                >
                  Plus
                </Link>
              )}
            </nav>
          )}
          {accountsEnabled() && !inWorkout && (
            <Link
              href="/account"
              aria-label="Account"
              aria-current={pathname === "/account" ? "page" : undefined}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-foreground transition hover:border-line-strong"
            >
              <UserIcon size={17} />
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
