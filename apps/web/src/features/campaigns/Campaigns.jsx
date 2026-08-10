import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useCampaigns, useCreateCampaign, useDeleteCampaign } from '@/lib/queries/campaign';
import { CampaignEditor } from './CampaignEditor';
import { SendCampaignModal } from './SendCampaignModal';

const STATUS_TONE = {
  draft: 'slate',
  scheduled: 'blue',
  sending: 'amber',
  sent: 'green',
  paused: 'slate',
  failed: 'red',
};

const TRIGGER_LABEL = {
  manual: 'One-off',
  all_customers: 'All users',
  new_customer: 'New customer',
  first_order: 'First order',
  order_confirmation: 'Order confirmation',
  post_purchase: 'Post-purchase',
  abandoned_cart: 'Abandoned cart',
  inactive: 'Win-back',
};

// One-off broadcasts (sent directly by the operator) vs. event automations.
const isOneOff = (trigger) => trigger === 'manual' || trigger === 'all_customers';

function StatCard({ label, value, sub, icon: Ic, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[tone])}>
          <Ic size={18} />
        </div>
      </div>
      <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-1.5">{sub}</p>}
    </Card>
  );
}

function CardMenu({ campaign, onEdit, onSend, onDuplicate, onDelete }) {
  const [open, setOpen] = useState(false);
  const canSend = isOneOff(campaign.trigger) && ['draft', 'failed'].includes(campaign.status);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
      >
        <I.moreV size={16} />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-10 w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1 anim-fade">
          <button
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onMouseDown={() => onEdit(campaign)}
          >
            <I.edit size={14} /> Edit
          </button>
          {canSend && (
            <button
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onMouseDown={() => onSend(campaign)}
            >
              <I.send size={14} /> Send
            </button>
          )}
          <button
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onMouseDown={() => onDuplicate(campaign)}
          >
            <I.copy size={14} /> Duplicate
          </button>
          <button
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            onMouseDown={() => onDelete(campaign)}
          >
            <I.trash size={14} /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function CampaignCard({ campaign: c, onEdit, onSend, onDuplicate, onDelete }) {
  const isEmail = c.channel === 'email';
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
            isEmail ? 'bg-blue-50 text-blue-600' : 'bg-purple-50 text-purple-600',
          )}
        >
          {isEmail ? <I.mail size={18} /> : <I.smartphone size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <button onClick={() => onEdit(c)} className="text-left block w-full">
            <p className="font-semibold text-slate-900 truncate hover:underline">{c.name}</p>
          </button>
          <p className="text-[11px] text-slate-400 truncate">
            {isEmail && c.subject ? c.subject : TRIGGER_LABEL[c.trigger] || c.trigger}
          </p>
        </div>
        <CardMenu
          campaign={c}
          onEdit={onEdit}
          onSend={onSend}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      </div>

      <div className="flex items-center gap-2">
        <Badge tone={STATUS_TONE[c.status]} size="xs" className="capitalize">
          {c.status}
        </Badge>
        <Badge tone="slate" size="xs">
          {isEmail ? 'Email' : 'SMS'}
        </Badge>
        {!isOneOff(c.trigger) && (
          <Badge tone="blue" size="xs">
            Automation
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
        {[
          ['Recipients', c.recipients_count, I.users],
          ['Sent', c.sent_count, I.send],
          ['Failed', c.failed_count, I.info],
        ].map(([label, value, Ic]) => (
          <div key={label} className="pt-2">
            <div className="flex items-center gap-1 text-slate-400">
              <Ic size={12} />
              <span className="text-[10px] uppercase tracking-wider font-semibold">{label}</span>
            </div>
            <p
              className={cn(
                'font-mono text-sm font-semibold tabular-nums mt-0.5',
                label === 'Failed' && value > 0 ? 'text-red-600' : 'text-slate-900',
              )}
            >
              {fmt.num(value || 0)}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function ConfirmDelete({ campaign, onClose, onConfirm, busy }) {
  return (
    <Modal
      open={!!campaign}
      onClose={onClose}
      title="Delete campaign?"
      description={campaign ? `"${campaign.name}" will be permanently removed. This can't be undone.` : ''}
      tone="red"
      icon={<I.trash size={18} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            Delete
          </Button>
        </>
      }
    />
  );
}

export function Campaigns() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const campaignsQ = useCampaigns(workspaceId, {});
  const create = useCreateCampaign(workspaceId);
  const del = useDeleteCampaign(workspaceId);

  const [view, setView] = useState('list'); // 'list' | 'editor'
  const [editing, setEditing] = useState(null);
  const [sending, setSending] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const rows = useMemo(() => (campaignsQ.data?.pages || []).flatMap((p) => p.data || []), [campaignsQ.data]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      email: rows.filter((c) => c.channel === 'email').length,
      sms: rows.filter((c) => c.channel === 'sms').length,
      automation: rows.filter((c) => !isOneOff(c.trigger)).length,
      oneoff: rows.filter((c) => isOneOff(c.trigger)).length,
      draft: rows.filter((c) => c.status === 'draft').length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((c) => {
      if (q && !`${c.name} ${c.subject || ''}`.toLowerCase().includes(q)) return false;
      if (filter === 'email') return c.channel === 'email';
      if (filter === 'sms') return c.channel === 'sms';
      if (filter === 'automation') return !isOneOff(c.trigger);
      if (filter === 'oneoff') return isOneOff(c.trigger);
      if (filter === 'draft') return c.status === 'draft';
      return true;
    });
  }, [rows, search, filter]);

  const totals = useMemo(
    () => ({
      sent: rows.reduce((s, c) => s + (c.sent_count || 0), 0),
      recipients: rows.reduce((s, c) => s + (c.recipients_count || 0), 0),
      drafts: rows.filter((c) => c.status === 'draft').length,
    }),
    [rows],
  );

  const openNew = () => {
    setEditing(null);
    setView('editor');
  };
  const openEdit = (c) => {
    setEditing(c);
    setView('editor');
  };

  const duplicate = async (c) => {
    try {
      await create.mutateAsync({
        name: `${c.name} (copy)`,
        channel: c.channel,
        trigger: c.trigger,
        segment_id: c.segment_id || null,
        subject: c.subject || null,
        body: c.body,
      });
      toast.success('Campaign duplicated');
    } catch (err) {
      toast.error(err.message || 'Could not duplicate');
    }
  };

  const doDelete = async () => {
    try {
      await del.mutateAsync(deleting.id);
      toast.success('Campaign deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete');
    }
  };

  if (view === 'editor') {
    return (
      <CampaignEditor
        workspaceId={workspaceId}
        campaign={editing}
        onDone={() => {
          setView('list');
          setEditing(null);
        }}
      />
    );
  }

  const FILTER_TABS = [
    { id: 'all', label: 'All' },
    { id: 'email', label: 'Email' },
    { id: 'sms', label: 'SMS' },
    { id: 'automation', label: 'Automations' },
    { id: 'oneoff', label: 'One-off' },
    { id: 'draft', label: 'Drafts' },
  ];

  return (
    <PageShell
      title="Email & SMS"
      subtitle="Create one-off broadcasts and reach your customers across email and SMS."
      actions={
        <Button variant="primary" onClick={openNew}>
          <I.plus size={14} className="mr-1" /> Create campaign
        </Button>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Messages sent"
          value={fmt.num(totals.sent)}
          sub="delivered to customers"
          icon={I.send}
          tone="slate"
        />
        <StatCard
          label="Campaigns"
          value={counts.all}
          sub={`${counts.email} email · ${counts.sms} SMS`}
          icon={I.mail}
          tone="blue"
        />
        <StatCard
          label="Recipients reached"
          value={fmt.num(totals.recipients)}
          sub="across all sends"
          icon={I.users}
          tone="green"
        />
        <StatCard label="Drafts" value={totals.drafts} sub="not yet sent" icon={I.edit} tone="amber" />
      </div>

      <Card className="p-3">
        <div className="relative">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search campaigns…"
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center gap-1.5 mt-3 flex-wrap">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={cn(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium border transition-colors',
                filter === t.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              )}
            >
              {t.label}
              <span
                className={cn(
                  'text-[10px] font-mono px-1 rounded',
                  filter === t.id ? 'bg-white/20' : 'text-slate-400',
                )}
              >
                {counts[t.id] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </Card>

      {campaignsQ.isLoading ? (
        <Card className="p-12 text-center text-slate-400">Loading…</Card>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <I.mail size={28} className="mx-auto text-slate-300" />
          <p className="mt-3 font-semibold text-slate-900">No campaigns here yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create your first email or SMS campaign to reach customers.
          </p>
          <Button variant="primary" className="mt-4" onClick={openNew}>
            <I.plus size={14} className="mr-1" /> Create campaign
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((c) => (
            <CampaignCard
              key={c.id}
              campaign={c}
              onEdit={openEdit}
              onSend={setSending}
              onDuplicate={duplicate}
              onDelete={setDeleting}
            />
          ))}
        </div>
      )}

      <SendCampaignModal workspaceId={workspaceId} campaign={sending} onClose={() => setSending(null)} />
      <ConfirmDelete
        campaign={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={doDelete}
        busy={del.isPending}
      />
    </PageShell>
  );
}
