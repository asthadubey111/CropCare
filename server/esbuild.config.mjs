import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));

// Bundle the workspace `@cropcare/shared` sources, but keep real npm packages
// external so native/grpc dependencies (Firestore, Storage) are loaded normally.
const external = Object.keys(pkg.dependencies ?? {}).filter((name) => name !== '@cropcare/shared');

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: 'dist/index.js',
  sourcemap: true,
  external,
  logLevel: 'info',
  banner: {
    js: "import { createRequire as __ccCreateRequire } from 'node:module'; const require = __ccCreateRequire(import.meta.url);",
  },
});
