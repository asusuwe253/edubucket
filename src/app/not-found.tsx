"use client";
import Link from "next/link";
import { BUCKETS } from "@/lib/buckets";
import { useTr } from "@/lib/i18n";
import { bucketNameText } from "@/lib/i18n-data";

export default function NotFound() {
  const { lang, L } = useTr();
  return (
    <div className="py-20 text-center">
      <p className="text-6xl" aria-hidden>🗄️</p>
      <h1 className="mt-4 text-2xl font-bold">{L("Halaman atau bucket tidak ditemukan", "Page or bucket not found")}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {L(
          "Tujuan Anda tidak terdaftar dalam sistem EduBucket. Mungkin Anda mencari salah satu bucket berikut.",
          "That page is not registered in EduBucket. Maybe you are looking for one of these buckets."
        )}
      </p>
      <div className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
        {BUCKETS.map((b) => (
          <Link
            key={b.slug}
            href={`/bucket/${b.slug}`}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-600"
          >
            {b.icon} {bucketNameText(b.slug, lang, b.name)}
          </Link>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link
          href="/pencarian"
          className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {L("Cari dokumen", "Search documents")}
        </Link>
      </div>
    </div>
  );
}
