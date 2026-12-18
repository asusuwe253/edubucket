"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Pintasan papan ketik global:
 * - "/" fokus ke kotak pencarian di halaman aktif, atau pindah ke /pencarian.
 * - "g" lalu "d" kembali ke Dashboard.
 * - "Esc" menutup dialog/popover (komponen terkait juga menangani Esc).
 */
export default function ShortcutListener() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let lastG = 0;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "/") {
        const input =
          document.querySelector<HTMLInputElement>('[data-testid="global-search"]') ||
          document.querySelector<HTMLInputElement>('[data-testid="bucket-search"]');
        if (input) {
          e.preventDefault();
          input.focus();
        } else if (!pathname.startsWith("/pencarian")) {
          e.preventDefault();
          router.push("/pencarian");
        }
        return;
      }

      if (e.key.toLowerCase() === "g") {
        lastG = Date.now();
        return;
      }
      if (e.key.toLowerCase() === "d" && Date.now() - lastG < 900) {
        e.preventDefault();
        router.push("/");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, router]);

  return null;
}
