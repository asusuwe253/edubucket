"use client";
import { usePathname } from "next/navigation";

/** Membungkus konten halaman agar animasi masuk diputar ulang setiap pindah halaman. */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="anim-page">
      {children}
    </div>
  );
}
