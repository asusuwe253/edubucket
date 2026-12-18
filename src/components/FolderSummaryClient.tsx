"use client";
import Link from "next/link";
import { formatBytes, formatDate } from "@/lib/format";
import { IconBack, IconFolder, FileIcon } from "./icons";
import { useTr } from "@/lib/i18n";
import { bucketNameText, folderDescText } from "@/lib/i18n-data";
import type { FileMeta, SearchResult } from "@/lib/types";
import type { FolderRule } from "@/lib/folders";

export default function FolderSummaryClient({
  bucket,
  folder,
  rule,
  files,
}: {
  bucket: { slug: string; name: string; folders: string[] };
  folder: string;
  rule: FolderRule;
  files: (FileMeta | SearchResult)[];
}) {
  const { lang, L } = useTr();
  const bName = bucketNameText(bucket.slug, lang, bucket.name);
  const desc = folderDescText(folder, lang, rule.description, bName);
  const totalSize = files.reduce((s, f) => s + f.size, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-5 fade-up">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-slate-500">
        <Link href="/" className="hover:text-indigo-600">{L("Dashboard", "Dashboard")}</Link>
        <span aria-hidden>›</span>
        <Link href={`/bucket/${bucket.slug}`} className="hover:text-indigo-600">{bName}</Link>
        <span aria-hidden>›</span>
        <span className="font-medium text-slate-700">{folder}</span>
      </nav>

      <section className="card p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <IconFolder width={26} height={26} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500">{bName}</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight [overflow-wrap:anywhere]">{folder}</h1>
            <p className="mt-1 text-sm text-slate-500">{desc}</p>
          </div>
          <Link
            href={`/bucket/${bucket.slug}`}
            className="btn-press inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-700"
          >
            {L("Buka di explorer", "Open in explorer")}
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{files.length}</div>
            <div className="text-[11px] text-slate-500">{L("Jumlah file", "Files")}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{formatBytes(totalSize)}</div>
            <div className="text-[11px] text-slate-500">{L("Total ukuran", "Total size")}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{rule.allowed.join(", ")}</div>
            <div className="text-[11px] text-slate-500">{L("Format disarankan", "Suggested formats")}</div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <section className="card flex h-fit flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
            <h2 className="text-sm font-semibold">{L("File di folder ini", "Files in this folder")}</h2>
            <span className="text-xs text-slate-500">{files.length} {L("file", files.length === 1 ? "file" : "files")}</span>
          </div>
          {files.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-3xl" aria-hidden>📂</p>
              <p className="mt-2 text-sm font-medium">{L("Belum ada file di folder ini.", "No files in this folder yet.")}</p>
              <Link
                href={`/bucket/${bucket.slug}`}
                className="btn-press mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {L("Unggah file", "Upload files")}
              </Link>
            </div>
          ) : (
            <ul className="list-in divide-y divide-slate-100">
              {files.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/bucket/${bucket.slug}/folder/${encodeURIComponent(folder)}`}
                    className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50 hover:text-indigo-600 sm:px-5"
                    title={f.name}
                  >
                    <FileIcon ext={f.ext} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{f.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{L("oleh", "by")} {f.uploader} • {formatDate(f.uploadedAt, lang)}</p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-500">{formatBytes(f.size)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-5">
          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold">{L("Aturan nama file", "File naming rules")}</h2>
            <code className="mt-2 block rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 font-mono text-xs text-indigo-800 [overflow-wrap:anywhere]">
              {rule.pattern}
            </code>
            {rule.examples.length > 0 && (
              <>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{L("Contoh", "Examples")}</p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                  {rule.examples.map((e) => (
                    <li key={e} className="rounded-md bg-slate-50 px-2 py-1 font-mono [overflow-wrap:anywhere]">{e}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-3 text-[11px] text-slate-500">
              {L("Format yang diterima:", "Accepted formats:")} {rule.allowed.join(", ")}.
            </p>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-sm font-semibold">{L("Folder lain di bucket ini", "Other folders in this bucket")}</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {bucket.folders.map((f) => {
                const active = f === folder;
                return (
                  <Link
                    key={f}
                    href={`/bucket/${bucket.slug}/folder/${encodeURIComponent(f)}`}
                    className={`btn-press flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium ${
                      active
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${active ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-600"}`}>
                      <IconFolder width={14} height={14} />
                    </span>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{f}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      <Link href="/" className="inline-flex items-center gap-1.5 px-1 text-sm text-slate-500 hover:text-indigo-600">
        <IconBack width={16} height={16} /> {L("Kembali ke Dashboard", "Back to Dashboard")}
      </Link>
    </div>
  );
}
