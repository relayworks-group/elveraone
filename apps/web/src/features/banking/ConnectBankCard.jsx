import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { CONNECTION_TONES } from './constants';

const STATUS_LABELS = {
  active: 'Connected',
  pending: 'Awaiting consent',
  error: 'Needs attention',
  revoked: 'Disconnected',
  expired: 'Consent expired',
};

/**
 * Per-provider connect card. Follows PaymentsTab's Stripe Connect card so the
 * "link a third party" gesture looks the same across the app.
 */
export function ConnectBankCard({
  icon,
  name,
  description,
  connection,
  busy,
  onConnect,
  onDisconnect,
  onRetryFinalise,
  connectLabel = 'Connect',
}) {
  const status = connection?.status;
  const connected = status === 'active';
  const pending = status === 'pending';

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={
              'grid h-11 w-11 place-items-center rounded-xl ' +
              (connected
                ? 'bg-emerald-50 text-emerald-600'
                : pending
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-slate-100 text-slate-500')
            }
          >
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-slate-900">{name}</p>
              {status && (
                <Badge tone={CONNECTION_TONES[status] || 'slate'} size="xs">
                  {STATUS_LABELS[status] || status}
                </Badge>
              )}
            </div>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {connection?.institution_names?.length ? connection.institution_names.join(', ') : description}
            </p>
            {connection?.error_message && (
              <p className="mt-1 text-xs text-red-600">{connection.error_message}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {connected && onDisconnect && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={onDisconnect}>
              Disconnect
            </Button>
          )}
          <Button size="sm" variant={connected ? 'outline' : 'primary'} disabled={busy} onClick={onConnect}>
            <I.link size={14} className="mr-1.5" />
            {busy ? 'Opening…' : connected ? 'Reconnect' : connectLabel}
          </Button>
        </div>
      </div>

      {/*
        A failed finalise leaves a half-created connection. A toast would vanish
        and strand the merchant, so the retry stays on screen until it succeeds.
      */}
      {onRetryFinalise && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
          <p className="text-xs text-amber-800">
            We couldn&apos;t finish connecting your bank. Your consent went through — retry to import your
            accounts.
          </p>
          <Button size="sm" variant="outline" onClick={onRetryFinalise} disabled={busy}>
            Retry
          </Button>
        </div>
      )}
    </Card>
  );
}
