import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

type Test = {
  id: string;
  kategori: string;
  skenario: string;
  ekspektasi: string;
  hasil: string;
  status: string;
};
type Report = { ranAt: string; baseUrl: string; tests: Test[] };

function loadReport(): Report | null {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "scripts", "test-results.json"), "utf-8")
    ) as Report;
  } catch {
    return null;
  }
}

function csvCell(v: string): string {
  return `"${String(v).replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format") || "csv";
  const report = loadReport();
  if (!report) return Response.json({ error: "Belum ada hasil pengujian." }, { status: 404 });

  if (format === "json") {
    return new Response(JSON.stringify(report, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="edubucket-test-results.json"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const header = ["ID", "Kategori", "Skenario", "Ekspektasi", "Hasil Aktual", "Status"];
  const lines = [header.map(csvCell).join(",")];
  for (const t of report.tests) {
    lines.push(
      [t.id, t.kategori, t.skenario, t.ekspektasi, t.hasil, t.status].map(csvCell).join(",")
    );
  }
  return new Response("\ufeff" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="edubucket-test-results.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
