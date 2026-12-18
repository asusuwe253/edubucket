"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { BucketDef, FileMeta, UploadResult } from "@/lib/types";
import { formatBytes, formatDate, highlightParts } from "@/lib/format";
import { getFolderRule, BUCKET_KIND } from "@/lib/folders";
import { useFavorites, useLang, useProfile, useToast } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { bucketNameText, kindLabel } from "@/lib/i18n-data";
import {
  FileIcon, IconFolder, IconSearch, IconUpload, IconDownload, IconTrash, IconEye, IconX, IconCheck, IconAlert, IconGrid,
} from "./icons";

type Props = {
  bucket: BucketDef;
  initialFiles: FileMeta[];
  initialCounts: { name: string; count: number }[];
};

type QueueStatus = "queued" | "uploading" | "done" | "error" | "cancelled";
type QueueItem = {
  id: string;
  file: File;
  folder: string;
  status: QueueStatus;
  progress: number;
  error?: string;
};
type Rejected = { name: string; reason: string };

const ALLOWED = ["pdf", "docx", "xlsx", "jpg", "jpeg"];
const MAX_BYTES = 25 * 1024 * 1024;

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

type PreviewSheet = { name: string; rows: string[][]; truncated: boolean };
type DocPreview =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "docx"; html: string }
  | { status: "xlsx"; sheets: PreviewSheet[] };

function XlsxPreview({
  sheets,
  sheetIdx,
  setSheetIdx,
}: {
  sheets: PreviewSheet[];
  sheetIdx: number;
  setSheetIdx: (i: number) => void;
}) {
  const { L } = useTr();
  const sheet = sheets[sheetIdx] || sheets[0];
  if (!sheet) {
    return <p className="py-8 text-center text-xs text-slate-500">{L("Lembar kosong.", "Empty sheet.")}</p>;
  }
  const cols = Math.max(1, ...sheet.rows.map((r) => r.length));
  const [head, ...body] = sheet.rows;
  return (
    <div className="mx-auto w-full min-w-0">
      {sheets.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {sheets.map((s, i) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setSheetIdx(i)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                i === sheetIdx
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      {sheet.rows.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">{L("Lembar ini kosong.", "This sheet is empty.")}</p>
      ) : (
        <div className="max-h-[44vh] overflow-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full border-collapse text-xs">
            {head && (
              <thead className="sticky top-0 z-10 bg-slate-50">
                <tr>
                  {Array.from({ length: cols }).map((_, i) => (
                    <th
                      key={i}
                      className="whitespace-nowrap border-b border-r border-slate-200 px-2.5 py-1.5 text-left font-semibold text-slate-700 last:border-r-0"
                    >
                      {head[i] || ""}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {body.map((row, ri) => (
                <tr key={ri} className="hover:bg-slate-50">
                  {Array.from({ length: cols }).map((_, ci) => (
                    <td
                      key={ci}
                      className="max-w-[240px] truncate whitespace-nowrap border-b border-r border-slate-100 px-2.5 py-1.5 text-slate-600 last:border-r-0"
                      title={row[ci] || ""}
                    >
                      {row[ci] || ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sheet.truncated && (
        <p className="mt-1.5 text-[11px] text-slate-500">{L("Hanya 1000 baris pertama yang ditampilkan.", "Only the first 1000 rows are shown.")}</p>
      )}
      <p className="mt-1.5 text-[11px] text-slate-500">
        {sheet.rows.length} {L("baris", sheet.rows.length === 1 ? "row" : "rows")} · {cols} {L("kolom", cols === 1 ? "column" : "columns")}
      </p>
    </div>
  );
}

export default function BucketExplorer({ bucket, initialFiles, initialCounts }: Props) {
  const { name: profileName } = useProfile();
  const { toast } = useToast();
  const { t } = useLang();
  const { favorites, toggleFavorite } = useFavorites();
  const { lang, L } = useTr();
  const kind = BUCKET_KIND[bucket.slug];
  const bName = bucketNameText(bucket.slug, lang, bucket.name);
  const kindText = kind ? kindLabel(bucket.slug, lang, kind.label) : "";

  const [folder, setFolder] = useState("*");
  const [q, setQ] = useState("");
  const [ext, setExt] = useState("*");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState<"table" | "grid">("table");
  const [files, setFiles] = useState<FileMeta[]>(initialFiles);
  const [counts, setCounts] = useState(initialCounts);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [visibleCount, setVisibleCount] = useState(10);
  const [pageSize, setPageSize] = useState(10);
  const [uploadFolder, setUploadFolder] = useState(bucket.folders[0]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [rejected, setRejected] = useState<Rejected[]>([]);
  const [showQueue, setShowQueue] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [preview, setPreview] = useState<FileMeta | null>(null);
  const [docPreview, setDocPreview] = useState<DocPreview | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [copiedChecksum, setCopiedChecksum] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[]; bulk: boolean } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [moveFolder, setMoveFolder] = useState(bucket.folders[0]);
  const [dupPrompt, setDupPrompt] = useState<{ items: QueueItem[]; existing: string[] } | null>(null);
  const [bucketMeta, setBucketMeta] = useState<{ sizeBytes: number; quotaBytes: number } | null>(null);
  const [downloadName, setDownloadName] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const xhrs = useRef<Map<string, XMLHttpRequest>>(new Map());
  const queueRef = useRef<QueueItem[]>([]);
  queueRef.current = queue;
  const first = useRef(true);
  const scrollRef = useRef(0);

  const rule = getFolderRule(bucket.slug, uploadFolder);
  const uploadActive = queue.some((i) => i.status === "uploading" || i.status === "queued");

  const updateQueue = useCallback((id: string, patch: Partial<QueueItem>) => {
    setQueue((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const refresh = useCallback(async (keepScroll = false) => {
    if (keepScroll) scrollRef.current = window.scrollY;
    setLoading(true);
    const params = new URLSearchParams({ bucket: bucket.slug, sort });
    if (folder !== "*") params.set("folder", folder);
    if (q.trim()) params.set("q", q.trim());
    if (ext !== "*") params.set("ext", ext);
    try {
      const [fr, br] = await Promise.all([fetch(`/api/files?${params}`), fetch("/api/buckets")]);
      const fj = await fr.json();
      const bj = await br.json();
      setFiles(fj.files || []);
      const b = (bj.buckets || []).find((x: { slug: string }) => x.slug === bucket.slug);
      if (b) {
        setCounts(b.folders);
        setBucketMeta({ sizeBytes: b.sizeBytes, quotaBytes: b.quotaBytes });
      }
    } catch {
      toast(L("Gagal memuat data dari server.", "Failed to load data from the server."), "err");
    } finally {
      setLoading(false);
      if (keepScroll) {
        requestAnimationFrame(() => window.scrollTo({ top: scrollRef.current }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucket.slug, folder, q, ext, sort, toast, lang]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => refresh(), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [refresh, q]);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [folder, q, ext, sort, pageSize]);

  // Ingat pilihan tampilan; di layar kecil pakai tampilan kartu agar mudah dibaca
  useEffect(() => {
    try {
      const saved = localStorage.getItem("edubucket-view");
      if (saved === "grid" || saved === "table") setView(saved);
      else if (window.innerWidth < 768) setView("grid");
    } catch {
      /* abaikan */
    }
  }, []);

  function changeView(v: "table" | "grid") {
    setView(v);
    try {
      localStorage.setItem("edubucket-view", v);
    } catch {
      /* abaikan */
    }
  }

  // Peringatan sebelum meninggalkan halaman saat unggahan aktif
  useEffect(() => {
    if (!uploadActive) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [uploadActive]);

  // Pintasan papan ketik: / cari, u unggah, Esc tutup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if (e.key === "Escape") {
        if (preview) setPreview(null);
        if (dupPrompt) setDupPrompt(null);
        if (confirmDelete) setConfirmDelete(null);
        return;
      }
      if (typing) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "u") {
        e.preventDefault();
        inputRef.current?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview, dupPrompt, confirmDelete]);

  // Muat pratinjau DOCX/XLSX saat file dibuka
  useEffect(() => {
    setDocPreview(null);
    setSheetIdx(0);
    if (!preview || (preview.ext !== "docx" && preview.ext !== "xlsx")) return;
    let cancelled = false;
    setDocPreview({ status: "loading" });
    fetch(`/api/preview/${preview.id}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || L("Gagal memuat pratinjau.", "Failed to load preview."));
        return j;
      })
      .then((j) => {
        if (cancelled) return;
        if (j.type === "docx") setDocPreview({ status: "docx", html: j.html || "" });
        else if (j.type === "xlsx") setDocPreview({ status: "xlsx", sheets: j.sheets || [] });
        else setDocPreview({ status: "error", message: L("Format ini belum didukung.", "This format is not supported yet.") });
      })
      .catch((e) => {
        if (!cancelled) setDocPreview({ status: "error", message: (e as Error).message });
      });
    return () => {
      cancelled = true;
    };
  }, [preview]);

  // Tempel gambar dari papan klip
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []);
      if (files.length === 0) return;
      const converted: File[] = [];
      for (const f of files) {
        if (!f.type.startsWith("image/")) continue;
        if (f.type === "image/jpeg") {
          converted.push(new File([f], `Tempel_${Date.now()}.jpg`, { type: "image/jpeg" }));
          continue;
        }
        try {
          const bitmap = await createImageBitmap(f);
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;
          ctx.drawImage(bitmap, 0, 0);
          const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.92));
          if (blob) converted.push(new File([blob], `Tempel_${Date.now()}.jpg`, { type: "image/jpeg" }));
        } catch {
          // abaikan gambar yang gagal dikonversi
        }
      }
      if (converted.length) {
        toast(L(`${converted.length} gambar ditempel dari papan klip.`, `${converted.length} image${converted.length === 1 ? "" : "s"} pasted from the clipboard.`), "info");
        await addFiles(converted);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadFolder, bucket.slug]);

  /* ---------- Unggah ---------- */
  async function uploadOne(item: QueueItem, replaceExisting: boolean): Promise<{ aborted?: boolean; error?: string; results?: UploadResult[] }> {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhrs.current.set(item.id, xhr);
      xhr.open("POST", "/api/upload");
      xhr.setRequestHeader("x-uploader", profileName);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) updateQueue(item.id, { progress: Math.round((e.loaded / e.total) * 100) });
      };
      xhr.onload = () => {
        xhrs.current.delete(item.id);
        try {
          const j = JSON.parse(xhr.responseText);
          resolve(j);
        } catch {
          resolve({ error: L("Respons server tidak valid.", "Invalid server response.") });
        }
      };
      xhr.onerror = () => {
        xhrs.current.delete(item.id);
        resolve({ error: L("Gagal terhubung ke server saat mengunggah.", "Failed to connect to the server while uploading.") });
      };
      xhr.onabort = () => {
        xhrs.current.delete(item.id);
        resolve({ aborted: true });
      };
      const fd = new FormData();
      fd.set("bucket", bucket.slug);
      fd.set("folder", item.folder);
      fd.set("uploader", profileName);
      fd.set("replaceExisting", replaceExisting ? "1" : "0");
      fd.append("files", item.file);
      xhr.send(fd);
    });
  }

  async function runQueue(items: QueueItem[], replaceExisting: boolean) {
    let okCount = 0;
    let failCount = 0;
    for (const it of items) {
      const fresh = queueRef.current.find((x) => x.id === it.id);
      if (fresh?.status === "cancelled") continue;
      updateQueue(it.id, { status: "uploading", progress: 0, error: undefined });
      const res = await uploadOne(it, replaceExisting);
      if (res.aborted) {
        updateQueue(it.id, { status: "cancelled" });
        continue;
      }
      const first = res.results?.[0];
      if (res.error || !first?.ok) {
        failCount++;
        updateQueue(it.id, { status: "error", error: res.error || first?.error || L("Gagal mengunggah.", "Upload failed.") });
      } else {
        okCount++;
        updateQueue(it.id, { status: "done", progress: 100 });
      }
    }
    if (okCount > 0) {
      toast(L(`${okCount} file diunggah ke ${uploadFolder}.`, `${okCount} file${okCount === 1 ? "" : "s"} uploaded to ${uploadFolder}.`), "ok");
      await refresh(true);
    }
    if (failCount > 0 && okCount === 0)
      toast(L(`${failCount} file gagal diunggah. Lihat antrean.`, `${failCount} file${failCount === 1 ? "" : "s"} failed to upload. See the queue.`), "err");
    setShowQueue(true);
  }

  async function addFiles(list: File[]) {
    if (list.length === 0) return;
    const accepted: QueueItem[] = [];
    const bad: Rejected[] = [];
    for (const f of list) {
      const ext = (f.name.split(".").pop() || "").toLowerCase();
      if (!ALLOWED.includes(ext)) {
        bad.push({ name: f.name, reason: L(`Format .${ext || "?"} ditolak (hanya PDF, DOCX, XLSX, JPG).`, `Format .${ext || "?"} rejected (only PDF, DOCX, XLSX, JPG).`) });
      } else if (f.size === 0) {
        bad.push({ name: f.name, reason: L("File kosong (0 byte) ditolak.", "Empty file (0 bytes) rejected.") });
      } else if (f.size > MAX_BYTES) {
        bad.push({ name: f.name, reason: L("Ukuran melebihi 25 MB.", "Size exceeds 25 MB.") });
      } else {
        accepted.push({ id: uid(), file: f, folder: uploadFolder, status: "queued", progress: 0 });
      }
    }
    if (bad.length) setRejected((prev) => [...bad, ...prev]);
    if (accepted.length === 0) {
      toast(L(`${bad.length} file ditolak validasi awal.`, `${bad.length} file${bad.length === 1 ? "" : "s"} rejected by initial validation.`), "err");
      return;
    }
    // Cek duplikat nama di folder tujuan (semua folder unggahan pada batch ini = uploadFolder)
    try {
      const all = await fetch(`/api/files?bucket=${bucket.slug}&folder=${encodeURIComponent(uploadFolder)}&limit=1000`).then((r) => r.json());
      const existingNames = new Set<string>((all.files || []).map((f: FileMeta) => f.name));
      const dupNames = accepted.filter((it) => existingNames.has(it.file.name)).map((it) => it.file.name);
      if (dupNames.length > 0) {
        setQueue((prev) => [...prev, ...accepted]);
        setShowQueue(true);
        setDupPrompt({ items: accepted, existing: dupNames });
        return;
      }
    } catch {
      // lanjut tanpa cek duplikat
    }
    setQueue((prev) => [...prev, ...accepted]);
    setShowQueue(true);
    void runQueue(accepted, false);
  }

  async function collectFromDataTransfer(dt: DataTransfer): Promise<File[]> {
    const entries = Array.from(dt.items || [])
      .map((it) => (it as DataTransferItem & { webkitGetAsEntry?: () => FileSystemEntry | null }).webkitGetAsEntry?.())
      .filter(Boolean) as FileSystemEntry[];
    if (entries.length === 0) return Array.from(dt.files || []);
    const out: File[] = [];
    async function walk(entry: FileSystemEntry) {
      if (entry.isFile) {
        const fileEntry = entry as FileSystemFileEntry;
        const f = await new Promise<File>((res, rej) => fileEntry.file(res, rej));
        out.push(f);
      } else if (entry.isDirectory) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const all: FileSystemEntry[] = [];
        await new Promise<void>((resolve) => {
          const read = () =>
            reader.readEntries((batch) => {
              if (!batch.length) resolve();
              else {
                all.push(...batch);
                read();
              }
            }, () => resolve());
          read();
        });
        for (const e of all) await walk(e);
      }
    }
    for (const e of entries) await walk(e);
    return out.length ? out : Array.from(dt.files || []);
  }

  async function doDelete(ids: string[]) {
    const actor = encodeURIComponent(profileName);
    const results = await Promise.all(
      ids.map((id) => fetch(`/api/files/${id}?actor=${actor}`, { method: "DELETE" }).then((r) => r.json()).catch(() => ({ ok: false })))
    );
    const okIds = ids.filter((_, i) => results[i]?.ok);
    if (okIds.length > 0) {
      const label = L(okIds.length === 1 ? "File dihapus." : `${okIds.length} file dihapus.`, okIds.length === 1 ? "File deleted." : `${okIds.length} files deleted.`);
      toast(`${label} ${L("Masuk ke Tempat Sampah (30 hari).", "Moved to Trash (30 days).")}`, "ok", {
        label: L("Urungkan", "Undo"),
        onClick: () => { void doUndo(okIds); },
      });
      setSelected(new Set());
      await refresh(true);
    } else {
      toast(L("Gagal menghapus file.", "Failed to delete the file."), "err");
    }
    setConfirmDelete(null);
    setDeleteConfirmText("");
  }

  async function doUndo(ids: string[]) {
    await Promise.all(
      ids.map((id) =>
        fetch(`/api/trash/${id}`, { method: "POST", headers: { "x-uploader": profileName } }).catch(() => null)
      )
    );
    toast(L("Perubahan diurungkan. File dipulihkan.", "Change undone. File restored."), "ok");
    await refresh(true);
  }

  async function doMove() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    const res = await fetch("/api/files/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-uploader": profileName },
      body: JSON.stringify({ action: "move", ids, folder: moveFolder, actor: profileName }),
    }).then((r) => r.json());
    if (res.ok || res.moved > 0) {
      toast(L(`${res.moved} file dipindah ke ${moveFolder}.`, `${res.moved} file${res.moved === 1 ? "" : "s"} moved to ${moveFolder}.`), "ok");
      setSelected(new Set());
      await refresh(true);
    } else {
      toast(res.error || L("Gagal memindahkan file.", "Failed to move files."), "err");
    }
  }

  async function doDownload(meta: FileMeta) {
    setDownloadName(meta.name);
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
      // fallback ke tautan langsung
      window.location.href = `/api/download/${meta.id}?actor=${encodeURIComponent(profileName)}`;
      toast(L(`"${meta.name}" diunduh.`, `"${meta.name}" downloaded.`), "ok");
    } finally {
      setDownloadName(null);
    }
  }

  async function copyChecksum(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedChecksum(true);
      setTimeout(() => setCopiedChecksum(false), 2000);
    } catch {
      toast(L("Gagal menyalin checksum.", "Failed to copy checksum."), "err");
    }
  }

  function exportRejected() {
    const text = rejected.map((r) => `${r.name}: ${r.reason}`).join("\r\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "file-ditolak.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function exportQueue() {
    const text = queue.map((it) => `${it.file.name}\t${it.status}\t${it.progress}%${it.error ? "\t" + it.error : ""}`).join("\r\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "antrean-unggah.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /* ---------- Turunan ---------- */
  const totalCount = counts.reduce((s, c) => s + c.count, 0);
  const totalSize = useMemo(() => files.reduce((s, f) => s + f.size, 0), [files]);
  const visibleFiles = files.slice(0, visibleCount);
  const allVisibleSelected = visibleFiles.length > 0 && visibleFiles.every((f) => selected.has(f.id));
  const filterChips: { key: string; label: string; clear: () => void }[] = [];
  if (folder !== "*") filterChips.push({ key: "folder", label: L(`Folder: ${folder}`, `Folder: ${folder}`), clear: () => setFolder("*") });
  if (ext !== "*") filterChips.push({ key: "ext", label: L(`Format: ${ext.toUpperCase()}`, `Format: ${ext.toUpperCase()}`), clear: () => setExt("*") });
  if (q.trim()) filterChips.push({ key: "q", label: L(`Kata kunci: "${q.trim()}"`, `Keyword: "${q.trim()}"`), clear: () => setQ("") });

  const remainingQuota = bucketMeta ? Math.max(0, bucketMeta.quotaBytes - bucketMeta.sizeBytes) : null;
  const favKey = `${bucket.slug}/${uploadFolder}`;

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function onRowKey(e: React.KeyboardEvent<HTMLTableRowElement>, f: FileMeta) {
    if (e.key === "Enter" && e.target === e.currentTarget) {
      e.preventDefault();
      setPreview(f);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const row = e.currentTarget;
    const next = e.key === "ArrowDown" ? row.nextElementSibling : row.previousElementSibling;
    (next as HTMLElement | null)?.focus();
  }

  return (
    <div className="space-y-4">
      {/* ===== Folder ===== */}
      <section className="card p-4 sm:p-5" aria-label={L("Daftar folder", "Folder list")}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{L("Folder", "Folders")}</h2>
            <p className="text-xs text-slate-500">{L("Pilih folder untuk melihat file di dalamnya.", "Choose a folder to see the files inside.")}</p>
          </div>
          {folder !== "*" && (
            <Link
              href={`/bucket/${bucket.slug}/folder/${encodeURIComponent(folder)}`}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
            >
              📋 {L("Ringkasan folder", "Folder summary")}
            </Link>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            data-folder="*"
            onClick={() => setFolder("*")}
            aria-pressed={folder === "*"}
            className={`btn-press group flex w-full flex-col items-start rounded-xl border p-3 text-left ${
              folder === "*"
                ? "border-indigo-400 bg-indigo-50 ring-2 ring-indigo-100"
                : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm"
            }`}
          >
            <span className={`flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 ${folder === "*" ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-600"}`}>
              <IconGrid width={17} height={17} />
            </span>
            <span className="mt-2 text-xs font-semibold leading-snug">{L("Semua File", "All Files")}</span>
            <span className="mt-0.5 text-[11px] text-slate-500">{totalCount} {L("file", totalCount === 1 ? "file" : "files")}</span>
          </button>
          {bucket.folders.map((f) => {
            const c = counts.find((x) => x.name === f)?.count ?? 0;
            const active = folder === f;
            const isFav = favorites.includes(`${bucket.slug}/${f}`);
            return (
              <div key={f} className="relative">
                <button
                  type="button"
                  data-folder={f}
                  onClick={() => {
                    setFolder(f);
                    setUploadFolder(f);
                  }}
                  aria-pressed={active}
                  className={`btn-press group flex h-full w-full flex-col items-start rounded-xl border p-3 text-left ${
                    active
                      ? "border-indigo-400 bg-indigo-50 ring-2 ring-indigo-100"
                      : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm"
                  }`}
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 ${active ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-600"}`}>
                    <IconFolder width={17} height={17} />
                  </span>
                  <span className="mt-2 text-xs font-semibold leading-snug [overflow-wrap:anywhere]">{f}</span>
                  <span className="mt-0.5 text-[11px] text-slate-500">{c} {L("file", c === 1 ? "file" : "files")}</span>
                </button>
                <button
                  type="button"
                  aria-label={isFav ? L(`Hapus ${f} dari favorit`, `Remove ${f} from favorites`) : L(`Tandai ${f} sebagai favorit`, `Mark ${f} as favorite`)}
                  aria-pressed={isFav}
                  title={isFav ? L("Hapus dari favorit", "Remove from favorites") : L("Tandai favorit", "Mark as favorite")}
                  onClick={() => toggleFavorite(`${bucket.slug}/${f}`)}
                  className={`touch-target absolute right-1 top-1 rounded-lg p-1.5 text-sm transition hover:scale-110 ${isFav ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}
                >
                  {isFav ? "★" : "☆"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===== Unggah file ===== */}
      <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setDragActive(false);
            const list = await collectFromDataTransfer(e.dataTransfer);
            await addFiles(list);
          }}
          className={`card flex flex-col items-center gap-4 border-2 border-dashed p-4 transition-all duration-300 sm:flex-row sm:p-5 ${
            dragActive
              ? "scale-[1.01] border-indigo-500 bg-indigo-50 shadow-lg shadow-indigo-500/10"
              : "border-slate-300 hover:border-indigo-400"
          }`}
          data-testid="dropzone"
        >
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 ${uploadActive ? "animate-bounce bg-indigo-100 text-indigo-600" : dragActive ? "scale-110 bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-500"}`}>
            <IconUpload width={22} height={22} />
          </span>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-sm font-semibold">
              {uploadActive ? L("Mengunggah file…", "Uploading files…") : dragActive ? L("Lepaskan file di sini!", "Drop the files here!") : L("Tarik & letakkan file di sini", "Drag & drop files here")}
            </p>
            <p className="text-xs text-slate-500">PDF, DOCX, XLSX, JPG • {L("maksimal 25 MB per file", "maximum 25 MB per file")}</p>
            <p className="mt-1 text-[11px] text-indigo-700">
              {L("Nama file:", "File name:")} <code className="rounded bg-indigo-50 px-1 [overflow-wrap:anywhere]">{rule.pattern}</code>
            </p>
            {remainingQuota !== null && (
              <p className="mt-0.5 text-[11px] text-slate-500">
                {L("Sisa kuota:", "Remaining quota:")} {formatBytes(remainingQuota)} {L("dari", "of")} {formatBytes(bucketMeta?.quotaBytes || 0)}
              </p>
            )}
          </div>
          <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-2 sm:w-auto">
            <label className="hidden text-xs text-slate-500 sm:inline" htmlFor="upload-folder">{L("Folder tujuan:", "Destination folder:")}</label>
            <select
              id="upload-folder"
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value)}
              aria-label={L("Folder tujuan unggah", "Upload destination folder")}
              className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-indigo-500 focus:outline-none sm:w-auto"
            >
              {bucket.folders.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => toggleFavorite(favKey)}
              aria-label={L("Tandai folder tujuan sebagai favorit", "Mark the destination folder as favorite")}
              className={`touch-target rounded-lg border px-2 py-2 text-sm ${favorites.includes(favKey) ? "border-amber-300 bg-amber-50 text-amber-500" : "border-slate-300 text-slate-400"}`}
              title={L("Tandai folder favorit", "Mark folder as favorite")}
            >
              {favorites.includes(favKey) ? "★" : "☆"}
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700 sm:flex-none"
              data-testid="btn-upload"
            >
              <IconUpload width={16} height={16} /> {t("uploadFile")}
            </button>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
              className="hidden"
              data-testid="input-file"
              onChange={(e) => {
                if (e.target.files) {
                  void addFiles(Array.from(e.target.files));
                  e.target.value = "";
                }
              }}
            />
          </div>
        </div>

        {/* Antrean unggahan */}
        {(queue.length > 0 || rejected.length > 0) && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm fade-up">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={() => setShowQueue((v) => !v)} className="text-sm font-semibold">
                {showQueue ? "▾" : "▸"} {L("Antrean unggahan", "Upload queue")} ({queue.filter((q) => q.status === "done").length}/{queue.length} {L("selesai", "done")})
              </button>
              <div className="flex gap-2">
                {queue.length > 0 && (
                  <button type="button" onClick={exportQueue} className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50">
                    {L("Ekspor antrean", "Export queue")}
                  </button>
                )}
                {rejected.length > 0 && (
                  <button type="button" onClick={exportRejected} className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50">
                    {L("Ekspor daftar ditolak", "Export rejected list")} ({rejected.length})
                  </button>
                )}
              </div>
            </div>
            {rejected.length > 0 && (
              <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">
                {rejected.map((r, i) => (
                  <p key={i}>❌ <strong>{r.name}</strong>: {r.reason}</p>
                ))}
              </div>
            )}
            {showQueue && queue.length > 0 && (
              <ul className="mt-2 space-y-2">
                {queue.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-center gap-2 text-xs sm:flex-nowrap">
                    {it.status === "done" ? (
                      <IconCheck width={14} height={14} className="shrink-0 text-emerald-500" />
                    ) : it.status === "error" || it.status === "cancelled" ? (
                      <IconAlert width={14} height={14} className="shrink-0 text-rose-500" />
                    ) : (
                      <span className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                    )}
                    <span className="w-32 shrink-0 truncate font-medium sm:w-40" title={it.file.name}>{it.file.name}</span>
                    <span className="w-20 shrink-0 text-slate-400">{formatBytes(it.file.size)}</span>
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${it.status === "error" ? "bg-rose-500" : it.status === "done" ? "bg-emerald-500" : "bg-indigo-500"}`}
                        style={{ width: `${it.status === "done" ? 100 : it.progress}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 truncate text-slate-500">
                      {it.status === "uploading" ? `${it.progress}%` : it.status === "queued" ? L("Menunggu", "Waiting") : it.status === "done" ? L("Selesai", "Done") : it.status === "cancelled" ? L("Dibatalkan", "Cancelled") : it.error}
                    </span>
                    {it.status === "uploading" && (
                      <button
                        type="button"
                        onClick={() => xhrs.current.get(it.id)?.abort()}
                        className="rounded border border-slate-300 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                      >
                        {L("Batal", "Cancel")}
                      </button>
                    )}
                    {(it.status === "error" || it.status === "cancelled") && (
                      <button
                        type="button"
                        onClick={() => {
                          updateQueue(it.id, { status: "queued", progress: 0, error: undefined });
                          void runQueue([{ ...it, status: "queued" }], false);
                        }}
                        className="rounded border border-indigo-300 px-1.5 py-0.5 text-[11px] text-indigo-600 hover:bg-indigo-50"
                      >
                        {L("Coba lagi", "Try again")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Toolbar pencarian, filter, tampilan */}
        <div className="card flex flex-col gap-2.5 p-3 sm:p-4">
          <div className="relative min-w-0">
            <IconSearch width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={L(`Cari file di ${bName}… (tekan /)`, `Search files in ${bName}… (press /)`)}
              aria-label={L("Cari file di bucket ini", "Search files in this bucket")}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              data-testid="bucket-search"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <label className="sr-only" htmlFor="filter-ext-bucket">{L("Filter format", "Filter format")}</label>
          <select id="filter-ext-bucket" value={ext} onChange={(e) => setExt(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto">
            <option value="*">{L("Semua Format", "All Formats")}</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="xlsx">XLSX</option>
            <option value="jpg">JPG</option>
          </select>
          <label className="sr-only" htmlFor="sort-bucket">{L("Urutkan", "Sort")}</label>
          <select id="sort-bucket" value={sort} onChange={(e) => setSort(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm shadow-sm focus:border-indigo-500 focus:outline-none sm:w-auto">
            <option value="newest">{L("Terbaru", "Newest")}</option>
            <option value="oldest">{L("Terlama", "Oldest")}</option>
            <option value="name">{L("Nama A–Z", "Name A–Z")}</option>
            <option value="size">{L("Ukuran Terbesar", "Largest Size")}</option>
          </select>
          <div className="col-span-2 ml-auto hidden justify-center rounded-xl border border-slate-300 bg-white p-0.5 sm:col-span-1 sm:flex" role="group" aria-label={L("Tampilan daftar file", "File list view")}>
            <button
              type="button"
              onClick={() => changeView("table")}
              aria-pressed={view === "table"}
              className={`btn-press rounded-lg px-3 py-1.5 text-xs font-medium ${view === "table" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {L("Tabel", "Table")}
            </button>
            <button
              type="button"
              onClick={() => changeView("grid")}
              aria-pressed={view === "grid"}
              className={`btn-press inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium ${view === "grid" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <IconGrid width={13} height={13} /> {L("Kartu", "Cards")}
            </button>
          </div>
          </div>
        </div>

        {/* Chip filter aktif */}
        {filterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {filterChips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={c.clear}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                aria-label={L(`Hapus filter ${c.label}`, `Remove filter ${c.label}`)}
              >
                {c.label} <span aria-hidden>✕</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setFolder("*"); setExt("*"); setQ(""); }}
              className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              {L("Bersihkan filter", "Clear filters")}
            </button>
          </div>
        )}

        {/* Info total & aksi massal */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
          <span>
            <strong className="text-slate-800">{files.length}</strong> {L("file", files.length === 1 ? "file" : "files")}
            {folder !== "*" ? L(` di folder ${folder}`, ` in folder ${folder}`) : ""} · {L("total", "total")} <strong className="text-slate-800">{formatBytes(totalSize)}</strong>
            {folder !== "*" && (
              <Link href={`/bucket/${bucket.slug}/folder/${encodeURIComponent(folder)}`} className="ml-2 text-indigo-600 hover:underline">
                {L("Lihat ringkasan folder", "View folder summary")}
              </Link>
            )}
          </span>
          <label className="flex items-center gap-1.5">
            {L("Baris per halaman:", "Rows per page:")}
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={100}>100</option>
            </select>
          </label>
        </div>

        {selected.size > 0 && (
          <div className="anim-pop sticky top-24 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm shadow-md sm:top-20">
            <span className="font-semibold text-indigo-800">{selected.size} {L("file dipilih", selected.size === 1 ? "file selected" : "files selected")}</span>
            <a
              href={`/api/download/bulk?ids=${Array.from(selected).join(",")}&actor=${encodeURIComponent(profileName)}`}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
              onClick={() => toast(L(`${selected.size} file akan diunduh sebagai ZIP.`, `${selected.size} file${selected.size === 1 ? "" : "s"} will be downloaded as a ZIP.`), "info")}
            >
              {L("Unduh ZIP", "Download ZIP")}
            </a>
            <label className="sr-only" htmlFor="move-folder">{L("Folder tujuan pindah", "Move destination folder")}</label>
            <select
              id="move-folder"
              value={moveFolder}
              onChange={(e) => setMoveFolder(e.target.value)}
              className="rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-xs"
            >
              {bucket.folders.map((f) => (
                <option key={f} value={f}>{L("Pindah ke:", "Move to:")} {f}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={doMove}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
            >
              {L("Pindahkan", "Move")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete({ ids: Array.from(selected), bulk: selected.size > 1 })}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              {L("Hapus terpilih", "Delete selected")}
            </button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="ml-auto rounded-lg px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-100"
            >
              {L("Batalkan pilihan", "Clear selection")}
            </button>
          </div>
        )}

        {/* Daftar file: tabel / kartu */}
        {loading ? (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4" aria-busy="true" aria-label={L("Memuat file", "Loading files")}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="skeleton h-8 w-8" />
                <span className="skeleton h-4 flex-1" />
                <span className="skeleton h-4 w-16" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-14 text-center shadow-sm">
            <p className="text-4xl" aria-hidden>📂</p>
            <p className="mt-3 font-semibold">
              {q ? L(`Tidak ada file yang cocok dengan "${q}".`, `No files match "${q}".`) : L("Belum ada file pada folder ini.", "No files in this folder yet.")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {q
                ? L("Coba kata kunci lain atau bersihkan filter pencarian.", "Try another keyword or clear the search filters.")
                : L(`Unggah file pertama Anda ke ${folder === "*" ? uploadFolder : folder}. Format yang benar: ${rule.pattern}.`, `Upload your first file to ${folder === "*" ? uploadFolder : folder}. Correct format: ${rule.pattern}.`)}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {q && (
                <button type="button" onClick={() => { setQ(""); setExt("*"); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">
                  {L("Bersihkan filter", "Clear filters")}
                </button>
              )}
              <button type="button" onClick={() => inputRef.current?.click()} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                {L("Unggah sekarang", "Upload now")}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className={`bucket-view-table card overflow-hidden ${view === "table" ? "" : "hidden"}`}>
              <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label={L(`Daftar file ${bName}`, `File list of ${bName}`)}>
                <thead className="bg-white">
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400">
                    <th className="w-8 px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label={L("Pilih semua file yang tampil", "Select all visible files")}
                        checked={allVisibleSelected}
                        onChange={(e) => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) visibleFiles.forEach((f) => next.add(f.id));
                            else visibleFiles.forEach((f) => next.delete(f.id));
                            return next;
                          });
                        }}
                      />
                    </th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => setSort("name")} className="inline-flex items-center gap-1 uppercase hover:text-indigo-600">
                        {L("Nama File", "File Name")} {sort === "name" && <span aria-hidden>▲</span>}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">{L("Folder", "Folder")}</th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => setSort(sort === "size" ? "newest" : "size")} className="inline-flex items-center gap-1 uppercase hover:text-indigo-600">
                        {L("Ukuran", "Size")} {sort === "size" && <span aria-hidden>▼</span>}
                      </button>
                    </th>
                    <th className="px-4 py-3 font-semibold">
                      <button type="button" onClick={() => setSort(sort === "newest" ? "oldest" : "newest")} className="inline-flex items-center gap-1 uppercase hover:text-indigo-600">
                        {L("Diunggah", "Uploaded")} {sort === "newest" ? <span aria-hidden>▼</span> : sort === "oldest" ? <span aria-hidden>▲</span> : null}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">{L("Aksi", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleFiles.map((f) => (
                    <tr
                      key={f.id}
                      tabIndex={0}
                      onKeyDown={(e) => onRowKey(e, f)}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button,input,a,select,label")) return;
                        setPreview(f);
                      }}
                      aria-selected={selected.has(f.id)}
                      style={{ animationDelay: `${Math.min(visibleFiles.indexOf(f), 12) * 35}ms` }}
                      className={`anim-row cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50/70 focus:bg-indigo-50/60 focus:outline-none ${
                        selected.has(f.id) ? "bg-indigo-50/50" : ""
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          aria-label={L(`Pilih ${f.name}`, `Select ${f.name}`)}
                          checked={selected.has(f.id)}
                          onChange={() => toggleSelect(f.id)}
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <FileIcon ext={f.ext} size={32} />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setPreview(f); }}
                              className="block max-w-[320px] truncate text-left font-medium hover:text-indigo-600 hover:underline"
                              title={`${f.name}\n${L("Tipe", "Type")}: ${f.mime}\n${L("Ukuran", "Size")}: ${formatBytes(f.size)} (${f.size.toLocaleString(lang === "en" ? "en-US" : "id-ID")} byte)`}
                            >
                              {highlightParts(f.name, q).map((p, i) =>
                                p.hit ? <mark key={i} className="rounded bg-yellow-200 px-0.5 text-slate-900">{p.text}</mark> : <span key={i}>{p.text}</span>
                              )}
                            </button>
                            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span>{L("oleh", "by")} {f.uploader}</span>
                              {kind && <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${kind.badge}`}>{kindText}</span>}
                              {verified[f.id] && <span className="text-emerald-600">✓ {L("checksum terverifikasi", "checksum verified")}</span>}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">{f.folder}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{formatBytes(f.size)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500" title={new Date(f.uploadedAt).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>
                        {formatDate(f.uploadedAt, lang)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setPreview(f)}
                            title={L("Pratinjau", "Preview")}
                            aria-label={L(`Pratinjau ${f.name}`, `Preview ${f.name}`)}
                            className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
                          >
                            <IconEye width={17} height={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => doDownload(f)}
                            title={L("Unduh", "Download")}
                            aria-label={L(`Unduh ${f.name}`, `Download ${f.name}`)}
                            disabled={downloadName === f.name}
                            className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
                          >
                            <IconDownload width={17} height={17} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ ids: [f.id], bulk: false })}
                            title={L("Hapus", "Delete")}
                            aria-label={L(`Hapus ${f.name}`, `Delete ${f.name}`)}
                            className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <IconTrash width={17} height={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={`bucket-view-cards stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3 ${view === "grid" ? "" : "hidden"}`}>
            {visibleFiles.map((f) => (
              <div
                key={f.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button,input,a,select,label")) return;
                  setPreview(f);
                }}
                className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-sm transition hover:border-indigo-300 ${
                  selected.has(f.id) ? "border-indigo-400 ring-2 ring-indigo-100" : "border-slate-200"
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={L(`Pilih ${f.name}`, `Select ${f.name}`)}
                    checked={selected.has(f.id)}
                    onChange={() => toggleSelect(f.id)}
                    className="mt-1"
                  />
                  <FileIcon ext={f.ext} size={36} />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setPreview(f); }}
                      className="block w-full truncate text-left text-sm font-medium hover:text-indigo-600 hover:underline"
                      title={`${f.name}\n${L("Tipe", "Type")}: ${f.mime}\n${L("Ukuran", "Size")}: ${formatBytes(f.size)} (${f.size.toLocaleString(lang === "en" ? "en-US" : "id-ID")} byte)`}
                    >
                      {highlightParts(f.name, q).map((p, i) =>
                        p.hit ? <mark key={i} className="rounded bg-yellow-200 px-0.5 text-slate-900">{p.text}</mark> : <span key={i}>{p.text}</span>
                      )}
                    </button>
                    <p className="text-[11px] text-slate-400">{L("oleh", "by")} {f.uploader}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium">{f.folder}</span>
                  {kind && <span className={`rounded px-1.5 py-0.5 font-medium ${kind.badge}`}>{kindText}</span>}
                  <span>{formatBytes(f.size)}</span>
                  <span title={new Date(f.uploadedAt).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>• {formatDate(f.uploadedAt, lang)}</span>
                  {verified[f.id] && <span className="text-emerald-600">✓ {L("checksum terverifikasi", "checksum verified")}</span>}
                </div>
                <div className="mt-3 flex justify-end gap-1 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => setPreview(f)}
                    title={L("Pratinjau", "Preview")}
                    aria-label={L(`Pratinjau ${f.name}`, `Preview ${f.name}`)}
                    className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-purple-50 hover:text-purple-600"
                  >
                    <IconEye width={17} height={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => doDownload(f)}
                    title={L("Unduh", "Download")}
                    aria-label={L(`Unduh ${f.name}`, `Download ${f.name}`)}
                    className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                  >
                    <IconDownload width={17} height={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ ids: [f.id], bulk: false })}
                    title={L("Hapus", "Delete")}
                    aria-label={L(`Hapus ${f.name}`, `Delete ${f.name}`)}
                    className="action-btn touch-target rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <IconTrash width={17} height={17} />
                  </button>
                </div>
              </div>
            ))}
            </div>
          </>
        )}

        {files.length > visibleCount && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((v) => v + pageSize)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {L("Muat lebih banyak", "Load more")} ({files.length - visibleCount} {L("tersisa", "remaining")})
            </button>
          </div>
        )}

      {/* ===== Pratinjau file ===== */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={L(`Pratinjau ${preview.name}`, `Preview ${preview.name}`)}
          onClick={() => setPreview(null)}
        >
          <div
            className="anim-pop flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Kepala */}
            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <FileIcon ext={preview.ext} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold" title={preview.name}>{preview.name}</p>
                <p className="truncate text-[11px] text-slate-400">{bucketNameText(preview.bucket, lang, preview.bucket)} / {preview.folder}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label={L("Tutup pratinjau", "Close preview")}
                className="touch-target rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <IconX width={18} height={18} />
              </button>
            </div>

            {/* Isi pratinjau */}
            <div className="flex-1 overflow-y-auto border-y border-slate-100 bg-slate-50/70 p-4 sm:p-5">
              {preview.ext === "jpg" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/download/${preview.id}?inline=1`}
                  alt={L(`Pratinjau gambar ${preview.name}`, `Image preview ${preview.name}`)}
                  className="mx-auto max-h-[44vh] rounded-lg shadow-sm"
                />
              ) : preview.ext === "pdf" ? (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <FileIcon ext={preview.ext} size={44} />
                  <p className="text-xs text-slate-500">{L("PDF bisa dibuka langsung di tab baru.", "PDFs can be opened directly in a new tab.")}</p>
                  <a
                    href={`/api/download/${preview.id}?inline=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-press inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    <IconEye width={16} height={16} /> {L("Buka pratinjau", "Open preview")}
                  </a>
                </div>
              ) : (preview.ext === "docx" || preview.ext === "xlsx") && (!docPreview || docPreview.status === "loading") ? (
                <div className="flex flex-col items-center gap-3 py-8" aria-busy="true" aria-label={L("Memuat pratinjau", "Loading preview")}>
                  <FileIcon ext={preview.ext} size={44} />
                  <div className="w-full max-w-xs space-y-2">
                    <span className="skeleton block h-3 w-full" />
                    <span className="skeleton block h-3 w-3/4" />
                  </div>
                  <p className="text-xs text-slate-500">{L("Memuat pratinjau…", "Loading preview…")}</p>
                </div>
              ) : docPreview?.status === "error" ? (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <FileIcon ext={preview.ext} size={44} />
                  <div>
                    <p className="text-sm font-semibold">{L("Pratinjau tidak tersedia", "Preview not available")}</p>
                    <p className="mx-auto mt-0.5 max-w-xs text-xs text-slate-500">{docPreview.message}</p>
                  </div>
                </div>
              ) : docPreview?.status === "docx" ? (
                <div
                  className="docx-preview mx-auto max-h-[44vh] w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-4"
                  dangerouslySetInnerHTML={{ __html: docPreview.html }}
                />
              ) : docPreview?.status === "xlsx" ? (
                <XlsxPreview sheets={docPreview.sheets} sheetIdx={sheetIdx} setSheetIdx={setSheetIdx} />
              ) : (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <FileIcon ext={preview.ext} size={44} />
                  <div>
                    <p className="text-sm font-semibold">{L("Pratinjau", "Preview")} {preview.ext.toUpperCase()}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{L("Unduh file untuk membukanya di aplikasi Office.", "Download the file to open it in an Office app.")}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Ringkasan singkat */}
            <div className="px-4 py-4 sm:px-5">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-slate-400">{L("Ukuran", "Size")}</dt>
                  <dd className="mt-0.5 font-medium">{formatBytes(preview.size)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-slate-400">{L("Tipe", "Type")}</dt>
                  <dd className="mt-0.5 truncate font-medium" title={preview.mime}>{preview.mime}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-slate-400">{L("Pengunggah", "Uploader")}</dt>
                  <dd className="mt-0.5 truncate font-medium">{preview.uploader}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">{L("Diunggah", "Uploaded")}</dt>
                  <dd className="mt-0.5 font-medium" title={new Date(preview.uploadedAt).toLocaleString(lang === "en" ? "en-US" : "id-ID")}>{formatDate(preview.uploadedAt, lang)}</dd>
                </div>
              </dl>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-slate-400">SHA-256</span>
                <code className="min-w-0 flex-1 truncate font-mono text-[10px] text-slate-500" title={preview.checksum}>{preview.checksum}</code>
                {verified[preview.id] && <span className="shrink-0 text-[11px] text-emerald-600" title={L("Checksum terverifikasi", "Checksum verified")}>✓</span>}
                <button
                  type="button"
                  onClick={() => copyChecksum(preview.checksum)}
                  className="shrink-0 text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  {copiedChecksum ? L("Tersalin", "Copied") : L("Salin", "Copy")}
                </button>
              </div>
            </div>

            {/* Aksi */}
            <div className="flex gap-2 border-t border-slate-100 px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => doDownload(preview)}
                className="btn-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <IconDownload width={16} height={16} /> {L("Unduh file", "Download file")}
              </button>
              <button
                type="button"
                onClick={() => { setConfirmDelete({ ids: [preview.id], bulk: false }); setPreview(null); }}
                aria-label={L("Hapus file", "Delete file")}
                title={L("Hapus file", "Delete file")}
                className="btn-press inline-flex items-center justify-center rounded-xl border border-slate-200 px-3.5 py-2.5 text-rose-500 hover:border-rose-200 hover:bg-rose-50"
              >
                <IconTrash width={17} height={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Dialog konfirmasi hapus ===== */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={L("Konfirmasi hapus", "Delete confirmation")}>
          <div className="anim-pop w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold">
              {confirmDelete.bulk ? L(`Hapus ${confirmDelete.ids.length} file?`, `Delete ${confirmDelete.ids.length} files?`) : L("Hapus file ini?", "Delete this file?")}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {L("File akan dipindahkan ke Tempat Sampah dan dapat dipulihkan selama 30 hari.", "The file will be moved to Trash and can be restored for 30 days.")}
            </p>
            {!confirmDelete.bulk && (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium">
                {files.find((f) => f.id === confirmDelete.ids[0])?.name || L("File terpilih", "Selected file")}
              </p>
            )}
            {confirmDelete.bulk && (
              <div className="mt-3">
                <label htmlFor="confirm-bucket" className="block text-xs text-slate-500">
                  {L("Ketik nama bucket", "Type the bucket name")} <code className="rounded bg-slate-100 px-1">{bucket.slug}</code> {L("untuk konfirmasi", "to confirm")}
                </label>
                <input
                  id="confirm-bucket"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  autoComplete="off"
                />
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setConfirmDelete(null); setDeleteConfirmText(""); }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                {L("Batal", "Cancel")}
              </button>
              <button
                type="button"
                disabled={confirmDelete.bulk && deleteConfirmText !== bucket.slug}
                onClick={() => doDelete(confirmDelete.ids)}
                className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {confirmDelete.bulk ? L("Hapus semua", "Delete all") : L("Ya, hapus", "Yes, delete")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Dialog duplikat unggahan ===== */}
      {dupPrompt && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={L("File duplikat", "Duplicate file")}>
          <div className="anim-pop w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold">{L("File dengan nama sama sudah ada", "A file with the same name already exists")}</h2>
            <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
              {dupPrompt.existing.map((n) => <li key={n}>• {n}</li>)}
            </ul>
            <p className="mt-2 text-sm text-slate-500">{L("Pilih menimpa file lama atau menyimpan sebagai file baru.", "Choose to replace the old file or save as a new file.")}</p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const items = dupPrompt.items;
                  setDupPrompt(null);
                  setQueue((prev) => prev.filter((q) => !items.some((i) => i.id === q.id)));
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {L("Batal", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const items = dupPrompt.items;
                  setDupPrompt(null);
                  void runQueue(items, false);
                }}
                className="rounded-lg border border-indigo-300 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
              >
                {L("Simpan sebagai file baru", "Save as new file")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const items = dupPrompt.items;
                  setDupPrompt(null);
                  void runQueue(items, true);
                }}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {L("Timpa file lama", "Replace old file")}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
