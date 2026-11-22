// Converts the stage backgrounds in Resources/Backgrounds into web-friendly
// WebP files (full size + a small thumbnail) under public/backgrounds/.
// The artwork itself is not altered – only re-encoded for faster loading.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'Resources', 'Backgrounds');
const outDir = path.join(root, 'public', 'backgrounds');
fs.mkdirSync(outDir, { recursive: true });

for (const file of fs.readdirSync(srcDir)) {
  if (!/\.(png|jpe?g|webp)$/i.test(file)) continue;
  const name = path.parse(file).name;
  const src = path.join(srcDir, file);
  const full = path.join(outDir, `${name}.webp`);
  const thumb = path.join(outDir, `${name}-thumb.webp`);
  const srcTime = fs.statSync(src).mtimeMs;
  if (fs.existsSync(full) && fs.existsSync(thumb) && fs.statSync(full).mtimeMs >= srcTime) continue;
  await sharp(src).webp({ quality: 90 }).toFile(full);
  await sharp(src).resize({ width: 560 }).webp({ quality: 82 }).toFile(thumb);
  console.log(`  ${file} -> backgrounds/${name}.webp`);
}
console.log('Backgrounds ready.');
