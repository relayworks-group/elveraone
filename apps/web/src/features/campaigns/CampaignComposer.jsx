import { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { useCreateCampaign, useUpdateCampaign, useSendCampaign } from '@/lib/queries/campaign';
import { useSegments, flattenSegments } from '@/lib/queries/customer-segment';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

export function CampaignComposer({ workspaceId, campaign, onDone }) {
  const isEdit = !!campaign;
  const readOnly = isEdit && !['draft', 'scheduled', 'failed'].includes(campaign.status);

  const [name, setName] = useState(campaign?.name || '');
  const [channel, setChannel] = useState(campaign?.channel || 'email');
  const [segmentId, setSegmentId] = useState(campaign?.segment_id || '');
  const [subject, setSubject] = useState(campaign?.subject || '');
  const [body, setBody] = useState(campaign?.body || '');
  const [testTo, setTestTo] = useState('');

  const segmentsQuery = useSegments(workspaceId, { limit: 100 });
  const segments = flattenSegments(segmentsQuery);

  const createCampaign = useCreateCampaign(workspaceId);
  const updateCampaign = useUpdateCampaign(workspaceId);
  const sendCampaign = useSendCampaign(workspaceId);
  const busy = createCampaign.isPending || updateCampaign.isPending || sendCampaign.isPending;

  const buildPayload = () => ({
    name: name.trim(),
    channel,
    subject: channel === 'email' ? subject.trim() || null : null,
    body: body.trim(),
    segment_id: segmentId || null,
  });

  const validate = () => {
    if (!name.trim()) return 'Give the campaign a name';
    if (!body.trim()) return 'Write a message body';
    if (channel === 'email' && !subject.trim()) return 'Email campaigns need a subject';
    return null;
  };

  // Persist the campaign (create or update) and return its id.
  const persist = async () => {
    if (isEdit) {
      await updateCampaign.mutateAsync({ id: campaign.id, ...buildPayload() });
      return campaign.id;
    }
    const created = await createCampaign.mutateAsync(buildPayload());
    return created?.data?.id;
  };

  const handleSaveDraft = async () => {
    const err = validate();
    if (err) return toast.error(err);
    try {
      await persist();
      toast.success('Campaign saved');
      onDone();
    } catch (e) {
      toast.error(e.message || 'Failed to save campaign');
    }
  };

  const handleSend = async () => {
    const err = validate();
    if (err) return toast.error(err);
    try {
      const id = await persist();
      await sendCampaign.mutateAsync({ id });
      toast.success('Campaign is sending');
      onDone();
    } catch (e) {
      toast.error(e.message || 'Failed to send campaign');
    }
  };

  const handleTest = async () => {
    if (!testTo.trim()) return toast.error('Enter a test recipient');
    const err = validate();
    if (err) return toast.error(err);
    try {
      const id = await persist();
      await sendCampaign.mutateAsync({ id, test_to: testTo.trim() });
      toast.success(`Test sent to ${testTo.trim()}`);
    } catch (e) {
      toast.error(e.message || 'Failed to send test');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onDone}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        {!readOnly && (
          <div className="flex items-center gap-2">
            <Button size="md" variant="outline" onClick={handleSaveDraft} disabled={busy}>
              Save draft
            </Button>
            <Button size="md" variant="primary" onClick={handleSend} disabled={busy}>
              <I.send size={14} /> Send now
            </Button>
          </div>
        )}
      </div>

      {readOnly && (
        <Card className="p-3 bg-slate-50 border-slate-200">
          <p className="text-sm text-slate-600">
            This campaign is <strong>{campaign.status}</strong> and can no longer be edited.
          </p>
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-700">Campaign name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Spring sale announcement"
            disabled={readOnly}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-700">Channel</Label>
          <div className="flex gap-2">
            {[
              { id: 'email', label: 'Email', icon: I.mail },
              { id: 'sms', label: 'SMS', icon: I.smartphone },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                disabled={readOnly || isEdit}
                onClick={() => setChannel(ch.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border transition-colors disabled:opacity-60',
                  channel === ch.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300',
                )}
              >
                <ch.icon size={14} /> {ch.label}
              </button>
            ))}
          </div>
          {isEdit && <p className="text-[11px] text-slate-400">Channel can&rsquo;t change after creation.</p>}
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-700">Audience</Label>
          <NativeSelect value={segmentId} onChange={(e) => setSegmentId(e.target.value)} disabled={readOnly}>
            <option value="">All subscribed customers</option>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.kind})
              </option>
            ))}
          </NativeSelect>
        </div>

        {channel === 'email' && (
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Subject</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Don't miss our spring sale"
              disabled={readOnly}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-700">
            {channel === 'email' ? 'Message (HTML or text)' : 'Message'}
          </Label>
          <Textarea
            rows={channel === 'email' ? 8 : 4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={channel === 'email' ? 'Hi {{name}}, …' : 'Hi {{name}}, …'}
            disabled={readOnly}
          />
          <p className="text-[11px] text-slate-400">
            Personalise with {'{{name}}'}, {'{{first_name}}'}, {'{{email}}'} or {'{{company}}'}.
          </p>
        </div>
      </Card>

      {!readOnly && (
        <Card className="p-5 space-y-2">
          <Label className="text-xs font-medium text-slate-700">Send a test</Label>
          <div className="flex gap-2">
            <Input
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder={channel === 'email' ? 'you@example.com' : '+61400000000'}
            />
            <Button size="md" variant="outline" onClick={handleTest} disabled={busy}>
              Send test
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
