import type { AppConfig } from '../config';
import { createFileRepositories } from './file';
import { createMemoryRepositories } from './memory';
import type { Repositories } from './types';

export async function createRepositories(config: AppConfig): Promise<Repositories> {
  if (config.dataBackend === 'firestore') {
    // Loaded only when Firestore is selected so the local desktop bundle never
    // needs the Google Cloud SDK at runtime.
    const { createFirestoreRepositories } = await import('./firestore');
    return createFirestoreRepositories({
      projectId: config.gcpProjectId,
      databaseId: config.firestoreDatabaseId,
    });
  }
  if (config.dataBackend === 'file') {
    return createFileRepositories(config.dataFile);
  }
  return createMemoryRepositories();
}

export type { Repositories } from './types';
