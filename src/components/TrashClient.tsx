"use client";
import { useCallback, useEffect, useState } from "react";
import type { TrashItem } from "@/lib/types";
import { formatBytes, formatDate, relativeTime } from "@/lib/format";
import { useProfile, useToast } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { bucketNameText } from "@/lib/i18n-data";
import { FileIcon, IconTrash, IconBack, IconClock } from "./icons";

export default function TrashClient() {
  const { name } = useProfile();
  const { toast } = useToast();
  const { lang, L } = useTr();
  const [items, setItems] = useState<TrashItem[]>([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmPurge, setConfirmPurge] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const j = await fetch("/api/trash").then((r) => r.json());
      setItems(j.items || []);
      setRetentionDays(j.retentionDays || 30);
    } catch {
      toast(L("Gagal memuat tempat sampah.", "Failed to load trash."), "err");
    } finally {
      setLoading(false);
    }
  }, [toast, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function restore(id: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/trash/${id}`, { method: "POST", headers: { "x-uploader": name } });
      const j = await res.json();
      if (j.ok) {
        toast(L(`File "${j.restored.name}" dipulihkan.`, `File "${j.restored.name}" restored.`), "ok");
        await refresh();
      } else {
        toast(j.error || L("Gagal memulihkan file.", "Failed to restore file."), "err");
      }
    } catch {
      toast(L("Gagal terhubung ke server.", "Failed to connect to the server."), "err");
    } finally {
      setBusy(null);
    }
  }

  async function purge(id: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/trash/${id}`, { method: "DELETE", headers: { "x-uploader": name } });
      const j = await res.json();
      if (j.ok) {
        toast(L(`File "${j.purged.name}" dihapus permanen.`, `File "${j.purged.name}" permanently deleted.`), "ok");
        await refresh();
      } else {
        toast(j.error || L("Gagal menghapus permanen.", "Failed to delete permanently."), "err");
      }
    } catch {
      toast(L("Gagal terhubung ke server.", "Failed to connect to the server."), "err");
    } finally {
      setBusy(null);
      setConfirmPurge(null);
    }
  }

  function remainingDays(deletedAt: string): number {
    const expiry = new Date(deletedAt).getTime() + retentionDays * 24 * 3600 * 1000;
    return Math.max(0, Math.ceil((expiry - Date.now()) / (24 * 3600 * 1000)));
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="gradient-text inline-block text-2xl font-extrabold tracking-tight sm:text-3xl">{L("Tempat Sampah", "Trash")}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {L("File yang dihapus tetap tersimpan selama ", "Deleted files are kept for ")}<strong>{retentionDays} {L("hari", "days")}</strong>{L(" dan dapat dipulihkan kapan saja.", " and can be restored at any time.")}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="skeleton h-8 w-8" />
              <span className="skeleton h-4 flex-1" />
              <span className="skeleton h-4 w-16" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-16 text-center shadow-sm">
          <p className="text-4xl" aria-hidden>🗑️</p>
          <p className="mt-3 font-semibold">{L("Tempat sampah kosong", "Trash is empty")}</p>
          <p className="mt-1 text-sm text-slate-500">
            {L(`File yang Anda hapus akan muncul di sini dan bisa dipulihkan dalam ${retentionDays} hari.`, `Files you delete appear here and can be restored within ${retentionDays} days.`)}
          </p>
          <a href="/" className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            {L("Kembali ke Dashboard", "Back to Dashboard")}
          </a>
        </div>
      ) : (
        <ul className="space-y-3" aria-label={L("Daftar file di tempat sampah", "List of files in trash")}>
          {items.map((it) => (
            <li key={it.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <FileIcon ext={it.ext} size={34} />
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium" title={it.name}>{it.name}</p>
                  <p className="text-[11px] text-slate-400">{L("oleh", "by")} {lang === "en" && it.uploader === "Anonim" ? "Anonymous" : it.uploader}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span>{bucketNameText(it.bucket, lang, it.bucket)} / {it.folder}</span>
                    <span aria-hidden>•</span>
                    <span>{formatBytes(it.size)}</span>
                    <span aria-hidden>•</span>
                    <span title={formatDate(it.deletedAt, lang)}>
                      {L("dihapus", "deleted")} {relativeTime(it.deletedAt, lang)} {L("oleh", "by")} {lang === "en" && it.deletedBy === "Anonim" ? "Anonymous" : it.deletedBy}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                      <IconClock width={12} height={12} /> {remainingDays(it.deletedAt)} {L("hari", remainingDays(it.deletedAt) === 1 ? "day" : "days")}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={busy === it.id}
                  onClick={() => restore(it.id)}
                  className="touch-target rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {L("Pulihkan", "Restore")}
                </button>
                {confirmPurge === it.id ? (
                  <span className="flex items-center gap-1 text-xs">
                    <span className="text-slate-500">{L("Permanen?", "Permanent?")}</span>
                    <button
                      type="button"
                      onClick={() => purge(it.id)}
                      className="rounded-md bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700"
                    >
                      {L("Ya", "Yes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPurge(null)}
                      className="rounded-md bg-slate-200 px-2 py-1 font-semibold text-slate-600"
                    >
                      {L("Batal", "Cancel")}
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmPurge(it.id)}
                    aria-label={L(`Hapus permanen ${it.name}`, `Delete ${it.name} permanently`)}
                    title={L("Hapus permanen", "Delete permanently")}
                    className="touch-target rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <IconTrash width={16} height={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
