"use client";
import Link from "next/link";
import { IconUpload, IconSearch, IconFolder, IconTrash, IconClock, IconDoc } from "@/components/icons";
import { useTr } from "@/lib/i18n";
import { useLang } from "@/components/AppProviders";

export default function BantuanPage() {
  const { t } = useLang();
  const { L } = useTr();
  const steps = [
    {
      n: 1,
      title: L("Pilih bucket dan folder", "Choose a bucket and folder"),
      desc: L(
        "Buka salah satu dari 7 bucket di sidebar. Pilih folder tujuan, misalnya Data_Mahasiswa atau Transkrip_Nilai.",
        "Open one of the 7 buckets in the sidebar. Choose a destination folder, for example Data_Mahasiswa or Transkrip_Nilai."
      ),
      icon: IconFolder,
    },
    {
      n: 2,
      title: L("Unggah file", "Upload files"),
      desc: L(
        "Tarik & letakkan file ke area unggah, klik tombol Unggah File, atau tempel gambar dengan Ctrl+V. Format yang diterima: PDF, DOCX, XLSX, JPG (maksimal 25 MB per file).",
        "Drag and drop files onto the upload area, click the Upload File button, or paste an image with Ctrl+V. Accepted formats: PDF, DOCX, XLSX, JPG (maximum 25 MB per file)."
      ),
      icon: IconUpload,
    },
    {
      n: 3,
      title: L("Cari, pratinjau, dan unduh", "Search, preview, and download"),
      desc: L(
        "Gunakan Pencarian Global di halaman /pencarian untuk mencari nama file, atau pratinjau JPG/PDF/DOCX/XLSX langsung dari daftar file. File yang dihapus masuk ke Tempat Sampah selama 30 hari.",
        "Use Global Search on the /pencarian page to find file names, or preview JPG/PDF/DOCX/XLSX directly from the file list. Deleted files go to Trash for 30 days."
      ),
      icon: IconSearch,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8 fade-up">
      <div>
        <h1 className="gradient-text inline-block text-2xl font-extrabold tracking-tight sm:text-3xl">{t("help")}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {L("Panduan singkat memakai EduBucket dalam 3 langkah.", "A short guide to using EduBucket in 3 steps.")}
        </p>
      </div>

      <ol className="stagger grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <s.icon width={20} height={20} />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {L(`Langkah ${s.n}`, `Step ${s.n}`)}
              </span>
            </div>
            <h2 className="mt-3 font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-500">{s.desc}</p>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <IconClock width={18} height={18} className="text-slate-400" /> {L("Pintasan papan ketik", "Keyboard shortcuts")}
        </h2>
        <ul className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          <li><kbd className="rounded border border-slate-300 px-1.5 text-xs">/</kbd> {L("fokus ke kotak pencarian", "focus the search box")}</li>
          <li><kbd className="rounded border border-slate-300 px-1.5 text-xs">U</kbd> {L("buka pemilih file untuk unggah", "open the file picker to upload")}</li>
          <li><kbd className="rounded border border-slate-300 px-1.5 text-xs">G</kbd> {L("lalu", "then")} <kbd className="rounded border border-slate-300 px-1.5 text-xs">D</kbd> {L("kembali ke Dashboard", "back to Dashboard")}</li>
          <li><kbd className="rounded border border-slate-300 px-1.5 text-xs">Esc</kbd> {L("tutup modal / panel pratinjau", "close modal / preview panel")}</li>
          <li><kbd className="rounded border border-slate-300 px-1.5 text-xs">Ctrl+V</kbd> {L("tempel gambar sebagai file", "paste an image as a file")}</li>
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <IconDoc width={18} height={18} className="text-slate-400" /> {L("Format & validasi", "Formats & validation")}
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>{L("Format: PDF, DOCX, XLSX, JPG/JPEG.", "Formats: PDF, DOCX, XLSX, JPG/JPEG.")}</li>
            <li>{L("Ukuran maksimal 25 MB per file; file kosong ditolak.", "Maximum size 25 MB per file; empty files are rejected.")}</li>
            <li>{L("Bucket dan folder bersifat tetap (7 bucket, 28 folder).", "Buckets and folders are fixed (7 buckets, 28 folders).")}</li>
            <li>{L("Setiap file diberi checksum SHA-256 untuk verifikasi integritas.", "Every file gets a SHA-256 checksum to verify integrity.")}</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <IconTrash width={18} height={18} className="text-slate-400" /> {L("Hapus & pulihkan", "Delete & restore")}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {L("File yang dihapus masuk ke ", "Deleted files go to ")}
            <Link href="/sampah" className="font-medium text-indigo-600 hover:underline">{L("Tempat Sampah", "Trash")}</Link>{" "}
            {L(
              "selama 30 hari. Anda dapat memulihkannya atau menghapusnya permanen. Gunakan tombol Urungkan pada notifikasi untuk memulihkan dengan cepat.",
              "for 30 days. You can restore them or delete them permanently. Use the Undo button on the notification to restore quickly."
            )}
          </p>
        </div>
      </section>

      <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-sm text-indigo-800">
        {L("Butuh bantuan lain? Gunakan tombol ", "Need more help? Use the ")}
        <strong>{L("Salin info diagnostik", "Copy diagnostic info")}</strong>
        {L(" di banner atas untuk melaporkan masalah beserta status server terkini.", " button in the top banner to report a problem with the latest server status.")}
      </div>
    </div>
  );
}
