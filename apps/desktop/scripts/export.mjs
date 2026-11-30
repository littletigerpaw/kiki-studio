#!/usr/bin/env node
/**
 * Builds a native desktop app from a BStudio design file.
 *
 *   pnpm --filter @bstudio/desktop export path/to/design.json
 *
 * Steps: read design → name the app after the project → `tauri build` →
 * package the .app into a drag-to-install .dmg in /exports/desktop/.
 * The last line printed is `BSTUDIO_RESULT {json}` so other tools can read the result.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const desktopDir = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(desktopDir, "../..");
const outDir = path.join(repoRoot, "exports", "desktop");

function fail(message) {
  console.error(`✖ ${message}`);
  console.log(`BSTUDIO_RESULT ${JSON.stringify({ ok: false, error: message })}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "inherit", "inherit"], ...options });
    child.on("error", reject);
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited with code ${code}`))));
  });
}

// ---------- 1. Read and sanity-check the design ----------
const input = process.argv[2];
if (!input) fail("Usage: export.mjs <design.json>");

let doc;
try {
  doc = JSON.parse(fs.readFileSync(input, "utf8"));
} catch (error) {
  fail(`Could not read design file: ${error.message}`);
}
if (doc?.version !== 1 || !Array.isArray(doc.pages) || doc.pages.length === 0 || typeof doc.nodes !== "object") {
  fail("That file is not a BStudio design.");
}
// (The app itself fully validates the design with the schema when it starts.)

// ---------- 2. Name the app ----------
const productName =
  String(doc.name ?? "")
    .replace(/[^\p{L}\p{N} _.'&-]/gu, "") // only characters that are safe in a file/app name
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || "My App";
const slug = productName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "app";
const idPart = slug.replace(/-/g, "");
const identifier = `com.bstudio.${/^[a-z]/.test(idPart) ? idPart : `app${idPart}`}`;

fs.mkdirSync(outDir, { recursive: true });
const designFile = path.join(outDir, `${slug}.design.json`);
fs.writeFileSync(designFile, JSON.stringify(doc));

// Overrides merged into src-tauri/tauri.conf.json for this one build
const config = {
  productName,
  identifier,
  app: {
    windows: [
      {
        label: "main",
        title: String(doc.name ?? productName).slice(0, 100),
        width: 1200,
        height: 800,
        minWidth: 360,
        minHeight: 480,
        resizable: true,
      },
    ],
  },
};

// ---------- 3. Build ----------
const started = Date.now();
console.log(`▶ Building "${productName}" (${identifier})…`);
const env = {
  ...process.env,
  BSTUDIO_DESIGN: designFile,
  PATH: `${path.join(os.homedir(), ".cargo", "bin")}${path.delimiter}${process.env.PATH ?? ""}`,
  CI: "true", // no interactive prompts
};
try {
  await run("pnpm", ["tauri", "build", "--bundles", "app", "--config", JSON.stringify(config)], { cwd: desktopDir, env });
} catch (error) {
  fail(`App build failed: ${error.message}`);
}

const appPath = path.join(desktopDir, "src-tauri", "target", "release", "bundle", "macos", `${productName}.app`);
if (!fs.existsSync(appPath)) fail(`Build finished but ${appPath} was not found.`);

// ---------- 4. Package a .dmg (app + shortcut to Applications) ----------
const staging = fs.mkdtempSync(path.join(os.tmpdir(), "bstudio-dmg-"));
const dmgPath = path.join(outDir, `${slug}.dmg`);
try {
  await run("ditto", [appPath, path.join(staging, `${productName}.app`)]);
  fs.symlinkSync("/Applications", path.join(staging, "Applications"));
  await run("hdiutil", ["create", "-volname", productName, "-srcfolder", staging, "-ov", "-format", "UDZO", "-quiet", dmgPath]);
} catch (error) {
  fail(`Packaging the .dmg failed: ${error.message}`);
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}

const seconds = Math.round((Date.now() - started) / 1000);
const sizeMb = (fs.statSync(dmgPath).size / 1024 / 1024).toFixed(1);
console.log(`✔ ${productName} built in ${seconds}s → ${dmgPath} (${sizeMb} MB)`);
console.log(`BSTUDIO_RESULT ${JSON.stringify({ ok: true, productName, app: appPath, dmg: dmgPath, file: path.basename(dmgPath), seconds })}`);
