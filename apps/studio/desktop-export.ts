/**
 * Vite dev-server plugin: a local "build service" for desktop apps.
 *
 *   POST /api/export/desktop             body = design JSON → builds the app, returns { ok, file }
 *   GET  /api/export/desktop/file?name=… → downloads the finished .dmg
 *
 * It only runs while developing on your own machine (`apply: "serve"`).
 * Later, the same endpoints can move to a cloud build server without touching the editor.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const exportScript = path.join(repoRoot, "apps", "desktop", "scripts", "export.mjs");
const exportsDir = path.join(repoRoot, "exports", "desktop");
const MAX_BODY = 20 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) reject(new Error("Design is too large"));
      else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** Runs export.mjs and returns the parsed BSTUDIO_RESULT line. */
function runExport(designFile: string): Promise<{ ok: boolean; file?: string; error?: string; seconds?: number }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [exportScript, designFile], { cwd: repoRoot, stdio: ["ignore", "pipe", "inherit"] });
    let result: { ok: boolean; file?: string; error?: string } | null = null;
    let buffer = "";
    child.stdout.on("data", (chunk: Buffer) => {
      process.stdout.write(chunk); // show build progress in the dev server terminal
      buffer += chunk.toString();
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("BSTUDIO_RESULT ")) result = JSON.parse(line.slice("BSTUDIO_RESULT ".length));
      }
    });
    child.on("error", (error) => resolve({ ok: false, error: error.message }));
    child.on("exit", (code) => resolve(result ?? { ok: false, error: `Build exited with code ${code}` }));
  });
}

export function desktopExport(): Plugin {
  let building = false;

  return {
    name: "bstudio-desktop-export",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/export/desktop", async (req, res) => {
        // Only the studio page itself may use this (blocks other websites from triggering builds)
        const origin = req.headers.origin;
        if (req.headers["x-bstudio"] !== "1" || (origin && new URL(origin).host !== req.headers.host)) {
          return sendJson(res, 403, { ok: false, error: "Forbidden" });
        }

        const url = new URL(req.url ?? "/", "http://localhost");

        // ---- Download a finished .dmg ----
        if (req.method === "GET" && url.pathname === "/file") {
          const name = url.searchParams.get("name") ?? "";
          if (!/^[a-z0-9-]+\.dmg$/.test(name)) return sendJson(res, 400, { ok: false, error: "Bad file name" });
          const file = path.join(exportsDir, name);
          if (!fs.existsSync(file)) return sendJson(res, 404, { ok: false, error: "Not found" });
          res.setHeader("Content-Type", "application/x-apple-diskimage");
          res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
          res.setHeader("Content-Length", fs.statSync(file).size);
          fs.createReadStream(file).pipe(res);
          return;
        }

        // ---- Build an app ----
        if (req.method === "POST" && url.pathname === "/") {
          if (building) return sendJson(res, 409, { ok: false, error: "An app is already being built. Please wait." });
          building = true;
          const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bstudio-export-"));
          try {
            const body = await readBody(req);
            JSON.parse(body); // must at least be JSON; export.mjs checks the rest
            const designFile = path.join(tmp, "design.json");
            fs.writeFileSync(designFile, body);
            const result = await runExport(designFile);
            return sendJson(res, result.ok ? 200 : 500, result);
          } catch (error) {
            return sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) });
          } finally {
            building = false;
            fs.rmSync(tmp, { recursive: true, force: true });
          }
        }

        sendJson(res, 404, { ok: false, error: "Not found" });
      });
    },
  };
}
