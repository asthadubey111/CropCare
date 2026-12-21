import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const desktopDir = path.dirname(fileURLToPath(import.meta.url));

// Everything the embedded API needs is bundled into main.cjs. Electron and the
// optional Google Cloud SDKs stay external: Electron is provided by the runtime,
// and the SDKs are only `require`d lazily when GCS/Firestore configs are used.
const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: false,
  logLevel: 'info',
  external: ['electron', '@google-cloud/firestore', '@google-cloud/storage'],
  logOverride: {
    'empty-import-meta': 'silent',
  },
};

await build({
  ...shared,
  entryPoints: [path.join(desktopDir, 'src/main.ts')],
  outfile: path.join(desktopDir, 'dist/main.cjs'),
});

await build({
  ...shared,
  entryPoints: [path.join(desktopDir, 'src/preload.ts')],
  outfile: path.join(desktopDir, 'dist/preload.cjs'),
});
