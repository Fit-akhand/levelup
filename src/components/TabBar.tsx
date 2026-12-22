"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookIcon, ChartIcon, DumbbellIcon, FoodIcon } from "./Icons";

const TABS = [
  { href: "/plan", label: "Plan", icon: DumbbellIcon },
  { href: "/diet", label: "Nutrition", icon: FoodIcon },
  { href: "/library", label: "Movements", icon: BookIcon },
  { href: "/progress", label: "Progress", icon: ChartIcon },
];

export default function TabBar() {
  const pathname = usePathname();
  if (!TABS.some((t) => t.href === pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-30 border-t border-line bg-surface/95 pb-[var(--safe-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={[
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-bold tracking-tight transition",
                  active ? "text-foreground" : "text-muted hover:text-foreground",
                ].join(" ")}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary"
                  />
                )}
                <span className={active ? "text-accent" : ""}>
                  <Icon size={20} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
