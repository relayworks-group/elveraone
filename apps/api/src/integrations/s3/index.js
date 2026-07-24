import { S3Client, DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

const PRESIGN_EXPIRY_SECONDS = 300;

function assertS3Configured() {
  const missing = [];
  if (!config.s3.bucket) missing.push('S3_BUCKET');
  if (!config.s3.accessKeyId) missing.push('S3_ACCESS_KEY_ID');
  if (!config.s3.secretAccessKey) missing.push('S3_SECRET_ACCESS_KEY');
  if (!config.s3.region) missing.push('S3_REGION');
  if (missing.length) {
    throw new Error(`S3 is not configured. Missing env: ${missing.join(', ')}. `);
  }
}

let _client = null;
function client() {
  if (_client) return _client;
  assertS3Configured();
  _client = new S3Client({
    region: config.s3.region,
    ...(config.s3.endpoint && { endpoint: config.s3.endpoint, forcePathStyle: true }),
    credentials: {
      accessKeyId: config.s3.accessKeyId,
      secretAccessKey: config.s3.secretAccessKey,
    },
  });
  return _client;
}

/**
 * Build the public URL for an object key. Path-style when a custom endpoint
 * is configured (R2, Wasabi, MinIO), virtual-host style for AWS.
 * @param {string} key
 */
export function publicUrl(key) {
  if (config.s3.endpoint) {
    const base = config.s3.endpoint.replace(/\/+$/, '');
    return `${base}/${config.s3.bucket}/${key}`;
  }
  return `https://${config.s3.bucket}.s3.${config.s3.region}.amazonaws.com/${key}`;
}

/**
 * Generate a presigned PUT URL for direct browser upload.
 * @param {{ key: string, contentType: string, contentLengthRange?: { min?: number, max?: number } }} opts
 * @returns {Promise<{ uploadUrl: string, publicUrl: string }>}
 */
export async function presignUpload({ key, contentType }) {
  // No per-object ACL: modern S3 buckets default to "Bucket Owner Enforced"
  // and reject ACL headers. Public read is granted via a bucket policy.
  const cmd = new PutObjectCommand({
    Bucket: config.s3.bucket,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(client(), cmd, { expiresIn: PRESIGN_EXPIRY_SECONDS });
  return { uploadUrl, publicUrl: publicUrl(key) };
}

/**
 * Delete an object. Logs and swallows errors — orphaned objects are tolerated
 * (a cleanup job can prune them later).
 * @param {string} key
 */
export async function deleteObject(key) {
  try {
    await client().send(new DeleteObjectCommand({ Bucket: config.s3.bucket, Key: key }));
  } catch (err) {
    logger.warn({ key, err: err.message }, 'S3 delete failed');
  }
}

/**
 * Extract the object key from a publicUrl produced by this module.
 * Returns null if the URL doesn't match the configured bucket.
 * @param {string} url
 */
export function keyFromPublicUrl(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    const bucket = config.s3.bucket;
    if (config.s3.endpoint) {
      const prefix = `/${bucket}/`;
      if (u.pathname.startsWith(prefix)) return u.pathname.slice(prefix.length);
    }
    if (u.hostname === `${bucket}.s3.${config.s3.region}.amazonaws.com`) {
      return u.pathname.replace(/^\//, '');
    }
    return null;
  } catch {
    return null;
  }
}
