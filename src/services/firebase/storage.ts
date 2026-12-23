import {getSafeAssetUrl} from '../api';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export function validateImageUpload(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return 'Only PNG, JPG, WEBP, or GIF images are allowed.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image file size must be 5 MB or smaller.';
  }
  return null;
}

export function validateDocumentUpload(file: File): string | null {
  if (!ALLOWED_DOC_MIME.has(file.type)) {
    return 'Only PDF, DOC, DOCX, PNG, JPG, or WEBP files are allowed.';
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return 'Document file size must be 15 MB or smaller.';
  }
  return null;
}

export function resolveSafeStorageUrl(url: string | null | undefined): string {
  return getSafeAssetUrl(url);
}
