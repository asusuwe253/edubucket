"use client";
import { useEffect, useState } from "react";
import { useTr } from "@/lib/i18n";

export default function ServerStatus() {
  const { L, lang } = useTr();
  const [online, setOnline] = useState<boolean | null>(null);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);
  useEffect(() => {
    let alive = true;
    const check = () =>
      fetch("/api/health")
        .then((r) => r.json())
        .then((j) => {
          if (!alive) return;
          setOnline(j.status === "ok");
          setLastCheck(new Date());
        })
        .catch(() => {
          if (!alive) return;
          setOnline(false);
          setLastCheck(new Date());
        });
    check();
    const t = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const label =
    online === null
      ? L("Memeriksa…", "Checking…")
      : online
        ? L("Server Online", "Server Online")
        : L("Server Offline", "Server Offline");
  const tooltip = lastCheck
    ? L(
        `Terakhir dicek: ${lastCheck.toLocaleTimeString("id-ID")} (setiap 30 detik)`,
        `Last checked: ${lastCheck.toLocaleTimeString(lang === "en" ? "en-US" : "id-ID")} (every 30 seconds)`
      )
    : L("Sedang memeriksa status server", "Checking server status");
  return (
    <span
      title={tooltip}
      aria-live="polite"
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600"
    >
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full ${
          online === null ? "bg-slate-300" : online ? "anim-pulse-ring bg-emerald-500" : "bg-red-500"
        }`}
      />
      <span>{label}</span>
      {lastCheck && (
        <span className="hidden text-[10px] text-slate-400 xl:inline">
          • {lastCheck.toLocaleTimeString(lang === "en" ? "en-US" : "id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </span>
      )}
    </span>
  );
}
