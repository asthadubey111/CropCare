// Generates the desktop icon files and Android/Capacitor source assets from the
// SVG masters in resources/. Run with: npm run assets:generate
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pngToIco from 'png-to-ico';
import sharp from 'sharp';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function write(relativePath, data) {
  const target = path.join(rootDir, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
  console.log(`generated ${relativePath} (${Math.round(data.length / 1024)} KB)`);
}

async function renderPng(svgName, size) {
  const svg = await readFile(path.join(rootDir, 'resources', svgName));
  return sharp(svg).resize(size, size, { fit: 'fill' }).png().toBuffer();
}

// Desktop (Electron window icon + Windows installer/uninstaller icon).
await write('desktop/build/icon.png', await renderPng('icon.svg', 512));
const icoSources = await Promise.all(
  [16, 24, 32, 48, 64, 128, 256].map((size) => renderPng('icon.svg', size)),
);
const ico = await pngToIco(icoSources);
await write('desktop/build/icon.ico', ico);

// Capacitor (@capacitor/assets) Android source assets. For the adaptive icon,
// keep the foreground inside the 66% safe zone and let the launcher mask it.
const icon = await renderPng('icon.svg', 1024);
const iconForeground = await renderPng('icon-foreground.svg', 1024);
const iconBackground = await renderPng('icon-background.svg', 1024);
const splash = await renderPng('splash.svg', 2732);
await write('assets/icon-only.png', icon);
await write('assets/icon-foreground.png', iconForeground);
await write('assets/icon-background.png', iconBackground);
await write('assets/splash.png', splash);
await write('assets/splash-dark.png', splash);
