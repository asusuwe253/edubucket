"use client";
import Link from "next/link";
import { useTr } from "@/lib/i18n";
import { bucketNameText } from "@/lib/i18n-data";
import type { BucketDef } from "@/lib/types";

export default function BucketNotFound({ slug, suggestions }: { slug: string; suggestions: BucketDef[] }) {
  const { lang, L } = useTr();
  return (
    <div className="py-16 text-center fade-up">
      <p className="text-6xl" aria-hidden>🗄️</p>
      <h1 className="mt-4 text-2xl font-bold">
        {L(`Bucket "${slug}" tidak ditemukan`, `Bucket "${slug}" not found`)}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        {L(
          "Bucket tersebut tidak terdaftar. Mungkin Anda mencari salah satu bucket berikut:",
          "That bucket is not registered. Maybe you are looking for one of these buckets:"
        )}
      </p>
      <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
        {suggestions.map((b) => (
          <Link
            key={b.slug}
            href={`/bucket/${b.slug}`}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-600"
          >
            {b.icon} {bucketNameText(b.slug, lang, b.name)}
          </Link>
        ))}
      </div>
    </div>
  );
}
