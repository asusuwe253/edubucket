"use client";
import { useLang } from "@/components/AppProviders";

/** Helper terjemahan singkat: L("Teks Indonesia", "English text"). */
export function useTr() {
  const { lang } = useLang();
  const L = (id: string, en: string) => (lang === "en" ? en : id);
  return { lang, L };
}
