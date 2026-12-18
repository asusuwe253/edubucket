"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Activity, DownloadLog } from "@/lib/types";
import { relativeTime } from "@/lib/format";
import { useLang, useProfile, useToast } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { activityText } from "@/lib/activity-i18n";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

export default function ProfileClient() {
  const { name, setName } = useProfile();
  const { toast } = useToast();
  const { t } = useLang();
  const { lang, L } = useTr();
  const [draft, setDraft] = useState(name);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => setDraft(name), [name]);

  const load = useCallback(async () => {
    if (name === "Anonim") {
      setDownloads([]);
      setActivity([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [d, a] = await Promise.all([
        fetch(`/api/downloads?limit=20&actor=${encodeURIComponent(name)}`).then((r) => r.json()),
        fetch(`/api/activity?limit=50&actor=${encodeURIComponent(name)}`).then((r) => r.json()),
      ]);
      setDownloads(d.downloads || []);
      setActivity(a.activity || []);
    } catch {
      toast(L("Gagal memuat data profil.", "Failed to load profile data."), "err");
    } finally {
      setLoading(false);
    }
  }, [name, toast, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  function save(e: React.FormEvent) {
    e.preventDefault();
    setName(draft);
    toast(L(`Nama pengunggah disimpan: ${draft.trim() || "Anonim"}.`, `Uploader name saved: ${draft.trim() || "Anonymous"}.`), "ok");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 fade-up">
      <div>
        <h1 className="gradient-text inline-block text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("profileTitle")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {L("Nama ini dipakai sebagai pengunggah default saat Anda mengunggah file dan untuk mencatat riwayat unduhan serta aktivitas Anda.", "This name is used as the default uploader when you upload files and to record your download history and activity.")}
        </p>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <span
            aria-hidden
            className="anim-gradient flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-2xl font-extrabold text-white shadow-lg shadow-indigo-500/30"
          >
            {initials(name)}
          </span>
          <form onSubmit={save} className="w-full min-w-0 flex-1">
            <label htmlFor="profile-page-name" className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
              {t("profileName")}
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="profile-page-name"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={60}
                placeholder={L("Contoh: Admin Praktikum", "Example: Lab Admin")}
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm shadow-sm"
              />
              <button
                type="submit"
                className="btn-press rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700"
              >
                {t("save")}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {L("Tersimpan di perangkat ini. Avatar menampilkan inisial nama Anda.", "Saved on this device. The avatar shows your initials.")}
            </p>
          </form>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link href="/" className="rounded-lg border border-slate-200 px-3 py-1.5 hover:border-indigo-300 hover:text-indigo-600">
            {L("Lihat Dashboard", "View Dashboard")}
          </Link>
          <Link href="/pencarian" className="rounded-lg border border-slate-200 px-3 py-1.5 hover:border-indigo-300 hover:text-indigo-600">
            {L("Cari dokumen", "Search documents")}
          </Link>
          <Link href="/sampah" className="rounded-lg border border-slate-200 px-3 py-1.5 hover:border-indigo-300 hover:text-indigo-600">
            {L("Tempat Sampah", "Trash")}
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">🕘 {t("myActivity")}</h2>
          {loading ? (
            <div className="mt-3 space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-4 w-full" />
              ))}
            </div>
          ) : name === "Anonim" ? (
            <p className="mt-2 text-sm text-slate-500">
              {L("Atur nama pengunggah lebih dulu untuk melihat aktivitas atas nama Anda.", "Set your uploader name first to see activity under your name.")}
            </p>
          ) : activity.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">{L(`Belum ada aktivitas atas nama ${name}.`, `No activity under the name ${name} yet.`)}</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {activity.slice(0, 10).map((a) => (
                <li key={a.id} className="py-2 text-sm">
                  <p className="text-slate-700">{activityText(a.message, lang)}</p>
                  <p className="text-[11px] text-slate-400" title={new Date(a.at).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>
                    {relativeTime(a.at, lang)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">⬇️ {L("Riwayat Unduhan", "Download History")}</h2>
          {loading ? (
            <div className="mt-3 space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-4 w-full" />
              ))}
            </div>
          ) : downloads.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              {name === "Anonim" ? L("Atur nama pengunggah untuk mencatat riwayat unduhan.", "Set your uploader name to record download history.") : L(`Belum ada unduhan atas nama ${name}.`, `No downloads under the name ${name} yet.`)}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {downloads.slice(0, 12).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 truncate" title={d.name}>⬇️ {d.name}</span>
                  <span className="shrink-0 text-[11px] text-slate-400" title={new Date(d.at).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>
                    {relativeTime(d.at, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
