import { getFile } from "@/lib/db";
import { readFile } from "@/lib/storage";
import mammoth from "mammoth";
import * as XLSX from "xlsx";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Buang bagian HTML yang berbahaya sebelum dikirim ke browser. */
function sanitizeHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const meta = getFile(id);
  if (!meta) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });

  try {
    const data = await readFile(meta);

    if (meta.ext === "docx") {
      const result = await mammoth.convertToHtml(
        { buffer: data },
        {
          convertImage: mammoth.images.imgElement(async (image) => {
            const base64 = await image.read("base64");
            return { src: `data:${image.contentType};base64,${base64}` };
          }),
        }
      );
      return Response.json({ type: "docx", html: sanitizeHtml(result.value) });
    }

    if (meta.ext === "xlsx") {
      const MAX_ROWS = 1000;
      const MAX_COLS = 60;
      const wb = XLSX.read(data, { type: "buffer" });
      const sheets = wb.SheetNames.map((name) => {
        const ws = wb.Sheets[name];
        const all = XLSX.utils.sheet_to_json(ws, {
          header: 1,
          defval: "",
          raw: false,
          blankrows: false,
        }) as unknown[][];
        const rows = all.slice(0, MAX_ROWS).map((r) =>
          (Array.isArray(r) ? r : []).slice(0, MAX_COLS).map((c) => (c == null ? "" : String(c)))
        );
        return { name, rows, truncated: all.length > MAX_ROWS };
      });
      return Response.json({ type: "xlsx", sheets });
    }

    return Response.json({ error: "Pratinjau langsung hanya untuk DOCX dan XLSX." }, { status: 400 });
  } catch (e) {
    return Response.json({ error: `Gagal membaca file: ${(e as Error).message}` }, { status: 500 });
  }
}
