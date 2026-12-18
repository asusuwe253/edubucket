"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Activity, FileMeta } from "@/lib/types";
import { formatBytes, relativeTime } from "@/lib/format";
import { useLang, useProfile, useToast } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { bucketNameText } from "@/lib/i18n-data";
import { activityText } from "@/lib/activity-i18n";
import { FileIcon, IconClock, IconDoc, IconDrive, IconFolder, IconSearch, IconCloud, IconAlert } from "./icons";

type StatsData = {
  totalBuckets: number;
  totalFolders: number;
  totalFiles: number;
  totalSize: number;
  byExt: Record<string, number>;
  perBucket: {
    slug: string;
    name: string;
    count: number;
    size: number;
    quota: number;
    usedPct: number;
    folders: { name: string; count: number }[];
  }[];
};
type BucketOpt = { slug: string; name: string; icon: string };

const EXT_COLORS: Record<string, string> = {
  pdf: "#ef4444",
  docx: "#3b82f6",
  xlsx: "#22c55e",
  jpg: "#a855f7",
};
const EXT_LABEL: Record<string, string> = { pdf: "PDF", docx: "DOCX", xlsx: "XLSX", jpg: "JPG" };

function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setShown(value); prev.current = value; return; }
    const from = prev.current;
    const start = performance.now();
    const dur = 500;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    prev.current = value;
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toLocaleString("id-ID")}{suffix}</>;
}

export default function DashboardClient({
  initialStats,
  initialFiles,
  initialActivity,
  buckets,
}: {
  initialStats: StatsData;
  initialFiles: FileMeta[];
  initialActivity: Activity[];
  buckets: BucketOpt[];
}) {
  const { name } = useProfile();
  const { toast } = useToast();
  const { t } = useLang();
  const { lang, L } = useTr();
  const [stats, setStats] = useState(initialStats);
  const [files, setFiles] = useState(initialFiles);
  const [activity, setActivity] = useState(initialActivity);
  const [loading, setLoading] = useState(false);
  const [period, setPeriod] = useState<"today" | "week" | "month">("week");
  const [actType, setActType] = useState("*");
  const [onlyMine, setOnlyMine] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [s, f, a] = await Promise.all([
        fetch("/api/stats").then((r) => r.json()),
        fetch("/api/files?sort=newest&limit=500").then((r) => r.json()),
        fetch("/api/activity?limit=200").then((r) => r.json()),
      ]);
      setStats(s);
      setFiles(f.files || []);
      setActivity(a.activity || []);
      toast(L("Statistik dimuat ulang.", "Statistics reloaded."), "ok");
    } catch {
      toast(L("Gagal memuat statistik.", "Failed to load statistics."), "err");
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, lang]);

  const recent = files.slice(0, 6);
  const maxBucketCount = Math.max(1, ...stats.perBucket.map((b) => b.count));
  const maxBucketSize = Math.max(1, ...stats.perBucket.map((b) => b.size));
  const nearFull = stats.perBucket.filter((b) => b.usedPct >= 80);

  const extEntries = Object.entries(stats.byExt).sort((a, b) => b[1] - a[1]);
  const extTotal = Math.max(1, extEntries.reduce((s, [, c]) => s + c, 0));
  // Donut dengan conic-gradient
  let acc = 0;
  const donutStops = extEntries.map(([ext, count]) => {
    const from = (acc / extTotal) * 360;
    acc += count;
    const to = (acc / extTotal) * 360;
    return `${EXT_COLORS[ext] || "#64748b"} ${from}deg ${to}deg`;
  });
  const donutBg = donutStops.length ? `conic-gradient(${donutStops.join(", ")})` : "#e2e8f0";

  // Tren 7 hari terakhir
  const trend = useMemo(() => {
    const days: { label: string; count: number; key: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({
        key,
        label: d.toLocaleDateString(lang === "en" ? "en-US" : "id-ID", { weekday: "short" }),
        count: files.filter((f) => {
          const u = new Date(f.uploadedAt);
          const uk = `${u.getFullYear()}-${String(u.getMonth() + 1).padStart(2, "0")}-${String(u.getDate()).padStart(2, "0")}`;
          return uk === key;
        }).length,
      });
    }
    return days;
  }, [files, lang]);
  const maxTrend = Math.max(1, ...trend.map((d) => d.count));

  // Bucket terbaru disentuh
  const touchedBuckets = useMemo(() => {
    return buckets
      .map((b) => {
        const bf = files.filter((f) => f.bucket === b.slug);
        const latest = bf.reduce((m, f) => (f.uploadedAt > m ? f.uploadedAt : m), "");
        return { ...b, latest, count: bf.length };
      })
      .filter((b) => b.latest)
      .sort((a, b) => b.latest.localeCompare(a.latest))
      .slice(0, 5);
  }, [buckets, files]);

  // Filter aktivitas periode + jenis + milik saya
  const filteredActivity = useMemo(() => {
    const now = Date.now();
    const span = period === "today" ? 24 * 3600 * 1000 : period === "week" ? 7 * 24 * 3600 * 1000 : 30 * 24 * 3600 * 1000;
    return activity
      .filter((a) => now - new Date(a.at).getTime() <= span)
      .filter((a) => actType === "*" || a.type === actType)
      .filter((a) => !onlyMine || a.actor === name)
      .slice(0, 12);
  }, [activity, period, actType, onlyMine, name]);

  const cards = [
    { label: t("totalBuckets"), value: stats.totalBuckets, icon: IconCloud, color: "text-indigo-600 bg-indigo-50" },
    { label: t("totalFiles"), value: stats.totalFiles, icon: IconDoc, color: "text-sky-600 bg-sky-50" },
    { label: t("storageUsed"), value: Math.round(stats.totalSize / 1024), icon: IconDrive, color: "text-emerald-600 bg-emerald-50" },
    { label: t("totalFolders"), value: stats.totalFolders, icon: IconFolder, color: "text-amber-600 bg-amber-50" },
  ];
  const myActivity = activity.filter((a) => a.actor === name).slice(0, 6);

  return (
    <div className="space-y-8 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="gradient-text inline-block text-2xl font-extrabold tracking-tight sm:text-3xl">{t("dashboardTitle")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("dashboardSubtitle")} — {stats.totalBuckets} {L("bucket", "buckets")}, {stats.totalFolders} {L("folder terstruktur", "structured folders")}.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
          >
            {loading ? (
              <><span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" /> {L("Memuat…", "Loading…")}</>
            ) : (
              `↻ ${t("refreshStats")}`
            )}
          </button>
          <Link
            href="/pencarian"
            className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700 sm:flex-none"
          >
            <IconSearch width={17} height={17} /> {t("globalSearch")}
          </Link>
        </div>
      </div>

      {nearFull.length > 0 && (
        <div role="alert" className="anim-pop flex items-start gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
          <IconAlert width={18} height={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">{L("Penyimpanan hampir penuh", "Storage is almost full")}</p>
            <p>
              {nearFull.map((b) => `${bucketNameText(b.slug, lang, b.name)} (${b.usedPct.toFixed(1)}%)`).join(", ")}{" "}
              {L("sudah memakai lebih dari 80% kuota 1 GB.", "has used more than 80% of the 1 GB quota.")}
            </p>
          </div>
        </div>
      )}

      <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card card-hover group p-4 sm:p-5">
            <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${c.color} transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110`}>
              <c.icon width={22} height={22} />
            </div>
            <div className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {loading ? <span className="skeleton inline-block h-7 w-16" /> : <CountUp value={c.value} />}
            </div>
            <div className="text-[11px] font-medium text-slate-500 sm:text-xs">{c.label}</div>
          </div>
        ))}
      </div>

      {/* Grafik: batang per bucket, donat format, tren 7 hari */}
      <div className="stagger grid gap-4 sm:gap-6 lg:grid-cols-3">
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">{t("filesPerBucket")}</h2>
          <p className="mb-3 text-xs text-slate-500">{L("Grafik batang jumlah dokumen.", "Bar chart of document counts.")}</p>
          <div className="space-y-2.5">
            {stats.perBucket.map((b) => (
              <div key={b.slug}>
                <div className="mb-0.5 flex justify-between text-xs">
                  <Link href={`/bucket/${b.slug}`} className="font-medium text-slate-700 hover:text-indigo-600">{bucketNameText(b.slug, lang, b.name)}</Link>
                  <span className="text-slate-500">{b.count}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bar-anim h-full rounded-full bg-indigo-500"
                    style={{ width: `${(b.count / maxBucketCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">{t("formatComposition")}</h2>
          <p className="mb-3 text-xs text-slate-500">{L("Grafik donat jenis dokumen (PDF/DOCX/XLSX/JPG).", "Donut chart of document types (PDF/DOCX/XLSX/JPG).")}</p>
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
            <div
              role="img"
              aria-label={L(`Komposisi format: ${extEntries.map(([e, c]) => `${EXT_LABEL[e] || e} ${c}`).join(", ")}`, `Format composition: ${extEntries.map(([e, c]) => `${EXT_LABEL[e] || e} ${c}`).join(", ")}`)}
              className="anim-pop h-32 w-32 shrink-0 rounded-full shadow-inner sm:h-36 sm:w-36"
              style={{ background: donutBg }}
            >
              <div className="flex h-full w-full items-center justify-center">
                <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-xl font-bold">{stats.totalFiles}</span>
                  <span className="text-[10px] text-slate-500">{L("file", "files")}</span>
                </div>
              </div>
            </div>
            <ul className="space-y-1.5 text-sm">
              {extEntries.map(([ext, count]) => (
                <li key={ext} className="flex items-center gap-2">
                  <span aria-hidden className="h-3 w-3 rounded-sm" style={{ background: EXT_COLORS[ext] || "#64748b" }} />
                  <span className="font-medium">{EXT_LABEL[ext] || ext}</span>
                  <span className="text-slate-500">({count})</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">{t("uploadTrend")}</h2>
          <p className="mb-3 text-xs text-slate-500">{L("Jumlah file yang diunggah per hari.", "Number of files uploaded per day.")}</p>
          <div className="flex h-40 items-end gap-2" role="img" aria-label={L("Grafik tren unggahan 7 hari terakhir", "Upload trend chart for the last 7 days")}>
            {trend.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-slate-500">{d.count}</span>
                <div
                  className="bar-anim-y w-full rounded-t-md bg-indigo-500 shadow-sm"
                  style={{ height: `${Math.max(4, (d.count / maxTrend) * 110)}px`, animationDelay: `${trend.indexOf(d) * 60}ms` }}
                  title={L(`${d.key}: ${d.count} file`, `${d.key}: ${d.count} file${d.count === 1 ? "" : "s"}`)}
                />
                <span className="text-[10px] text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Perbandingan ukuran + bucket terbaru disentuh */}
      <div className="stagger grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">{t("sizeComparison")}</h2>
          <p className="mb-3 text-xs text-slate-500">{L("Ukuran penyimpanan terpakai (dari kuota 1 GB tiap bucket).", "Storage used (out of the 1 GB quota per bucket).")}</p>
          <div className="space-y-2.5">
            {stats.perBucket.map((b) => (
              <div key={b.slug}>
                <div className="mb-0.5 flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{bucketNameText(b.slug, lang, b.name)}</span>
                  <span className="text-slate-500">{formatBytes(b.size)} · {b.usedPct.toFixed(2)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bar-anim h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.max(b.size > 0 ? 2 : 0, (b.size / maxBucketSize) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-base font-semibold">{t("recentlyTouched")}</h2>
          <p className="mb-3 text-xs text-slate-500">{L("Bucket dengan aktivitas unggah terakhir.", "Buckets with the latest upload activity.")}</p>
          {touchedBuckets.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{L("Belum ada unggahan.", "No uploads yet.")}</p>
          ) : (
            <ul className="list-in divide-y divide-slate-100">
              {touchedBuckets.map((b) => (
                <li key={b.slug}>
                  <Link href={`/bucket/${b.slug}`} className="flex items-center gap-3 py-2.5 hover:text-indigo-600">
                    <span aria-hidden className="text-xl">{b.icon}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{bucketNameText(b.slug, lang, b.name)}</span>
                    <span className="text-xs text-slate-500">{b.count} {L("file", "files")}</span>
                    <span className="text-xs text-slate-400">{relativeTime(b.latest, lang)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("bucketStorage")}</h2>
        <div className="stagger grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {stats.perBucket.map((st) => {
            const b = buckets.find((x) => x.slug === st.slug)!;
            const slim = stats.perBucket.find((x) => x.slug === st.slug)!;
            return (
              <Link
                key={st.slug}
                href={`/bucket/${st.slug}`}
                className="card card-hover group flex flex-col p-4 sm:p-5"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-xl shadow-sm transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                    {b.icon}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                    {st.count} {L("file", "files")}
                  </span>
                </div>
                <h3 className="mt-3 font-semibold leading-tight group-hover:text-indigo-700">{bucketNameText(st.slug, lang, st.name)}</h3>
                <code className="mt-0.5 text-[11px] text-slate-400">{st.slug}</code>
                <div className="mt-3 flex flex-wrap gap-1">
                  {st.folders.map((f) => (
                    <span key={f.name} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {f.name}
                    </span>
                  ))}
                </div>
                <div className="mt-auto pt-4">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                    <span>{formatBytes(slim.size)}</span>
                    <span>{L("kuota 1.0 GB", "1.0 GB quota")}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="bar-anim h-full rounded-full bg-indigo-500"
                      style={{ width: `${Math.max(slim.usedPct, slim.count > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card p-4 sm:p-5" aria-label={L("Aktivitas oleh saya", "Activity by me")}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">📝 {t("myActivity")}</h2>
          <Link href="/profil" className="text-xs font-semibold text-indigo-600 hover:underline">
            {L("Kelola profil", "Manage profile")}
          </Link>
        </div>
        {name === "Anonim" ? (
          <p className="text-sm text-slate-500">
            {L("Atur nama pengunggah di ", "Set your uploader name on the ")}
            <Link href="/profil" className="font-medium text-indigo-600 hover:underline">{L("halaman profil", "profile page")}</Link>{" "}
            {L(
              "untuk melihat papan aktivitas Anda di sini dan mencatat aktivitas unggah, unduh, serta hapus atas nama Anda.",
              "to see your activity board here and record uploads, downloads, and deletes under your name."
            )}
          </p>
        ) : myActivity.length === 0 ? (
          <p className="text-sm text-slate-500">{L("Belum ada aktivitas atas nama ", "No activity under the name ")}<strong>{name}</strong>{L(".", " yet.")}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {myActivity.map((a) => (
              <li key={a.id} className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs text-slate-700">
                <span className="block">{activityText(a.message, lang)}</span>
                <span className="text-[10px] text-slate-500" title={new Date(a.at).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>{relativeTime(a.at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="stagger grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <IconDoc width={18} height={18} className="text-slate-400" /> {t("recentUploads")}
          </h2>
          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{L("Belum ada file diunggah.", "No files uploaded yet.")}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/bucket/${f.bucket}/folder/${encodeURIComponent(f.folder)}`}
                    className="flex items-center gap-3 rounded-lg px-1 py-2.5 transition hover:bg-slate-50 hover:text-indigo-600"
                    title={f.name}
                  >
                    <FileIcon ext={f.ext} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{f.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{bucketNameText(f.bucket, lang, f.bucket)} / {f.folder}</p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">{formatBytes(f.size)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <IconClock width={18} height={18} className="text-slate-400" /> {t("recentActivity")}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="sr-only" htmlFor="act-period">{L("Periode aktivitas", "Activity period")}</label>
              <select
                id="act-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value as "today" | "week" | "month")}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              >
                <option value="today">{L("Hari ini", "Today")}</option>
                <option value="week">{L("Minggu ini", "This week")}</option>
                <option value="month">{L("Bulan ini", "This month")}</option>
              </select>
              <label className="sr-only" htmlFor="act-type">{L("Jenis aktivitas", "Activity type")}</label>
              <select
                id="act-type"
                value={actType}
                onChange={(e) => setActType(e.target.value)}
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              >
                <option value="*">{L("Semua jenis", "All types")}</option>
                <option value="upload">{L("Unggah", "Upload")}</option>
                <option value="delete">{L("Hapus", "Delete")}</option>
                <option value="restore">{L("Pulihkan", "Restore")}</option>
                <option value="move">{L("Pindah", "Move")}</option>
                <option value="download">{L("Unduh", "Download")}</option>
                <option value="system">{L("Sistem", "System")}</option>
              </select>
              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                aria-pressed={onlyMine}
                className={`rounded-lg border px-2 py-1 text-xs font-medium ${
                  onlyMine ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-slate-300 text-slate-600"
                }`}
                title={L(`Filter aktivitas atas nama ${name}`, `Filter activity under the name ${name}`)}
              >
                {L("Milik saya", "Mine")}
              </button>
            </div>
          </div>
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="skeleton h-2.5 w-2.5 rounded-full" />
                  <span className="skeleton h-4 flex-1" />
                </div>
              ))}
            </div>
          ) : filteredActivity.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{L("Tidak ada aktivitas pada filter ini.", "No activity for this filter.")}</p>
          ) : (
            <ul className="space-y-3">
              {filteredActivity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span
                    aria-hidden
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      a.type === "upload" ? "bg-emerald-500"
                      : a.type === "delete" ? "bg-rose-500"
                      : a.type === "restore" ? "bg-amber-500"
                      : a.type === "download" ? "bg-sky-500"
                      : "bg-slate-300"
                    }`}
                  />
                  <div>
                    <p className="text-slate-700">{activityText(a.message, lang)}</p>
                    <p className="text-[11px] text-slate-400" title={new Date(a.at).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>
                      {relativeTime(a.at, lang)} · {new Date(a.at).toLocaleString(lang === "en" ? "en-US" : "id-ID")}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
