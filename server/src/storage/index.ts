import type { AppConfig } from '../config';
import { LocalImageStore } from './local';
import type { ImageStore } from './types';

export async function createImageStore(config: AppConfig): Promise<ImageStore> {
  if (config.storageBackend === 'gcs') {
    if (!config.storageBucket) throw new Error('STORAGE_BUCKET is required for the GCS image store.');
    // Loaded lazily so local desktop builds do not pull in the Cloud SDK.
    const { GcsImageStore } = await import('./gcs');
    return new GcsImageStore(config.storageBucket, config.gcpProjectId);
  }
  return new LocalImageStore(config.uploadDir);
}

export type { ImageStore, ImageExtension } from './types';
