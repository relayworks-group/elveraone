import { useCampaignSends, flattenSends, CAMPAIGN_STATUS_TONES } from '@/lib/queries/campaign';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

const SEND_TONES = {
  sent: 'green',
  delivered: 'green',
  queued: 'blue',
  failed: 'red',
  skipped: 'slate',
};

function fmtWhen(d) {
  if (!d) return '';
  const dt = new Date(d);
  return Number.isNaN(dt.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' }).format(dt);
}

export function CampaignSendResults({ workspaceId, campaign, onBack, onDelete, onResend, resending }) {
  const query = useCampaignSends(workspaceId, campaign.id);
  const sends = flattenSends(query);
  const status = CAMPAIGN_STATUS_TONES[campaign.status] || CAMPAIGN_STATUS_TONES.draft;
  const canRetry = campaign.status === 'sending' || campaign.status === 'failed';

  const stats = [
    { l: 'Recipients', v: campaign.recipients_count || 0, tone: 'text-slate-900' },
    { l: 'Sent', v: campaign.sent_count || 0, tone: 'text-emerald-700' },
    { l: 'Failed', v: campaign.failed_count || 0, tone: 'text-red-600' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          {canRetry && (
            <Button size="md" variant="primary" onClick={() => onResend(campaign)} disabled={resending}>
              <I.refresh size={14} /> {resending ? 'Re-queuing…' : 'Retry send'}
            </Button>
          )}
          <Button size="md" variant="outline" onClick={() => onDelete(campaign)}>
            <I.trash size={14} /> Delete
          </Button>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{campaign.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1.5">
              {campaign.channel === 'sms' ? <I.smartphone size={12} /> : <I.mail size={12} />}
              {campaign.channel === 'sms' ? 'SMS' : 'Email'} campaign
            </p>
          </div>
          <Badge tone={status.tone} size="sm">
            {status.label}
          </Badge>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4">
          {stats.map((s) => (
            <div key={s.l}>
              <p className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">{s.l}</p>
              <p className={`text-2xl font-bold tabular-nums ${s.tone}`}>{s.v}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Delivery log</h3>
        </div>
        {query.isLoading ? (
          <div className="flex justify-center py-8 text-slate-400">
            <I.refresh size={18} className="animate-spin" />
          </div>
        ) : sends.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">
            No delivery records yet. They appear once the campaign sends.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Recipient', 'Status', 'When', 'Detail'].map((h) => (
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
                {sends.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 align-middle font-mono text-[11px] text-slate-500">
                      {s.customer_id?.slice(-8)}
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <Badge tone={SEND_TONES[s.status] || 'slate'} size="sm">
                        {s.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 align-middle text-[11px] text-slate-500">
                      {fmtWhen(s.sent_at)}
                    </td>
                    <td className="px-4 py-2.5 align-middle text-[11px] text-slate-500 max-w-[240px] truncate">
                      {s.error || s.provider_message_id || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {query.hasNextPage && (
          <div className="flex justify-center p-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
