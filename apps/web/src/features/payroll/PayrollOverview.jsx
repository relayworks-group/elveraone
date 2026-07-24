import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import {
  useStaff,
  usePayruns,
  useSuperContributions,
  useMarkSuperPaid,
  useCreateSuperContribution,
} from '@/lib/queries/payroll';
import { grossFor, taxFor, superFor, periodsPerYear, SUPER_RATE } from './calc';
import { StatCard } from './StatCard';

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function NextRunHero({ activeStaff, draft, onStart, onView }) {
  const gross = round2(activeStaff.reduce((s, e) => s + grossFor(e), 0));
  const tax = round2(activeStaff.reduce((s, e) => s + taxFor(e), 0));
  const sup = round2(activeStaff.reduce((s, e) => s + superFor(e), 0));
  const net = round2(gross - tax);

  return (
    <div className="rounded-2xl bg-slate-900 text-white p-6 relative overflow-hidden">
      <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Badge tone="dark" className="!bg-white/10 !text-white gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />{' '}
              {draft ? 'Draft pay run' : 'Next pay run'}
            </Badge>
            {draft && <span className="text-[12px] text-slate-400">{draft.pay_number}</span>}
          </div>
          <h2 className="text-[28px] font-bold tracking-tight mt-3 leading-none">
            {draft ? `Pay ${draft.payment_date}` : `${activeStaff.length} employees ready to pay`}
          </h2>
          <p className="text-slate-400 text-[13px] mt-2">
            {draft
              ? `${draft.period_start} → ${draft.period_end} · continue the draft to review and pay`
              : 'Projected on the resident tax scales — start a run to lock in the figures.'}
          </p>
          <div className="flex items-center gap-3 mt-5">
            <Button variant="primary" size="lg" onClick={onStart}>
              <I.play size={15} className="mr-1" /> {draft ? 'Continue pay run' : 'Start pay run'}
            </Button>
            <Button variant="ghost" size="lg" className="!text-slate-300 hover:!bg-white/10" onClick={onView}>
              View pay runs
            </Button>
          </div>
        </div>
        <div className="lg:w-[320px] shrink-0 grid grid-cols-2 gap-3">
          {[
            { l: 'Gross', v: draft ? draft.gross_total : gross, primary: true },
            { l: 'PAYG tax', v: draft ? draft.tax_total : tax },
            { l: 'Super', v: draft ? draft.super_total : sup },
            { l: 'Net pay', v: draft ? draft.net_total : net, primary: true },
          ].map((x) => (
            <div
              key={x.l}
              className={cn(
                'rounded-xl p-3.5 border',
                x.primary ? 'bg-white/[0.08] border-white/10' : 'bg-white/[0.03] border-white/[0.06]',
              )}
            >
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{x.l}</p>
              <p className="text-[19px] font-bold tabular-nums mt-1 leading-none">{fmt.moneyFull(x.v)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AddSuperModal({ open, onClose, workspaceId }) {
  const create = useCreateSuperContribution(workspaceId);
  const [form, setForm] = useState({ fund_name: '', quarter: '', amount: '', due_date: '' });
  const [seed, setSeed] = useState(false);
  if (open && !seed) {
    setSeed(true);
    setForm({ fund_name: '', quarter: '', amount: '', due_date: '' });
  }
  if (!open && seed) setSeed(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.fund_name.trim() || !(Number(form.amount) > 0)) {
      toast.error('Fund and a positive amount are required');
      return;
    }
    try {
      await create.mutateAsync({
        fund_name: form.fund_name.trim(),
        quarter: form.quarter.trim() || null,
        amount: Number(form.amount),
        due_date: form.due_date || null,
      });
      toast.success('Super contribution accrued');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not add contribution');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Accrue super contribution">
      <div className="space-y-3">
        <label className="block">
          <span className="text-xs font-medium text-slate-500">Super fund</span>
          <Input
            value={form.fund_name}
            onChange={(e) => set('fund_name', e.target.value)}
            placeholder="AustralianSuper"
            autoFocus
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-500">Quarter</span>
            <Input
              value={form.quarter}
              onChange={(e) => set('quarter', e.target.value)}
              placeholder="2026-Q2"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-500">Amount</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.amount}
              onChange={(e) => set('amount', e.target.value)}
            />
          </label>
        </div>
        <label className="block">
          <span className="text-xs font-medium text-slate-500">Due date</span>
          <Input type="date" value={form.due_date} onChange={(e) => set('due_date', e.target.value)} />
        </label>
        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={submit} disabled={create.isPending}>
            Accrue
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function SuperCard({ workspaceId }) {
  const superQ = useSuperContributions(workspaceId, {});
  const markPaid = useMarkSuperPaid(workspaceId);
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => (superQ.data?.pages || []).flatMap((p) => p.data || []), [superQ.data]);

  const pay = async (r) => {
    if (!window.confirm(`Mark ${fmt.moneyFull(r.amount)} to ${r.fund_name} as paid?`)) return;
    try {
      await markPaid.mutateAsync({ id: r.id, body: {} });
      toast.success('Super marked paid');
    } catch (err) {
      toast.error(err.message || 'Could not mark paid');
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <I.piggy size={18} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Superannuation</p>
            <p className="text-[11px] text-slate-400">{(SUPER_RATE * 100).toFixed(1)}% guarantee</p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <I.plus size={13} className="mr-1" /> Accrue
        </Button>
      </div>
      <div className="space-y-2.5">
        {rows.length === 0 ? (
          <p className="text-[13px] text-slate-400 text-center py-6">No super contributions accrued yet.</p>
        ) : (
          rows.map((b) => {
            const paid = b.status === 'paid';
            return (
              <div
                key={b.id}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-slate-100 bg-slate-50/60"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-slate-900 truncate">{b.fund_name}</p>
                  <p className="text-[11px] text-slate-500">
                    {b.quarter || 'Contribution'}
                    {paid ? ` · paid ${b.paid_date || ''}` : b.due_date ? ` · due ${b.due_date}` : ''}
                  </p>
                </div>
                <span className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                  {fmt.moneyFull(b.amount)}
                </span>
                {paid ? (
                  <Badge tone="green" size="xs">
                    Paid
                  </Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => pay(b)} disabled={markPaid.isPending}>
                    Pay now
                  </Button>
                )}
              </div>
            );
          })
        )}
      </div>
      <AddSuperModal open={adding} onClose={() => setAdding(false)} workspaceId={workspaceId} />
    </Card>
  );
}

function StpCard({ runs, reportedStaff }) {
  const lodged = runs.filter((r) => r.stp_status === 'lodged').length;
  const pending = runs.filter((r) => r.stp_status === 'pending').length;
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <I.shieldCheck size={18} />
        </div>
        <div>
          <p className="text-sm font-bold text-slate-900">Single Touch Payroll</p>
          <p className="text-[11px] text-slate-400">Lodgement to the ATO</p>
        </div>
        <div className="flex-1" />
        <Badge tone={pending > 0 ? 'amber' : 'green'} className="gap-1.5">
          <span className={cn('w-1.5 h-1.5 rounded-full', pending > 0 ? 'bg-amber-500' : 'bg-emerald-500')} />
          {pending > 0 ? `${pending} to lodge` : 'Up to date'}
        </Badge>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="px-2 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-[20px] font-bold text-slate-900 tabular-nums">{lodged}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Runs lodged</p>
        </div>
        <div className="px-2 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-[20px] font-bold text-slate-900 tabular-nums">{reportedStaff}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Reported staff</p>
        </div>
        <div className="px-2 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-[20px] font-bold text-amber-600 tabular-nums">{pending}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Pending</p>
        </div>
      </div>
      <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
        Processing a pay run readies it for STP; finalising it lodges the run with the ATO. Year-to-date
        figures flow to each employee&apos;s income statement.
      </p>
    </Card>
  );
}

export function PayrollOverview({ workspaceId, onStartRun, onOpenRuns }) {
  const staffQ = useStaff(workspaceId, {});
  const runsQ = usePayruns(workspaceId, {});
  const staff = useMemo(() => (staffQ.data?.pages || []).flatMap((p) => p.data || []), [staffQ.data]);
  const runs = useMemo(() => (runsQ.data?.pages || []).flatMap((p) => p.data || []), [runsQ.data]);

  const activeStaff = useMemo(() => staff.filter((e) => e.status === 'active'), [staff]);
  const draft = useMemo(() => runs.find((r) => r.status === 'draft') || null, [runs]);

  const monthlyGross = round2(
    activeStaff.reduce((s, e) => s + grossFor(e) * (periodsPerYear(e.pay_frequency) / 12), 0),
  );
  const ytdGross = round2(
    runs
      .filter((r) => r.status === 'paid' || r.status === 'processed')
      .reduce((s, r) => s + r.gross_total, 0),
  );

  return (
    <div className="space-y-4">
      <NextRunHero activeStaff={activeStaff} draft={draft} onStart={onStartRun} onView={onOpenRuns} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Employees"
          value={activeStaff.length}
          sub={`${staff.length - activeStaff.length} inactive`}
          icon={I.users}
          tone="blue"
        />
        <StatCard
          label="Monthly payroll"
          value={fmt.money(monthlyGross)}
          sub="gross, est."
          icon={I.banknote}
          tone="slate"
        />
        <StatCard
          label="Next pay"
          value={draft ? draft.payment_date : '—'}
          sub={draft ? 'draft scheduled' : 'no draft run'}
          icon={I.calendar}
          tone="amber"
        />
        <StatCard
          label="Paid to date"
          value={fmt.money(ytdGross)}
          sub="gross, settled runs"
          icon={I.trend}
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SuperCard workspaceId={workspaceId} />
        <StpCard runs={runs} reportedStaff={activeStaff.length} />
      </div>
    </div>
  );
}
