import { getFile } from "@/lib/db";
import { readFile, recordDownload } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const meta = getFile(id);
  if (!meta) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });

  const url = new URL(req.url);
  const inline = url.searchParams.get("inline") === "1";
  const actor = url.searchParams.get("actor") || req.headers.get("x-uploader") || "Anonim";
  const data = await readFile(meta);
  const disposition = `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(meta.name)}`;

  if (!inline) recordDownload(meta, actor);

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": meta.mime,
      "Content-Disposition": disposition,
      "Content-Length": String(meta.size),
      "X-Checksum-Sha256": meta.checksum,
      "Cache-Control": "no-store",
    },
  });
}
