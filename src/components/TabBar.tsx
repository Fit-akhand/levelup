"use client";
// Bottom tabs on phones, within reach of a thumb. Bigger screens use the links in the header.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookIcon, ChartIcon, DumbbellIcon, FoodIcon } from "./Icons";

const TABS = [
  { href: "/plan", label: "Plan", icon: DumbbellIcon },
  { href: "/diet", label: "Diet", icon: FoodIcon },
  { href: "/library", label: "Exercises", icon: BookIcon },
  { href: "/progress", label: "Progress", icon: ChartIcon },
];

export default function TabBar() {
  const pathname = usePathname();
  // Not on the welcome page, sign-up questions or during a workout: one job at a time there.
  if (!TABS.some((t) => t.href === pathname)) return null;
  return (
    <nav aria-label="Main" className="sticky bottom-0 z-20 border-t border-line bg-background/95 pb-[var(--safe-bottom)] backdrop-blur sm:hidden">
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={["flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold", active ? "text-accent" : "text-muted"].join(" ")}
              >
                <Icon size={22} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
