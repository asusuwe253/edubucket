"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { BUCKETS } from "@/lib/buckets";
import { useFavorites, useLang, useRecent } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { KIND_EN, bucketNameText } from "@/lib/i18n-data";

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useLang();
  const { lang, L } = useTr();
  const { recent, addRecent } = useRecent();
  const { favorites, toggleFavorite } = useFavorites();

  const pathLabel = (href: string) => {
    if (href === "/") return "Dashboard";
    const bucketMatch = href.match(/^\/bucket\/([^/]+)(?:\/folder\/([^/]+))?/);
    if (bucketMatch) {
      const slug = decodeURIComponent(bucketMatch[1]);
      const b = BUCKETS.find((x) => x.slug === slug);
      let label = b ? bucketNameText(b.slug, lang, b.name) : slug;
      if (bucketMatch[2]) label += " / " + decodeURIComponent(bucketMatch[2]);
      return label;
    }
    if (href.startsWith("/pencarian")) return L("Pencarian", "Search");
    if (href.startsWith("/pengujian")) return L("Pengujian", "Testing");
    if (href.startsWith("/sampah")) return L("Tempat Sampah", "Trash");
    if (href.startsWith("/bantuan")) return L("Bantuan", "Help");
    if (href.startsWith("/profil")) return L("Profil", "Profile");
    return href;
  };

  useEffect(() => {
    if (!pathname || pathname.startsWith("/api")) return;
    addRecent({ label: pathLabel(pathname), href: pathname });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, addRecent, lang]);

  const favFolders = favorites.map((key) => {
    const [slug, folder] = key.split("/");
    const b = BUCKETS.find((x) => x.slug === slug);
    return { slug, folder, name: b ? bucketNameText(b.slug, lang, b.name) : slug };
  });

  return (
    <>
      {/* Sidebar tetap di desktop */}
      <aside
        aria-label={L("Navigasi bucket", "Bucket navigation")}
        className="card sticky top-20 hidden h-fit w-60 shrink-0 p-4 lg:block"
      >
        <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> {t("buckets")}
        </h2>
        <ul className="space-y-1">
          {BUCKETS.map((b) => {
            const href = `/bucket/${b.slug}`;
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={b.slug} className="flex items-center gap-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`group flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all duration-200 hover:translate-x-0.5 ${
                    active ? "bg-indigo-50 font-semibold text-indigo-700 shadow-sm" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span aria-hidden className="text-base transition-transform duration-200 group-hover:scale-110">{b.icon}</span>
                  <span className="truncate">{bucketNameText(b.slug, lang, b.name)}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {favFolders.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">★ {t("favorites")}</h2>
            <ul className="space-y-1">
              {favFolders.map((f) => (
                <li key={`${f.slug}/${f.folder}`} className="flex items-center gap-1">
                  <Link
                    href={`/bucket/${f.slug}/folder/${encodeURIComponent(f.folder)}`}
                    className="min-w-0 flex-1 truncate rounded-lg px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                    title={`${f.name} / ${f.folder}`}
                  >
                    📁 {f.folder}
                  </Link>
                  <button
                    type="button"
                    aria-label={L(`Hapus ${f.folder} dari favorit`, `Remove ${f.folder} from favorites`)}
                    onClick={() => toggleFavorite(`${f.slug}/${f.folder}`)}
                    className="touch-target rounded p-1 text-amber-500 hover:bg-amber-50"
                  >
                    ★
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recent.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{t("recent")}</h2>
            <ul className="space-y-1">
              {recent.slice(0, 5).map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    className={`block truncate rounded-lg px-2.5 py-1.5 text-xs ${
                      pathname === r.href ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-600 hover:bg-slate-50"
                    }`}
                    title={pathLabel(r.href)}
                  >
                    🕘 {pathLabel(r.href)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>

      {/* Strip bucket untuk ponsel/tablet */}
      <div className="mb-1 flex flex-wrap gap-1.5 lg:hidden" aria-label={L("Navigasi bucket cepat", "Quick bucket navigation")}>
        {BUCKETS.map((b) => (
          <Link
            key={b.slug}
            href={`/bucket/${b.slug}`}
            className={`btn-press flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium ${
              pathname.startsWith(`/bucket/${b.slug}`)
                ? "border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-500/30"
                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            }`}
          >
            <span aria-hidden>{b.icon}</span>
            {lang === "en" ? KIND_EN[b.slug] ?? b.name : b.name.replace("Bucket ", "")}
          </Link>
        ))}
        {recent.length > 0 && (
          <Link
            href={recent[0].href}
            className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
          >
            🕘 {pathLabel(recent[0].href)}
          </Link>
        )}
      </div>
    </>
  );
}
