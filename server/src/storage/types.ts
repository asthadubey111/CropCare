export type ImageExtension = 'jpg' | 'png' | 'webp';

export const IMAGE_CONTENT_TYPES: Record<ImageExtension, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface StoredImage {
  imagePath: string;
  url: string;
}

export interface ImageStore {
  put(input: { ownerId: string; data: Buffer; extension: ImageExtension }): Promise<StoredImage>;
  getUrl(imagePath: string): Promise<string | null>;
  delete(imagePath: string): Promise<void>;
}
