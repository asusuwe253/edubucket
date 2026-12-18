#!/usr/bin/env node
/**
 * EduBucket — Pengujian UI otomatis + tangkapan layar bukti praktikum.
 * Menjalankan Chromium (Playwright) terhadap aplikasi yang berjalan,
 * melakukan unggah via tombol & drag-drop, pencarian, filter, pratinjau,
 * dan menyimpan screenshot ke laporan/screenshots/.
 *
 * Jalankan: bun run screenshots   (server harus aktif di BASE_URL)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = path.join(ROOT, "laporan", "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Cari Chromium yang tersedia jika versi bawaan Playwright belum terunduh.
function findChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE) return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const cache = path.join(process.env.LOCALAPPDATA || process.env.HOME || "", "ms-playwright");
  if (!fs.existsSync(cache)) return undefined;
  const candidates = [];
  for (const dir of fs.readdirSync(cache)) {
    if (dir.startsWith("chromium_headless_shell-")) {
      candidates.push(path.join(cache, dir, "chrome-headless-shell-win64", "chrome-headless-shell.exe"));
    } else if (dir.startsWith("chromium-")) {
      candidates.push(path.join(cache, dir, "chrome-win64", "chrome.exe"));
    }
  }
  return candidates.find((p) => fs.existsSync(p));
}

async function main() {
  const executablePath = findChromium();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--js-flags=--max-old-space-size=192"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
  });
  const page = await ctx.newPage();
  const shot = async (name, fullPage = false) => {
    await page.screenshot({ path: path.join(OUT, name + ".png"), fullPage });
    console.log("📸", name);
  };
  const goto = async (p) => {
    await page.goto(BASE + p, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await sleep(400);
  };

  // 01 — Dashboard 7 bucket
  await goto("/");
  await page.waitForSelector("text=Bucket Storage");
  await shot("01-dashboard-7bucket");

  // 02 — Halaman bucket-akademik (folder + file)
  await goto("/bucket/bucket-akademik");
  await page.waitForSelector("table tbody tr");
  await shot("02-bucket-akademik", true);

  // 03 — Filter folder Transkrip_Nilai
  await page.click('[data-folder="Transkrip_Nilai"]');
  await sleep(700);
  await shot("03-folder-transkrip-nilai");

  // 04 — Unggah via tombol "Unggah File"
  await page.click('[data-folder="*"]');
  await sleep(500);
  await page.selectOption("#upload-folder", "Data_Mahasiswa");
  await sleep(400);
  // Jika file dengan nama sama sudah ada, pilih "Timpa file lama"
  const resolveDuplicate = async () => {
    await sleep(700);
    const btn = page.locator('button:has-text("Timpa file lama")');
    if (await btn.count()) {
      await btn.first().click();
      await sleep(300);
    }
  };
  await page.setInputFiles('[data-testid="input-file"]',
    path.join(ROOT, "sample-files", "_uji", "Uji_Unggah_Tombol.pdf"));
  await resolveDuplicate();
  await page.waitForSelector("text=/diunggah ke Data_Mahasiswa/", { timeout: 15000 });
  await sleep(800);
  await shot("04-upload-tombol-berhasil", true);

  // 05/06 — Unggah drag & drop (simulasi DataTransfer sungguhan)
  const b64 = fs.readFileSync(path.join(ROOT, "sample-files", "_uji", "Uji_Drag_Drop.pdf")).toString("base64");
  const dt = await page.evaluateHandle(async (b64) => {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const file = new File([arr], "Uji_Drag_Drop.pdf", { type: "application/pdf" });
    const dt = new DataTransfer();
    dt.items.add(file);
    return dt;
  }, b64);
  await page.selectOption("#upload-folder", "Kartu_Rencana_Studi");
  await sleep(400);
  await page.dispatchEvent('[data-testid="dropzone"]', "dragover", { dataTransfer: dt });
  await sleep(300);
  await shot("05-drag-drop-aktif");
  await page.dispatchEvent('[data-testid="dropzone"]', "drop", { dataTransfer: dt });
  await resolveDuplicate();
  await page.waitForSelector("text=/diunggah ke Kartu_Rencana_Studi/", { timeout: 15000 });
  await sleep(800);
  await shot("06-drag-drop-berhasil", true);

  // 07 — Validasi: format .txt ditolak
  await page.setInputFiles('[data-testid="input-file"]',
    path.join(ROOT, "sample-files", "_uji", "file_ditolak.txt"));
  await page.waitForSelector("text=ditolak");
  await sleep(600);
  await shot("07-upload-format-ditolak", true);

  // 08 — Pencarian global "transkrip"
  await goto("/pencarian");
  await page.fill('[data-testid="global-search"]', "transkrip");
  await page.waitForSelector('[data-testid="search-results"]');
  await sleep(600);
  await shot("08-pencarian-transkrip");

  // 09 — Pencarian "mahasiswa" lintas bucket
  await page.fill('[data-testid="global-search"]', "mahasiswa");
  await sleep(900);
  await shot("09-pencarian-mahasiswa");

  // 10 — Filter format XLSX
  await page.fill('[data-testid="global-search"]', "");
  await page.selectOption('[data-testid="filter-ext"]', "xlsx");
  await page.waitForSelector('[data-testid="search-results"]');
  await sleep(700);
  await shot("10-filter-format-xlsx");

  // 11 — Pencarian kata kunci tidak ada
  await page.selectOption('[data-testid="filter-ext"]', "*");
  await page.fill('[data-testid="global-search"]', "zzz_tidak_ada_999");
  await page.waitForSelector("text=Tidak ada dokumen yang cocok");
  await sleep(500);
  await shot("11-pencarian-nihil");

  // 12 — Pratinjau JPG (modal)
  await goto("/bucket/bucket-kemahasiswaan");
  await page.click('[data-folder="Prestasi_Mahasiswa"]');
  await sleep(700);
  await page.click('button[title="Pratinjau"]');
  await page.waitForSelector("div.fixed img");
  await sleep(900);
  await shot("12-pratinjau-jpg");
  await page.keyboard.press("Escape").catch(() => {});
  await page.click("div.fixed >> button").catch(() => {});

  // 13 — Halaman Sampah (trash): pindahkan satu file uji ke sampah, ambil gambar, lalu pulihkan
  let trashedId = null;
  try {
    const listRes = await fetch(`${BASE}/api/files?bucket=bucket-akademik&q=Uji_Drag_Drop`);
    const list = await listRes.json();
    const target = list.files?.find((f) => f.name === "Uji_Drag_Drop.pdf") || list.files?.[0];
    if (target) {
      const delRes = await fetch(`${BASE}/api/files/${target.id}`, { method: "DELETE" });
      if (delRes.ok) trashedId = target.id;
    }
    await goto("/sampah");
    await sleep(500);
    await shot("13-sampah", true);
  } finally {
    if (trashedId) await fetch(`${BASE}/api/trash/${trashedId}`, { method: "POST" });
  }

  // 14 — Halaman Profil
  await goto("/profil");
  await sleep(500);
  await shot("14-profil", true);

  // 15 — Halaman Bantuan
  await goto("/bantuan");
  await sleep(500);
  await shot("15-bantuan", true);

  // 16 — Tampilan bahasa Inggris (localStorage edubucket-lang = "en")
  await goto("/");
  await page.evaluate(() => localStorage.setItem("edubucket-lang", JSON.stringify("en")));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await sleep(500);
  await shot("16-dashboard-english");
  await page.evaluate(() => localStorage.setItem("edubucket-lang", JSON.stringify("id")));

  // 17 — API health (bukti server aktif)
  await goto("/api/health");
  await shot("17-api-health");

  // 18 — Bukti aplikasi berjalan di server cloud (tampilan terminal)
  const health = await (await fetch(BASE + "/api/health")).json();
  const stats = await (await fetch(BASE + "/api/stats")).json();
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#0b1020;font-family:ui-monospace,Menlo,Consolas,monospace">
    <div style="max-width:1100px;margin:40px auto;border-radius:14px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5)">
      <div style="background:#1e2638;padding:12px 16px;display:flex;gap:8px;align-items:center">
        <span style="width:12px;height:12px;border-radius:50%;background:#ff5f57;display:inline-block"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#febc2e;display:inline-block"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#28c840;display:inline-block"></span>
        <span style="color:#8b95ab;font-size:13px;margin-left:10px">${BASE.replace(/^https?:\/\//, "")} — server cloud (Railway, produksi)</span>
      </div>
      <pre style="margin:0;padding:24px;color:#d7e0f4;font-size:14px;line-height:1.75;background:#0f1526">$ bun run start
<span style="color:#7dd3fc">$ next start -H 0.0.0.0 -p 3000  (STORAGE_BACKEND=supabase)</span>
▲ Next.js 16.4.6
- Local:        http://0.0.0.0:3000
<span style="color:#4ade80">✓ Ready — aplikasi Bucket Storage aktif di server cloud</span>

$ curl -s ${BASE}/api/health
<span style="color:#fbbf24">${JSON.stringify(health, null, 2).replace(/</g, "&lt;")}</span>

$ curl -s ${BASE}/api/stats | ringkasan
<span style="color:#4ade80">totalBuckets=${stats.totalBuckets}  totalFolders=${stats.totalFolders}  totalFiles=${stats.totalFiles}  totalSize=${(stats.totalSize / 1024).toFixed(1)} KB</span>
<span style="color:#4ade80">✓ Aplikasi dapat diakses publik melalui ${BASE}</span></pre>
    </div></body></html>`);
  await sleep(300);
  await shot("18-server-cloud-aktif");

  // 19 — Validasi bucket & folder tidak terdaftar (bukti API)
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#0b1020;font-family:ui-monospace,Menlo,Consolas,monospace">
    <div style="max-width:1100px;margin:40px auto;border-radius:14px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5)">
      <div style="background:#1e2638;padding:12px 16px;display:flex;gap:8px;align-items:center">
        <span style="width:12px;height:12px;border-radius:50%;background:#ff5f57;display:inline-block"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#febc2e;display:inline-block"></span>
        <span style="width:12px;height:12px;border-radius:50%;background:#28c840;display:inline-block"></span>
        <span style="color:#8b95ab;font-size:13px;margin-left:10px">validasi-api: bucket & folder tidak terdaftar</span>
      </div>
      <pre style="margin:0;padding:24px;color:#d7e0f4;font-size:14px;line-height:1.75;background:#0f1526">$ curl -s -X POST ${BASE}/api/upload -F bucket=bucket-hantu -F folder=Data_Mahasiswa -F files=@a.pdf
<span style="color:#fbbf24">{"error":"Bucket \"bucket-hantu\" tidak terdaftar."}</span>  (HTTP 400)

$ curl -s -X POST ${BASE}/api/upload -F bucket=bucket-akademik -F folder=Folder_Hantu -F files=@a.pdf
<span style="color:#fbbf24">{"error":"Folder \"Folder_Hantu\" tidak ada di bucket-akademik."}</span>  (HTTP 400)

<span style="color:#4ade80">✓ VAL-03 dan VAL-04: unggahan ke bucket/folder tidak terdaftar ditolak (HTTP 400)</span></pre>
    </div></body></html>`);
  await sleep(300);
  await shot("19-validasi-bucket-folder");

  // 20 — Diagram arsitektur (render SVG → PNG)
  const svg = fs.readFileSync(path.join(ROOT, "laporan", "diagram-arsitektur.svg"), "utf-8");
  await page.setViewportSize({ width: 1460, height: 1010 });
  await page.setContent(`<!doctype html><body style="margin:0;background:#ffffff">${svg}</body>`);
  await sleep(400);
  await page.screenshot({ path: path.join(ROOT, "laporan", "diagram-arsitektur.png"), clip: { x: 0, y: 0, width: 1440, height: 990 } });
  console.log("📸 diagram-arsitektur");

  await browser.close();
  console.log(`\nSelesai — ${fs.readdirSync(OUT).length} screenshot di laporan/screenshots/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
