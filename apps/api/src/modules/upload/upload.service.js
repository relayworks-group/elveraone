import { generateId } from '../../lib/ids.js';
import { ForbiddenError } from '../../lib/errors.js';
import { presignUpload } from '../../integrations/s3/index.js';

const CONTENT_TYPE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

const ROLE_RANK = { viewer: 0, member: 1, admin: 2, owner: 3 };

/**
 * Minimum workspace role required per upload purpose. The presign route's
 * RBAC entry already enforces `viewer`; this table layers the stricter checks
 * for write-oriented purposes.
 */
const PURPOSE_MIN_ROLE = {
  avatar: 'viewer',
  product_image: 'member',
  category_image: 'member',
  store_asset: 'member',
  invoice_attachment: 'member',
  workspace_logo: 'admin',
};

const PURPOSE_DENIED_MESSAGE = {
  avatar: 'You do not have permission to upload an avatar',
  product_image: 'You need member access or above to upload product images',
  category_image: 'You need member access or above to upload category images',
  store_asset: 'You need member access or above to upload storefront images',
  invoice_attachment: 'You need member access or above to attach files to invoices',
  workspace_logo: 'Only workspace admins can change the workspace logo',
};

function keyFor(purpose, { userId, workspaceId, ext, objectId }) {
  switch (purpose) {
    case 'avatar':
      return `avatars/${userId}/${objectId}.${ext}`;
    case 'workspace_logo':
      return `workspaces/${workspaceId}/logo/${objectId}.${ext}`;
    case 'product_image':
      return `workspaces/${workspaceId}/products/${objectId}.${ext}`;
    case 'category_image':
      return `workspaces/${workspaceId}/categories/${objectId}.${ext}`;
    case 'store_asset':
      return `workspaces/${workspaceId}/store/${objectId}.${ext}`;
    case 'invoice_attachment':
      return `workspaces/${workspaceId}/invoices/${objectId}.${ext}`;
    default:
      throw new Error(`Unknown upload purpose: ${purpose}`);
  }
}

export const uploadService = {
  /**
   * Generate a presigned PUT URL for the requested purpose.
   * Server never proxies the binary body — the client PUTs directly to S3.
   *
   * Allowed mime types and the 5MB size cap are enforced upstream by
   * `PresignUploadSchema` so they reject before we ever sign.
   *
   * @param {{ purpose: 'avatar'|'workspace_logo'|'product_image', content_type: string, size: number }} input
   * @param {{ userId: string, workspaceId: string, role: string }} ctx
   * @returns {Promise<{ upload_url: string, public_url: string, key: string }>}
   */
  async presign({ purpose, content_type }, { userId, workspaceId, role }) {
    const required = PURPOSE_MIN_ROLE[purpose];
    if (ROLE_RANK[role] < ROLE_RANK[required]) {
      throw new ForbiddenError(PURPOSE_DENIED_MESSAGE[purpose]);
    }

    const ext = CONTENT_TYPE_EXTENSIONS[content_type];
    const objectId = generateId();
    const key = keyFor(purpose, { userId, workspaceId, ext, objectId });

    const { uploadUrl, publicUrl } = await presignUpload({ key, contentType: content_type });
    return { upload_url: uploadUrl, public_url: publicUrl, key };
  },
};
