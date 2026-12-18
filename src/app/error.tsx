"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useLang } from "@/components/AppProviders";
import { useTr } from "@/lib/i18n";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useLang();
  const { L } = useTr();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="py-24 text-center">
      <p className="text-6xl" aria-hidden>🛠️</p>
      <h1 className="mt-4 text-2xl font-bold">{L("Server sedang bermasalah", "The server has a problem")}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        {L(
          "Halaman tidak dapat dimuat. Periksa koneksi Anda atau coba muat ulang. Data Anda tidak hilang.",
          "The page could not load. Check your connection or try reloading. Your data is safe."
        )}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {L("Coba lagi", "Try again")}
        </button>
        <Link
          href="/bantuan"
          className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {t("help")}
        </Link>
      </div>
    </div>
  );
}
