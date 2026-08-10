import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useSegments } from '@/lib/queries/customer';
import { useCreateCampaign, useUpdateCampaign } from '@/lib/queries/campaign';

const SMS_SEGMENT_LEN = 160;

const VARIABLES = [
  { token: '{{first_name}}', label: 'First name' },
  { token: '{{name}}', label: 'Full name' },
  { token: '{{store_name}}', label: 'Store name' },
  { token: '{{unsubscribe}}', label: 'Unsubscribe link' },
];

const ONEOFF = [
  { value: 'manual', label: 'One-off broadcast' },
  { value: 'all_customers', label: 'Send to all users' },
];
const AUTOMATIONS = [
  { value: 'new_customer', label: 'When a customer signs up' },
  { value: 'first_order', label: 'After a first order' },
  { value: 'post_purchase', label: 'After any purchase' },
  { value: 'abandoned_cart', label: 'Abandoned cart' },
  { value: 'inactive', label: 'Win back inactive customers' },
];

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

function Select({ value, onChange, children }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="mt-1 w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
    >
      {children}
    </select>
  );
}

const EMPTY = {
  name: '',
  channel: 'email',
  trigger: 'manual',
  segment_id: '',
  subject: '',
  body: '',
};

export function CampaignEditor({ workspaceId, campaign, onDone }) {
  const editing = !!campaign?.id;
  const create = useCreateCampaign(workspaceId);
  const update = useUpdateCampaign(workspaceId);
  const segmentsQ = useSegments(workspaceId);
  const segments = segmentsQ.data || [];
  const bodyRef = useRef(null);

  const [form, setForm] = useState(
    campaign
      ? {
          name: campaign.name || '',
          channel: campaign.channel || 'email',
          trigger: campaign.trigger || 'manual',
          segment_id: campaign.segment_id || '',
          subject: campaign.subject || '',
          body: campaign.body || '',
        }
      : EMPTY,
  );
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isEmail = form.channel === 'email';
  const busy = create.isPending || update.isPending;

  const smsLen = form.body.length;
  const smsSegments = Math.max(1, Math.ceil(smsLen / SMS_SEGMENT_LEN));
  const valid = form.name.trim() && form.body.trim() && (!isEmail || form.subject.trim());

  const insertVar = (token) => {
    const ta = bodyRef.current;
    const start = ta?.selectionStart ?? form.body.length;
    const end = ta?.selectionEnd ?? form.body.length;
    const next = form.body.slice(0, start) + token + form.body.slice(end);
    set({ body: next });
    requestAnimationFrame(() => {
      if (ta) {
        ta.focus();
        ta.selectionStart = ta.selectionEnd = start + token.length;
      }
    });
  };

  const save = async () => {
    if (!valid) {
      toast.error(isEmail ? 'Name, subject and message are required' : 'Name and message are required');
      return;
    }
    const body = {
      name: form.name.trim(),
      channel: form.channel,
      trigger: form.trigger,
      segment_id: form.segment_id || null,
      subject: isEmail ? form.subject.trim() : null,
      body: form.body,
    };
    try {
      if (editing) await update.mutateAsync({ id: campaign.id, ...body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Campaign updated' : 'Campaign created');
      onDone();
    } catch (err) {
      toast.error(err.message || 'Could not save campaign');
    }
  };

  return (
    <PageShell
      title={editing ? 'Edit campaign' : 'New campaign'}
      subtitle="Compose your message and choose who receives it."
      actions={
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onDone} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={busy || !valid}>
            {editing ? 'Save' : 'Create campaign'}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        {/* Settings */}
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <Field label="Campaign name">
              <Input
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Winter sale"
                autoFocus
              />
            </Field>
            <Field label="Channel">
              <div className="mt-1 grid grid-cols-2 gap-2">
                {[
                  { v: 'email', label: 'Email', icon: I.mail },
                  { v: 'sms', label: 'SMS', icon: I.smartphone },
                ].map((ch) => (
                  <button
                    key={ch.v}
                    onClick={() => set({ channel: ch.v })}
                    className={cn(
                      'flex items-center justify-center gap-1.5 h-9 rounded-md border text-sm font-medium transition-colors',
                      form.channel === ch.v
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300',
                    )}
                  >
                    <ch.icon size={15} /> {ch.label}
                  </button>
                ))}
              </div>
            </Field>
            <Field
              label="Trigger"
              hint={
                form.trigger !== 'manual' && form.trigger !== 'all_customers'
                  ? 'Automations are saved now and dispatch once event triggers are enabled.'
                  : undefined
              }
            >
              <Select
                value={form.trigger}
                onChange={(e) => {
                  const trigger = e.target.value;
                  // "Send to all users" targets everyone — clear any chosen segment.
                  set(trigger === 'all_customers' ? { trigger, segment_id: '' } : { trigger });
                }}
              >
                <optgroup label="One-off">
                  {ONEOFF.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Automations">
                  {AUTOMATIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </Field>
            {form.trigger === 'all_customers' ? (
              <Field label="Audience" hint="This campaign sends to every consented customer.">
                <div className="mt-1 flex items-center gap-1.5 h-9 px-3 rounded-md border border-slate-200 bg-slate-50 text-sm text-slate-600">
                  <I.users size={14} /> All consented customers
                </div>
              </Field>
            ) : (
              <Field label="Audience">
                <Select value={form.segment_id} onChange={(e) => set({ segment_id: e.target.value })}>
                  <option value="">All consented customers</option>
                  {segments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold text-slate-600 mb-2">Personalisation</p>
            <div className="flex flex-wrap gap-1.5">
              {VARIABLES.map((v) => (
                <button
                  key={v.token}
                  onClick={() => insertVar(v.token)}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-mono text-slate-600 hover:border-slate-300 hover:bg-white"
                  title={`Insert ${v.label}`}
                >
                  <I.plus size={11} /> {v.token}
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* Content + preview */}
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            {isEmail && (
              <Field label="Subject line">
                <Input
                  value={form.subject}
                  onChange={(e) => set({ subject: e.target.value })}
                  placeholder="Hi {{first_name}}, a treat for you"
                />
              </Field>
            )}
            <Field
              label="Message"
              hint={
                isEmail
                  ? undefined
                  : `${smsLen} characters · ${smsSegments} SMS segment${smsSegments > 1 ? 's' : ''}`
              }
            >
              <Textarea
                ref={bodyRef}
                value={form.body}
                onChange={(e) => set({ body: e.target.value })}
                rows={isEmail ? 12 : 6}
                placeholder={isEmail ? 'Write your email…' : 'Write your text message…'}
                className="mt-1 font-normal"
              />
            </Field>
          </Card>

          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2">
              <I.eye size={14} className="text-slate-400" />
              <p className="text-xs font-semibold text-slate-600">Preview</p>
            </div>
            <div className="p-4 bg-slate-50">
              {isEmail ? (
                <div className="mx-auto max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3 border-b border-slate-100">
                    <p className="text-[11px] text-slate-400">Subject</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {form.subject || <span className="text-slate-300">No subject yet</span>}
                    </p>
                  </div>
                  <div className="px-5 py-5 text-[13px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {form.body || (
                      <span className="text-slate-300">Your email content will appear here…</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-xs">
                  <div className="bg-slate-900 text-white rounded-2xl rounded-bl-md px-4 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap">
                    {form.body || <span className="text-slate-400">Your text message…</span>}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
