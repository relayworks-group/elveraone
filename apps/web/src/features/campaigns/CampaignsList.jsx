import { useCampaigns, flattenCampaigns, CAMPAIGN_STATUS_TONES } from '@/lib/queries/campaign';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

export function CampaignsList({ workspaceId, onCreate, onOpen }) {
  const query = useCampaigns(workspaceId, { limit: 100 });
  const campaigns = flattenCampaigns(query);

  if (query.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center text-slate-400">
        <I.refresh size={20} className="animate-spin" />
      </Card>
    );
  }

  if (campaigns.length === 0) {
    return (
      <Card className="p-12 text-center">
        <I.send size={28} className="text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-900">No campaigns yet</p>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Send an email or SMS broadcast to a customer segment.
        </p>
        <Button size="sm" variant="primary" onClick={onCreate}>
          <I.plus size={14} /> Create campaign
        </Button>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50/60 border-b border-slate-200">
            <tr className="text-left">
              {['Campaign', 'Channel', 'Status', 'Recipients', 'Sent', 'Failed'].map((h) => (
                <th
                  key={h}
                  className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {campaigns.map((c) => {
              const s = CAMPAIGN_STATUS_TONES[c.status] || CAMPAIGN_STATUS_TONES.draft;
              return (
                <tr
                  key={c.id}
                  onClick={() => onOpen(c)}
                  className="cursor-pointer transition-colors hover:bg-slate-50/60"
                >
                  <td className="px-4 py-3 align-middle font-semibold text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 align-middle">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                      {c.channel === 'sms' ? <I.smartphone size={13} /> : <I.mail size={13} />}
                      {c.channel === 'sms' ? 'SMS' : 'Email'}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <Badge tone={s.tone} size="sm">
                      {s.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums text-slate-700">
                    {c.recipients_count || 0}
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums text-emerald-700">
                    {c.sent_count || 0}
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums text-red-600">{c.failed_count || 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
