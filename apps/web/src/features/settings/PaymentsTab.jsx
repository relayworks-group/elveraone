import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SettingsCard } from './SettingsCard';

const wsHeaders = (workspaceId) => ({ 'X-Workspace-Id': workspaceId });

/**
 * Storefront payments — Stripe Connect onboarding (ADR 0001). Money from
 * the store's own checkout settles into the merchant's connected Stripe
 * account, not Elvera's. This tab starts/continues onboarding and shows
 * whether the store can take payments yet.
 */
export function PaymentsTab() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const [redirecting, setRedirecting] = useState(false);

  const statusQ = useQuery({
    queryKey: ['connect-status', workspaceId],
    enabled: !!workspaceId,
    queryFn: () => api('/payments/connect/status', { headers: wsHeaders(workspaceId) }).then((r) => r.data),
    retry: false,
  });

  // Returning from the Stripe-hosted flow → re-check status and clean the URL.
  useEffect(() => {
    const flag = searchParams.get('connect');
    if (!flag) return;
    statusQ.refetch();
    if (flag === 'return') toast.success('Stripe details received — verifying your account…');
    const next = new URLSearchParams(searchParams);
    next.delete('connect');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startOnboarding = async () => {
    setRedirecting(true);
    try {
      const { data } = await api('/payments/connect/onboard', {
        method: 'POST',
        headers: wsHeaders(workspaceId),
        body: {},
      });
      window.location.assign(data.url); // Stripe-hosted onboarding
    } catch (err) {
      setRedirecting(false);
      toast.error(err?.message || 'Could not start Stripe onboarding. Please try again.');
    }
  };

  const s = statusQ.data;
  const ready = s?.ready;
  const started = s?.connected;

  return (
    <>
      <SettingsCard
        title="Storefront payments"
        desc="Connect your own Stripe account to accept payments on your online store. Payouts go straight to you — Elvera never holds your funds."
      >
        {statusQ.isLoading ? (
          <div className="py-8 flex justify-center text-slate-300">
            <I.loader size={22} className="animate-spin" />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <span
                className={
                  'w-11 h-11 rounded-xl grid place-items-center ' +
                  (ready
                    ? 'bg-emerald-50 text-emerald-600'
                    : started
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-slate-100 text-slate-500')
                }
              >
                <I.card size={20} />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold">Stripe</p>
                  {ready ? (
                    <Badge tone="green">Connected</Badge>
                  ) : started ? (
                    <Badge tone="amber">Onboarding incomplete</Badge>
                  ) : (
                    <Badge tone="slate">Not connected</Badge>
                  )}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">
                  {ready
                    ? 'Your store can accept payments. Payouts are managed in your Stripe dashboard.'
                    : started
                      ? 'Finish a few more details with Stripe to start taking payments.'
                      : 'Set up Stripe to start selling on your storefront.'}
                </p>
              </div>
            </div>
            <Button variant="primary" onClick={startOnboarding} disabled={redirecting || !workspaceId}>
              {redirecting ? (
                'Redirecting…'
              ) : ready ? (
                <>
                  Manage on Stripe <I.external size={13} />
                </>
              ) : started ? (
                <>
                  Continue setup <I.arrowRight size={13} />
                </>
              ) : (
                <>
                  Connect with Stripe <I.arrowRight size={13} />
                </>
              )}
            </Button>
          </div>
        )}

        {!ready && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-start gap-2.5 text-xs text-slate-500">
            <I.shield size={14} className="shrink-0 mt-0.5 text-slate-400" />
            <p className="leading-relaxed">
              Until Stripe is connected and verified, checkout on your storefront is disabled and shoppers see
              “not accepting payments yet”. Subscriptions and the rest of Elvera are unaffected.
            </p>
          </div>
        )}
      </SettingsCard>

      {ready && (
        <SettingsCard title="How payouts work">
          <ul className="space-y-2.5 text-sm text-slate-600">
            {[
              'Shoppers pay on your storefront via Stripe Checkout.',
              'Funds settle into your connected Stripe account and Stripe pays out to your bank on your schedule.',
              'Refunds and payment disputes are handled from your Stripe dashboard.',
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <I.checkCircle size={15} className="shrink-0 mt-0.5 text-emerald-500" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </SettingsCard>
      )}
    </>
  );
}
