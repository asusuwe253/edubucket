"use client";
import { useState } from "react";
import { useTr } from "@/lib/i18n";

export default function DiagnosticsButton() {
  const { L } = useTr();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      const [health, stats] = await Promise.all([
        fetch("/api/health").then((r) => r.json()),
        fetch("/api/stats").then((r) => r.json()),
      ]);
      const info = {
        health,
        stats: {
          totalBuckets: stats.totalBuckets,
          totalFolders: stats.totalFolders,
          totalFiles: stats.totalFiles,
          totalSize: stats.totalSize,
        },
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
        copiedAt: new Date().toISOString(),
      };
      const text = JSON.stringify(info, null, 2);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
    >
      {copied ? L("✓ Info disalin", "✓ Info copied") : L("Salin info diagnostik", "Copy diagnostic info")}
    </button>
  );
}
