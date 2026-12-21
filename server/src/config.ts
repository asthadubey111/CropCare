import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

// Load `.env` from the server workspace first, then the repository root, so the
// same file works whether the API is started from `server/` or the repo root.
loadEnv({
  path: [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '../.env')],
});

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
].join(',');

const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const RawConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Port 0 asks the OS for a free ephemeral port (useful for the desktop app).
  PORT: z.coerce.number().int().min(0).max(65535).default(8080),
  // Interface to bind. Empty/omitted listens on all interfaces (needed for LAN
  // use and Cloud Run); the desktop app binds 127.0.0.1 to stay device-local.
  HOST: optionalString,
  DATA_BACKEND: z.enum(['memory', 'file', 'firestore']).default('memory'),
  STORAGE_BACKEND: z.enum(['local', 'gcs']).default('local'),
  JWT_SECRET: optionalString,
  JWT_TTL_HOURS: z.coerce.number().positive().max(24 * 30).default(12),
  CORS_ORIGINS: z.string().default(DEFAULT_CORS_ORIGINS),
  LOCAL_DATA_FILE: z.string().default('.data/cropcare-data.json'),
  LOCAL_UPLOAD_DIR: z.string().default('.data/uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(20).default(5),
  CLIENT_DIST: optionalString,
  GCP_PROJECT_ID: optionalString,
  FIRESTORE_DATABASE_ID: optionalString,
  STORAGE_BUCKET: optionalString,
  SEED_DEMO: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  DEMO_EMAIL: z.string().default('demo@cropcare.local'),
  DEMO_PASSWORD: z.string().default('demo12345'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type DataBackend = 'memory' | 'file' | 'firestore';

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  isProduction: boolean;
  port: number;
  /** Bind address; omitted listens on every interface. */
  host?: string;
  dataBackend: DataBackend;
  storageBackend: 'local' | 'gcs';
  jwtSecret: string;
  jwtTtlHours: number;
  corsOrigins: string[];
  /** JSON snapshot used by the `file` data backend. */
  dataFile: string;
  uploadDir: string;
  maxUploadBytes: number;
  clientDist: string;
  serveClient: boolean;
  gcpProjectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  seedDemo: boolean;
  demoEmail: string;
  demoPassword: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

function resolveDefaultClientDist(): string {
  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    return path.resolve(moduleDir, '../../client/dist');
  } catch {
    // Bundled as CommonJS (desktop main): `import.meta.url` is unavailable.
    // Callers embedding the server pass an explicit `clientDist`.
    return path.resolve(process.cwd(), 'client/dist');
  }
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const parsed = RawConfigSchema.parse(process.env);

  const nodeEnv = overrides.nodeEnv ?? parsed.NODE_ENV;
  const isProduction = nodeEnv === 'production';
  const dataBackend = overrides.dataBackend ?? parsed.DATA_BACKEND;
  const storageBackend = overrides.storageBackend ?? parsed.STORAGE_BACKEND;
  const gcpProjectId = overrides.gcpProjectId ?? parsed.GCP_PROJECT_ID;
  const firestoreDatabaseId = overrides.firestoreDatabaseId ?? parsed.FIRESTORE_DATABASE_ID;
  const storageBucket = overrides.storageBucket ?? parsed.STORAGE_BUCKET;
  const hasFirestoreEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  let jwtSecret = overrides.jwtSecret ?? parsed.JWT_SECRET ?? '';
  if (jwtSecret.length === 0) {
    if (isProduction) {
      throw new Error('JWT_SECRET must be set in production (at least 32 characters).');
    }
    jwtSecret = randomBytes(48).toString('base64url');
  }
  if (isProduction && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.');
  }

  if (dataBackend === 'firestore' && !gcpProjectId && !hasFirestoreEmulator) {
    throw new Error('GCP_PROJECT_ID is required when DATA_BACKEND=firestore.');
  }
  if (storageBackend === 'gcs' && !storageBucket) {
    throw new Error('STORAGE_BUCKET is required when STORAGE_BACKEND=gcs.');
  }

  const clientDist = path.resolve(
    overrides.clientDist ?? parsed.CLIENT_DIST ?? resolveDefaultClientDist(),
  );
  const dataFile = path.resolve(
    overrides.dataFile ?? path.resolve(process.cwd(), parsed.LOCAL_DATA_FILE),
  );
  const uploadDir = path.resolve(
    overrides.uploadDir ?? path.resolve(process.cwd(), parsed.LOCAL_UPLOAD_DIR),
  );
  const corsOrigins = (
    overrides.corsOrigins ??
    parsed.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  ).filter(Boolean);
  const seedDemoEnv = overrides.seedDemo ?? parsed.SEED_DEMO;

  return {
    nodeEnv,
    isProduction,
    port: overrides.port ?? parsed.PORT,
    host: overrides.host ?? parsed.HOST,
    dataBackend,
    storageBackend,
    jwtSecret,
    jwtTtlHours: overrides.jwtTtlHours ?? parsed.JWT_TTL_HOURS,
    corsOrigins,
    dataFile,
    uploadDir,
    maxUploadBytes: overrides.maxUploadBytes ?? Math.round(parsed.MAX_UPLOAD_MB * 1024 * 1024),
    clientDist,
    serveClient: existsSync(path.join(clientDist, 'index.html')),
    gcpProjectId,
    firestoreDatabaseId,
    storageBucket,
    seedDemo: seedDemoEnv && (dataBackend === 'memory' || dataBackend === 'file'),
    demoEmail: overrides.demoEmail ?? parsed.DEMO_EMAIL,
    demoPassword: overrides.demoPassword ?? parsed.DEMO_PASSWORD,
    logLevel: overrides.logLevel ?? parsed.LOG_LEVEL,
  };
}
