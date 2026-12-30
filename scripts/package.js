#!/usr/bin/env node

import { createWriteStream } from "fs";
import { readdir, stat, readFile } from "fs/promises";
import { join, relative, dirname, extname } from "path";
import { fileURLToPath } from "url";
import archiver from "archiver";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, "..");
const distDir = join(rootDir, "dist");

const EXCLUDED_NAMES = new Set(["node_modules", ".DS_Store"]);
const EXCLUDED_EXTS = new Set([".gz", ".br"]);

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function createZip(sourceDir, outputPath) {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outputPath);
    const archive = archiver("zip", { zlib: { level: 9 } });

    output.on("close", async () => {
      try {
        const fileStat = await stat(outputPath);
        const sizeInMB = (fileStat.size / 1024 / 1024).toFixed(2);
        console.log(`Created: ${outputPath} (${sizeInMB} MB)`);
      } catch {
        console.log(`Created: ${outputPath}`);
      }
      resolve();
    });

    archive.on("error", reject);
    archive.pipe(output);

    async function addFiles(dir, baseDir = dir) {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (EXCLUDED_NAMES.has(entry.name)) continue;
        const fullPath = join(dir, entry.name);
        const relativePath = relative(baseDir, fullPath);
        if (entry.isDirectory()) {
          await addFiles(fullPath, baseDir);
        } else if (!EXCLUDED_EXTS.has(extname(entry.name))) {
          archive.file(fullPath, { name: relativePath });
        }
      }
    }

    addFiles(sourceDir)
      .then(() => archive.finalize())
      .catch(reject);
  });
}

async function packageExtensions() {
  const pkg = JSON.parse(await readFile(join(rootDir, "package.json"), "utf-8"));
  const prefix = pkg.name || "mystart-newtab";
  const version = pkg.version;

  const chromeDir = join(distDir, "chrome");
  const firefoxDir = join(distDir, "firefox");

  let packagedAny = false;

  if (await exists(chromeDir)) {
    await createZip(chromeDir, join(distDir, `${prefix}-chrome-v${version}.zip`));
    await createZip(chromeDir, join(distDir, `${prefix}-edge-v${version}.zip`));
    packagedAny = true;
  } else {
    console.warn("Skipping Chrome/Edge: dist/chrome not found. Run `pnpm build` first.");
  }

  if (await exists(firefoxDir)) {
    await createZip(firefoxDir, join(distDir, `${prefix}-firefox-v${version}.zip`));
    packagedAny = true;
  } else {
    console.warn("Skipping Firefox: dist/firefox not found. Run `pnpm build:firefox` first.");
  }

  if (!packagedAny) {
    process.exit(1);
  }
}

packageExtensions().catch(err => {
  console.error("Packaging failed:", err);
  process.exit(1);
});
