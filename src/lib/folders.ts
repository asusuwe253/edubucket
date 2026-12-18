// Aturan penamaan & ringkasan tiap folder untuk halaman ringkasan folder.
export type FolderRule = {
  pattern: string;
  description: string;
  examples: string[];
  allowed: string[];
};

const RULES: Record<string, FolderRule> = {
  Data_Mahasiswa: {
    pattern: "Data_Mahasiswa_<Angkatan>_<Tahun>.xlsx",
    description: "Biodata dan rekap data mahasiswa per angkatan.",
    examples: ["Data_Mahasiswa_Angkatan_2024.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  Data_Nilai: {
    pattern: "Rekap_Nilai_<Semester>_<Tahun>.xlsx",
    description: "Rekap nilai mahasiswa per semester.",
    examples: ["Rekap_Nilai_Semester_Ganjil_2025.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  Kartu_Rencana_Studi: {
    pattern: "KRS_<Nama>_<Tahun>.pdf",
    description: "Kartu Rencana Studi per mahasiswa.",
    examples: ["KRS_Budi_Santoso_2025.pdf"],
    allowed: ["PDF"],
  },
  Transkrip_Nilai: {
    pattern: "Transkrip_Nilai_<Nama>.pdf",
    description: "Transkrip nilai mahasiswa.",
    examples: ["Transkrip_Nilai_Budi_Santoso.pdf"],
    allowed: ["PDF", "JPG"],
  },
  Data_Dosen: {
    pattern: "Data_Dosen_<Status>.xlsx",
    description: "Data dosen tetap dan tidak tetap.",
    examples: ["Data_Dosen_Tetap.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  RPS: {
    pattern: "RPS_<Mata_Kuliah>.pdf",
    description: "Rencana Pembelajaran Semester per mata kuliah.",
    examples: ["RPS_Pemrograman_Web.pdf"],
    allowed: ["PDF", "DOCX"],
  },
  Materi_Pengajaran: {
    pattern: "Modul_Ajar_<Mata_Kuliah>.docx",
    description: "Modul ajar dan bahan pengajaran dosen.",
    examples: ["Modul_Ajar_Praktikum_Basis_Data.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Penelitian_Dosen: {
    pattern: "Proposal_Penelitian_<Topik>.docx",
    description: "Proposal dan laporan penelitian dosen.",
    examples: ["Proposal_Penelitian_Machine_Learning.docx"],
    allowed: ["DOCX", "PDF", "XLSX"],
  },
  Modul_Kuliah: {
    pattern: "Modul_<Mata_Kuliah>_Bab_<N>.pdf",
    description: "Modul kuliah per bab.",
    examples: ["Modul_Basis_Data_Bab_1.pdf"],
    allowed: ["PDF", "DOCX"],
  },
  Slide_Presentasi: {
    pattern: "Slide_<Mata_Kuliah>.pdf",
    description: "Slide presentasi perkuliahan.",
    examples: ["Slide_Algoritma_Pemrograman.pdf"],
    allowed: ["PDF", "JPG"],
  },
  Bank_Soal: {
    pattern: "Bank_Soal_<Jenis>_<Mata_Kuliah>.docx",
    description: "Kumpulan soal ujian.",
    examples: ["Bank_Soal_UAS_Struktur_Data.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Referensi_Jurnal: {
    pattern: "Jurnal_<Topik>.pdf",
    description: "Referensi jurnal untuk perkuliahan.",
    examples: ["Jurnal_Sistem_Informasi_Akademik.pdf"],
    allowed: ["PDF"],
  },
  Surat_Menyurat: {
    pattern: "Surat_<Jenis>_<Perihal>.docx",
    description: "Surat menyurat resmi kampus.",
    examples: ["Surat_Keterangan_Aktif_Kuliah.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Keuangan: {
    pattern: "Rencana_Anggaran_<Tahun>.xlsx",
    description: "Dokumen anggaran dan keuangan.",
    examples: ["Rencana_Anggaran_Belanja_2026.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  Kepegawaian: {
    pattern: "SK_<Hal>_<Nama>.pdf",
    description: "Surat keputusan dan data kepegawaian.",
    examples: ["SK_Pengangkatan_Dosen_Tetap.pdf"],
    allowed: ["PDF", "DOCX"],
  },
  Sarana_Prasarana: {
    pattern: "Denah_<Ruang>.jpg",
    description: "Dokumen sarana dan prasarana.",
    examples: ["Denah_Laboratorium_Komputer.jpg"],
    allowed: ["JPG", "PDF"],
  },
  Arsip_Wisuda: {
    pattern: "Berita_Acara_Wisuda_<Tahun>.pdf",
    description: "Arsip kegiatan wisuda.",
    examples: ["Berita_Acara_Wisuda_2024.pdf"],
    allowed: ["PDF", "JPG"],
  },
  Arsip_Akreditasi: {
    pattern: "Sertifikat_Akreditasi_<Prodi>.jpg",
    description: "Arsip akreditasi program studi.",
    examples: ["Sertifikat_Akreditasi_Prodi.jpg"],
    allowed: ["PDF", "JPG", "DOCX"],
  },
  Arsip_Kurikulum: {
    pattern: "Kurikulum_<Prodi>_<Tahun>.docx",
    description: "Arsip dokumen kurikulum.",
    examples: ["Kurikulum_Informatika_2020.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Arsip_Kerjasama: {
    pattern: "MoU_Kerjasama_<Mitra>.pdf",
    description: "Arsip kerja sama dengan mitra.",
    examples: ["MoU_Kerjasama_Industri.pdf"],
    allowed: ["PDF", "DOCX"],
  },
  Proposal_Penelitian: {
    pattern: "Proposal_Riset_<Topik>.docx",
    description: "Proposal penelitian dosen dan mahasiswa.",
    examples: ["Proposal_Riset_IoT_Kampus.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Laporan_Penelitian: {
    pattern: "Laporan_Penelitian_<Topik>.pdf",
    description: "Laporan hasil penelitian.",
    examples: ["Laporan_Penelitian_Smart_Campus.pdf"],
    allowed: ["PDF", "DOCX"],
  },
  Publikasi_Ilmiah: {
    pattern: "Artikel_Publikasi_<Topik>.pdf",
    description: "Artikel publikasi ilmiah.",
    examples: ["Artikel_Publikasi_Smart_Campus.pdf"],
    allowed: ["PDF"],
  },
  Data_Penelitian: {
    pattern: "Dataset_<Topik>.xlsx",
    description: "Dataset mentah penelitian.",
    examples: ["Dataset_Sensor_IoT.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  Kegiatan_Mahasiswa: {
    pattern: "Poster_<Kegiatan>.jpg",
    description: "Dokumentasi kegiatan mahasiswa.",
    examples: ["Poster_Seminar_Nasional_Teknologi.jpg"],
    allowed: ["JPG", "PDF"],
  },
  Beasiswa: {
    pattern: "Data_Penerima_Beasiswa_<Tahun>.xlsx",
    description: "Data penerima beasiswa.",
    examples: ["Data_Penerima_Beasiswa_2025.xlsx"],
    allowed: ["XLSX", "PDF"],
  },
  Organisasi_Mahasiswa: {
    pattern: "Program_Kerja_<Organisasi>_<Tahun>.docx",
    description: "Program kerja organisasi mahasiswa.",
    examples: ["Program_Kerja_BEM_2026.docx"],
    allowed: ["DOCX", "PDF"],
  },
  Prestasi_Mahasiswa: {
    pattern: "Sertifikat_<Prestasi>.jpg",
    description: "Sertifikat dan bukti prestasi mahasiswa.",
    examples: ["Sertifikat_Juara_Lomba_Programming.jpg"],
    allowed: ["JPG", "PDF"],
  },
};

export function getFolderRule(bucket: string, folder: string): FolderRule {
  return (
    RULES[folder] || {
      pattern: `${folder}_<Nama>_<Tahun>.<ext>`,
      description: `Dokumen untuk folder ${folder} pada ${bucket}.`,
      examples: [],
      allowed: ["PDF", "DOCX", "XLSX", "JPG"],
    }
  );
}

export const BUCKET_KIND: Record<string, { label: string; badge: string; dot: string }> = {
  "bucket-akademik": { label: "Akademik", badge: "bg-sky-100 text-sky-700", dot: "bg-sky-500" },
  "bucket-dosen": { label: "Dosen", badge: "bg-violet-100 text-violet-700", dot: "bg-violet-500" },
  "bucket-materi": { label: "Materi", badge: "bg-amber-100 text-amber-700", dot: "bg-amber-500" },
  "bucket-administrasi": { label: "Administrasi", badge: "bg-rose-100 text-rose-700", dot: "bg-rose-500" },
  "bucket-arsip": { label: "Arsip", badge: "bg-slate-200 text-slate-700", dot: "bg-slate-500" },
  "bucket-riset": { label: "Riset", badge: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  "bucket-kemahasiswaan": { label: "Kemahasiswaan", badge: "bg-cyan-100 text-cyan-700", dot: "bg-cyan-500" },
};
