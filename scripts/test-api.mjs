#!/usr/bin/env node
/**
 * EduBucket — Pengujian otomatis end-to-end terhadap API server berjalan.
 * Menjalankan 24 skenario: sistem, unggah 4 file × 7 bucket, validasi,
 * pencarian (nama/kata kunci/filter), daftar dokumen terunggah, unduh,
 * hapus, dan statistik. Hasil ditulis ke scripts/test-results.json
 * (ditampilkan juga pada halaman /pengujian).
 *
 * Jalankan: bun run test:api   (server harus aktif di BASE_URL)
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpg: "image/jpeg",
};

// Manifest 28 file contoh (4 per bucket) — sesuai generate_samples.py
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

const REQUIRED_FOLDERS = {
  "bucket-akademik": ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
  "bucket-dosen": ["Data_Dosen", "RPS", "Materi_Pengajaran"],
};

const tests = [];
function record(id, kategori, skenario, ekspektasi, hasil, ok) {
  tests.push({ id, kategori, skenario, ekspektasi, hasil, status: ok ? "PASS" : "FAIL" });
  console.log(`${ok ? "✅" : "❌"} ${id} [${kategori}] ${skenario} → ${hasil}`);
}

const jget = async (p) => (await fetch(BASE + p)).json();

function sampleFile(bucket, folder, name) {
  const buf = fs.readFileSync(path.join(ROOT, "sample-files", bucket, folder, name));
  const ext = name.split(".").pop().toLowerCase();
  return new File([buf], name, { type: MIME[ext] || "application/octet-stream" });
}

async function upload(bucket, folder, files) {
  const fd = new FormData();
  fd.set("bucket", bucket);
  fd.set("folder", folder);
  fd.set("uploader", "Penguji Otomatis");
  for (const f of files) fd.append("files", f);
  const res = await fetch(BASE + "/api/upload", { method: "POST", body: fd });
  return { status: res.status, body: await res.json() };
}

const hay = (f) => `${f.name} ${f.folder} ${f.bucket}`.toLowerCase();

async function main() {
  console.log(`\n=== Pengujian EduBucket API @ ${BASE} ===\n`);

  // ---------- SISTEM ----------
  try {
    const h = await jget("/api/health");
    record("SYS-01", "Sistem", "Health check server cloud",
      'status "ok", 7 bucket terdaftar',
      `status=${h.status}, bucket=${h.buckets}, folder=${h.folders}, backend=${h.backend}`,
      h.status === "ok" && h.buckets === 7);
  } catch (e) {
    record("SYS-01", "Sistem", "Health check server cloud", "server merespons", `ERROR: ${e.message}`, false);
    finish(); process.exit(1);
  }

  const bucketsRes = await jget("/api/buckets");
  const slugs = bucketsRes.buckets.map((b) => b.slug);
  const required5 = ["bucket-akademik", "bucket-dosen", "bucket-materi", "bucket-administrasi", "bucket-arsip"];
  record("SYS-02", "Sistem", "Verifikasi 7 bucket (5 wajib + 2 tambahan)",
    "5 bucket wajib + bucket-riset + bucket-kemahasiswaan",
    `${bucketsRes.total} bucket: ${slugs.join(", ")}`,
    bucketsRes.total === 7 && required5.every((s) => slugs.includes(s)));

  const folderOk = Object.entries(REQUIRED_FOLDERS).every(([slug, req]) => {
    const b = bucketsRes.buckets.find((x) => x.slug === slug);
    return b && req.every((f) => b.folders.some((x) => x.name === f));
  }) && bucketsRes.buckets.every((b) => b.folders.length >= 3);
  record("SYS-03", "Sistem", "Struktur folder tiap bucket sesuai ketentuan",
    "akademik: 4 folder wajib; dosen: Data_Dosen/RPS/Materi_Pengajaran; semua ≥3 folder",
    `total ${bucketsRes.buckets.reduce((s, b) => s + b.folders.length, 0)} folder pada 7 bucket`,
    folderOk);

  // Catat jumlah file awal agar uji tidak bergantung pada kondisi penyimpanan
  const baselineStats = await jget("/api/stats");
  const baselineFiles = baselineStats.totalFiles;
  const baselinePerBucket = Object.fromEntries(
    (baselineStats.perBucket || []).map((b) => [b.slug, b.count])
  );

  // ---------- UNGGAH: 4 file per bucket ----------
  let n = 0;
  for (const [bucket, items] of Object.entries(MANIFEST)) {
    n++;
    try {
      // unggah per folder agar tervalidasi penempatan folder yang benar
      let okAll = true;
      const detail = [];
      for (const [folder, name] of items) {
        const { status, body } = await upload(bucket, folder, [sampleFile(bucket, folder, name)]);
        const saved = status === 200 && body.uploaded === 1 && body.results[0].ok;
        // verifikasi file benar-benar berada di folder yang sesuai
        const list = await jget(`/api/files?bucket=${bucket}&folder=${encodeURIComponent(folder)}`);
        const inFolder = list.files.some((f) => f.name === name);
        okAll = okAll && saved && inFolder;
        detail.push(`${name}→${folder}:${saved && inFolder ? "OK" : "GAGAL"}`);
      }
      record(`UPL-0${n}`, "Upload", `Unggah 4 file (PDF/DOCX/XLSX/JPG) ke ${bucket}`,
        "4 file tersimpan pada folder yang sesuai",
        okAll ? "4/4 tersimpan & terverifikasi di folder benar" : detail.join("; "),
        okAll);
    } catch (e) {
      record(`UPL-0${n}`, "Upload", `Unggah 4 file ke ${bucket}`, "berhasil", `ERROR: ${e.message}`, false);
    }
  }

  // ---------- VALIDASI ----------
  {
    const txt = new File([Buffer.from("isi teks")], "catatan_terlarang.txt", { type: "text/plain" });
    const { status, body } = await upload("bucket-akademik", "Data_Mahasiswa", [txt]);
    const ok = status === 400 && body.results?.[0]?.ok === false && /format/i.test(body.results[0].error);
    record("VAL-01", "Validasi", "Tolak unggahan format tidak diizinkan (.txt)",
      "HTTP 400 + pesan penolakan format",
      `HTTP ${status}, pesan: "${body.results?.[0]?.error || body.error}"`, ok);
  }
  {
    const empty = new File([Buffer.alloc(0)], "kosong.pdf", { type: "application/pdf" });
    const { status, body } = await upload("bucket-akademik", "Data_Mahasiswa", [empty]);
    const ok = status === 400 && /kosong/i.test(body.results?.[0]?.error || "");
    record("VAL-02", "Validasi", "Tolak file kosong (0 byte)",
      "HTTP 400 + pesan file kosong",
      `HTTP ${status}, pesan: "${body.results?.[0]?.error || body.error}"`, ok);
  }
  {
    const f = new File([Buffer.from("x")], "a.pdf", { type: "application/pdf" });
    const { status, body } = await upload("bucket-hantu", "Data_Mahasiswa", [f]);
    record("VAL-03", "Validasi", "Tolak unggahan ke bucket tidak terdaftar",
      "HTTP 400 + pesan bucket tidak terdaftar",
      `HTTP ${status}, pesan: "${body.error}"`, status === 400 && /bucket/i.test(body.error || ""));
  }
  {
    const f = new File([Buffer.from("x")], "a.pdf", { type: "application/pdf" });
    const { status, body } = await upload("bucket-akademik", "Folder_Hantu", [f]);
    record("VAL-04", "Validasi", "Tolak unggahan ke folder tidak terdaftar",
      "HTTP 400 + pesan folder tidak ada",
      `HTTP ${status}, pesan: "${body.error}"`, status === 400 && /folder/i.test(body.error || ""));
  }

  // ---------- PENCARIAN ----------
  {
    const r = await jget("/api/search?q=transkrip");
    const allMatch = r.results.length > 0 && r.results.every((f) => hay(f).includes("transkrip"));
    const found = r.results.some((f) => f.name === "Transkrip_Nilai_Budi_Santoso.pdf");
    record("SRC-01", "Pencarian", 'Cari file berdasarkan nama: "transkrip"',
      "semua hasil mengandung kata kunci; transkrip Budi ditemukan",
      `${r.total} hasil, semua cocok=${allMatch}, file target ditemukan=${found} (${r.tookMs} ms)`,
      allMatch && found);
    globalThis.__transkripTotal = r.total;
    globalThis.__transkripFile = r.results.find((f) => f.name === "Transkrip_Nilai_Budi_Santoso.pdf");
  }
  {
    const r = await jget("/api/search?q=RPS");
    const ok = r.total >= 1 && r.results.every((f) => hay(f).includes("rps")) &&
      r.results.some((f) => f.name === "RPS_Pemrograman_Web.pdf");
    record("SRC-02", "Pencarian", 'Cari dokumen "RPS" (akronim)',
      "RPS_Pemrograman_Web.pdf ditemukan, hasil relevan",
      `${r.total} hasil: ${r.results.map((f) => f.name).join(", ")}`, ok);
  }
  {
    const r = await jget("/api/search?q=mahasiswa");
    const ok = r.total >= 3 && r.results.every((f) => hay(f).includes("mahasiswa"));
    record("SRC-03", "Pencarian", 'Cari kata kunci "mahasiswa" lintas bucket',
      "≥3 hasil dan seluruhnya mengandung kata kunci",
      `${r.total} hasil, seluruhnya cocok=${r.results.every((f) => hay(f).includes("mahasiswa"))}`, ok);
  }
  {
    const r = await jget("/api/search?q=beasiswa&bucket=bucket-kemahasiswaan");
    const ok = r.total >= 1 && r.results.every((f) => f.bucket === "bucket-kemahasiswaan" && hay(f).includes("beasiswa"));
    record("SRC-04", "Pencarian", 'Kata kunci "beasiswa" + filter bucket',
      "hasil hanya dari bucket-kemahasiswaan & cocok kata kunci",
      `${r.total} hasil pada ${[...new Set(r.results.map((f) => f.bucket))].join(", ")}`, ok);
  }
  {
    const r = await jget("/api/search?ext=xlsx");
    const ok = r.total >= 6 && r.results.every((f) => f.ext === "xlsx");
    record("SRC-05", "Pencarian", "Filter dokumen berdasarkan format XLSX",
      "≥6 dokumen, semuanya berekstensi .xlsx",
      `${r.total} dokumen XLSX`, ok);
  }
  {
    const r = await jget("/api/search?q=zzz_tidak_ada_999");
    record("SRC-06", "Pencarian", "Kata kunci yang tidak ada datanya",
      "0 hasil (tidak mengembalikan data salah)",
      `${r.total} hasil`, r.total === 0);
  }
  {
    const r = await jget("/api/search?q=TRANSKRIP");
    const ok = r.total === globalThis.__transkripTotal && r.total > 0;
    record("SRC-07", "Pencarian", "Pencarian case-insensitive (TRANSKRIP vs transkrip)",
      "jumlah hasil identik dengan pencarian huruf kecil",
      `TRANSKRIP=${r.total} hasil, transkrip=${globalThis.__transkripTotal} hasil`, ok);
  }
  {
    const r = await jget("/api/files?sort=newest&limit=100000");
    const names = r.files.map((f) => f.name);
    const expected = baselineFiles + 28;
    const ok = r.total === expected &&
      names.includes("Data_Mahasiswa_Angkatan_2024.xlsx") &&
      names.includes("Poster_Seminar_Nasional_Teknologi.jpg");
    record("SRC-08", "Pencarian", "Daftar seluruh dokumen yang telah diunggah",
      `28 dokumen baru terdaftar (total ${baselineFiles} awal + 28), termasuk file pertama & terakhir diunggah`,
      `${r.total} dokumen terunggah terdaftar (awal ${baselineFiles} + 28)`, ok);
  }

  // ---------- UNDUH ----------
  {
    const meta = globalThis.__transkripFile;
    if (meta) {
      const res = await fetch(`${BASE}/api/download/${meta.id}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const sha = crypto.createHash("sha256").update(buf).digest("hex");
      const ok = res.status === 200 && buf.length === meta.size && sha === meta.checksum &&
        (res.headers.get("content-disposition") || "").includes("attachment");
      record("DLD-01", "Unduh", "Unduh file & verifikasi integritas (SHA-256)",
        "ukuran & checksum identik dengan file asli",
        `${buf.length} byte, checksum cocok=${sha === meta.checksum}`, ok);
    } else {
      record("DLD-01", "Unduh", "Unduh file & verifikasi integritas", "file ditemukan", "file transkrip tidak ditemukan", false);
    }
  }

  // ---------- HAPUS ----------
  {
    const tmp = new File([Buffer.from("%PDF-1.4 uji hapus")], "File_Sementara_Uji.pdf", { type: "application/pdf" });
    const up = await upload("bucket-arsip", "Arsip_Wisuda", [tmp]);
    const id = up.body.results?.[0]?.file?.id;
    const del = await fetch(`${BASE}/api/files/${id}`, { method: "DELETE" });
    const after = await fetch(`${BASE}/api/files/${id}`);
    const ok = up.status === 200 && del.status === 200 && after.status === 404;
    record("DEL-01", "Hapus", "Unggah file sementara lalu hapus",
      "file terhapus permanen (GET metadata → 404)",
      `unggah=${up.status}, hapus=${del.status}, cek ulang=${after.status}`, ok);
  }

  // ---------- STATISTIK ----------
  {
    const s = await jget("/api/stats");
    const expected = baselineFiles + 28;
    const gained = s.perBucket.filter((b) => b.count >= (baselinePerBucket[b.slug] || 0) + 4).length;
    const ok = s.totalFiles === expected &&
      s.perBucket.every((b) => b.count >= 3) &&
      gained === s.perBucket.length &&
      s.totalSize > 0;
    record("STA-01", "Statistik", "Statistik akhir: ≥3 file per bucket",
      `total naik 28 dari ${baselineFiles} awal; tiap bucket bertambah 4 file (≥3); ukuran > 0`,
      `total=${s.totalFiles} file (awal ${baselineFiles} + 28, ${(s.totalSize / 1024).toFixed(0)} KB), per bucket: ${s.perBucket.map((b) => `${b.slug}=${b.count}(+${b.count - (baselinePerBucket[b.slug] || 0)})`).join("/")}`,
      ok);
  }

  finish();
}

function finish() {
  const pass = tests.filter((t) => t.status === "PASS").length;
  const report = {
    ranAt: new Date().toISOString(),
    baseUrl: BASE,
    summary: { total: tests.length, pass, fail: tests.length - pass },
    tests,
  };
  fs.writeFileSync(path.join(ROOT, "scripts", "test-results.json"), JSON.stringify(report, null, 2));
  console.log(`\n=== RINGKASAN: ${pass}/${tests.length} PASS, ${tests.length - pass} FAIL ===`);
  console.log("Laporan: scripts/test-results.json (juga tampil di halaman /pengujian)\n");
  if (pass !== tests.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
