import { api } from './api';

const OUTPUT_TYPE = 'image/webp';
const DEFAULT_QUALITY = 0.9;
const AVATAR_MAX = 512;
const PRODUCT_MAX = 1600;

/**
 * Center-crop an image to a square and resize. Returns a Blob.
 * Used for avatars and workspace logos.
 * @param {File} file
 * @param {{ maxSize?: number, quality?: number, type?: string }} [opts]
 * @returns {Promise<Blob>}
 */
export function resizeImageToSquare(file, opts = {}) {
  const { maxSize = AVATAR_MAX, quality = DEFAULT_QUALITY, type = OUTPUT_TYPE } = opts;

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      const size = Math.min(maxSize, side);

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode image'))),
        type,
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

/**
 * Scale to fit within maxSize on the long edge, preserving aspect ratio.
 * Used for product gallery images.
 * @param {File} file
 * @param {{ maxSize?: number, quality?: number, type?: string }} [opts]
 * @returns {Promise<Blob>}
 */
export function resizeImageToFit(file, opts = {}) {
  const { maxSize = PRODUCT_MAX, quality = DEFAULT_QUALITY, type = OUTPUT_TYPE } = opts;

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w0 = img.naturalWidth;
      const h0 = img.naturalHeight;
      const scale = Math.min(1, maxSize / Math.max(w0, h0));
      const w = Math.round(w0 * scale);
      const h = Math.round(h0 * scale);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode image'))),
        type,
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

/**
 * Resize, presign, PUT to S3. Returns the public URL of the uploaded object.
 * `workspaceId` becomes the X-Workspace-Id header — required by the presign
 * route's RBAC.
 *
 *  - avatar / workspace_logo → center-cropped square (max 512×512)
 *  - product_image / store_asset / category_image
 *                             → scaled to fit (max long edge 1600px, aspect preserved)
 *
 * @param {File} file
 * @param {'avatar'|'workspace_logo'|'product_image'|'store_asset'|'category_image'} purpose
 * @param {string} workspaceId
 * @returns {Promise<string>}
 */
export async function uploadImage(file, purpose, workspaceId) {
  const { url } = await uploadImageDetailed(file, purpose, workspaceId);
  return url;
}

// Aspect-preserving purposes — heroes, banners, gallery shots and category
// cards must NEVER be centre-cropped to a square.
const FIT_PURPOSES = new Set(['product_image', 'store_asset', 'category_image']);

/**
 * Same upload pipeline, but returns the S3 `key` (from the presign
 * response — no URL parsing) and the UPLOADED image's dimensions, for
 * callers that catalogue the asset (media library).
 *
 * @returns {Promise<{ url: string, key: string, blob: Blob, width: number|null, height: number|null }>}
 */
export async function uploadImageDetailed(file, purpose, workspaceId) {
  if (!workspaceId) throw new Error('Workspace context is required for upload');

  // Workspace logos get re-encoded as PNG (not the default WebP) so
  // PDFKit can embed them on the invoice letterhead — PDFKit's
  // `doc.image()` only speaks PNG and JPEG. PNG also preserves
  // transparency which matters for logos overlaid on coloured stock.
  const isLogo = purpose === 'workspace_logo';
  const blob = FIT_PURPOSES.has(purpose)
    ? await resizeImageToFit(file)
    : await resizeImageToSquare(file, isLogo ? { type: 'image/png' } : undefined);

  const { data } = await api('/uploads/presign', {
    method: 'POST',
    headers: { 'X-Workspace-Id': workspaceId },
    body: { purpose, content_type: blob.type, size: blob.size },
  });

  const putRes = await fetch(data.upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': blob.type },
    body: blob,
  });

  if (!putRes.ok) {
    throw new Error(`Upload failed (${putRes.status})`);
  }

  const dims = await blobDims(blob);
  return { url: data.public_url, key: data.key, blob, ...dims };
}

function blobDims(blob) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth || null, height: img.naturalHeight || null });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: null, height: null });
    };
    img.src = url;
  });
}
