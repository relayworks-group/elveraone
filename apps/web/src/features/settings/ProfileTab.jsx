import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UpdateProfileSchema, ALLOWED_IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@elvera/shared';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import { SettingsCard } from './SettingsCard';

export function ProfileTab() {
  const { user, currentWorkspace, refresh } = useAuth();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(UpdateProfileSchema),
    defaultValues: { name: user?.name || '' },
  });

  const onSubmit = async ({ name }) => {
    try {
      await api('/auth/me', { method: 'PATCH', body: { name } });
      toast.success('Profile updated');
      await refresh();
      reset({ name });
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    }
  };

  const onPickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-uploading the same file
    if (!file) return;

    if (!ALLOWED_IMAGE_CONTENT_TYPES.includes(file.type)) {
      toast.error('Please choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image must be 5MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const publicUrl = await uploadImage(file, 'avatar', currentWorkspace?.id);
      await api('/auth/me', { method: 'PATCH', body: { avatar_url: publicUrl } });
      await refresh();
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const onRemovePhoto = async () => {
    setUploading(true);
    try {
      await api('/auth/me', { method: 'PATCH', body: { avatar_url: null } });
      await refresh();
      toast.success('Profile photo removed');
    } catch (err) {
      toast.error(err.message || 'Failed to remove photo');
    } finally {
      setUploading(false);
    }
  };

  return (
    <SettingsCard title="Profile" desc="Personal information that appears across Elvera.">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="flex items-center gap-4 mb-4">
          <Avatar name={user?.name || user?.email} src={user?.avatar_url} size={64} className="rounded-xl" />
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={onPickFile}
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? 'Uploading…' : user?.avatar_url ? 'Replace photo' : 'Upload photo'}
              </Button>
              {user?.avatar_url && (
                <Button
                  size="sm"
                  variant="outline"
                  type="button"
                  disabled={uploading}
                  onClick={onRemovePhoto}
                >
                  Remove
                </Button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">PNG, JPEG or WebP · max 5MB · square crop</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="profile-name">Full name</Label>
            <Input id="profile-name" placeholder="Jordan Smith" className="mt-1.5" {...register('name')} />
            {errors.name && <p className="mt-1.5 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div>
            <Label htmlFor="profile-email">Email address</Label>
            <Input
              id="profile-email"
              value={user?.email || ''}
              readOnly
              className="mt-1.5 bg-slate-50 cursor-not-allowed"
            />
            <p className="text-[11px] text-slate-400 mt-1">Email changes aren't supported yet.</p>
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <Button type="submit" disabled={!isDirty || isSubmitting} variant="primary">
            {isSubmitting ? 'Saving…' : 'Save profile'}
          </Button>
        </div>
      </form>
    </SettingsCard>
  );
}
