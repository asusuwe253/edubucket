import { stats } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(stats());
}
