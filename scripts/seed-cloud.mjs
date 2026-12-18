#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const ROUNDS = Number(process.env.ROUNDS || 2);

const MANIFEST = {
  "bucket-akademik": [
    ["Data_Mahasiswa", "Data_Mahasiswa_Angkatan_2024.xlsx"],
    ["Data_Nilai", "Rekap_Nilai_Semester_Ganjil_2025.xlsx"],
    ["Kartu_Rencana_Studi", "KRS_Budi_Santoso_2025.pdf"],
    ["Transkrip_Nilai", "Transkrip_Nilai_Budi_Santoso.pdf"],
  ],
  "bucket-dosen": [
    ["Data_Dosen", "Data_Dosen_Tetap.xlsx"],
    ["RPS", "RPS_Pemrograman_Web.pdf"],
    ["Materi_Pengajaran", "Modul_Ajar_Praktikum_Basis_Data.docx"],
    ["Penelitian_Dosen", "Proposal_Penelitian_Machine_Learning.docx"],
  ],
  "bucket-materi": [
    ["Modul_Kuliah", "Modul_Basis_Data_Bab_1.pdf"],
    ["Slide_Presentasi", "Slide_Algoritma_Pemrograman.pdf"],
    ["Bank_Soal", "Bank_Soal_UAS_Struktur_Data.docx"],
    ["Referensi_Jurnal", "Jurnal_Sistem_Informasi_Akademik.pdf"],
  ],
  "bucket-administrasi": [
    ["Surat_Menyurat", "Surat_Keterangan_Aktif_Kuliah.docx"],
    ["Keuangan", "Rencana_Anggaran_Belanja_2026.xlsx"],
    ["Kepegawaian", "SK_Pengangkatan_Dosen_Tetap.pdf"],
    ["Sarana_Prasarana", "Denah_Laboratorium_Komputer.jpg"],
  ],
  "bucket-arsip": [
    ["Arsip_Wisuda", "Berita_Acara_Wisuda_2024.pdf"],
    ["Arsip_Akreditasi", "Sertifikat_Akreditasi_Prodi.jpg"],
    ["Arsip_Kurikulum", "Kurikulum_Informatika_2020.docx"],
    ["Arsip_Kerjasama", "MoU_Kerjasama_Industri.pdf"],
  ],
  "bucket-riset": [
    ["Proposal_Penelitian", "Proposal_Riset_IoT_Kampus.docx"],
    ["Laporan_Penelitian", "Laporan_Penelitian_Smart_Campus.pdf"],
    ["Publikasi_Ilmiah", "Artikel_Publikasi_Smart_Campus.pdf"],
    ["Data_Penelitian", "Dataset_Sensor_IoT.xlsx"],
  ],
  "bucket-kemahasiswaan": [
    ["Kegiatan_Mahasiswa", "Poster_Seminar_Nasional_Teknologi.jpg"],
    ["Beasiswa", "Data_Penerima_Beasiswa_2025.xlsx"],
    ["Organisasi_Mahasiswa", "Program_Kerja_BEM_2026.docx"],
    ["Prestasi_Mahasiswa", "Sertifikat_Juara_Lomba_Programming.jpg"],
  ],
};

const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpg: "image/jpeg",
};

async function uploadOne(bucket, folder, name) {
  const filePath = path.join(ROOT, "sample-files", bucket, folder, name);
  const buf = fs.readFileSync(filePath);
  const ext = name.split(".").pop().toLowerCase();
  const blob = new Blob([buf], { type: MIME[ext] || "application/octet-stream" });
  const fd = new FormData();
  fd.set("bucket", bucket);
  fd.set("folder", folder);
  fd.set("uploader", "Penguji Otomatis");
  fd.append("files", blob, name);
  const res = await fetch(BASE + "/api/upload", { method: "POST", body: fd });
  const body = await res.json();
  if (!res.ok || body.uploaded !== 1) {
    throw new Error(`${bucket}/${folder}/${name}: HTTP ${res.status} ${JSON.stringify(body).slice(0, 200)}`);
  }
  return body.results[0].file.id;
}

async function main() {
  console.log(`Seed cloud @ ${BASE}, rounds=${ROUNDS}`);
  let total = 0;
  for (let r = 1; r <= ROUNDS; r++) {
    console.log(`--- round ${r}/${ROUNDS} ---`);
    for (const [bucket, items] of Object.entries(MANIFEST)) {
      for (const [folder, name] of items) {
        const id = await uploadOne(bucket, folder, name);
        total++;
        console.log(`  ✓ ${bucket}/${folder}/${name} -> ${id}`);
      }
    }
  }
  const stats = await (await fetch(BASE + "/api/stats")).json();
  console.log(`\nSelesai. Diunggah sesi ini: ${total}. Total cloud sekarang: ${stats.totalFiles} file, ${stats.totalSize} byte.`);
}

main().catch((e) => { console.error("Fatal:", e); process.exit(1); });