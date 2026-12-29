"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  team: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 14c2 .8 3 3 3 6",
  check: "M12 21a9 9 0 100-18 9 9 0 000 18zM8 12l3 3 5-6",
  pulse: "M3 12h4l3-7 4 14 3-7h4",
  target: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z",
};

type Item = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };

export function SideNav({ items }: { items: Item[] }) {
  const path = usePathname();
  return (
    <nav className="flex min-w-0 flex-1 justify-between gap-0.5 overflow-x-auto md:mt-3 md:flex-col md:justify-start md:gap-1">
      {items.map((n) => {
        const active = path === n.href;
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-semibold md:px-1 md:py-2 md:text-[11px] ${active ? "bg-brand-600 text-white" : "muted hover:bg-[var(--bg)]"}`}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n.icon]} /></svg>
            {n.label}
            {!!n.badge && <span className="absolute right-0.5 top-0.5 rounded-full bg-[#ffc84a] px-1.5 text-[10px] font-bold text-ink md:right-2">{n.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
