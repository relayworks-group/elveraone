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
import { useSessions, useRevokeSession } from '@/lib/queries/auth';
import { MfaSettings } from './MfaSettings';
import { SettingsCard } from './SettingsCard';

function PasswordCard() {
  const [open, setOpen] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm({
    resolver: zodResolver(ChangePasswordSchema),
  });

  const close = () => {
    setOpen(false);
    reset();
  };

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
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" disabled={isSubmitting} onClick={handleSubmit(onSubmit)}>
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

/** Short label like "Chrome on macOS" extracted from a UA string. */
function deviceFromUA(ua) {
  if (!ua) return 'Unknown device';
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Unknown OS';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  return `${browser} · ${os}`;
}

function ActiveSessionsCard() {
  const sessionsQ = useSessions();
  const revoke = useRevokeSession();
  const [pending, setPending] = useState(null); // the session being asked about

  const closeConfirm = () => setPending(null);

  const confirmRevoke = async () => {
    if (!pending) return;
    try {
      await revoke.mutateAsync(pending.id);
      toast.success('Session revoked');
      closeConfirm();
    } catch (err) {
      toast.error(err.message || 'Failed to revoke session');
    }
  };

  const sessions = sessionsQ.data || [];

  return (
    <SettingsCard title="Active sessions" desc="Devices currently signed in to your account.">
      {sessionsQ.isLoading && (
        <div className="py-6 flex items-center justify-center">
          <I.refresh size={18} className="text-slate-400 animate-spin" />
        </div>
      )}

      {!sessionsQ.isLoading && sessions.length === 0 && (
        <p className="text-sm text-slate-500 py-4">No active sessions found.</p>
      )}

      {sessions.map((s) => (
        <div key={s.id} className="flex items-center gap-3 py-2.5 border-b border-slate-50 last:border-b-0">
          <I.shieldCheck size={16} className="text-slate-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900">{deviceFromUA(s.userAgent)}</p>
            <p className="text-xs text-slate-500">
              {s.ip || 'Unknown IP'} · started {s.createdAt ? new Date(s.createdAt).toLocaleString() : '—'}
            </p>
          </div>
          {s.current ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
              This device
            </span>
          ) : (
            <button
              onClick={() => setPending(s)}
              disabled={revoke.isPending}
              className="text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
            >
              Revoke
            </button>
          )}
        </div>
      ))}

      <Modal
        open={!!pending}
        onClose={closeConfirm}
        title="Revoke this session?"
        description={
          pending
            ? `${deviceFromUA(pending.userAgent)} · ${pending.ip || 'Unknown IP'} will be signed out immediately and will need to log in again.`
            : ''
        }
        icon={<I.alertTri size={18} />}
        tone="red"
        footer={
          <>
            <Button variant="outline" onClick={closeConfirm}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={revoke.isPending} onClick={confirmRevoke}>
              {revoke.isPending ? 'Revoking…' : 'Revoke session'}
            </Button>
          </>
        }
      />
    </SettingsCard>
  );
}

export function SecurityTab() {
  return (
    <>
      <PasswordCard />
      <MfaSettings />
      <ActiveSessionsCard />
    </>
  );
}
