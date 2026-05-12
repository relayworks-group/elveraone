import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UpdateProfileSchema } from '@elvera/shared';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { SettingsCard } from './SettingsCard';

export function ProfileTab() {
  const { user, refresh } = useAuth();

  const { register, handleSubmit, formState: { errors, isSubmitting, isDirty }, reset } = useForm({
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

  return (
    <SettingsCard title="Profile" desc="Personal information that appears across Elvera.">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="flex items-center gap-4 mb-4">
          <Avatar name={user?.name || user?.email} size={64} className="rounded-xl" />
          <div>
            <Button size="sm" variant="outline" type="button" disabled>
              Upload photo
            </Button>
            <p className="text-[11px] text-slate-400 mt-1">Avatar upload coming soon.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="profile-name">Full name</Label>
            <Input
              id="profile-name"
              placeholder="Jordan Smith"
              className="mt-1.5"
              {...register('name')}
            />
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
