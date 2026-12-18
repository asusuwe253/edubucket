"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ServerStatus from "./ServerStatus";
import { useLang, useProfile, useTheme } from "./AppProviders";
import type { DownloadLog } from "@/lib/types";
import { useTr } from "@/lib/i18n";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

export default function HeaderTools() {
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const { L } = useTr();
  const { name, setName } = useProfile();
  const [openProfile, setOpenProfile] = useState(false);
  const [draft, setDraft] = useState(name);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => setDraft(name), [name]);

  useEffect(() => {
    if (!openProfile) return;
    fetch(`/api/downloads?limit=10&actor=${encodeURIComponent(name)}`)
      .then((r) => r.json())
      .then((j) => setDownloads(j.downloads || []))
      .catch(() => setDownloads([]));
  }, [openProfile, name]);

  return (
    <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
      <div className="hidden sm:block">
        <ServerStatus />
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? L("Ganti ke mode terang", "Switch to light mode") : L("Ganti ke mode gelap", "Switch to dark mode")}
        title={theme === "dark" ? t("themeLight") : t("themeDark")}
        className="btn-press touch-target h-9 w-9 rounded-xl border border-slate-200 bg-white text-sm shadow-sm hover:bg-slate-50"
      >
        {theme === "dark" ? "☀️" : "🌙"}
      </button>

      <button
        type="button"
        onClick={() => setLang(lang === "id" ? "en" : "id")}
        aria-label={L("Ganti bahasa Indonesia / English", "Switch language Indonesian / English")}
        title={L("Bahasa / Language", "Language / Bahasa")}
        className="btn-press touch-target h-9 min-w-9 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold shadow-sm hover:bg-slate-50"
      >
        {lang.toUpperCase()}
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenProfile((v) => !v)}
          aria-expanded={openProfile}
          aria-haspopup="dialog"
          aria-label={L(`Profil pengunggah: ${name}`, `Uploader profile: ${name}`)}
          title={t("profile")}
          className="btn-press touch-target flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 text-xs font-bold text-white shadow-md shadow-indigo-500/30 hover:scale-105"
        >
          {initials(name)}
        </button>
        {openProfile && (
          <div
            role="dialog"
            aria-label={L("Profil dan riwayat unduhan", "Profile and download history")}
            className="anim-dropdown absolute right-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl"
          >
            <p className="text-sm font-semibold">{t("profile")}</p>
            <label htmlFor="profile-name" className="mt-2 block text-xs text-slate-500">
              {t("profileName")}
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="profile-name"
                value={draft}
                onChange={(e) => { setDraft(e.target.value); setSaved(false); }}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                placeholder={L("Nama Anda", "Your name")}
              />
              <button
                type="button"
                onClick={() => { setName(draft); setSaved(true); }}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {t("save")}
              </button>
            </div>
            {saved && <p className="mt-1 text-xs text-emerald-600">{L("Profil tersimpan.", "Profile saved.")}</p>}

            <Link
              href="/profil"
              onClick={() => setOpenProfile(false)}
              className="mt-3 block rounded-lg bg-indigo-50 px-3 py-2 text-center text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              {L("Buka halaman profil & aktivitas", "Open profile & activity page")}
            </Link>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-500">{L("Riwayat unduhan saya", "My download history")}</p>
              {downloads.length === 0 ? (
                <p className="mt-1 text-xs text-slate-400">{L(`Belum ada unduhan atas nama ${name}.`, `No downloads under the name ${name} yet.`)}</p>
              ) : (
                <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
                  {downloads.map((d) => (
                    <li key={d.id} className="truncate text-xs text-slate-600" title={d.name}>
                      ⬇️ {d.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
