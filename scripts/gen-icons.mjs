import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#34d399"/>
      <stop offset="100%" stop-color="#0d9488"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect x="44" y="44" width="424" height="424" rx="84" fill="none" stroke="url(#accent)" stroke-width="14" opacity="0.35"/>
  <!-- Stylized Chess Knight -->
  <path d="M168 388h176c11 0 20 9 20 20v12H148v-12c0-11 9-20 20-20zm18-32c8-56 36-92 68-114-20-6-40-2-58 10l-16-24c22-24 44-42 62-56-8-14-6-32 4-46 12-16 32-24 52-20 12 2 22-8 26-20 14 14 20 34 16 54 24 22 38 56 38 98 0 46-18 90-36 118H186z" fill="url(#accent)"/>
  <circle cx="290" cy="174" r="10" fill="#020617"/>
</svg>
`;

const buf = Buffer.from(svg);
await sharp(buf).resize(512, 512).png().toFile(path.join(outDir, "icon-512.png"));
await sharp(buf).resize(192, 192).png().toFile(path.join(outDir, "icon-192.png"));
await sharp(buf).resize(180, 180).png().toFile(path.join(outDir, "apple-touch-icon.png"));
console.log("[gen-icons] generated 180, 192, 512 icons");
