"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FileMeta, SearchResult } from "@/lib/types";
import { formatBytes, formatDate, highlightParts } from "@/lib/format";
import { useProfile, useToast } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { bucketNameText } from "@/lib/i18n-data";
import { FileIcon, IconSearch, IconDownload, IconDoc, IconX, IconAlert } from "./icons";

type BucketOpt = { slug: string; name: string; folders: string[] };
type SearchResponse = { query: string; total: number; tookMs: number; results: SearchResult[] };
type FilterState = {
  q: string;
  bucket: string;
  folder: string;
  ext: string;
  size: string;
  uploader: string;
  from: string;
  to: string;
  sort: string;
};

const DEFAULT_FILTERS: FilterState = {
  q: "",
  bucket: "*",
  folder: "*",
  ext: "*",
  size: "*",
  uploader: "",
  from: "",
  to: "",
  sort: "relevance",
};
const QUICK = ["transkrip", "RPS", "mahasiswa", "beasiswa", "nilai", "modul"];
const HISTORY_KEY = "edubucket-search-history";

function buildQuery(f: FilterState): string {
  const params = new URLSearchParams({ sort: f.q.trim() ? f.sort : f.sort === "relevance" ? "newest" : f.sort });
  if (f.q.trim()) params.set("q", f.q.trim());
  if (f.bucket !== "*") params.set("bucket", f.bucket);
  if (f.folder !== "*") params.set("folder", f.folder);
  if (f.ext !== "*") params.set("ext", f.ext);
  if (f.size !== "*") params.set("size", f.size);
  if (f.uploader.trim()) params.set("uploader", f.uploader.trim());
  if (f.from) params.set("from", f.from);
  if (f.to) params.set("to", f.to);
  return params.toString();
}

function matchLabel(f: SearchResult, q: string, lang = "id"): string {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return "";
  const name = f.name.toLowerCase();
  const rest = `${f.folder} ${f.bucket}`.toLowerCase();
  const en = lang === "en";
  if (tokens.every((t) => name.includes(t))) return en ? "File name" : "Nama file";
  if (tokens.every((t) => rest.includes(t))) return f.folder.toLowerCase().includes(tokens[0]) ? "Folder" : "Bucket";
  return en ? "Name, folder, bucket" : "Nama, folder, bucket";
}

export default function GlobalSearch({ buckets }: { buckets: BucketOpt[] }) {
  const { name: profileName } = useProfile();
  const { toast } = useToast();
  const { lang, L } = useTr();
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [allFiles, setAllFiles] = useState<FileMeta[]>([]);
  const [recent, setRecent] = useState<FileMeta[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [downloading, setDownloading] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const initialized = useRef(false);

  const set = useCallback(<K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  // Muat data awal: saran autocomplete, daftar terbaru, riwayat, dan query dari URL
  useEffect(() => {
    fetch("/api/files?sort=newest&limit=1000")
      .then((r) => r.json())
      .then((j) => {
        setAllFiles(j.files || []);
        setRecent((j.files || []).slice(0, 8));
      })
      .catch(() => {});
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
    try {
      const sp = new URLSearchParams(window.location.search);
      const next: FilterState = {
        ...DEFAULT_FILTERS,
        q: sp.get("q") || "",
        bucket: sp.get("bucket") || "*",
        folder: sp.get("folder") || "*",
        ext: sp.get("ext") || "*",
        size: sp.get("size") || "*",
        uploader: sp.get("uploader") || "",
        from: sp.get("from") || "",
        to: sp.get("to") || "",
        sort: sp.get("sort") || (sp.get("q") ? "relevance" : "newest"),
      };
      if (sp.toString()) setFilters(next);
    } catch {}
    initialized.current = true;
  }, []);

  const active =
    filters.q.trim() !== "" ||
    filters.bucket !== "*" ||
    filters.folder !== "*" ||
    filters.ext !== "*" ||
    filters.size !== "*" ||
    filters.uploader.trim() !== "" ||
    filters.from !== "" ||
    filters.to !== "";

  // Sinkronkan filter ke URL agar bisa dibagikan
  useEffect(() => {
    if (!initialized.current) return;
    const qs = buildQuery(filters);
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    window.history.replaceState(null, "", url);
  }, [filters]);

  useEffect(() => {
    if (!active) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?${buildQuery(filters)}`);
        const j = (await res.json()) as SearchResponse;
        setData(j);
        const q = filters.q.trim();
        if (q) {
          setHistory((prev) => {
            const next = [q, ...prev.filter((x) => x !== q)].slice(0, 8);
            try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch {}
            return next;
          });
        }
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, active]);

  const folderOpts = filters.bucket === "*" ? [] : buckets.find((b) => b.slug === filters.bucket)?.folders || [];
  const bucketName = (slug: string) => bucketNameText(slug, lang, buckets.find((b) => b.slug === slug)?.name || slug);

  // Saran autocomplete dari nama file
  const suggestions = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const names = Array.from(new Set(allFiles.map((f) => f.name)));
    if (!q) return names.slice(0, 12);
    return names.filter((n) => n.toLowerCase().includes(q)).slice(0, 8);
  }, [allFiles, filters.q]);

  // Jumlah hasil per kategori filter (dari seluruh file)
  const countBy = useMemo(() => {
    const bucketsCount: Record<string, number> = {};
    const extCount: Record<string, number> = {};
    const uploaderCount: Record<string, number> = {};
    const folderCount: Record<string, number> = {};
    for (const f of allFiles) {
      bucketsCount[f.bucket] = (bucketsCount[f.bucket] || 0) + 1;
      extCount[f.ext] = (extCount[f.ext] || 0) + 1;
      uploaderCount[f.uploader] = (uploaderCount[f.uploader] || 0) + 1;
      if (filters.bucket === "*" || f.bucket === filters.bucket) {
        folderCount[f.folder] = (folderCount[f.folder] || 0) + 1;
      }
    }
    return { bucketsCount, extCount, uploaderCount, folderCount };
  }, [allFiles, filters.bucket]);
  const uploaders = useMemo(() => Object.keys(countBy.uploaderCount).sort(), [countBy.uploaderCount]);

  // Kelompokkan hasil per bucket
  const grouped = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, SearchResult[]>();
    for (const f of data.results) {
      if (!map.has(f.bucket)) map.set(f.bucket, []);
      map.get(f.bucket)!.push(f);
    }
    return Array.from(map.entries()).map(([slug, items]) => ({ slug, name: bucketName(slug), items }));
  }, [data, buckets]); // eslint-disable-line react-hooks/exhaustive-deps

  async function doDownload(meta: FileMeta) {
    setDownloading(meta.id);
    toast(L(`Mengunduh "${meta.name}"…`, `Downloading "${meta.name}"…`), "info");
    try {
      const res = await fetch(`/api/download/${meta.id}?actor=${encodeURIComponent(profileName)}`);
      if (!res.ok) throw new Error(String(res.status));
      const buf = await res.arrayBuffer();
      let matched = true;
      if (typeof crypto !== "undefined" && crypto.subtle) {
        const digest = await crypto.subtle.digest("SHA-256", buf);
        const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
        matched = hex === meta.checksum;
      }
      const url = URL.createObjectURL(new Blob([buf], { type: meta.mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = meta.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setVerified((prev) => ({ ...prev, [meta.id]: matched }));
      toast(
        matched
          ? L(`"${meta.name}" diunduh — checksum SHA-256 terverifikasi.`, `"${meta.name}" downloaded — SHA-256 checksum verified.`)
          : L(`"${meta.name}" diunduh, tetapi checksum tidak cocok!`, `"${meta.name}" downloaded, but the checksum does not match!`),
        matched ? "ok" : "err"
      );
    } catch {
      window.location.href = `/api/download/${meta.id}?actor=${encodeURIComponent(profileName)}`;
      toast(L(`"${meta.name}" diunduh.`, `"${meta.name}" downloaded.`), "ok");
    } finally {
      setDownloading(null);
    }
  }

  async function copyChecksum(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(L("Checksum SHA-256 disalin.", "SHA-256 checksum copied."), "ok");
    } catch {
      toast(L("Gagal menyalin checksum.", "Failed to copy checksum."), "err");
    }
  }

  async function shareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      toast(L("Tautan pencarian disalin.", "Search link copied."), "ok");
    } catch {
      toast(L("Gagal menyalin tautan.", "Failed to copy link."), "err");
    }
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_FILTERS, sort: "newest" });
  }

  const activeChips: { label: string; clear: () => void }[] = [];
  if (filters.bucket !== "*") activeChips.push({ label: `Bucket: ${bucketName(filters.bucket)}`, clear: () => { set("bucket", "*"); set("folder", "*"); } });
  if (filters.folder !== "*") activeChips.push({ label: L(`Folder: ${filters.folder}`, `Folder: ${filters.folder}`), clear: () => set("folder", "*") });
  if (filters.ext !== "*") activeChips.push({ label: L(`Format: ${filters.ext.toUpperCase()}`, `Format: ${filters.ext.toUpperCase()}`), clear: () => set("ext", "*") });
  if (filters.size !== "*") activeChips.push({ label: L(`Ukuran: ${filters.size === "small" ? "< 1 MB" : filters.size === "medium" ? "1–5 MB" : "> 5 MB"}`, `Size: ${filters.size === "small" ? "< 1 MB" : filters.size === "medium" ? "1–5 MB" : "> 5 MB"}`), clear: () => set("size", "*") });
  if (filters.uploader.trim()) activeChips.push({ label: L(`Pengunggah: ${filters.uploader}`, `Uploader: ${filters.uploader}`), clear: () => set("uploader", "") });
  if (filters.from) activeChips.push({ label: L(`Dari: ${filters.from}`, `From: ${filters.from}`), clear: () => set("from", "") });
  if (filters.to) activeChips.push({ label: L(`Sampai: ${filters.to}`, `Until: ${filters.to}`), clear: () => set("to", "") });

  return (
    <div className="space-y-5">
      {/* Kotak pencarian */}
      <div className="relative">
        <IconSearch width={20} height={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={filters.q}
          onChange={(e) => set("q", e.target.value)}
          placeholder={L("Cari dokumen berdasarkan nama, folder, atau bucket… (mis. transkrip, RPS, beasiswa)", "Search documents by name, folder, or bucket… (e.g. transcript, RPS, scholarship)")}
          aria-label={L("Cari dokumen", "Search documents")}
          className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-12 pr-11 text-[15px] shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          data-testid="global-search"
          autoFocus
          list="search-suggestions"
        />
        <datalist id="search-suggestions">
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {filters.q && (
          <button
            type="button"
            aria-label={L("Hapus kata kunci", "Clear keyword")}
            onClick={() => set("q", "")}
            className="touch-target absolute right-3.5 top-1/2 -translate-y-1/2 rounded text-slate-400 hover:text-slate-600"
          >
            <IconX width={18} height={18} />
          </button>
        )}
      </div>

      {/* Saran kata kunci & riwayat */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-400">{L("Saran:", "Suggestions:")}</span>
        {suggestions.slice(0, 5).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => set("q", s.replace(/\.[a-z0-9]+$/i, ""))}
            className="max-w-[200px] truncate rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
            title={s}
          >
            {s}
          </button>
        ))}
        {history.length > 0 && (
          <>
            <span className="ml-2 text-xs text-slate-400">{L("Riwayat:", "History:")}</span>
            {history.slice(0, 4).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => set("q", h)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs text-indigo-700 hover:bg-indigo-100"
              >
                🕘 {h}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setHistory([]); try { localStorage.removeItem(HISTORY_KEY); } catch {} }}
              className="text-xs text-slate-400 hover:text-rose-600"
            >
              {L("Hapus riwayat", "Clear history")}
            </button>
          </>
        )}
      </div>

      {/* Filter */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <label className="sr-only" htmlFor="filter-bucket">{L("Filter bucket", "Filter bucket")}</label>
        <select
          id="filter-bucket"
          value={filters.bucket}
          onChange={(e) => { set("bucket", e.target.value); set("folder", "*"); }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto"
          data-testid="filter-bucket"
        >
          <option value="*">{L("Semua Bucket", "All Buckets")} ({allFiles.length})</option>
          {buckets.map((b) => (
            <option key={b.slug} value={b.slug}>
              {bucketNameText(b.slug, lang, b.name)} ({countBy.bucketsCount[b.slug] || 0})
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filter-folder">{L("Filter folder", "Filter folder")}</label>
        <select
          id="filter-folder"
          value={filters.folder}
          onChange={(e) => set("folder", e.target.value)}
          disabled={filters.bucket === "*"}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none disabled:opacity-50 sm:w-auto"
        >
          <option value="*">{L("Semua Folder", "All Folders")}</option>
          {folderOpts.map((f) => (
            <option key={f} value={f}>
              {f} ({countBy.folderCount[f] || 0})
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filter-ext">{L("Filter format", "Filter format")}</label>
        <select
          id="filter-ext"
          value={filters.ext}
          onChange={(e) => set("ext", e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto"
          data-testid="filter-ext"
        >
          <option value="*">{L("Semua Format", "All Formats")} ({allFiles.length})</option>
          <option value="pdf">PDF ({countBy.extCount.pdf || 0})</option>
          <option value="docx">DOCX ({countBy.extCount.docx || 0})</option>
          <option value="xlsx">XLSX ({countBy.extCount.xlsx || 0})</option>
          <option value="jpg">JPG ({countBy.extCount.jpg || 0})</option>
        </select>

        <label className="sr-only" htmlFor="filter-size">{L("Filter ukuran", "Filter size")}</label>
        <select
          id="filter-size"
          value={filters.size}
          onChange={(e) => set("size", e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto"
        >
          <option value="*">{L("Semua Ukuran", "All Sizes")}</option>
          <option value="small">{L("Kecil", "Small")} (&lt; 1 MB)</option>
          <option value="medium">{L("Sedang", "Medium")} (1–5 MB)</option>
          <option value="large">{L("Besar", "Large")} (&gt; 5 MB)</option>
        </select>

        <label className="sr-only" htmlFor="filter-uploader">{L("Filter pengunggah", "Filter uploader")}</label>
        <select
          id="filter-uploader"
          value={filters.uploader}
          onChange={(e) => set("uploader", e.target.value === "*" ? "" : e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto"
        >
          <option value="*">{L("Semua Pengunggah", "All Uploaders")}</option>
          {uploaders.map((u) => (
            <option key={u} value={u}>{u} ({countBy.uploaderCount[u]})</option>
          ))}
        </select>

        <label className="sr-only" htmlFor="filter-from">{L("Tanggal mulai", "Start date")}</label>
        <input
          id="filter-from"
          type="date"
          value={filters.from}
          onChange={(e) => set("from", e.target.value)}
          title={L("Tanggal unggah mulai", "Upload date from")}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm sm:w-auto"
        />
        <span className="text-xs text-slate-400">{L("s.d.", "to")}</span>
        <label className="sr-only" htmlFor="filter-to">{L("Tanggal akhir", "End date")}</label>
        <input
          id="filter-to"
          type="date"
          value={filters.to}
          onChange={(e) => set("to", e.target.value)}
          title={L("Tanggal unggah akhir", "Upload date until")}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm sm:w-auto"
        />

        <label className="sr-only" htmlFor="filter-sort">{L("Urutkan", "Sort")}</label>
        <select
          id="filter-sort"
          value={filters.sort}
          onChange={(e) => set("sort", e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto"
        >
          <option value="relevance">{L("Paling Relevan", "Most Relevant")}</option>
          <option value="newest">{L("Terbaru", "Newest")}</option>
          <option value="oldest">{L("Terlama", "Oldest")}</option>
          <option value="name">{L("Nama A–Z", "Name A–Z")}</option>
          <option value="size">{L("Ukuran Terbesar", "Largest Size")}</option>
        </select>

        <button
          type="button"
          onClick={shareLink}
          className="btn-press justify-self-start rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:justify-self-auto"
          title={L("Salin tautan pencarian saat ini", "Copy the current search link")}
        >
          {copiedLink ? L("✓ Tautan disalin", "✓ Link copied") : L("🔗 Bagikan tautan", "🔗 Share link")}
        </button>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeChips.map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={c.clear}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              aria-label={L(`Hapus filter ${c.label}`, `Remove filter ${c.label}`)}
            >
              {c.label} <span aria-hidden>✕</span>
            </button>
          ))}
          <button type="button" onClick={clearFilters} className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50">
            {L("Bersihkan semua filter", "Clear all filters")}
          </button>
        </div>
      )}

      {/* Hasil pencarian */}
      {loading && !data ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="skeleton h-8 w-8" />
              <span className="skeleton h-4 flex-1" />
              <span className="skeleton h-4 w-20" />
            </div>
          ))}
        </div>
      ) : data ? (
        <div className="space-y-3 fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-500" data-testid="search-summary" aria-live="polite">
              <span className="font-semibold text-slate-800">{data.total}</span> {L("dokumen ditemukan", data.total === 1 ? "document found" : "documents found")}
              {data.query && <> {L("untuk kata kunci", "for keyword")} <span className="font-semibold text-indigo-600">“{data.query}”</span></>}
              {" "}• {data.tookMs} ms {loading && `• ${L("memuat…", "loading…")}`}
            </p>
            {data.total > 0 && (
              <a
                href={`/api/download/bulk?${buildQuery(filters)}&actor=${encodeURIComponent(profileName)}`}
                className="btn-press inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700"
                onClick={() => toast(L(`Mengunduh ${data.total} file sebagai ZIP.`, `Downloading ${data.total} files as ZIP.`), "info")}
              >
                <IconDownload width={14} height={14} /> {L("Unduh semua (ZIP)", "Download all (ZIP)")}
              </a>
            )}
          </div>

          {data.total === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-sm">
              <p className="text-4xl" aria-hidden>🔍</p>
              <p className="mt-3 font-semibold">{L("Tidak ada dokumen yang cocok", "No matching documents")}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                {L("Tidak ditemukan dokumen dengan filter saat ini. Coba kata kunci lain atau longgarkan filter.", "No documents match the current filters. Try another keyword or loosen the filters.")}
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {L("Bersihkan filter", "Clear filters")}
              </button>
            </div>
          ) : (
            <div className="space-y-4" data-testid="search-results">
              {grouped.map((g) => (
                <section key={g.slug} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2">
                    <h2 className="text-sm font-semibold">{g.name}</h2>
                    <span className="text-xs text-slate-500">{g.items.length} {L("hasil", g.items.length === 1 ? "result" : "results")}</span>
                  </div>
                  <ul>
                    {g.items.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-start gap-3 border-b border-slate-100 px-3 py-3 last:border-0 hover:bg-slate-50/70 sm:items-center sm:px-4">
                        <FileIcon ext={f.ext} size={34} />
                        <div className="min-w-0 flex-1 basis-[180px]">
                          <p
                            className="truncate text-sm font-medium"
                            title={`${f.name}\n${L("Tipe", "Type")}: ${f.mime}\n${L("Ukuran", "Size")}: ${formatBytes(f.size)} (${f.size.toLocaleString("id-ID")} byte)`}
                          >
                            {highlightParts(f.name, data.query).map((p, i) =>
                              p.hit ? <mark key={i} className="rounded bg-yellow-200 px-0.5 text-slate-900">{p.text}</mark> : <span key={i}>{p.text}</span>
                            )}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            {data.query && (
                              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-600">
                                {matchLabel(f, data.query, lang)}
                              </span>
                            )}
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5">{f.folder}</span>
                            <span>{formatBytes(f.size)}</span>
                            <span>• {formatDate(f.uploadedAt, lang)}</span>
                            <span>• {f.uploader}</span>
                            {verified[f.id] && <span className="font-medium text-emerald-600">✓ {L("checksum terverifikasi", "checksum verified")}</span>}
                          </p>
                        </div>
                        <div className="ml-auto flex shrink-0 items-center gap-0.5">
                          {f.ext === "pdf" && (
                            <a
                              href={`/api/download/${f.id}?inline=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={L("Pratinjau PDF di tab baru", "Preview PDF in a new tab")}
                              aria-label={L(`Pratinjau PDF ${f.name}`, `Preview PDF ${f.name}`)}
                              className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
                            >
                              👁
                            </a>
                          )}
                          {f.ext === "jpg" && (
                            <a
                              href={`/api/download/${f.id}?inline=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={L("Pratinjau gambar", "Preview image")}
                              aria-label={L(`Pratinjau gambar ${f.name}`, `Preview image ${f.name}`)}
                              className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
                            >
                              🖼
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => copyChecksum(f.checksum)}
                            title={L(`Salin checksum SHA-256: ${f.checksum}`, `Copy SHA-256 checksum: ${f.checksum}`)}
                            aria-label={L(`Salin checksum ${f.name}`, `Copy checksum ${f.name}`)}
                            className="action-btn touch-target rounded-lg p-2 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          >
                            #️⃣
                          </button>
                          <button
                            type="button"
                            onClick={() => doDownload(f)}
                            disabled={downloading === f.id}
                            title={L("Unduh", "Download")}
                            aria-label={L(`Unduh ${f.name}`, `Download ${f.name}`)}
                            className="action-btn touch-target shrink-0 rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
                          >
                            <IconDownload width={18} height={18} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Belum mencari → tampilkan dokumen yang telah diunggah */
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm fade-up">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
            <IconDoc width={18} height={18} className="text-slate-400" /> {L("Dokumen yang Telah Diunggah", "Uploaded Documents")}
          </h2>
          <p className="mb-3 text-xs text-slate-500">
            {L(
              "Ketik kata kunci di atas untuk mencari file berdasarkan nama, folder, atau bucket. Anda juga bisa memakai filter bucket, folder, format, ukuran, tanggal unggah, dan pengunggah.",
              "Type a keyword above to search files by name, folder, or bucket. You can also use filters for bucket, folder, format, size, upload date, and uploader."
            )}
          </p>
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400">{L("Coba:", "Try:")}</span>
            {QUICK.map((k) => (
              <button key={k} type="button" onClick={() => set("q", k)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600">
                {k}
              </button>
            ))}
          </div>
          {recent.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">{L("Belum ada dokumen diunggah.", "No documents uploaded yet.")}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-2.5">
                  <FileIcon ext={f.ext} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{f.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {bucketName(f.bucket)} / {f.folder} • {formatBytes(f.size)} • {formatDate(f.uploadedAt, lang)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => doDownload(f)}
                    title={L("Unduh", "Download")}
                    aria-label={L(`Unduh ${f.name}`, `Download ${f.name}`)}
                    className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    <IconDownload width={17} height={17} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {loading && data && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400" aria-live="polite">
          <IconAlert width={13} height={13} /> {L("Memperbarui hasil…", "Updating results…")}
        </p>
      )}
    </div>
  );
}
