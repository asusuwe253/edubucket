import type { BucketDef, BucketColor } from "./types";

// Warna Tailwind ditulis lengkap agar terdeteksi oleh compiler Tailwind 4.
const COLORS: Record<string, BucketColor> = {
  sky: {
    bg: "bg-sky-500",
    text: "text-sky-600",
    badge: "bg-sky-100 text-sky-700",
    bar: "bg-sky-500",
    ring: "ring-sky-200",
    softBg: "bg-sky-50",
  },
  violet: {
    bg: "bg-violet-500",
    text: "text-violet-600",
    badge: "bg-violet-100 text-violet-700",
    bar: "bg-violet-500",
    ring: "ring-violet-200",
    softBg: "bg-violet-50",
  },
  amber: {
    bg: "bg-amber-500",
    text: "text-amber-600",
    badge: "bg-amber-100 text-amber-700",
    bar: "bg-amber-500",
    ring: "ring-amber-200",
    softBg: "bg-amber-50",
  },
  rose: {
    bg: "bg-rose-500",
    text: "text-rose-600",
    badge: "bg-rose-100 text-rose-700",
    bar: "bg-rose-500",
    ring: "ring-rose-200",
    softBg: "bg-rose-50",
  },
  slate: {
    bg: "bg-slate-500",
    text: "text-slate-600",
    badge: "bg-slate-200 text-slate-700",
    bar: "bg-slate-500",
    ring: "ring-slate-200",
    softBg: "bg-slate-100",
  },
  emerald: {
    bg: "bg-emerald-500",
    text: "text-emerald-600",
    badge: "bg-emerald-100 text-emerald-700",
    bar: "bg-emerald-500",
    ring: "ring-emerald-200",
    softBg: "bg-emerald-50",
  },
  cyan: {
    bg: "bg-cyan-500",
    text: "text-cyan-600",
    badge: "bg-cyan-100 text-cyan-700",
    bar: "bg-cyan-500",
    ring: "ring-cyan-200",
    softBg: "bg-cyan-50",
  },
};

export const BUCKETS: BucketDef[] = [
  {
    slug: "bucket-akademik",
    name: "Bucket Akademik",
    description: "Penyimpanan data mahasiswa: biodata, nilai, KRS, dan transkrip.",
    icon: "🎓",
    color: COLORS.sky,
    folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
  },
  {
    slug: "bucket-dosen",
    name: "Bucket Dosen",
    description: "Penyimpanan data dosen: biodata, RPS, materi pengajaran, penelitian.",
    icon: "👨‍🏫",
    color: COLORS.violet,
    folders: ["Data_Dosen", "RPS", "Materi_Pengajaran", "Penelitian_Dosen"],
  },
  {
    slug: "bucket-materi",
    name: "Bucket Materi",
    description: "Penyimpanan materi perkuliahan: modul, slide, bank soal, jurnal.",
    icon: "📚",
    color: COLORS.amber,
    folders: ["Modul_Kuliah", "Slide_Presentasi", "Bank_Soal", "Referensi_Jurnal"],
  },
  {
    slug: "bucket-administrasi",
    name: "Bucket Administrasi",
    description: "Dokumen administrasi: persuratan, keuangan, kepegawaian, sarpras.",
    icon: "🗂️",
    color: COLORS.rose,
    folders: ["Surat_Menyurat", "Keuangan", "Kepegawaian", "Sarana_Prasarana"],
  },
  {
    slug: "bucket-arsip",
    name: "Bucket Arsip",
    description: "Penyimpanan arsip akademik: wisuda, akreditasi, kurikulum, kerjasama.",
    icon: "📦",
    color: COLORS.slate,
    folders: ["Arsip_Wisuda", "Arsip_Akreditasi", "Arsip_Kurikulum", "Arsip_Kerjasama"],
  },
  {
    slug: "bucket-riset",
    name: "Bucket Riset",
    description: "Tambahan: pengelolaan dokumen penelitian dan publikasi ilmiah.",
    icon: "🔬",
    color: COLORS.emerald,
    folders: ["Proposal_Penelitian", "Laporan_Penelitian", "Publikasi_Ilmiah", "Data_Penelitian"],
  },
  {
    slug: "bucket-kemahasiswaan",
    name: "Bucket Kemahasiswaan",
    description: "Tambahan: kegiatan, beasiswa, organisasi, dan prestasi mahasiswa.",
    icon: "🏆",
    color: COLORS.cyan,
    folders: ["Kegiatan_Mahasiswa", "Beasiswa", "Organisasi_Mahasiswa", "Prestasi_Mahasiswa"],
  },
];

export const QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB per bucket (kuota tampilan)

export function getBucket(slug: string): BucketDef | undefined {
  return BUCKETS.find((b) => b.slug === slug);
}

export function isValidFolder(slug: string, folder: string): boolean {
  const b = getBucket(slug);
  return !!b && b.folders.includes(folder);
}
