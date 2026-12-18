"use client";
import { BUCKETS } from "@/lib/buckets";
import GlobalSearch from "@/components/GlobalSearch";
import { useLang } from "@/components/AppProviders";
import { useTr } from "@/lib/i18n";

export default function PencarianPage() {
  const { t } = useLang();
  const { L } = useTr();
  const buckets = BUCKETS.map((b) => ({ slug: b.slug, name: b.name, folders: b.folders }));
  return (
    <div className="mx-auto max-w-4xl space-y-6 fade-up">
      <div>
        <h1 className="gradient-text inline-block text-2xl font-extrabold tracking-tight sm:text-3xl">{t("searchTitle")}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {L(
            "Cari file di seluruh bucket berdasarkan nama, lalu saring per bucket, folder, dan format dokumen.",
            "Search files across all buckets by name, then filter by bucket, folder, and document format."
          )}
        </p>
      </div>
      <GlobalSearch buckets={buckets} />
    </div>
  );
}
