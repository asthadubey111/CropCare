import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ImageStore, StoredImage } from './types';

const SAFE_PATH = /^[A-Za-z0-9_-]+\/[a-f0-9-]+\.(jpg|png|webp)$/;

/**
 * Development image store. Files are written under an unguessable name and
 * served read-only from `/media`. For production, use the GCS store (private
 * bucket plus signed URLs).
 */
export class LocalImageStore implements ImageStore {
  constructor(
    private readonly baseDir: string,
    private readonly publicPrefix = '/media',
  ) {}

  async put(input: { ownerId: string; data: Buffer; extension: string }): Promise<StoredImage> {
    const owner = input.ownerId.replace(/[^A-Za-z0-9_-]/g, '');
    const fileName = `${randomUUID()}.${input.extension}`;
    const imagePath = `${owner}/${fileName}`;
    const absolute = path.join(this.baseDir, owner, fileName);

    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, input.data, { flag: 'wx' });

    return { imagePath, url: `${this.publicPrefix}/${imagePath}` };
  }

  async getUrl(imagePath: string): Promise<string | null> {
    return SAFE_PATH.test(imagePath) ? `${this.publicPrefix}/${imagePath}` : null;
  }

  async delete(imagePath: string): Promise<void> {
    if (!SAFE_PATH.test(imagePath)) return;
    await rm(path.join(this.baseDir, imagePath), { force: true });
  }
}
