"use client";
import Link from "next/link";
import NavLinks from "./NavLinks";
import Sidebar from "./Sidebar";
import HeaderTools from "./HeaderTools";
import DiagnosticsButton from "./DiagnosticsButton";
import ShortcutListener from "./ShortcutListener";
import PageTransition from "./PageTransition";
import { IconCloud } from "./icons";
import { useLang } from "./AppProviders";
import { useTr } from "@/lib/i18n";

export default function AppChrome({
  isLocal,
  children,
}: {
  isLocal: boolean;
  children: React.ReactNode;
}) {
  const { t } = useLang();
  const { L } = useTr();

  return (
    <>
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-white"
      >
        {L("Lewati ke konten", "Skip to content")}
      </a>
      <ShortcutListener />
      <header className="glass sticky top-0 z-40 border-b border-slate-200/70 shadow-[0_1px_0_rgba(15,23,42,0.04)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:h-16 sm:gap-5 sm:px-6">
          <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-2.5" aria-label="EduBucket — Dashboard">
            <span className="anim-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-md shadow-indigo-500/25 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
              <IconCloud width={21} height={21} />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block text-[15px] font-extrabold tracking-tight">EduBucket</span>
              <span className="hidden whitespace-nowrap text-[10px] font-medium tracking-wide text-slate-500 lg:block">
                {L("Cloud Storage Kampus", "Campus Cloud Storage")}
              </span>
            </span>
          </Link>
          <NavLinks />
          <HeaderTools />
        </div>
        <nav
          aria-label={L("Navigasi seluler", "Mobile navigation")}
          className="flex flex-wrap gap-1 border-t border-slate-100 px-3 py-1.5 text-xs font-medium md:hidden"
        >
          {[
            ["/", t("dashboard")],
            ["/pencarian", t("search")],
            ["/sampah", t("trash")],
            ["/bantuan", t("help")],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="btn-press shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-slate-600 transition hover:bg-indigo-50 hover:text-indigo-700"
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      {isLocal && (
        <div
          role="note"
          className="border-b border-amber-200/80 bg-amber-50/90 px-3 py-2 text-[11px] text-amber-800 sm:px-4 sm:text-xs no-print"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1.5 sm:gap-2">
            <span>
              ⚠️ {L("Mode pengembangan: data disimpan di penyimpanan lokal (bukan Supabase).", "Development mode: data is stored in local storage (not Supabase).")}
            </span>
            <DiagnosticsButton />
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-3 py-5 sm:px-6 sm:py-8 lg:flex-row lg:gap-6">
        <Sidebar />
        <main id="konten" className="min-w-0 flex-1 pb-10">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>

      <footer className="relative mt-4 border-t border-slate-200/80 py-6">
        <div className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-indigo-400/50 to-transparent" />
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 text-center text-[11px] text-slate-500 sm:text-xs">
          <span>EduBucket v1.0.0 — Next.js 16.4.6 · React 19.3.1 · Tailwind CSS 4.3.5 · Bun 1.4.5</span>
          <span aria-hidden>•</span>
          <Link href="/bantuan" className="font-semibold text-indigo-600 transition hover:text-indigo-500 hover:underline">
            {t("help")}
          </Link>
        </div>
      </footer>
    </>
  );
}
