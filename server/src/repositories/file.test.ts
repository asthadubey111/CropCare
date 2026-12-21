import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Farm } from '@cropcare/shared';
import { createFileRepositories } from './file';
import type { UserRecord } from './types';

let workDir: string;
let dataFile: string;

const user: UserRecord = {
  id: 'user-1',
  email: 'farmer@example.com',
  displayName: 'Farmer One',
  role: 'farmer',
  createdAt: '2026-01-01T00:00:00.000Z',
  passwordHash: 'scrypt$16384$8$1$salt$hash',
};

function farm(id: string, name: string): Farm {
  return {
    id,
    ownerId: user.id,
    name,
    district: 'Alappuzha',
    village: 'Ramankary',
    areaHectares: 1.2,
    notes: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

beforeEach(async () => {
  workDir = await mkdtemp(path.join(os.tmpdir(), 'cropcare-file-'));
  dataFile = path.join(workDir, 'nested', 'cropcare-data.json');
});

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true });
});

describe('file repositories', () => {
  it('starts empty when no data file exists and persists every write', async () => {
    const repos = await createFileRepositories(dataFile);
    expect(await repos.users.count()).toBe(0);

    await repos.users.create(user);
    await repos.farms.create(farm('farm-1', 'Riverside Plot'));

    const raw = JSON.parse(await readFile(dataFile, 'utf8')) as {
      version: number;
      users: unknown[];
      farms: unknown[];
    };
    expect(raw.version).toBe(1);
    expect(raw.users).toHaveLength(1);
    expect(raw.farms).toHaveLength(1);
  });

  it('restores persisted data after a restart', async () => {
    const first = await createFileRepositories(dataFile);
    await first.users.create(user);
    await first.farms.create(farm('farm-1', 'Riverside Plot'));

    const second = await createFileRepositories(dataFile);
    expect((await second.users.findByEmail('farmer@example.com'))?.id).toBe(user.id);
    expect((await second.farms.listByOwner(user.id)).map((row) => row.name)).toEqual([
      'Riverside Plot',
    ]);

    await second.farms.update('farm-1', { name: 'Riverside Plot (renamed)' });
    const third = await createFileRepositories(dataFile);
    expect((await third.farms.get('farm-1'))?.name).toBe('Riverside Plot (renamed)');
  });

  it('serialises concurrent writes without losing updates or leaving temp files', async () => {
    const repos = await createFileRepositories(dataFile);
    await repos.users.create(user);
    await Promise.all(
      Array.from({ length: 15 }, (_, index) =>
        repos.farms.create(farm(`farm-${index}`, `Plot ${index}`)),
      ),
    );

    const reloaded = await createFileRepositories(dataFile);
    expect(await reloaded.farms.listByOwner(user.id)).toHaveLength(15);
    expect((await readdir(path.dirname(dataFile))).filter((name) => name.endsWith('.tmp'))).toEqual(
      [],
    );
  });

  it('backs up a corrupt data file and starts from an empty dataset', async () => {
    const repos = await createFileRepositories(dataFile);
    await repos.users.create(user);
    await writeFile(dataFile, '{not json', 'utf8');

    const recovered = await createFileRepositories(dataFile);
    expect(await recovered.users.count()).toBe(0);
    const files = await readdir(path.dirname(dataFile));
    expect(files.some((name) => name.startsWith('cropcare-data.json.corrupt-'))).toBe(true);
  });
});
