// Starts the CropCare API + built web client on this computer for phones on
// the same Wi-Fi network. It uses the persistent file backend under .data/lan
// and the default CORS allow-list, which includes the Android app origin
// (https://localhost). Run with: npm run serve:lan
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const serverEntry = path.join(rootDir, 'server', 'dist', 'index.js');
const clientIndex = path.join(rootDir, 'client', 'dist', 'index.html');

if (!existsSync(serverEntry) || !existsSync(clientIndex)) {
  console.log('[serve:lan] Building the server and web client first...');
  const npm = isWindows ? 'npm.cmd' : 'npm';
  const build = spawnSync(npm, ['run', 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWindows,
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const port = Number(process.env.CROPCARE_LAN_PORT ?? 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('[serve:lan] CROPCARE_LAN_PORT must be an integer between 1 and 65535.');
  process.exit(1);
}

const dataDir = path.join(rootDir, '.data', 'lan');
mkdirSync(dataDir, { recursive: true });

// Keep one signing secret between restarts so sessions survive a server restart.
const secretFile = path.join(dataDir, 'jwt-secret');
let jwtSecret = '';
try {
  jwtSecret = readFileSync(secretFile, 'utf8').trim();
} catch {
  // Created below.
}
if (jwtSecret.length < 32) {
  jwtSecret = randomBytes(48).toString('base64url');
  writeFileSync(secretFile, jwtSecret, { encoding: 'utf8', mode: 0o600 });
}

const lanAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
  .map((entry) => entry.address);

const seedDemo = process.env.SEED_DEMO ?? 'true';
const env = {
  ...process.env,
  NODE_ENV: 'development',
  HOST: '',
  PORT: String(port),
  DATA_BACKEND: 'file',
  STORAGE_BACKEND: 'local',
  LOCAL_DATA_FILE: path.join(dataDir, 'cropcare-data.json'),
  LOCAL_UPLOAD_DIR: path.join(dataDir, 'uploads'),
  JWT_SECRET: jwtSecret,
  SEED_DEMO: seedDemo,
  CORS_ORIGINS:
    process.env.CORS_ORIGINS ??
    [
      'http://localhost:5173',
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
      'https://localhost',
      'http://localhost',
      'capacitor://localhost',
    ].join(','),
};

console.log('');
console.log('CropCare Insight - server for this computer and your phone');
console.log('-----------------------------------------------------------');
console.log(`This computer:  http://localhost:${port}`);
if (lanAddresses.length > 0) {
  for (const address of lanAddresses) {
    console.log(`Phone address:  http://${address}:${port}    <-- enter this in the Android app`);
  }
} else {
  console.log('No LAN address detected. Connect this computer to Wi-Fi/Ethernet first.');
}
console.log('');
console.log(`Data file:      ${path.join('.data', 'lan', 'cropcare-data.json')}`);
if (seedDemo === 'true') {
  console.log('Demo login:     demo@cropcare.local / demo12345');
}
console.log('Keep this window open while using the app. The phone and this computer must');
console.log('be on the same network. On first start, allow Node.js through the firewall');
console.log('for Private networks (or allow TCP port ' + port + ' on the Private profile).');
console.log('');

const child = spawn(process.execPath, [serverEntry], {
  cwd: rootDir,
  env,
  stdio: 'inherit',
});

const stop = (signal) => {
  if (!child.killed) child.kill(signal);
};
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));
child.on('error', (error) => {
  console.error(`[serve:lan] Could not start the server: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
