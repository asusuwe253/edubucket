import { listDownloadLogs } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const limit = Number(sp.get("limit")) || 50;
  const actor = sp.get("actor") || undefined;
  let logs = listDownloadLogs(limit);
  if (actor) logs = logs.filter((l) => l.actor === actor);
  return Response.json({ total: logs.length, downloads: logs });
}
