import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { I } from '@/components/ui/icon';
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@/lib/queries/auth';
import { SettingsCard } from './SettingsCard';

const EVENTS = [
  { id: 'invoice_paid', label: 'Invoice paid', desc: 'When a customer pays an invoice' },
  { id: 'low_stock', label: 'Low stock alerts', desc: 'When a product falls below reorder point' },
  { id: 'new_order', label: 'New online order', desc: 'When an order is placed on your storefront' },
  { id: 'bank_sync', label: 'Bank feed sync', desc: 'When new transactions are imported' },
  { id: 'payrun_reminder', label: 'Payrun reminder', desc: 'Two days before payment date' },
];

const CHANNELS = ['in_app', 'email', 'push'];

const DEFAULTS = EVENTS.reduce((acc, e, i) => {
  acc[e.id] = { in_app: true, email: i % 2 === 0, push: i < 2 };
  return acc;
}, {});

function fillDefaults(saved) {
  const out = {};
  EVENTS.forEach((e) => {
    const s = saved?.[e.id];
    out[e.id] = {
      in_app: s?.in_app ?? DEFAULTS[e.id].in_app,
      email: s?.email ?? DEFAULTS[e.id].email,
      push: s?.push ?? DEFAULTS[e.id].push,
    };
  });
  return out;
}

export function NotificationsTab() {
  const prefsQ = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();

  const [prefs, setPrefs] = useState(() => fillDefaults());
  const [dirty, setDirty] = useState(false);

  // Hydrate from server response. We treat dirty=true as "user is editing,
  // ignore further server hydration" until they save or reset.
  useEffect(() => {
    if (prefsQ.data && !dirty) {
      setPrefs(fillDefaults(prefsQ.data));
    }
  }, [prefsQ.data, dirty]);

  const toggle = (eventId, channel) => {
    setDirty(true);
    setPrefs((p) => ({
      ...p,
      [eventId]: { ...p[eventId], [channel]: !p[eventId][channel] },
    }));
  };

  const handleSave = async () => {
    try {
      await update.mutateAsync(prefs);
      toast.success('Notification preferences saved');
      setDirty(false);
    } catch (err) {
      toast.error(err.message || 'Failed to save preferences');
    }
  };

  const handleReset = () => {
    setPrefs(fillDefaults(prefsQ.data));
    setDirty(false);
  };

  if (prefsQ.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center">
        <I.refresh size={20} className="text-slate-400 animate-spin" />
      </Card>
    );
  }

  return (
    <SettingsCard
      title="Notification preferences"
      desc="Choose how you want to be notified for each event."
      action={
        dirty ? (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={handleReset}>
              Reset
            </Button>
            <Button size="sm" variant="primary" disabled={update.isPending} onClick={handleSave}>
              {update.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        ) : null
      }
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
            <th className="py-2 text-left font-semibold">Event</th>
            <th className="py-2 text-center font-semibold w-16">In-app</th>
            <th className="py-2 text-center font-semibold w-16">Email</th>
            <th className="py-2 text-center font-semibold w-16">Push</th>
          </tr>
        </thead>
        <tbody>
          {EVENTS.map((e) => (
            <tr key={e.id} className="border-b border-slate-50 last:border-b-0 h-14">
              <td>
                <p className="font-medium">{e.label}</p>
                <p className="text-[11px] text-slate-400">{e.desc}</p>
              </td>
              {CHANNELS.map((c) => (
                <td key={c} className="text-center">
                  <Switch checked={prefs[e.id][c]} onCheckedChange={() => toggle(e.id, c)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </SettingsCard>
  );
}
