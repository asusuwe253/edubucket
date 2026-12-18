"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "./AppProviders";
import { useTr } from "@/lib/i18n";

const LINKS = [
  { href: "/", key: "dashboard" },
  { href: "/pencarian", key: "search" },
  { href: "/sampah", key: "trash" },
  { href: "/bantuan", key: "help" },
];

export default function NavLinks() {
  const pathname = usePathname();
  const { t } = useLang();
  const { L } = useTr();
  return (
    <nav aria-label={L("Navigasi utama", "Main navigation")} className="hidden items-center gap-1 text-sm font-medium text-slate-600 md:flex">
      {LINKS.map((l) => {
        const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`btn-press relative rounded-lg px-3 py-2 transition ${
              active
                ? "bg-indigo-50 font-semibold text-indigo-700"
                : "hover:bg-slate-100 hover:text-slate-900"
            }`}
            data-active={active ? "true" : "false"}
          >
            {t(l.key)}
            {active && (
              <span aria-hidden className="nav-underline absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-indigo-500" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
