// Utilitas format (aman dipakai di client maupun server)

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(val >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(iso: string, lang: string = "id"): string {
  const d = new Date(iso);
  const locale = lang === "en" ? "en-US" : "id-ID";
  return d.toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }) + " " + d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

export function relativeTime(iso: string, lang: string = "id"): string {
  const diff = Date.now() - new Date(iso).getTime();
  const sec = Math.round(diff / 1000);
  if (lang === "en") {
    if (sec < 60) return "just now";
    const min = Math.round(sec / 60);
    if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
    const hour = Math.round(min / 60);
    if (hour < 24) return `${hour} hour${hour === 1 ? "" : "s"} ago`;
    const day = Math.round(hour / 24);
    if (day < 30) return `${day} day${day === 1 ? "" : "s"} ago`;
    const month = Math.round(day / 30);
    if (month < 12) return `${month} month${month === 1 ? "" : "s"} ago`;
    const year = Math.round(month / 12);
    return `${year} year${year === 1 ? "" : "s"} ago`;
  }
  if (sec < 60) return "baru saja";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} menit lalu`;
  const hour = Math.round(min / 60);
  if (hour < 24) return `${hour} jam lalu`;
  const day = Math.round(hour / 24);
  if (day < 30) return `${day} hari lalu`;
  const month = Math.round(day / 30);
  if (month < 12) return `${month} bulan lalu`;
  return `${Math.round(month / 12)} tahun lalu`;
}

export const EXT_LABEL: Record<string, string> = {
  pdf: "PDF",
  docx: "DOCX",
  xlsx: "XLSX",
  jpg: "JPG",
  jpeg: "JPG",
};

export const EXT_BADGE: Record<string, string> = {
  pdf: "bg-red-100 text-red-700",
  docx: "bg-blue-100 text-blue-700",
  xlsx: "bg-green-100 text-green-700",
  jpg: "bg-purple-100 text-purple-700",
  jpeg: "bg-purple-100 text-purple-700",
};

export function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
}

export function highlightParts(name: string, query: string): { text: string; hit: boolean }[] {
  if (!query.trim()) return [{ text: name, hit: false }];
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const lower = name.toLowerCase();
  const marks = new Array(name.length).fill(false);
  for (const t of tokens) {
    let idx = lower.indexOf(t);
    while (idx !== -1) {
      for (let i = idx; i < idx + t.length; i++) marks[i] = true;
      idx = lower.indexOf(t, idx + t.length);
    }
  }
  const parts: { text: string; hit: boolean }[] = [];
  let cur = "";
  let curHit = marks[0] ?? false;
  for (let i = 0; i < name.length; i++) {
    if (marks[i] === curHit) cur += name[i];
    else {
      parts.push({ text: cur, hit: curHit });
      cur = name[i];
      curHit = marks[i];
    }
  }
  if (cur) parts.push({ text: cur, hit: curHit });
  return parts;
}
