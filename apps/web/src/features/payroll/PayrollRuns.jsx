import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { SlideOver } from '@/components/ui/slide-over';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import {
  useStaff,
  usePayruns,
  usePayrun,
  useCreatePayrun,
  useProcessPayrun,
  useMarkPayrunPaid,
  useLodgeStp,
} from '@/lib/queries/payroll';
import { grossFor, taxFor, superFor, netFor, SUPER_RATE } from './calc';

const STATUS_TONE = { draft: 'slate', processed: 'blue', paid: 'green' };
const STP_META = {
  not_lodged: { tone: 'slate', label: 'STP not lodged' },
  pending: { tone: 'amber', label: 'STP ready to lodge' },
  lodged: { tone: 'green', label: 'STP lodged' },
};
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

// ── Payslip (client estimate, design-styled) ──
function Payslip({ staff }) {
  const gross = grossFor(staff);
  const tax = taxFor(staff);
  const sup = superFor(staff);
  const net = netFor(staff);
  const earnings =
    staff.pay_basis === 'salary'
      ? [{ label: 'Salary', qty: null, rate: null, amount: gross }]
      : [
          {
            label: 'Ordinary hours',
            qty: staff.standard_hours ?? null,
            rate: staff.pay_rate,
            amount: gross,
          },
        ];
  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
      <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
        <div>
          <p className="font-bold tracking-tight">{staff.name}</p>
          <p className="text-[11px] text-slate-400">
            {staff.job_title || '—'}
            {staff.super_fund_name ? ` · ${staff.super_fund_name}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Net pay</p>
          <p className="text-[20px] font-bold tabular-nums">{fmt.moneyFull(net)}</p>
        </div>
      </div>
      <div className="p-5">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-slate-400 text-[10px] uppercase tracking-wider">
              <th className="text-left font-semibold pb-2">Earnings</th>
              <th className="text-right font-semibold pb-2">Hours</th>
              <th className="text-right font-semibold pb-2">Rate</th>
              <th className="text-right font-semibold pb-2">Amount</th>
            </tr>
          </thead>
          <tbody>
            {earnings.map((l) => (
              <tr key={l.label}>
                <td className="py-1 text-slate-700">{l.label}</td>
                <td className="py-1 text-right font-mono text-slate-500">{l.qty ?? '—'}</td>
                <td className="py-1 text-right font-mono text-slate-500">
                  {l.rate ? fmt.moneyFull(l.rate) : '—'}
                </td>
                <td className="py-1 text-right font-mono font-medium text-slate-900">
                  {fmt.moneyFull(l.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="my-4 border-t border-dashed border-slate-200" />
        <div className="space-y-1.5 text-[13px]">
          <div className="flex justify-between text-slate-600">
            <span>Gross pay</span>
            <span className="font-mono">{fmt.moneyFull(gross)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>PAYG withholding</span>
            <span className="font-mono text-red-600">−{fmt.moneyFull(tax)}</span>
          </div>
          <div className="flex justify-between text-[15px] font-bold text-slate-900 pt-1">
            <span>Net pay</span>
            <span className="font-mono tabular-nums">{fmt.moneyFull(net)}</span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between px-3 py-2 rounded-lg bg-purple-50 border border-purple-100">
          <span className="text-[12px] text-purple-700 flex items-center gap-1.5">
            <I.piggy size={13} /> Super guarantee ({(SUPER_RATE * 100).toFixed(1)}%)
          </span>
          <span className="font-mono text-[13px] font-semibold text-purple-700">{fmt.moneyFull(sup)}</span>
        </div>
      </div>
    </div>
  );
}

// ── History list ──
export function PayRunHistory({ workspaceId, onStart, onOpen }) {
  const runsQ = usePayruns(workspaceId, {});
  const staffQ = useStaff(workspaceId, { status: 'active' });
  const rows = useMemo(() => (runsQ.data?.pages || []).flatMap((p) => p.data || []), [runsQ.data]);
  const activeCount = useMemo(
    () => (staffQ.data?.pages || []).flatMap((p) => p.data || []).length,
    [staffQ.data],
  );
  const draft = rows.find((r) => r.status === 'draft');
  const history = rows.filter((r) => r.status !== 'draft');

  return (
    <div className="space-y-4">
      <Card className="p-3 flex items-center justify-between">
        <p className="text-[13px] text-slate-500 px-1">{activeCount} active employees on payroll</p>
        <Button variant="primary" onClick={onStart}>
          <I.play size={14} className="mr-1" /> Start pay run
        </Button>
      </Card>

      {draft && (
        <Card className="p-4 border-dashed border-slate-300 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <I.calendar size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-slate-900">{draft.pay_number}</p>
              <Badge tone="slate" size="xs">
                Draft
              </Badge>
            </div>
            <p className="text-[12px] text-slate-500 mt-0.5">
              {draft.period_start} → {draft.period_end} · pay {draft.payment_date}
            </p>
          </div>
          <Button variant="primary" onClick={() => onOpen(draft.id)}>
            Open →
          </Button>
        </Card>
      )}

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Pay run</th>
                <th className="px-4 py-2.5 font-semibold">Period</th>
                <th className="px-4 py-2.5 font-semibold">Pay date</th>
                <th className="px-4 py-2.5 font-semibold text-right">Gross</th>
                <th className="px-4 py-2.5 font-semibold text-right">Net</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">STP</th>
                <th className="px-4 py-2.5 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {runsQ.isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No pay runs yet. Start your first run above.
                  </td>
                </tr>
              ) : (
                history.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => onOpen(r.id)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{r.pay_number}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {r.period_start} → {r.period_end}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.payment_date}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {fmt.moneyFull(r.gross_total)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {fmt.moneyFull(r.net_total)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[r.status]} size="xs" className="capitalize">
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {r.stp_status && r.stp_status !== 'not_lodged' && (
                        <Badge tone={STP_META[r.stp_status].tone} size="xs">
                          {r.stp_status === 'lodged' ? 'Lodged' : 'Pending'}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <I.chevRight size={15} className="text-slate-300" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ── Pay run wizard ──
const WIZARD_STEPS = ['Employees', 'Review', 'Approve & pay'];

export function PayRunWizard({ workspaceId, onExit }) {
  const staffQ = useStaff(workspaceId, { status: 'active' });
  const create = useCreatePayrun(workspaceId);
  const process = useProcessPayrun(workspaceId);
  const markPaid = useMarkPayrunPaid(workspaceId);

  const active = useMemo(() => (staffQ.data?.pages || []).flatMap((p) => p.data || []), [staffQ.data]);
  const [step, setStep] = useState(0);
  const [included, setIncluded] = useState(null); // null → default to all active
  const [dates, setDates] = useState({ period_start: today(), period_end: today(), payment_date: today() });
  const [done, setDone] = useState(null);
  const busy = create.isPending || process.isPending || markPaid.isPending;

  const includedIds = included ?? active.map((e) => e.id);
  const emps = active.filter((e) => includedIds.includes(e.id));
  const gross = round2(emps.reduce((s, e) => s + grossFor(e), 0));
  const tax = round2(emps.reduce((s, e) => s + taxFor(e), 0));
  const sup = round2(emps.reduce((s, e) => s + superFor(e), 0));
  const net = round2(gross - tax);

  const toggle = (id) =>
    setIncluded((v) => {
      const base = v ?? active.map((e) => e.id);
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });

  const finish = async () => {
    try {
      const res = await create.mutateAsync({
        ...dates,
        lines: includedIds.map((staff_id) => ({ staff_id })),
      });
      const run = res.data;
      await process.mutateAsync(run.id);
      await markPaid.mutateAsync({ id: run.id });
      setDone({
        count: emps.length,
        net: run.net_total ?? net,
        gross: run.gross_total ?? gross,
        tax: run.tax_total ?? tax,
        pay_number: run.pay_number,
      });
    } catch (err) {
      toast.error(err.message || 'Could not complete the pay run');
    }
  };

  if (done) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center">
        <div className="w-20 h-20 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-5 anim-slide-up">
          <I.checkCircle size={40} />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Pay run complete</h2>
        <p className="text-slate-500 mt-2">
          {done.pay_number} · {done.count} employees paid {fmt.moneyFull(done.net)}. Wages, PAYG and super
          journals posted.
        </p>
        <div className="grid grid-cols-3 gap-3 mt-6 text-left">
          {[
            ['Gross', done.gross],
            ['PAYG tax', done.tax],
            ['Net paid', done.net],
          ].map(([l, v]) => (
            <div key={l} className="px-3 py-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{l}</p>
              <p className="text-[16px] font-bold text-slate-900 tabular-nums mt-0.5">{fmt.moneyFull(v)}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-2 mt-7">
          <Button variant="primary" onClick={onExit}>
            Back to pay runs
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onExit}>
          <I.arrowLeft size={15} className="mr-1" /> Cancel
        </Button>
        <div className="flex-1" />
        <span className="text-[12px] text-slate-400 font-mono">
          {emps.length} of {active.length} employees
        </span>
      </div>

      <div className="flex items-center gap-2">
        {WIZARD_STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2 flex-1 last:flex-none">
            <div className={cn('flex items-center gap-2', i > step && 'opacity-50')}>
              <span
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold',
                  i < step
                    ? 'bg-emerald-500 text-white'
                    : i === step
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-200 text-slate-500',
                )}
              >
                {i < step ? <I.check size={14} /> : i + 1}
              </span>
              <span
                className={cn('text-[13px] font-medium', i === step ? 'text-slate-900' : 'text-slate-500')}
              >
                {s}
              </span>
            </div>
            {i < WIZARD_STEPS.length - 1 && <div className="flex-1 h-px bg-slate-200" />}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-3">
          <Card className="p-4">
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Period start</span>
                <Input
                  type="date"
                  value={dates.period_start}
                  onChange={(e) => setDates((d) => ({ ...d, period_start: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Period end</span>
                <Input
                  type="date"
                  value={dates.period_end}
                  onChange={(e) => setDates((d) => ({ ...d, period_end: e.target.value }))}
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Pay date</span>
                <Input
                  type="date"
                  value={dates.payment_date}
                  onChange={(e) => setDates((d) => ({ ...d, payment_date: e.target.value }))}
                />
              </label>
            </div>
          </Card>
          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Who&apos;s getting paid</p>
              <span className="text-[12px] text-slate-500">
                {includedIds.length} of {active.length} included
              </span>
            </div>
            <div className="divide-y divide-slate-50">
              {active.length === 0 ? (
                <p className="px-4 py-8 text-sm text-slate-400 text-center">
                  No active employees. Add staff before running payroll.
                </p>
              ) : (
                active.map((e) => (
                  <label
                    key={e.id}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/70 cursor-pointer"
                  >
                    <Checkbox checked={includedIds.includes(e.id)} onCheckedChange={() => toggle(e.id)} />
                    <Avatar name={e.name} size={32} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-900 truncate">{e.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {e.job_title || '—'} ·{' '}
                        {e.pay_basis === 'salary'
                          ? 'Salary'
                          : `${fmt.moneyFull(e.pay_rate)}/hr × ${e.standard_hours ?? 0}h`}
                      </p>
                    </div>
                    <span className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                      {fmt.moneyFull(grossFor(e))}
                    </span>
                  </label>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          <div className="flex gap-2.5 px-3.5 py-3 rounded-xl bg-blue-50 border border-blue-100 text-[13px] text-blue-800">
            <I.info size={16} className="shrink-0 mt-0.5 text-blue-600" />
            <span>
              Review each payslip before approving. Figures use the resident tax scales and a{' '}
              {(SUPER_RATE * 100).toFixed(1)}% super guarantee; the server recalculates them when the run is
              created.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {emps.map((e) => (
              <Payslip key={e.id} staff={e} />
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <Card className="p-6">
          <p className="text-sm font-bold text-slate-900 mb-4">Confirm &amp; pay</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {[
              ['Employees', emps.length, false],
              ['Gross', fmt.moneyFull(gross), false],
              ['PAYG tax', fmt.moneyFull(tax), false],
              ['Net pay', fmt.moneyFull(net), true],
            ].map(([l, v, hl]) => (
              <div
                key={l}
                className={cn(
                  'px-4 py-3.5 rounded-xl border',
                  hl ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 border-slate-100',
                )}
              >
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{l}</p>
                <p
                  className={cn(
                    'text-[19px] font-bold tabular-nums mt-0.5',
                    hl ? 'text-white' : 'text-slate-900',
                  )}
                >
                  {v}
                </p>
              </div>
            ))}
          </div>
          <div className="space-y-2.5 mb-5">
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-purple-50 border border-purple-100">
              <I.piggy size={18} className="text-purple-600" />
              <div className="flex-1">
                <p className="text-[13px] font-medium text-purple-900">Super accrued</p>
                <p className="text-[11px] text-purple-600">Posted to the super payable account</p>
              </div>
              <span className="font-mono font-semibold text-purple-700">{fmt.moneyFull(sup)}</span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <I.shieldCheck size={18} className="text-emerald-600" />
              <div className="flex-1">
                <p className="text-[13px] font-medium text-emerald-900">Post journals &amp; pay</p>
                <p className="text-[11px] text-emerald-600">Wages, PAYG and super, then the bank payment</p>
              </div>
              <Switch checked onCheckedChange={() => {}} />
            </div>
          </div>
          <div className="flex gap-2.5 px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-100 text-[13px] text-slate-600">
            <I.bank size={16} className="shrink-0 mt-0.5 text-slate-500" />
            <span>
              Net pay of {fmt.moneyFull(net)} will be recorded as paid to {emps.length} employees on{' '}
              {dates.payment_date}.
            </span>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => (step === 0 ? onExit() : setStep(step - 1))} disabled={busy}>
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-slate-500 mr-1">
            Net <span className="font-mono font-semibold text-slate-900">{fmt.moneyFull(net)}</span>
          </span>
          {step < 2 ? (
            <Button variant="primary" disabled={includedIds.length === 0} onClick={() => setStep(step + 1)}>
              Continue <I.arrowRight size={14} className="ml-1" />
            </Button>
          ) : (
            <Button variant="primary" onClick={finish} disabled={busy || includedIds.length === 0}>
              <I.checkCircle size={15} className="mr-1" /> {busy ? 'Processing…' : 'Approve & pay'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Historical / draft run detail ──
export function PayRunDetail({ id, workspaceId, onClose }) {
  const runQ = usePayrun(workspaceId, id);
  const process = useProcessPayrun(workspaceId);
  const markPaid = useMarkPayrunPaid(workspaceId);
  const lodge = useLodgeStp(workspaceId);
  const run = runQ.data?.data;
  const busy = process.isPending || markPaid.isPending || lodge.isPending;

  const doProcess = async () => {
    try {
      await process.mutateAsync(id);
      toast.success('Pay run processed');
    } catch (err) {
      toast.error(err.message || 'Could not process');
    }
  };
  const doPay = async () => {
    try {
      await markPaid.mutateAsync({ id });
      toast.success('Pay run marked paid');
    } catch (err) {
      toast.error(err.message || 'Could not mark paid');
    }
  };
  const doLodge = async () => {
    try {
      await lodge.mutateAsync(id);
      toast.success('Lodged with the ATO (STP)');
    } catch (err) {
      toast.error(err.message || 'Could not lodge STP');
    }
  };

  return (
    <SlideOver
      open={!!id}
      onClose={onClose}
      title={run?.pay_number || 'Pay run'}
      description={run ? `${run.period_start} → ${run.period_end} · pay ${run.payment_date}` : ''}
      icon={<I.banknote size={16} />}
      width="lg"
      footer={
        run && run.status !== 'paid' ? (
          <>
            <div className="flex-1" />
            {run.status === 'draft' && (
              <Button variant="primary" onClick={doProcess} disabled={busy}>
                <I.checkCircle size={14} className="mr-1" /> Process
              </Button>
            )}
            {run.status === 'processed' && run.stp_status !== 'lodged' && (
              <Button variant="outline" onClick={doLodge} disabled={busy}>
                <I.shieldCheck size={14} className="mr-1" /> Lodge STP
              </Button>
            )}
            {run.status === 'processed' && (
              <Button variant="primary" onClick={doPay} disabled={busy}>
                <I.bank size={14} className="mr-1" /> Mark paid
              </Button>
            )}
          </>
        ) : null
      }
    >
      {!run ? (
        <p className="py-8 text-center text-slate-400">Loading…</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone={STATUS_TONE[run.status]} className="capitalize">
              {run.status}
            </Badge>
            {STP_META[run.stp_status] && (
              <Badge tone={STP_META[run.stp_status].tone}>{STP_META[run.stp_status].label}</Badge>
            )}
            {run.paid_at && (
              <span className="text-[12px] text-slate-500">
                Paid {new Date(run.paid_at).toLocaleDateString('en-AU')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ['Gross', run.gross_total],
              ['PAYG tax', run.tax_total],
              ['Super', run.super_total],
              ['Net', run.net_total],
            ].map(([l, v]) => (
              <div key={l} className="px-3 py-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{l}</p>
                <p className="text-[16px] font-bold text-slate-900 tabular-nums mt-0.5">{fmt.moneyFull(v)}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 mb-2">Payslips ({(run.items || []).length})</p>
            <Card className="p-0 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2 font-semibold">Staff</th>
                    <th className="px-4 py-2 font-semibold text-right">Gross</th>
                    <th className="px-4 py-2 font-semibold text-right">PAYG</th>
                    <th className="px-4 py-2 font-semibold text-right">Super</th>
                    <th className="px-4 py-2 font-semibold text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {(run.items || []).map((it) => (
                    <tr key={it.id} className="border-b border-slate-50 last:border-0">
                      <td className="px-4 py-2 text-slate-900">{it.staff_name}</td>
                      <td className="px-4 py-2 text-right font-mono">{fmt.moneyFull(it.gross)}</td>
                      <td className="px-4 py-2 text-right font-mono text-red-600">
                        −{fmt.moneyFull(it.tax)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-purple-600">
                        {fmt.moneyFull(it.super)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-semibold">
                        {fmt.moneyFull(it.net)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      )}
    </SlideOver>
  );
}
