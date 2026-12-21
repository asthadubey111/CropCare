import { AppError, badRequest } from '../errors';
import type { ImageExtension } from '../storage/types';
import { IMAGE_CONTENT_TYPES } from '../storage/types';

export interface ParsedImage {
  buffer: Buffer;
  extension: ImageExtension;
  contentType: string;
}

const DATA_URL_PATTERN = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;

const EXTENSION_BY_MIME: Record<string, ImageExtension> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function parseImageDataUrl(dataUrl: string, maxBytes: number): ParsedImage {
  const match = DATA_URL_PATTERN.exec(dataUrl.trim());
  if (!match) {
    throw badRequest('Upload a JPEG, PNG or WebP image encoded as a data URL.');
  }

  const contentType = match[1] ?? '';
  const encoded = match[2] ?? '';
  const extension = EXTENSION_BY_MIME[contentType];
  if (!extension) throw badRequest('Only JPEG, PNG and WebP images are supported.');

  const buffer = Buffer.from(encoded.replace(/\s/g, ''), 'base64');
  if (buffer.length === 0) throw badRequest('The uploaded image is empty.');
  if (buffer.length > maxBytes) {
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      `Images must be smaller than ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
  }
  if (!hasExpectedMagicBytes(buffer, extension)) {
    throw badRequest('The file contents do not match the declared image type.');
  }

  return { buffer, extension, contentType };
}

function hasExpectedMagicBytes(buffer: Buffer, extension: ImageExtension): boolean {
  if (extension === 'jpg') {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (extension === 'png') {
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return buffer.length > 8 && buffer.subarray(0, 8).equals(signature);
  }
  return (
    buffer.length > 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export function contentTypeFor(extension: ImageExtension): string {
  return IMAGE_CONTENT_TYPES[extension];
}
