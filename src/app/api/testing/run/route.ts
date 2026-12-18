import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST() {
  try {
    const root = process.cwd();
    const script = path.join(root, "scripts", "test-api.mjs");
    if (!fs.existsSync(script)) {
      return Response.json({ error: "Skrip scripts/test-api.mjs tidak ditemukan." }, { status: 404 });
    }
    const bunBin = process.env.BUN_BIN || "bun";
    const result = await new Promise<{ code: number | null; output: string }>((resolve) => {
      const child = spawn(bunBin, [script], {
        cwd: root,
        env: { ...process.env, BASE_URL: process.env.BASE_URL || "http://127.0.0.1:3000" },
      });
      let output = "";
      child.stdout.on("data", (d) => (output += d.toString()));
      child.stderr.on("data", (d) => (output += d.toString()));
      child.on("error", (e) => resolve({ code: 1, output: `Gagal menjalankan: ${e.message}` }));
      child.on("close", (code) => resolve({ code, output }));
    });

    let report = null;
    try {
      report = JSON.parse(
        fs.readFileSync(path.join(root, "scripts", "test-results.json"), "utf-8")
      );
    } catch {
      report = null;
    }
    return Response.json({ ok: result.code === 0, exitCode: result.code, output: result.output, report });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
