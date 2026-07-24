import { useMemo } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SlideOver } from '@/components/ui/slide-over';
import { I } from '@/components/ui/icon';
import { useSegments } from '@/lib/queries/customer';
import { useSendCampaign } from '@/lib/queries/campaign';

/**
 * Confirm-and-send a one-off campaign. The audience is resolved server-side
 * from the campaign's segment (consent-gated), so this is a confirmation — not
 * an ad-hoc recipient picker.
 */
export function SendCampaignModal({ workspaceId, campaign, onClose }) {
  const send = useSendCampaign(workspaceId);
  const segmentsQ = useSegments(workspaceId);

  const audience = useMemo(() => {
    if (!campaign?.segment_id) return 'All consented customers';
    const segments = segmentsQ.data || [];
    return segments.find((s) => s.id === campaign.segment_id)?.name || 'the selected segment';
  }, [campaign, segmentsQ.data]);

  if (!campaign) return null;
  const isEmail = campaign.channel === 'email';

  const doSend = async () => {
    try {
      await send.mutateAsync(campaign.id);
      toast.success('Campaign is sending', { description: `${campaign.name} → ${audience}` });
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not send campaign');
    }
  };

  return (
    <SlideOver
      open={!!campaign}
      onClose={onClose}
      title={`Send “${campaign.name}”`}
      description={`${isEmail ? 'Email' : 'SMS'} · confirm the audience`}
      icon={isEmail ? <I.mail size={16} /> : <I.smartphone size={16} />}
      width="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={send.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={doSend} disabled={send.isPending}>
            <I.send size={14} className="mr-1" /> {send.isPending ? 'Sending…' : 'Send now'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
            <I.users size={13} /> Audience
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-900">{audience}</p>
          <p className="mt-1 text-[12px] text-slate-500">
            Only customers who consented to marketing and haven’t unsubscribed will receive this — as required
            by the Spam Act.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
            {isEmail ? <I.mail size={13} /> : <I.smartphone size={13} />} Message
          </div>
          {isEmail && campaign.subject && (
            <p className="mt-1 text-sm font-semibold text-slate-900">{campaign.subject}</p>
          )}
          <p className="mt-1 text-[13px] text-slate-600 leading-relaxed whitespace-pre-wrap line-clamp-6">
            {campaign.body}
          </p>
        </div>

        <div className="flex gap-2.5 px-3.5 py-3 rounded-xl bg-blue-50 border border-blue-100 text-[13px] text-blue-800">
          <I.info size={16} className="shrink-0 mt-0.5 text-blue-600" />
          <span>
            Sending happens in the background. Delivery counts on the campaign card update as recipients are
            processed.
          </span>
        </div>
      </div>
    </SlideOver>
  );
}
