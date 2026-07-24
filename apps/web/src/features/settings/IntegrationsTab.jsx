import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

const APPS = [
  { name: 'Stripe', desc: 'Payments and payouts', connected: false, tone: 'bg-indigo-600' },
  { name: 'Basiq', desc: 'AU bank feeds', connected: false, tone: 'bg-blue-600' },
  { name: 'Plaid', desc: 'Non-AU bank feeds', connected: false, tone: 'bg-emerald-600' },
  { name: 'Postmark', desc: 'Transactional email', connected: false, tone: 'bg-amber-500' },
  { name: 'Twilio', desc: 'SMS campaigns', connected: false, tone: 'bg-red-600' },
  { name: 'Xero migrator', desc: 'One-time import', connected: false, tone: 'bg-cyan-600' },
];

export function IntegrationsTab() {
  return (
    <>
      <div className="mb-4">
        <p className="text-sm text-slate-500">
          Connect third-party services to power payments, bank feeds, email and SMS. Available after the
          integrations module ships.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {APPS.map((a) => (
          <Card key={a.name} className="p-4 flex items-center gap-3">
            <div
              className={cn(
                'w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-[10px] shrink-0',
                a.tone,
              )}
            >
              {a.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{a.name}</p>
              <p className="text-xs text-slate-500 truncate">{a.desc}</p>
            </div>
            {a.connected ? (
              <Badge tone="green">Connected</Badge>
            ) : (
              <Button size="sm" variant="outline" disabled>
                Connect
              </Button>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
