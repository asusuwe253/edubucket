import { BUCKETS } from "@/lib/buckets";
import { stats, searchFiles } from "@/lib/storage";
import { listActivity } from "@/lib/db";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default function Dashboard() {
  const s = stats();
  const files = searchFiles({ sort: "newest" });
  const activity = listActivity(100);
  return <DashboardClient initialStats={s} initialFiles={files} initialActivity={activity} buckets={BUCKETS.map((b) => ({ slug: b.slug, name: b.name, icon: b.icon }))} />;
}
