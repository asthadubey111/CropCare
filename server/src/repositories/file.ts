import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  createMemoryRepositories,
  emptySnapshot,
  type RepositoriesSnapshot,
} from './memory';
import type { Repositories } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRecordArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every((item) => isRecord(item) && typeof item.id === 'string');
}

function parseSnapshot(raw: string): RepositoriesSnapshot | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  if (
    !isRecordArray(parsed.users) ||
    !isRecordArray(parsed.farms) ||
    !isRecordArray(parsed.crops) ||
    !isRecordArray(parsed.observations)
  ) {
    return null;
  }
  return {
    version: 1,
    users: parsed.users as unknown as RepositoriesSnapshot['users'],
    farms: parsed.farms as unknown as RepositoriesSnapshot['farms'],
    crops: parsed.crops as unknown as RepositoriesSnapshot['crops'],
    observations: parsed.observations as unknown as RepositoriesSnapshot['observations'],
  };
}

async function loadSnapshot(dataFile: string): Promise<RepositoriesSnapshot> {
  let raw: string;
  try {
    raw = await readFile(dataFile, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptySnapshot();
    throw error;
  }

  const snapshot = parseSnapshot(raw);
  if (snapshot) return snapshot;

  // Never silently overwrite a damaged data file: keep it aside for recovery.
  const backup = `${dataFile}.corrupt-${Date.now()}`;
  try {
    await rename(dataFile, backup);
  } catch {
    // If the file cannot be moved the first save below will surface the error.
  }
  // eslint-disable-next-line no-console
  console.warn(
    `[cropcare] Data file was not valid JSON and could not be read; moved to ${backup} and starting with an empty dataset.`,
  );
  return emptySnapshot();
}

/**
 * Persistent single-node JSON backend used by the desktop app. Every write is
 * serialised, written to a temporary file and atomically renamed into place so
 * a crash cannot leave a half-written data file behind.
 */
export async function createFileRepositories(dataFile: string): Promise<Repositories> {
  const initial = await loadSnapshot(dataFile);
  let writeSequence = 0;
  let writeQueue: Promise<void> = Promise.resolve();

  const persist = (snapshot: RepositoriesSnapshot): Promise<void> => {
    const run = writeQueue.then(async () => {
      await mkdir(path.dirname(dataFile), { recursive: true });
      writeSequence += 1;
      const tempFile = `${dataFile}.${process.pid}.${writeSequence}.tmp`;
      await writeFile(tempFile, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
      await rename(tempFile, dataFile);
    });
    // Keep the queue alive after a failed write; the caller still sees the error.
    writeQueue = run.catch(() => undefined);
    return run;
  };

  return createMemoryRepositories({ initial, onChange: persist });
}
