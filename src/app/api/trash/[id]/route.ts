import { restoreTrash, removeTrashPermanently } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const actor = req.headers.get("x-uploader") || "Anonim";
  const restored = await restoreTrash(id, actor);
  if (!restored) return Response.json({ error: "File tidak ada di tempat sampah." }, { status: 404 });
  return Response.json({ ok: true, restored });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const actor = req.headers.get("x-uploader") || "Anonim";
  const purged = await removeTrashPermanently(id, actor);
  if (!purged) return Response.json({ error: "File tidak ada di tempat sampah." }, { status: 404 });
  return Response.json({ ok: true, purged });
}
