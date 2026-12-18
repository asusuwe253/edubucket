"use client";
import Link from "next/link";
import { formatBytes } from "@/lib/format";
import { useLang } from "./AppProviders";
import { useTr } from "@/lib/i18n";
import { bucketDescText, bucketNameText } from "@/lib/i18n-data";
import type { BucketDef } from "@/lib/types";

export default function BucketHeader({
  bucket,
  count,
  size,
  usedPct,
  quotaBytes,
}: {
  bucket: BucketDef;
  count: number;
  size: number;
  usedPct: number;
  quotaBytes: number;
}) {
  const { t } = useLang();
  const { lang, L } = useTr();
  const name = bucketNameText(bucket.slug, lang, bucket.name);
  const desc = bucketDescText(bucket.slug, lang, bucket.description);
  const pct = Math.min(100, (size / quotaBytes) * 100);

  return (
    <section className="card overflow-hidden p-4 sm:p-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-indigo-600">{t("dashboard")}</Link>
        <span aria-hidden>›</span>
        <span className="font-medium text-slate-700">{name}</span>
      </nav>

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start">
        <span className={`anim-float flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-md sm:h-16 sm:w-16 sm:text-3xl ${bucket.color.bg}`}>
          {bucket.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{name}</h1>
          <p className="mt-1 text-sm text-slate-500">{desc}</p>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2 md:w-[340px]">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{count}</div>
            <div className="text-[11px] text-slate-500">{L("File", "Files")}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{formatBytes(size)}</div>
            <div className="text-[11px] text-slate-500">{L("Terpakai", "Used")}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center">
            <div className="text-lg font-bold leading-tight">{bucket.folders.length}</div>
            <div className="text-[11px] text-slate-500">{L("Folder", "Folders")}</div>
          </div>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
          <span>{L("Pemakaian ruang bucket", "Bucket space usage")}</span>
          <span>
            <strong className="text-slate-700">{formatBytes(size)}</strong> {L("dari", "of")} {formatBytes(quotaBytes)}
            {usedPct > 0 && <span className="ml-1">({usedPct.toFixed(1)}%)</span>}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="bar-anim h-full rounded-full bg-indigo-500"
            style={{ width: `${Math.max(pct > 0 ? 2 : 0, pct)}%` }}
          />
        </div>
      </div>
    </section>
  );
}
