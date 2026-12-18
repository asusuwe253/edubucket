"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

/* ---------------- Bahasa (ID/EN) ---------------- */
export type Lang = "id" | "en";

const DICT: Record<Lang, Record<string, string>> = {
  id: {
    dashboard: "Dashboard",
    search: "Pencarian",
    testing: "Pengujian",
    trash: "Sampah",
    help: "Bantuan",
    buckets: "Bucket",
    recent: "Terakhir dikunjungi",
    favorites: "Folder favorit",
    themeLight: "Terang",
    themeDark: "Gelap",
    profile: "Profil",
    profileName: "Nama pengunggah",
    save: "Simpan",
    cancel: "Batal",
    backToDashboard: "Kembali ke Dashboard",
    helpTitle: "Panduan singkat",
    footerHelp: "Bantuan",
    dashboardTitle: "Dashboard Penyimpanan",
    dashboardSubtitle: "Pengelolaan penyimpanan berbasis cloud untuk institusi pendidikan",
    refreshStats: "Muat ulang statistik",
    globalSearch: "Pencarian Global",
    totalBuckets: "Total Bucket",
    totalFiles: "Total File",
    storageUsed: "Penyimpanan Terpakai (KB)",
    totalFolders: "Total Folder",
    filesPerBucket: "Jumlah File per Bucket",
    formatComposition: "Komposisi Format",
    uploadTrend: "Tren Unggahan 7 Hari",
    sizeComparison: "Perbandingan Ukuran per Bucket",
    recentlyTouched: "Bucket Terbaru Disentuh",
    bucketStorage: "Bucket Storage",
    recentUploads: "Unggahan Terbaru",
    recentActivity: "Aktivitas Terbaru",
    myActivity: "Aktivitas Saya",
    searchTitle: "Pencarian Dokumen",
    searchPlaceholder: "Cari dokumen berdasarkan nama, folder, atau bucket…",
    uploadFile: "Unggah File",
    downloadZip: "Unduh semua (ZIP)",
    profileTitle: "Profil Pengunggah",
    activityMine: "Milik saya",
    periodToday: "Hari ini",
    periodWeek: "Minggu ini",
    periodMonth: "Bulan ini",
    allTypes: "Semua jenis",
  },
  en: {
    dashboard: "Dashboard",
    search: "Search",
    testing: "Testing",
    trash: "Trash",
    help: "Help",
    buckets: "Buckets",
    recent: "Recently visited",
    favorites: "Favorite folders",
    themeLight: "Light",
    themeDark: "Dark",
    profile: "Profile",
    profileName: "Uploader name",
    save: "Save",
    cancel: "Cancel",
    backToDashboard: "Back to Dashboard",
    helpTitle: "Quick guide",
    footerHelp: "Help",
    dashboardTitle: "Storage Dashboard",
    dashboardSubtitle: "Cloud-based storage management for educational institutions",
    refreshStats: "Refresh statistics",
    globalSearch: "Global Search",
    totalBuckets: "Total Buckets",
    totalFiles: "Total Files",
    storageUsed: "Storage Used (KB)",
    totalFolders: "Total Folders",
    filesPerBucket: "Files per Bucket",
    formatComposition: "Format Composition",
    uploadTrend: "7-Day Upload Trend",
    sizeComparison: "Size Comparison per Bucket",
    recentlyTouched: "Recently Touched Buckets",
    bucketStorage: "Bucket Storage",
    recentUploads: "Recent Uploads",
    recentActivity: "Recent Activity",
    myActivity: "My Activity",
    searchTitle: "Document Search",
    searchPlaceholder: "Search documents by name, folder, or bucket…",
    uploadFile: "Upload File",
    downloadZip: "Download all (ZIP)",
    profileTitle: "Uploader Profile",
    activityMine: "Mine",
    periodToday: "Today",
    periodWeek: "This week",
    periodMonth: "This month",
    allTypes: "All types",
  },
};

type LangCtx = { lang: Lang; setLang: (l: Lang) => void; t: (key: string) => string };
const LangContext = createContext<LangCtx>({ lang: "id", setLang: () => {}, t: (k) => k });

/* ---------------- Tema ---------------- */
type ThemeCtx = { theme: "light" | "dark"; toggleTheme: () => void };
const ThemeContext = createContext<ThemeCtx>({ theme: "light", toggleTheme: () => {} });

/* ---------------- Profil ---------------- */
type ProfileCtx = { name: string; setName: (n: string) => void };
const ProfileContext = createContext<ProfileCtx>({ name: "Anonim", setName: () => {} });

/* ---------------- Toast (antre) ---------------- */
type ToastKind = "ok" | "err" | "info";
type ToastAction = { label: string; onClick: () => void };
type ToastItem = { id: number; msg: string; kind: ToastKind; action?: ToastAction };
type ToastCtx = { toast: (msg: string, kind?: ToastKind, action?: ToastAction) => void };
const ToastContext = createContext<ToastCtx>({ toast: () => {} });

/* ---------------- Terakhir dikunjungi ---------------- */
export type RecentItem = { label: string; href: string; at: number };
type RecentCtx = {
  recent: RecentItem[];
  addRecent: (item: { label: string; href: string }) => void;
};
const RecentContext = createContext<RecentCtx>({ recent: [], addRecent: () => {} });

/* ---------------- Folder favorit ---------------- */
type FavCtx = { favorites: string[]; toggleFavorite: (key: string) => void };
const FavContext = createContext<FavCtx>({ favorites: [], toggleFavorite: () => {} });

export function useLang() { return useContext(LangContext); }
export function useTheme() { return useContext(ThemeContext); }
export function useProfile() { return useContext(ProfileContext); }
export function useToast() { return useContext(ToastContext); }
export function useRecent() { return useContext(RecentContext); }
export function useFavorites() { return useContext(FavContext); }

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function AppProviders({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [name, setNameState] = useState("Anonim");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const toastId = useRef(1);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    const storedLang = readLS<Lang>("edubucket-lang", "id");
    setLangState(storedLang);
    document.documentElement.lang = storedLang;
    const storedTheme = readLS<"light" | "dark" | null>("edubucket-theme", null);
    const prefersDark =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const initial = storedTheme || (prefersDark ? "dark" : "light");
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
    setNameState(readLS<string>("edubucket-profile", "Anonim"));
    setRecent(readLS<RecentItem[]>("edubucket-recent", []));
    setFavorites(readLS<string[]>("edubucket-favorites", []));
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("edubucket-lang", JSON.stringify(l)); } catch {}
    document.documentElement.lang = l;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try { localStorage.setItem("edubucket-theme", JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const setName = useCallback((n: string) => {
    const clean = n.trim() || "Anonim";
    setNameState(clean);
    try { localStorage.setItem("edubucket-profile", JSON.stringify(clean)); } catch {}
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const toast = useCallback((msg: string, kind: ToastKind = "ok", action?: ToastAction) => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, msg, kind, action }]);
    timers.current[id] = setTimeout(() => dismiss(id), action ? 9000 : 5000);
  }, [dismiss]);

  const addRecent = useCallback((item: { label: string; href: string }) => {
    setRecent((prev) => {
      const next = [{ ...item, at: Date.now() }, ...prev.filter((r) => r.href !== item.href)].slice(0, 6);
      try { localStorage.setItem("edubucket-recent", JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((key: string) => {
    setFavorites((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      try { localStorage.setItem("edubucket-favorites", JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const langValue = useMemo(
    () => ({
      lang,
      setLang,
      t: (key: string) => DICT[lang][key] || DICT.id[key] || key,
    }),
    [lang, setLang]
  );

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <LangContext.Provider value={langValue}>
        <ProfileContext.Provider value={{ name, setName }}>
          <RecentContext.Provider value={{ recent, addRecent }}>
            <FavContext.Provider value={{ favorites, toggleFavorite }}>
              <ToastContext.Provider value={{ toast }}>
                {children}
                {/* Antrean toast: tidak menumpuk, bisa ditutup manual, diumumkan ke pembaca layar */}
                <div
                  className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2"
                  aria-live="polite"
                  aria-atomic="false"
                >
                  {toasts.map((t) => (
                    <div
                      key={t.id}
                      role="status"
                      data-testid="toast"
                      className={`anim-toast pointer-events-auto flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${
                        t.kind === "ok" ? "bg-emerald-600" : t.kind === "err" ? "bg-rose-600" : "bg-slate-700"
                      }`}
                    >
                      <span className="flex-1">{t.msg}</span>
                      {t.action && (
                        <button
                          type="button"
                          onClick={() => { t.action?.onClick(); dismiss(t.id); }}
                          className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-900 hover:bg-slate-100"
                        >
                          {t.action.label}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={lang === "en" ? "Close notification" : "Tutup notifikasi"}
                        onClick={() => dismiss(t.id)}
                        className="touch-target rounded p-0.5 text-white/80 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </ToastContext.Provider>
            </FavContext.Provider>
          </RecentContext.Provider>
        </ProfileContext.Provider>
      </LangContext.Provider>
    </ThemeContext.Provider>
  );
}
