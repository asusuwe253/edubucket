#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EduBucket — Generator dokumen contoh untuk pengujian unggah.
Menghasilkan 28 file (4 per bucket) berformat PDF, DOCX, XLSX, JPG
ke folder sample-files/<bucket>/<folder>/, plus file uji untuk browser.
"""
import os, random, datetime

ROOT = os.path.join(os.path.dirname(__file__), "..", "sample-files")
INST = "Universitas Nusantara Digital"

# ---------- PDF (reportlab) ----------
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

ST = getSampleStyleSheet()
H1 = ParagraphStyle("H1x", parent=ST["Title"], fontSize=16, spaceAfter=6)
H2 = ParagraphStyle("H2x", parent=ST["Heading2"], fontSize=12, textColor=colors.HexColor("#312e81"))
BODY = ParagraphStyle("Bodyx", parent=ST["BodyText"], fontSize=10, leading=15)
META = ParagraphStyle("Metax", parent=ST["BodyText"], fontSize=8.5, textColor=colors.grey)

def make_pdf(path, title, blocks, table=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    doc = SimpleDocTemplate(path, pagesize=A4, topMargin=2*cm, bottomMargin=2*cm)
    story = [Paragraph(INST, META), Paragraph(title, H1),
             Paragraph("Dokumen contoh — Praktikum Bucket Storage EduBucket • " +
                       datetime.date.today().strftime("%d %B %Y"), META), Spacer(1, 12)]
    for b in blocks:
        if b.startswith("## "):
            story.append(Paragraph(b[3:], H2))
        else:
            story.append(Paragraph(b, BODY))
        story.append(Spacer(1, 6))
    if table:
        headers, rows = table
        t = Table([headers] + rows, repeatRows=1, hAlign="LEFT")
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4f46e5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f1f5f9")]),
            ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(Spacer(1, 8)); story.append(t)
    doc.build(story)

# ---------- DOCX (python-docx) ----------
import docx
from docx.shared import Pt, RGBColor

def make_docx(path, title, blocks, table=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    d = docx.Document()
    p = d.add_paragraph(); r = p.add_run(INST); r.font.size = Pt(9); r.font.color.rgb = RGBColor(0x64, 0x74, 0x8b)
    d.add_heading(title, 0)
    p = d.add_paragraph("Dokumen contoh — Praktikum Bucket Storage EduBucket • " +
                        datetime.date.today().strftime("%d %B %Y"))
    p.runs[0].font.size = Pt(8); p.runs[0].font.color.rgb = RGBColor(0x94, 0xa3, 0xb8)
    for b in blocks:
        if b.startswith("## "):
            d.add_heading(b[3:], level=1)
        else:
            d.add_paragraph(b)
    if table:
        headers, rows = table
        t = d.add_table(rows=1, cols=len(headers)); t.style = "Light Grid Accent 1"
        for i, h in enumerate(headers):
            t.rows[0].cells[i].text = h
        for row in rows:
            cells = t.add_row().cells
            for i, v in enumerate(row):
                cells[i].text = str(v)
    d.save(path)

# ---------- XLSX (openpyxl) ----------
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

def make_xlsx(path, sheet, headers, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = sheet
    ws.append(headers)
    fill = PatternFill("solid", fgColor="4F46E5")
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = fill
        c.alignment = Alignment(horizontal="center")
    for r in rows:
        ws.append(r)
    for i, h in enumerate(headers, 1):
        width = max(len(str(h)), *(len(str(r[i-1])) for r in rows)) + 4
        ws.column_dimensions[get_column_letter(i)].width = min(width, 42)
    ws.freeze_panes = "A2"
    wb.save(path)

# ---------- JPG (Pillow) ----------
from PIL import Image, ImageDraw, ImageFont
import reportlab

FONT_DIR = os.path.join(os.path.dirname(reportlab.__file__), "fonts")
def font(size, bold=False):
    return ImageFont.truetype(os.path.join(FONT_DIR, "VeraBd.ttf" if bold else "Vera.ttf"), size)

def center_text(dr, y, text, fnt, fill, w):
    bbox = dr.textbbox((0, 0), text, font=fnt)
    dr.text(((w - (bbox[2] - bbox[0])) / 2, y), text, font=fnt, fill=fill)

def make_certificate(path, title, subtitle, lines, accent="#4f46e5"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    W, H = 1200, 850
    img = Image.new("RGB", (W, H), "#fdfcf7"); dr = ImageDraw.Draw(img)
    dr.rectangle([20, 20, W-20, H-20], outline=accent, width=6)
    dr.rectangle([36, 36, W-36, H-36], outline="#c7bfa8", width=2)
    center_text(dr, 90, INST.upper(), font(30, True), accent, W)
    center_text(dr, 140, "Jl. Pendidikan No. 1, Jakarta • www.undigital.ac.id", font(16), "#64748b", W)
    dr.line([200, 190, W-200, 190], fill=accent, width=3)
    center_text(dr, 240, title, font(46, True), "#1e293b", W)
    center_text(dr, 320, subtitle, font(24), "#475569", W)
    y = 400
    for ln in lines:
        center_text(dr, y, ln, font(20), "#334155", W); y += 42
    center_text(dr, H-160, "Ditetapkan di Jakarta, " + datetime.date.today().strftime("%d %B %Y"), font(16), "#64748b", W)
    center_text(dr, H-120, "Rektor Universitas Nusantara Digital", font(18, True), "#1e293b", W)
    img.save(path, quality=90)

def make_poster(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    W, H = 1000, 1400
    img = Image.new("RGB", (W, H), "#0f172a"); dr = ImageDraw.Draw(img)
    dr.rectangle([0, 0, W, 340], fill="#4f46e5")
    dr.rectangle([0, 340, W, 352], fill="#38bdf8")
    center_text(dr, 80, "SEMINAR NASIONAL", font(44, True), "#ffffff", W)
    center_text(dr, 150, "TEKNOLOGI & PENDIDIKAN 2026", font(34, True), "#c7d2fe", W)
    center_text(dr, 230, "Transformasi Digital Institusi Pendidikan", font(22), "#e0e7ff", W)
    center_text(dr, 430, "Cloud Storage untuk Kampus Modern", font(30, True), "#f8fafc", W)
    y = 540
    for ln in ["Sabtu, 24 Januari 2026 • 08.00–15.00 WIB",
               "Auditorium Utama Universitas Nusantara Digital",
               "Pembicara: Praktisi Cloud & Akademisi TI",
               "Terbuka untuk mahasiswa, dosen, dan umum",
               "Sertifikat + Snack + Doorprize"]:
        center_text(dr, y, ln, font(22), "#cbd5e1", W); y += 60
    dr.rectangle([250, 950, 750, 1040], outline="#38bdf8", width=3)
    center_text(dr, 975, "GRATIS — Daftar: seminar.undigital.ac.id", font(20, True), "#38bdf8", W)
    center_text(dr, 1150, "Diselenggarakan oleh BEM Fakultas Ilmu Komputer", font(18), "#94a3b8", W)
    center_text(dr, 1200, "Didukung: EduBucket Cloud Storage", font(18), "#94a3b8", W)
    img.save(path, quality=90)

def make_denah(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    W, H = 1200, 850
    img = Image.new("RGB", (W, H), "#ffffff"); dr = ImageDraw.Draw(img)
    dr.rectangle([10, 10, W-10, H-10], outline="#334155", width=4)
    center_text(dr, 30, "DENAH LABORATORIUM KOMPUTER — GEDUNG C LANTAI 2", font(26, True), "#1e293b", W)
    rooms = [
        (60, 110, 560, 420, "Lab Komputer 1\n(40 PC)", "#e0e7ff"),
        (620, 110, 1140, 420, "Lab Komputer 2\n(40 PC)", "#e0e7ff"),
        (60, 480, 400, 780, "Ruang Server\n& Jaringan", "#fee2e2"),
        (440, 480, 780, 780, "Ruang Praktikum\nBasis Data", "#dcfce7"),
        (820, 480, 1140, 780, "Ruang Dosen\n& Asisten", "#fef9c3"),
    ]
    for x1, y1, x2, y2, label, fill in rooms:
        dr.rectangle([x1, y1, x2, y2], outline="#334155", width=3, fill=fill)
        lines = label.split("\n")
        for i, ln in enumerate(lines):
            bbox = dr.textbbox((0, 0), ln, font=font(22, True))
            dr.text(((x1+x2-(bbox[2]-bbox[0]))/2, (y1+y2)/2 - 24 + i*32), ln, font=font(22, True), fill="#1e293b")
    center_text(dr, H-55, "Skala 1:200 • Dokumen Sarana & Prasarana 2026", font(16), "#64748b", W)
    img.save(path, quality=90)

# ================= DATA =================
NAMA = ["Budi Santoso", "Siti Aminah", "Andi Wijaya", "Dewi Lestari", "Rizky Pratama",
        "Nur Haliza", "Agus Setiawan", "Maya Putri", "Fajar Ramadhan", "Intan Permata",
        "Doni Saputra", "Rina Marlina", "Hendra Gunawan", "Lia Anggraini", "Yusuf Hakim",
        "Tari Melati", "Bayu Aji", "Citra Kirana", "Eko Prasetyo", "Wulan Dari"]
MK = [("IF101", "Algoritma & Pemrograman", 3), ("IF102", "Basis Data", 3),
      ("IF103", "Struktur Data", 3), ("IF104", "Pemrograman Web", 3),
      ("IF105", "Sistem Operasi", 3), ("IF106", "Jaringan Komputer", 3),
      ("IF107", "Rekayasa Perangkat Lunak", 3), ("IF108", "Kecerdasan Buatan", 3)]
random.seed(42)

def p(*parts):
    return os.path.join(ROOT, *parts)

# ---------- bucket-akademik ----------
make_xlsx(p("bucket-akademik", "Data_Mahasiswa", "Data_Mahasiswa_Angkatan_2024.xlsx"),
          "Data Mahasiswa",
          ["NIM", "Nama Lengkap", "Program Studi", "Angkatan", "Jenis Kelamin", "IPK", "Status"],
          [[f"20240101{i:02d}", n, "Informatika", 2024, "L" if i % 2 == 0 else "P",
            round(random.uniform(2.8, 3.9), 2), "Aktif"] for i, n in enumerate(NAMA, 1)])

make_xlsx(p("bucket-akademik", "Data_Nilai", "Rekap_Nilai_Semester_Ganjil_2025.xlsx"),
          "Rekap Nilai",
          ["NIM", "Nama", "Mata Kuliah", "Tugas", "UTS", "UAS", "Nilai Akhir", "Huruf"],
          [[f"20240101{i:02d}", n, "Basis Data", random.randint(70, 95), random.randint(65, 95),
            random.randint(70, 98), (a := round(random.uniform(70, 95), 1)),
            "A" if a >= 85 else "B" if a >= 75 else "C"] for i, n in enumerate(NAMA[:15], 1)])

make_pdf(p("bucket-akademik", "Kartu_Rencana_Studi", "KRS_Budi_Santoso_2025.pdf"),
         "Kartu Rencana Studi (KRS) — Semester Genap 2025/2026",
         ["Nama: <b>Budi Santoso</b> • NIM: 2024010101 • Program Studi: Informatika",
          "Semester: 4 (Empat) • Tahun Akademik: 2025/2026 • Dosen PA: Dr. Eng. Sari Widya, M.Kom.",
          "## Daftar Mata Kuliah yang Diambil"],
         (["Kode", "Mata Kuliah", "SKS", "Kelas", "Jadwal"],
          [[k, m, s, "A", j] for (k, m, s), j in zip(MK, ["Sen 08.00", "Sen 10.00", "Sel 08.00",
           "Sel 13.00", "Rab 08.00", "Rab 10.00", "Kam 08.00", "Kam 13.00"])]))

make_pdf(p("bucket-akademik", "Transkrip_Nilai", "Transkrip_Nilai_Budi_Santoso.pdf"),
         "Transkrip Nilai Akademik",
         ["Nama: <b>Budi Santoso</b> • NIM: 2024010101 • Program Studi: Informatika (S1)",
          "## Rekapitulasi Nilai per Mata Kuliah",
          "Indeks Prestasi Kumulatif (IPK): <b>3.62</b> • Total SKS Lulus: 96 • Predikat: Sangat Memuaskan"],
         (["Kode", "Mata Kuliah", "SKS", "Nilai", "Bobot"],
          [[k, m, s, h, b] for (k, m, s), (h, b) in zip(MK,
           [("A", 4.0), ("A", 4.0), ("B+", 3.5), ("A", 4.0), ("B", 3.0), ("A", 4.0), ("B+", 3.5), ("A", 4.0)])]))

# ---------- bucket-dosen ----------
DOSEN = [("Dr. Eng. Sari Widya, M.Kom.", "Informatika", "Lektor Kepala", "S3"),
         ("Prof. Dr. Bambang Utomo", "Sistem Informasi", "Guru Besar", "S3"),
         ("Rina Febrianti, M.T.", "Informatika", "Lektor", "S2"),
         ("Ahmad Fauzi, M.Kom.", "Informatika", "Asisten Ahli", "S2"),
         ("Dr. Maya Sari, M.Si.", "Sistem Informasi", "Lektor", "S3"),
         ("Dedi Kurniawan, M.T.", "Teknik Komputer", "Lektor", "S2"),
         ("Fitri Handayani, M.Kom.", "Informatika", "Asisten Ahli", "S2"),
         ("Dr. Joko Susilo, M.Eng.", "Teknik Komputer", "Lektor Kepala", "S3"),
         ("Lina Marlina, M.Cs.", "Sistem Informasi", "Asisten Ahli", "S2"),
         ("Rudi Hartono, M.Kom.", "Informatika", "Lektor", "S2")]
make_xlsx(p("bucket-dosen", "Data_Dosen", "Data_Dosen_Tetap.xlsx"),
          "Data Dosen",
          ["NIDN", "Nama Dosen", "Program Studi", "Jabatan Fungsional", "Pendidikan", "Email"],
          [[f"041207{70+i:02d}01", n, pr, jf, pd,
            n.split()[0].lower().replace(".", "") + "@undigital.ac.id"]
           for i, (n, pr, jf, pd) in enumerate(DOSEN, 1)])

make_pdf(p("bucket-dosen", "RPS", "RPS_Pemrograman_Web.pdf"),
         "Rencana Pembelajaran Semester (RPS) — Pemrograman Web",
         ["Kode: IF104 • SKS: 3 • Semester: 4 • Dosen Pengampu: Rina Febrianti, M.T.",
          "## Deskripsi Mata Kuliah",
          "Mata kuliah ini membahas konsep dan praktik pembangunan aplikasi web modern: HTML, CSS, "
          "JavaScript, framework frontend, REST API, serta deployment aplikasi ke server cloud.",
          "## Rencana Pembelajaran Mingguan"],
         (["Minggu", "Topik", "Metode", "Penilaian"],
          [[1, "Pengenalan Web & HTTP", "Kuliah + Demo", "Kuis"],
           [2, "HTML & CSS Modern", "Praktikum", "Tugas 1"],
           [3, "JavaScript Dasar", "Praktikum", "Tugas 2"],
           [4, "React & Component", "Praktikum", "Tugas 3"],
           [5, "Next.js App Router", "Praktikum", "Tugas 4"],
           [6, "REST API & Database", "Praktikum", "Tugas 5"],
           [7, "Cloud Storage & Upload", "Praktikum", "Tugas 6"],
           [8, "Ujian Tengah Semester", "Ujian", "UTS"]]))

make_docx(p("bucket-dosen", "Materi_Pengajaran", "Modul_Ajar_Praktikum_Basis_Data.docx"),
          "Modul Ajar Praktikum Basis Data",
          ["## Tujuan Praktikum",
           "Mahasiswa mampu merancang skema basis data relasional, menulis query SQL, dan "
           "mengintegrasikan basis data PostgreSQL dengan aplikasi web.",
           "## Modul 1 — DDL dan DML",
           "Praktikum pertama membahas pembuatan tabel (CREATE TABLE), tipe data, constraint, "
           "serta operasi INSERT, UPDATE, DELETE, dan SELECT dengan klausa WHERE dan JOIN.",
           "## Modul 2 — Normalisasi",
           "Mahasiswa melakukan normalisasi hingga 3NF pada studi kasus sistem akademik.",
           "## Modul 3 — Integrasi Aplikasi",
           "Koneksi PostgreSQL 18 dari aplikasi Next.js menggunakan connection pool dan prepared statement."])

make_docx(p("bucket-dosen", "Penelitian_Dosen", "Proposal_Penelitian_Machine_Learning.docx"),
          "Proposal Penelitian — Penerapan Machine Learning untuk Prediksi Kelulusan Mahasiswa",
          ["## Latar Belakang",
           "Ketepatan waktu kelulusan merupakan indikator mutu institusi pendidikan. Penelitian ini "
           "membangun model klasifikasi untuk memprediksi risiko keterlambatan kelulusan berdasarkan "
           "data akademik mahasiswa.",
           "## Metode",
           "Dataset: 5.000 record mahasiswa 2018–2024. Algoritma: Random Forest dan XGBoost. "
           "Evaluasi: akurasi, presisi, recall, dan F1-score dengan 10-fold cross validation.",
           "## Luaran yang Diharapkan",
           "Artikel pada jurnal terakreditasi SINTA 2 dan purwarupa dashboard early-warning akademik."])

# ---------- bucket-materi ----------
make_pdf(p("bucket-materi", "Modul_Kuliah", "Modul_Basis_Data_Bab_1.pdf"),
         "Modul Basis Data — Bab 1: Pengenalan Basis Data",
         ["## 1.1 Definisi Basis Data",
          "Basis data adalah kumpulan data yang terorganisasi dan saling berelasi, disimpan secara "
          "elektronik sehingga dapat diakses, dikelola, dan diperbarui secara efisien.",
          "## 1.2 Komponen Sistem Basis Data",
          "Terdiri atas perangkat keras, perangkat lunak (DBMS), data, prosedur, dan pengguna. "
          "Contoh DBMS modern: PostgreSQL 18, MySQL, dan layanan terkelola seperti Supabase.",
          "## 1.3 Model Data Relasional",
          "Data direpresentasikan dalam tabel (relasi) yang terdiri atas baris (tuple) dan kolom (atribut). "
          "Hubungan antartabel dibangun melalui primary key dan foreign key.",
          "## Latihan",
          "1. Jelaskan perbedaan file system dan pendekatan basis data. "
          "2. Sebutkan contoh penerapan basis data di institusi pendidikan."])

make_pdf(p("bucket-materi", "Slide_Presentasi", "Slide_Algoritma_Pemrograman.pdf"),
         "Slide Kuliah — Algoritma & Pemrograman (Pertemuan 1–4)",
         ["## Slide 1 — Apa itu Algoritma?",
          "Urutan langkah logis dan sistematis untuk menyelesaikan masalah. Ciri: memiliki input, "
          "output, definiteness, finiteness, dan effectiveness.",
          "## Slide 2 — Notasi Algoritma",
          "Kalimat deskriptif, flowchart, dan pseudocode. Contoh: algoritma menentukan bilangan genap.",
          "## Slide 3 — Variabel & Tipe Data",
          "Integer, float, string, boolean. Deklarasi, inisialisasi, dan operasi dasar.",
          "## Slide 4 — Struktur Kontrol",
          "Percabangan (if–else), perulangan (for, while), dan studi kasus menghitung rata-rata nilai."])

make_docx(p("bucket-materi", "Bank_Soal", "Bank_Soal_UAS_Struktur_Data.docx"),
          "Bank Soal UAS — Struktur Data",
          ["## A. Pilihan Ganda",
           "1. Struktur data yang menerapkan prinsip LIFO adalah… (a) Queue (b) Stack (c) Tree (d) Graph",
           "2. Kompleksitas waktu pencarian binary search adalah… (a) O(n) (b) O(n²) (c) O(log n) (d) O(1)",
           "3. Traversal tree yang mengunjungi root terakhir disebut… (a) Pre-order (b) In-order (c) Post-order (d) Level-order",
           "## B. Esai",
           "1. Jelaskan perbedaan array dan linked list beserta kelebihan masing-masing.",
           "2. Gambarkan proses enqueue dan dequeue pada queue berbasis circular array.",
           "3. Implementasikan fungsi pembalikan linked list secara iteratif (pseudocode)."])

make_pdf(p("bucket-materi", "Referensi_Jurnal", "Jurnal_Sistem_Informasi_Akademik.pdf"),
         "Jurnal — Rancang Bangun Sistem Informasi Akademik Berbasis Cloud",
         ["## Abstrak",
          "Penelitian ini merancang sistem informasi akademik berbasis cloud dengan arsitektur "
          "microservice dan object storage. Hasil pengujian menunjukkan skalabilitas penyimpanan "
          "dokumen akademik meningkat 40% dibanding penyimpanan konvensional.",
          "## Pendahuluan",
          "Digitalisasi layanan akademik menuntut infrastruktur penyimpanan yang andal, aman, "
          "dan dapat diakses dari mana saja.",
          "## Kesimpulan",
          "Arsitektur bucket storage dengan pemisahan domain data (akademik, dosen, materi, "
          "administrasi, arsip) terbukti memudahkan tata kelola dan pencarian dokumen."])

# ---------- bucket-administrasi ----------
make_docx(p("bucket-administrasi", "Surat_Menyurat", "Surat_Keterangan_Aktif_Kuliah.docx"),
          "Surat Keterangan Aktif Kuliah",
          ["Nomor: 1245/UND/AK/2026",
           "Yang bertanda tangan di bawah ini, Wakil Rektor I bidang Akademik Universitas Nusantara "
           "Digital, menerangkan bahwa:",
           "Nama: Budi Santoso • NIM: 2024010101 • Program Studi: Informatika (S1) • Semester: 4",
           "adalah benar mahasiswa aktif pada Tahun Akademik 2025/2026 berdasarkan data pada "
           "sistem informasi akademik universitas.",
           "Surat keterangan ini dipergunakan untuk keperluan pengajuan tunjangan keluarga / "
           "beasiswa, dan berlaku sejak tanggal ditetapkan."])

make_xlsx(p("bucket-administrasi", "Keuangan", "Rencana_Anggaran_Belanja_2026.xlsx"),
          "RAB 2026",
          ["Kode", "Uraian Kegiatan", "Volume", "Satuan", "Harga Satuan (Rp)", "Jumlah (Rp)"],
          [["A-01", "Langganan Cloud Storage 1 TB", 12, "bulan", 1500000, 18000000],
           ["A-02", "Peremajaan PC Laboratorium", 20, "unit", 8500000, 170000000],
           ["A-03", "Lisensi Software Akademik", 5, "paket", 6000000, 30000000],
           ["A-04", "Pelatihan Dosen Cloud Computing", 10, "orang", 2500000, 25000000],
           ["A-05", "Pemeliharaan Jaringan Kampus", 12, "bulan", 3000000, 36000000],
           ["A-06", "Seminar & Workshop Mahasiswa", 4, "kegiatan", 7500000, 30000000],
           ["", "TOTAL", "", "", "", 309000000]])

make_pdf(p("bucket-administrasi", "Kepegawaian", "SK_Pengangkatan_Dosen_Tetap.pdf"),
         "Surat Keputusan — Pengangkatan Dosen Tetap",
         ["Nomor: 087/SK/UND/HRD/2026",
          "## Menetapkan",
          "Mengangkat Saudara <b>Ahmad Fauzi, M.Kom.</b> (NIDN 0412077401) sebagai Dosen Tetap "
          "Program Studi Informatika Universitas Nusantara Digital terhitung mulai 1 Januari 2026, "
          "dengan jabatan fungsional Asisten Ahli dan angka kredit 150.",
          "## Ketentuan",
          "Yang bersangkutan wajib melaksanakan Tri Dharma Perguruan Tinggi dan tunduk pada "
          "peraturan kepegawaian yang berlaku. Keputusan ini berlaku sejak tanggal ditetapkan."])

make_denah(p("bucket-administrasi", "Sarana_Prasarana", "Denah_Laboratorium_Komputer.jpg"))

# ---------- bucket-arsip ----------
make_pdf(p("bucket-arsip", "Arsip_Wisuda", "Berita_Acara_Wisuda_2024.pdf"),
         "Berita Acara Wisuda Periode II Tahun 2024",
         ["Pada hari Sabtu, 21 September 2024, telah dilaksanakan upacara wisuda Universitas "
          "Nusantara Digital bertempat di Auditorium Utama.",
          "## Rekapitulasi Wisudawan",
          "Program Studi Informatika: 128 orang • Sistem Informasi: 96 orang • Teknik Komputer: 74 orang. "
          "Total wisudawan: 298 orang. IPK tertinggi: 3.94 (Cum Laude: 41 orang).",
          "## Pengesahan",
          "Berita acara ini ditandatangani oleh Rektor, para Dekan, dan Kepala Biro Akademik "
          "sebagai arsip resmi universitas."])

make_certificate(p("bucket-arsip", "Arsip_Akreditasi", "Sertifikat_Akreditasi_Prodi.jpg"),
                 "SERTIFIKAT AKREDITASI", "Program Studi Informatika (S1)",
                 ["Memenuhi peringkat akreditasi: BAIK SEKALI",
                  "Berdasarkan keputusan lembaga akreditasi mandiri",
                  "Nomor: 4321/SK/BAN-PT/Ak/2024",
                  "Berlaku: 2024 – 2029"])

make_docx(p("bucket-arsip", "Arsip_Kurikulum", "Kurikulum_Informatika_2020.docx"),
          "Dokumen Kurikulum — Program Studi Informatika 2020",
          ["## Struktur Kurikulum",
           "Total beban studi: 144 SKS yang ditempuh dalam 8 semester, terdiri atas mata kuliah "
           "wajib universitas, wajib fakultas, wajib prodi, dan mata kuliah pilihan.",
           "## Sebaran Mata Kuliah Inti",
           "## Catatan Revisi",
           "Kurikulum 2020 telah diselaraskan dengan KKNI level 6 dan standar ACM/IEEE Computing "
           "Curricula. Evaluasi kurikulum dilakukan setiap 4 tahun."],
          (["Semester", "Mata Kuliah Inti", "SKS"],
           [[1, "Algoritma & Pemrograman, Matematika Diskrit", 20],
            [2, "Struktur Data, Basis Data, Organisasi Komputer", 21],
            [3, "Pemrograman Web, Sistem Operasi, Statistika", 20],
            [4, "Jaringan Komputer, RPL, Kecerdasan Buatan", 21],
            [5, "Keamanan Informasi, Data Mining, Pilihan I", 19],
            [6, "Cloud Computing, Mobile Programming, Pilihan II", 18],
            [7, "Kerja Praktik, Metodologi Penelitian", 13],
            [8, "Skripsi / Tugas Akhir", 12]]))

make_pdf(p("bucket-arsip", "Arsip_Kerjasama", "MoU_Kerjasama_Industri.pdf"),
         "Nota Kesepahaman (MoU) — Kerjasama Industri",
         ["Nomor: 014/MoU/UND/2025 • Pihak Kedua: PT Awan Nusantara Teknologi",
          "## Ruang Lingkup",
          "Kerjasama meliputi program magang mahasiswa, dosen praktisi, sertifikasi kompetensi "
          "cloud computing, serta penyediaan infrastruktur penyimpanan cloud untuk kebutuhan akademik.",
          "## Jangka Waktu",
          "Kesepahaman berlaku 3 (tiga) tahun sejak 1 Maret 2025 dan dapat diperpanjang "
          "berdasarkan kesepakatan para pihak."])

# ---------- bucket-riset ----------
make_docx(p("bucket-riset", "Proposal_Penelitian", "Proposal_Riset_IoT_Kampus.docx"),
          "Proposal Riset — Internet of Things untuk Smart Campus",
          ["## Ringkasan",
           "Penelitian ini mengembangkan jaringan sensor IoT untuk pemantauan suhu, kelembaban, "
           "dan okupansi ruang kelas secara real-time, terintegrasi dengan dashboard cloud.",
           "## Arsitektur Sistem",
           "Node sensor (ESP32) → MQTT Broker → Ingest Service → PostgreSQL 18 → Dashboard Next.js. "
           "Data historis diarsipkan ke object storage dalam format terkompresi.",
           "## Anggaran dan Jadwal",
           "Total anggaran Rp 45.000.000 dengan durasi penelitian 8 bulan."])

make_pdf(p("bucket-riset", "Laporan_Penelitian", "Laporan_Penelitian_Smart_Campus.pdf"),
         "Laporan Akhir Penelitian — Implementasi Smart Campus",
         ["## Hasil Utama",
          "Terpasang 24 node sensor pada 12 ruang kelas. Sistem mencatat 1,2 juta titik data "
          "selama 6 bulan dengan uptime 99,3%. Efisiensi penggunaan energi ruangan meningkat 18%.",
          "## Kesimpulan",
           "Integrasi IoT dan cloud storage terbukti meningkatkan kualitas pengelolaan sarana "
          "kampus. Dataset penelitian diarsipkan pada bucket riset untuk reproducibility."])

make_pdf(p("bucket-riset", "Publikasi_Ilmiah", "Artikel_Publikasi_Smart_Campus.pdf"),
         "Artikel Publikasi — Real-Time Classroom Monitoring Using IoT and Cloud Storage",
         ["## Abstract",
          "This paper presents a low-cost IoT monitoring system for university classrooms. "
          "Sensor streams are ingested into a cloud-native pipeline and archived in bucket-based "
          "object storage, enabling long-term analytics at minimal cost.",
          "## Results",
          "The system achieved 99.3% uptime and reduced classroom energy usage by 18% over six months.",
          "## Keywords",
          "IoT; smart campus; cloud storage; PostgreSQL; Next.js"])

make_xlsx(p("bucket-riset", "Data_Penelitian", "Dataset_Sensor_IoT.xlsx"),
          "Dataset Sensor",
          ["Timestamp", "ID Node", "Ruang", "Suhu (°C)", "Kelembaban (%)", "Okupansi"],
          [[f"2026-01-{(i//24)+1:02d} {i%24:02d}:00", f"ESP-{(i%6)+1:02d}", f"C-{(i%12)+101}",
            round(random.uniform(24, 31), 1), random.randint(55, 80), random.randint(0, 40)]
           for i in range(72)])

# ---------- bucket-kemahasiswaan ----------
make_poster(p("bucket-kemahasiswaan", "Kegiatan_Mahasiswa", "Poster_Seminar_Nasional_Teknologi.jpg"))

make_xlsx(p("bucket-kemahasiswaan", "Beasiswa", "Data_Penerima_Beasiswa_2025.xlsx"),
          "Beasiswa 2025",
          ["NIM", "Nama", "Jenis Beasiswa", "Nominal (Rp)", "Periode", "Status"],
          [[f"20240101{i:02d}", n, random.choice(["Prestasi Akademik", "KIP-Kuliah", "Yayasan Nusantara", "Beasiswa Riset"]),
            random.choice([5000000, 7500000, 10000000]), "2025/2026", "Aktif"]
           for i, n in enumerate(NAMA[:15], 1)])

make_docx(p("bucket-kemahasiswaan", "Organisasi_Mahasiswa", "Program_Kerja_BEM_2026.docx"),
          "Program Kerja BEM Fakultas Ilmu Komputer 2026",
          ["## Bidang Akademik",
           "Klub belajar pemrograman mingguan, pelatihan cloud computing bersertifikat, dan "
           "pendampingan olimpiade informatika.",
           "## Bidang Minat & Bakat",
           "Seminar nasional teknologi, lomba programming antar-universitas, pekan seni kampus, "
           "dan turnamen e-sport.",
           "## Bidang Pengabdian",
           "Literasi digital untuk sekolah mitra dan pelatihan aplikasi perkantoran bagi UMKM."])

make_certificate(p("bucket-kemahasiswaan", "Prestasi_Mahasiswa", "Sertifikat_Juara_Lomba_Programming.jpg"),
                 "SERTIFIKAT PENGHARGAAN", "JUARA 1 — Lomba Programming Nasional 2025",
                 ["Diberikan kepada: TIM EDUBUCKET",
                  "Budi Santoso • Siti Aminah • Andi Wijaya",
                  "Universitas Nusantara Digital",
                  "Kategori: Cloud Application Development"],
                 accent="#b45309")

# ---------- file uji untuk pengujian browser ----------
UJI = os.path.join(ROOT, "_uji")
make_pdf(os.path.join(UJI, "Uji_Unggah_Tombol.pdf"),
         "Dokumen Uji — Unggah via Tombol",
         ["File ini digunakan untuk menguji fitur unggah melalui tombol Unggah File pada antarmuka web."])
make_pdf(os.path.join(UJI, "Uji_Drag_Drop.pdf"),
         "Dokumen Uji — Unggah Drag & Drop",
         ["File ini digunakan untuk menguji fitur unggah melalui mekanisme drag and drop."])
with open(os.path.join(UJI, "file_ditolak.txt"), "w") as f:
    f.write("File ini sengaja berformat TXT untuk menguji penolakan format oleh sistem.\n")

total = sum(len(fs) for _, _, fs in os.walk(ROOT))
print(f"OK — {total} file contoh dibuat di {os.path.abspath(ROOT)}")
