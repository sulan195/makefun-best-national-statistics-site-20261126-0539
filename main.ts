// NusaData hand-in program (Node 22, standard library only).
// Copies app/ and screenshots/ beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library. The program runs
// twice in the grader and both runs must write the same bytes, so the copy is
// deterministic: entries sorted by name, no timestamps, no randomness.
// buildDossier returns the dossier as canonical JSON bytes (Uint8Array) —
// write those bytes verbatim, exactly as the kit's starter does.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyDirDeterministic(srcDir: string, destDir: string): void {
  fs.mkdirSync(destDir, { recursive: true });
  if (!fs.existsSync(srcDir)) return;
  const entries = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirDeterministic(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.writeFileSync(destPath, fs.readFileSync(srcPath));
    }
  }
}

function run(): void {
  fs.mkdirSync(outDir, { recursive: true });
  copyDirDeterministic(path.join(rootDir, "app"), path.join(outDir, "app"));
  copyDirDeterministic(path.join(rootDir, "screenshots"), path.join(outDir, "screenshots"));

  // The scorer's own caps: only text_max_bytes shapes the bytes; the others
  // refuse an entry the scorer would refuse (more than 4 screenshots or one
  // over 256 KiB; more than 993 files and directories in app/ or 16 MiB).
  const dossier: Uint8Array = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  });
  fs.writeFileSync(path.join(outDir, "dossier.json"), dossier);
}

run();
