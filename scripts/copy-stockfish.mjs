// Copies the single-threaded Stockfish WASM build into /public/stockfish so it can run as a Web Worker
// (single-threaded build => no SharedArrayBuffer / COOP/COEP headers required).
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const srcDir = path.join(root, "node_modules", "stockfish", "bin");
const outDir = path.join(root, "public", "stockfish");

try {
  if (!fs.existsSync(srcDir)) {
    console.warn("[copy-stockfish] stockfish package not found, skipping");
    process.exit(0);
  }
  const files = fs.readdirSync(srcDir);
  // Prefer the lite single-threaded build (small, ~7MB NNUE), fall back to any single-threaded build.
  const pick =
    files.find((f) => /lite-single.*\.js$/.test(f)) ||
    files.find((f) => /single.*\.js$/.test(f)) ||
    files.find((f) => /asm.*\.js$/.test(f));
  if (!pick) {
    console.warn("[copy-stockfish] no single-threaded build found in", files);
    process.exit(0);
  }
  const base = pick.replace(/\.js$/, "");
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of files) {
    if (f === pick || f.startsWith(base + ".") || f.startsWith(base + "-part")) {
      const target = f.replace(base, "stockfish");
      fs.copyFileSync(path.join(srcDir, f), path.join(outDir, target));
      console.log(`[copy-stockfish] ${f} -> public/stockfish/${target}`);
    }
  }
} catch (e) {
  console.warn("[copy-stockfish] failed:", e);
}
