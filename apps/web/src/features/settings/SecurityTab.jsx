import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChangePasswordSchema } from '@elvera/shared';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { MfaSettings } from './MfaSettings';
import { SettingsCard } from './SettingsCard';

function PasswordCard() {
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm({
    resolver: zodResolver(ChangePasswordSchema),
  });

  const close = () => { setOpen(false); reset(); };

  const onSubmit = async (data) => {
    try {
      await api('/auth/change-password', { method: 'POST', body: data });
      toast.success('Password updated. Other sessions have been signed out.');
      close();
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    }
  };

  return (
    <SettingsCard
      title="Password"
      desc="Rotate your password regularly. Changing it signs you out of every other device."
      action={
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Change password
        </Button>
      }
    >
      <Modal
        open={open}
        onClose={close}
        title="Change your password"
        description="Verify your current password, then choose a new one."
        icon={<I.shieldCheck size={18} />}
        tone="blue"
        footer={
          <>
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              disabled={isSubmitting}
              onClick={handleSubmit(onSubmit)}
            >
              {isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div>
            <Label htmlFor="current-password">Current password</Label>
            <div className="mt-1.5">
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                placeholder="Enter your current password"
                {...register('current_password')}
              />
            </div>
            {errors.current_password && (
              <p className="mt-1.5 text-xs text-red-500">{errors.current_password.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="new-password">New password</Label>
            <div className="mt-1.5">
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                {...register('new_password')}
              />
            </div>
            {errors.new_password && (
              <p className="mt-1.5 text-xs text-red-500">{errors.new_password.message}</p>
            )}
          </div>
        </form>
      </Modal>
    </SettingsCard>
  );
}

export function SecurityTab() {
  return (
    <>
      <PasswordCard />
      <MfaSettings />
      <SettingsCard title="Active sessions" desc="Devices currently signed in to your account.">
        <div className="space-y-0">
          <div className="flex items-center gap-3 py-2.5">
            <I.shieldCheck size={16} className="text-slate-400" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">This device</p>
              <p className="text-xs text-slate-500">Current browser · Active now</p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              Active
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-3">
            Multi-device session listing isn't available yet — coming with the session-management endpoint.
          </p>
        </div>
      </SettingsCard>
    </>
  );
}
