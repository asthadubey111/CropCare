import { randomUUID } from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import { IMAGE_CONTENT_TYPES } from './types';
import type { ImageExtension, ImageStore, StoredImage } from './types';

const SIGNED_URL_TTL_MS = 60 * 60 * 1000;

/**
 * Cloud Storage image store. The bucket should be private; images are exposed
 * through short-lived V4 signed URLs, so no public ACLs are required.
 */
export class GcsImageStore implements ImageStore {
  private readonly bucket;

  constructor(bucketName: string, projectId?: string) {
    const storage = new Storage(projectId ? { projectId } : {});
    this.bucket = storage.bucket(bucketName);
  }

  async put(input: { ownerId: string; data: Buffer; extension: ImageExtension }): Promise<StoredImage> {
    const owner = input.ownerId.replace(/[^A-Za-z0-9_-]/g, '');
    const imagePath = `crop-images/${owner}/${randomUUID()}.${input.extension}`;
    const file = this.bucket.file(imagePath);

    await file.save(input.data, {
      contentType: IMAGE_CONTENT_TYPES[input.extension],
      resumable: false,
      metadata: { cacheControl: 'private, max-age=3600' },
    });

    const url = (await this.getUrl(imagePath)) ?? '';
    return { imagePath, url };
  }

  async getUrl(imagePath: string): Promise<string | null> {
    try {
      const [url] = await this.bucket.file(imagePath).getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + SIGNED_URL_TTL_MS,
      });
      return url;
    } catch {
      // Signing can fail when the runtime service account cannot sign blobs.
      return `https://storage.googleapis.com/${this.bucket.name}/${imagePath}`;
    }
  }

  async delete(imagePath: string): Promise<void> {
    try {
      await this.bucket.file(imagePath).delete({ ignoreNotFound: true });
    } catch {
      // Best-effort cleanup; orphaned images are harmless in this MVP.
    }
  }
}
