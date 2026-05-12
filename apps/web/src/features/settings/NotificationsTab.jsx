import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { SettingsCard } from './SettingsCard';

const EVENTS = [
  { id: 'invoice_paid', label: 'Invoice paid', desc: 'When a customer pays an invoice' },
  { id: 'low_stock', label: 'Low stock alerts', desc: 'When a product falls below reorder point' },
  { id: 'new_order', label: 'New online order', desc: 'When an order is placed on your storefront' },
  { id: 'bank_sync', label: 'Bank feed sync', desc: 'When new transactions are imported' },
  { id: 'payrun_reminder', label: 'Payrun reminder', desc: 'Two days before payment date' },
];

const CHANNELS = ['in_app', 'email', 'push'];

export function NotificationsTab() {
  // Local-only state until the notification-preferences endpoint exists.
  const [prefs, setPrefs] = useState(() => {
    const init = {};
    EVENTS.forEach((e, i) => {
      init[e.id] = { in_app: true, email: i % 2 === 0, push: i < 2 };
    });
    return init;
  });

  const toggle = (eventId, channel) => {
    setPrefs((p) => ({ ...p, [eventId]: { ...p[eventId], [channel]: !p[eventId][channel] } }));
  };

  return (
    <SettingsCard
      title="Notification preferences"
      desc="Choose how you want to be notified for each event. Saves locally until the server endpoint ships."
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
                  <Switch
                    checked={prefs[e.id][c]}
                    onCheckedChange={() => toggle(e.id, c)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </SettingsCard>
  );
}
