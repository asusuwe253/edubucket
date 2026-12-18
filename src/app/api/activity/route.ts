import { listActivity } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const limit = Number(sp.get("limit")) || 20;
  const type = sp.get("type") || undefined;
  const actor = sp.get("actor") || undefined;
  return Response.json({ activity: listActivity(limit, type, actor) });
}
