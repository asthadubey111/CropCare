// Assembles the setup/ folder: copies the built Windows installer and verifies
// the Android APK, then writes SHA256SUMS.txt for both binaries.
// Run after `npm run build:desktop` and `npm run build:android`.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version;
const setupDir = path.join(rootDir, 'setup');
mkdirSync(setupDir, { recursive: true });

const desktopName = `CropCare-Insight-Setup-${version}-x64.exe`;
const androidName = `CropCare-Insight-${version}-android.apk`;
const artifacts = [
  {
    name: desktopName,
    source: path.join(rootDir, 'desktop', 'release', desktopName),
    copy: true,
  },
  {
    name: androidName,
    source: path.join(setupDir, androidName),
    copy: false,
  },
];

const missing = artifacts.filter((artifact) => !existsSync(artifact.source));
if (missing.length > 0) {
  console.error(
    `[assemble-setup] Missing build artifacts:\n${missing
      .map((artifact) => `  - ${path.relative(rootDir, artifact.source)}`)
      .join('\n')}`,
  );
  console.error('[assemble-setup] Run "npm run build:desktop" and "npm run build:android" first.');
  process.exit(1);
}

const checksumLines = [];
for (const artifact of artifacts) {
  const target = path.join(setupDir, artifact.name);
  if (artifact.copy) copyFileSync(artifact.source, target);
  const data = readFileSync(target);
  const sha256 = createHash('sha256').update(data).digest('hex');
  checksumLines.push(`${sha256}  ${artifact.name}`);
  console.log(
    `[assemble-setup] ${artifact.name} (${(data.length / (1024 * 1024)).toFixed(2)} MB) sha256 ${sha256}`,
  );
}

writeFileSync(path.join(setupDir, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8');
console.log('[assemble-setup] Wrote setup/SHA256SUMS.txt');
console.log(`[assemble-setup] Desktop installer: ${statSync(path.join(setupDir, desktopName)).size} bytes`);
