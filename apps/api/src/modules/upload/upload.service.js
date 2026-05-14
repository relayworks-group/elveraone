import { generateId } from '../../lib/ids.js';
import { ForbiddenError } from '../../lib/errors.js';
import { presignUpload } from '../../integrations/s3/index.js';

const CONTENT_TYPE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const WORKSPACE_LOGO_MIN_ROLE = ['admin', 'owner'];

export const uploadService = {
  /**
   * Generate a presigned PUT URL for the requested purpose.
   * The endpoint's baseline RBAC ensures the caller is at least a workspace viewer.
   * `workspace_logo` additionally requires admin or owner role.
   *
   * @param {{ purpose: 'avatar'|'workspace_logo', content_type: string, size: number }} input
   * @param {{ userId: string, workspaceId: string, role: string }} ctx
   * @returns {Promise<{ upload_url: string, public_url: string, key: string }>}
   */
  async presign({ purpose, content_type }, { userId, workspaceId, role }) {
    if (purpose === 'workspace_logo' && !WORKSPACE_LOGO_MIN_ROLE.includes(role)) {
      throw new ForbiddenError('Only workspace admins can change the workspace logo');
    }

    const ext = CONTENT_TYPE_EXTENSIONS[content_type];
    const objectId = generateId();
    const key =
      purpose === 'avatar'
        ? `avatars/${userId}/${objectId}.${ext}`
        : `workspaces/${workspaceId}/logo/${objectId}.${ext}`;

    const { uploadUrl, publicUrl } = await presignUpload({ key, contentType: content_type });
    return { upload_url: uploadUrl, public_url: publicUrl, key };
  },
};
