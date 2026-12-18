import { getFile } from "@/lib/db";
import { deleteFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const meta = getFile(id);
  if (!meta) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
  return Response.json({ file: meta });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const actor =
    new URL(req.url).searchParams.get("actor") || req.headers.get("x-uploader") || "Anonim";
  const meta = await deleteFile(id, actor);
  if (!meta) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
  return Response.json({ ok: true, deleted: meta, undoable: true });
}
