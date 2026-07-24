import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { SettingsCard } from './SettingsCard';

export function BillingTab() {
  const { currentWorkspace } = useAuth();
  const isTrial = currentWorkspace?.plan === 'trial';

  return (
    <>
      <SettingsCard title="Current plan">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-lg font-bold">{isTrial ? 'Business' : currentWorkspace?.plan || '—'}</p>
              {isTrial && <Badge tone="amber">Trial · 23 days left</Badge>}
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              $89 / mo · billed monthly · next charge in 23 days
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline">
              Change plan
            </Button>
            <Button size="sm" variant="primary">
              Upgrade to annual (save 20%)
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-100">
          {[
            ['Users', '1 of 10'],
            ['Storefronts', '0 of 3'],
            ['Transactions', '0 of unlimited'],
            ['Storage', '0 of 50 GB'],
          ].map(([l, v]) => (
            <div key={l}>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{l}</p>
              <p className="text-sm font-bold mt-0.5">{v}</p>
            </div>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard
        title="Payment method"
        action={
          <Button size="sm" variant="ghost">
            Update
          </Button>
        }
      >
        <div className="flex items-center gap-3 p-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/50">
          <div className="w-10 h-7 rounded bg-slate-200 flex items-center justify-center text-slate-500 text-[9px] font-bold">
            <I.card size={14} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-700">No payment method on file</p>
            <p className="text-xs text-slate-500">
              Add one before your trial ends to keep your workspace active.
            </p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard title="Invoice history" desc="Past charges and receipts.">
        <div className="text-center py-8 text-sm text-slate-500">
          <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3 text-slate-400">
            <I.file size={20} />
          </div>
          <p className="font-medium text-slate-700">No invoices yet</p>
          <p className="text-xs text-slate-400 mt-1">
            Your first invoice will appear here after your trial converts.
          </p>
        </div>
      </SettingsCard>
    </>
  );
}
