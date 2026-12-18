import { listTrash, TRASH_RETENTION_DAYS } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = listTrash();
  return Response.json({
    total: items.length,
    retentionDays: TRASH_RETENTION_DAYS,
    items,
  });
}
