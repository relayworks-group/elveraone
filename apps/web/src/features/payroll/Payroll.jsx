import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { SlideOver } from '@/components/ui/slide-over';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import {
  useStaff,
  useStaffDetail,
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
} from '@/lib/queries/payroll';
import { grossFor, taxFor, superFor, netFor, SUPER_RATE } from './calc';
import { StatCard } from './StatCard';
import { PayrollOverview } from './PayrollOverview';
import { PayRunHistory, PayRunWizard, PayRunDetail } from './PayrollRuns';

const TABS = [
  { id: 'overview', label: 'Overview', path: '/payroll', icon: I.home },
  { id: 'payruns', label: 'Pay runs', path: '/payroll/payruns', icon: I.banknote },
  { id: 'employees', label: 'Employees', path: '/payroll/employees', icon: I.users },
];

const EMPTY_STAFF = {
  name: '',
  email: '',
  job_title: '',
  pay_basis: 'salary',
  pay_rate: '',
  standard_hours: '',
  pay_frequency: 'fortnightly',
  super_fund_name: '',
  super_rate: '',
  status: 'active',
  tfn: '',
  bank_bsb: '',
  bank_account: '',
};

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="mt-1 w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function StaffModal({ open, onClose, initial, workspaceId }) {
  const editing = !!initial?.id;
  const create = useCreateStaff(workspaceId);
  const update = useUpdateStaff(workspaceId);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [seed, setSeed] = useState(null);
  if (open && seed !== (initial?.id || 'new')) {
    setSeed(initial?.id || 'new');
    setForm(
      initial
        ? {
            ...EMPTY_STAFF,
            name: initial.name || '',
            email: initial.email || '',
            job_title: initial.job_title || '',
            pay_basis: initial.pay_basis,
            pay_rate: String(initial.pay_rate ?? ''),
            standard_hours: initial.standard_hours != null ? String(initial.standard_hours) : '',
            pay_frequency: initial.pay_frequency,
            super_fund_name: initial.super_fund_name || '',
            super_rate: initial.super_rate != null ? String(initial.super_rate) : '',
            status: initial.status,
            tfn: '',
            bank_bsb: '',
            bank_account: '',
          }
        : EMPTY_STAFF,
    );
  }
  if (!open && seed !== null) setSeed(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const busy = create.isPending || update.isPending;

  const submit = async () => {
    if (!form.name.trim() || !(Number(form.pay_rate) >= 0)) {
      toast.error('Name and a pay rate are required');
      return;
    }
    // Only send sensitive fields when the operator actually entered them.
    const body = {
      name: form.name.trim(),
      email: form.email || null,
      job_title: form.job_title || null,
      pay_basis: form.pay_basis,
      pay_rate: Number(form.pay_rate),
      standard_hours: form.standard_hours === '' ? null : Number(form.standard_hours),
      pay_frequency: form.pay_frequency,
      super_fund_name: form.super_fund_name || null,
      super_rate: form.super_rate === '' ? null : Number(form.super_rate),
      status: form.status,
    };
    if (form.tfn.trim()) body.tfn = form.tfn.trim();
    if (form.bank_bsb.trim()) body.bank_bsb = form.bank_bsb.trim();
    if (form.bank_account.trim()) body.bank_account = form.bank_account.trim();
    try {
      if (editing) await update.mutateAsync({ id: initial.id, ...body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Employee updated' : 'Employee added');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save employee');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit employee' : 'Add employee'} size="xl">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          </Field>
          <Field label="Email">
            <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Job title">
            <Input value={form.job_title} onChange={(e) => set('job_title', e.target.value)} />
          </Field>
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set('status', e.target.value)}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Pay basis">
            <Select
              value={form.pay_basis}
              onChange={(e) => set('pay_basis', e.target.value)}
              options={[
                { value: 'salary', label: 'Salary' },
                { value: 'hourly', label: 'Hourly' },
              ]}
            />
          </Field>
          <Field label={form.pay_basis === 'salary' ? 'Annual salary' : 'Hourly rate'}>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.pay_rate}
              onChange={(e) => set('pay_rate', e.target.value)}
            />
          </Field>
          <Field label="Pay frequency">
            <Select
              value={form.pay_frequency}
              onChange={(e) => set('pay_frequency', e.target.value)}
              options={[
                { value: 'weekly', label: 'Weekly' },
                { value: 'fortnightly', label: 'Fortnightly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Std hours / period">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.standard_hours}
              onChange={(e) => set('standard_hours', e.target.value)}
            />
          </Field>
          <Field label="Super fund">
            <Input value={form.super_fund_name} onChange={(e) => set('super_fund_name', e.target.value)} />
          </Field>
          <Field label="Super rate % (blank = 12%)">
            <Input
              type="number"
              min="0"
              step="0.1"
              value={form.super_rate}
              onChange={(e) => set('super_rate', e.target.value)}
            />
          </Field>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <I.shieldCheck size={13} /> Encrypted details
          </p>
          <div className="grid grid-cols-3 gap-3">
            <Field label={editing && initial?.has_tfn ? 'TFN (leave blank to keep)' : 'TFN'}>
              <Input
                value={form.tfn}
                onChange={(e) => set('tfn', e.target.value)}
                placeholder={editing && initial?.tfn_masked ? initial.tfn_masked : '9 digits'}
              />
            </Field>
            <Field label="Bank BSB">
              <Input
                value={form.bank_bsb}
                onChange={(e) => set('bank_bsb', e.target.value)}
                placeholder={initial?.bank_bsb_masked || '062-000'}
              />
            </Field>
            <Field label="Bank account">
              <Input
                value={form.bank_account}
                onChange={(e) => set('bank_account', e.target.value)}
                placeholder={initial?.bank_account_masked || 'digits'}
              />
            </Field>
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={submit} disabled={busy}>
            {editing ? 'Save' : 'Add employee'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function EmpTypeBadge({ s }) {
  if (s.status !== 'active')
    return (
      <Badge tone="slate" size="xs">
        Inactive
      </Badge>
    );
  return (
    <Badge tone={s.pay_basis === 'salary' ? 'blue' : 'purple'} size="xs">
      {s.pay_basis === 'salary' ? 'Salary' : 'Hourly'}
    </Badge>
  );
}

function EmployeesTab({ workspaceId }) {
  const staffQ = useStaff(workspaceId, {});
  const del = useDeleteStaff(workspaceId);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const all = useMemo(() => (staffQ.data?.pages || []).flatMap((p) => p.data || []), [staffQ.data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((e) => !q || `${e.name} ${e.job_title || ''}`.toLowerCase().includes(q));
  }, [all, search]);

  const counts = useMemo(
    () => ({
      active: all.filter((e) => e.status === 'active').length,
      salary: all.filter((e) => e.pay_basis === 'salary').length,
      hourly: all.filter((e) => e.pay_basis === 'hourly').length,
      inactive: all.filter((e) => e.status !== 'active').length,
    }),
    [all],
  );

  const remove = async (id) => {
    if (!window.confirm('Remove this employee?')) return;
    try {
      await del.mutateAsync(id);
      toast.success('Employee removed');
      setDetail(null);
    } catch (err) {
      toast.error(err.message || 'Could not remove');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Headcount" value={counts.active} sub="active employees" icon={I.users} tone="blue" />
        <StatCard
          label="Salaried"
          value={counts.salary}
          sub="on annual pay"
          icon={I.briefcase}
          tone="slate"
        />
        <StatCard label="Hourly" value={counts.hourly} sub="paid per hour" icon={I.wallet} tone="purple" />
        <StatCard label="Inactive" value={counts.inactive} sub="not on payroll" icon={I.user} tone="amber" />
      </div>

      <Card className="p-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[240px]">
            <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees…"
              className="pl-9 h-9"
            />
          </div>
          <Button variant="primary" onClick={() => setModal({})}>
            <I.plus size={14} className="mr-1" /> Add employee
          </Button>
        </div>
      </Card>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5 font-semibold">Employee</th>
                <th className="px-4 py-2.5 font-semibold">Type</th>
                <th className="px-4 py-2.5 font-semibold">Base pay</th>
                <th className="px-4 py-2.5 font-semibold">Super fund</th>
                <th className="px-4 py-2.5 font-semibold text-right">Gross / pay</th>
                <th className="px-4 py-2.5 font-semibold text-right">Net / pay</th>
                <th className="px-4 py-2.5 font-semibold">TFN</th>
                <th className="px-4 py-2.5 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {staffQ.isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    {all.length === 0
                      ? 'No employees yet. Add your first team member.'
                      : 'No employees match.'}
                  </td>
                </tr>
              ) : (
                rows.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => setDetail(e)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={e.name} size={32} />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{e.name}</p>
                          <p className="text-[11px] text-slate-400 truncate">{e.job_title || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <EmpTypeBadge s={e} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {e.pay_basis === 'salary'
                        ? `${fmt.money(e.pay_rate)}/yr`
                        : `${fmt.moneyFull(e.pay_rate)}/hr`}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{e.super_fund_name || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-900 tabular-nums">
                      {fmt.moneyFull(grossFor(e))}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {fmt.moneyFull(netFor(e))}
                    </td>
                    <td className="px-4 py-3">
                      {e.has_tfn ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600">
                          <I.checkCircle size={13} /> Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-600">
                          <I.alertCircle size={13} /> No TFN
                        </span>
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

      <StaffModal
        open={!!modal}
        onClose={() => setModal(null)}
        initial={modal && modal.id ? modal : null}
        workspaceId={workspaceId}
      />
      <EmployeeDetail
        emp={detail}
        workspaceId={workspaceId}
        onClose={() => setDetail(null)}
        onEdit={(e) => {
          setDetail(null);
          setModal(e);
        }}
        onRemove={remove}
      />
    </div>
  );
}

const HOURS_PER_DAY = 7.6; // full-time day, for hours → days display

function LeaveBar({ label, hours, max, color }) {
  const days = (hours / HOURS_PER_DAY).toFixed(1);
  const pct = Math.min(100, max > 0 ? (hours / max) * 100 : 0);
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[12px] text-slate-600">{label}</span>
        <span className="text-[12px] font-mono font-semibold text-slate-900">
          {days} days <span className="text-slate-400 font-normal">· {hours.toFixed(1)}h</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function EmployeeDetail({ emp, workspaceId, onClose, onEdit, onRemove }) {
  const detailQ = useStaffDetail(workspaceId, emp?.id);
  if (!emp) return null;
  const e = emp;
  const ytd = detailQ.data?.data?.ytd;
  const annualLeave = detailQ.data?.data?.annual_leave_balance ?? e.annual_leave_balance ?? 0;
  const sickLeave = detailQ.data?.data?.sick_leave_balance ?? e.sick_leave_balance ?? 0;
  const gross = grossFor(e);
  const tax = taxFor(e);
  const net = netFor(e);
  const sup = superFor(e);
  const meta = [
    ['Role', e.job_title || '—'],
    ['Employment', e.pay_basis === 'salary' ? 'Salaried' : 'Hourly'],
    ['Pay frequency', e.pay_frequency.charAt(0).toUpperCase() + e.pay_frequency.slice(1)],
    ['Std hours / period', e.standard_hours != null ? `${e.standard_hours}h` : '—'],
    ['Started', e.start_date || '—'],
    ['Bank account', e.bank_account_masked || 'Not provided'],
    ['Super fund', e.super_fund_name || '—'],
    ['TFN', e.has_tfn ? 'Provided' : 'Not provided'],
  ];

  return (
    <SlideOver
      open={!!emp}
      onClose={onClose}
      title={e.name}
      description={e.job_title || ''}
      icon={<I.users size={16} />}
      width="lg"
      footer={
        <>
          <Button variant="ghost" className="!text-red-600 hover:!bg-red-50" onClick={() => onRemove(e.id)}>
            <I.trash size={14} className="mr-1" /> Remove
          </Button>
          <div className="flex-1" />
          <Button variant="outline" onClick={() => onEdit(e)}>
            <I.edit size={14} className="mr-1" /> Edit details
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!e.has_tfn && (
          <div className="flex gap-2.5 px-3.5 py-3 rounded-xl bg-amber-50 border border-amber-100 text-[13px] text-amber-800">
            <I.alertCircle size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              No Tax File Number on file — collect a TFN declaration so normal PAYG scales apply instead of
              the no-TFN rate.
            </span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="px-3 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Gross / pay</p>
            <p className="text-[18px] font-bold text-slate-900 tabular-nums mt-0.5">{fmt.moneyFull(gross)}</p>
          </div>
          <div className="px-3 py-3 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">PAYG tax</p>
            <p className="text-[18px] font-bold text-slate-900 tabular-nums mt-0.5">{fmt.moneyFull(tax)}</p>
          </div>
          <div className="px-3 py-3 rounded-xl bg-slate-900 text-white">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Net / pay</p>
            <p className="text-[18px] font-bold tabular-nums mt-0.5">{fmt.moneyFull(net)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-purple-50 border border-purple-100">
          <span className="text-[12px] text-purple-700 flex items-center gap-1.5">
            <I.piggy size={14} /> Super guarantee ({(SUPER_RATE * 100).toFixed(1)}%)
          </span>
          <span className="font-mono text-[13px] font-semibold text-purple-700">{fmt.moneyFull(sup)}</span>
        </div>

        <Card className="p-4">
          <p className="text-sm font-bold text-slate-900 mb-3">Leave balances</p>
          <div className="space-y-3">
            <LeaveBar label="Annual leave" hours={annualLeave} max={160} color="#2563eb" />
            <LeaveBar label="Personal / sick leave" hours={sickLeave} max={80} color="#7c3aed" />
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-sm font-bold text-slate-900 mb-3">
            Year to date{ytd?.fy_start ? ` · from ${ytd.fy_start}` : ''}
          </p>
          {ytd ? (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-[16px] font-bold text-slate-900 tabular-nums">{fmt.money(ytd.gross)}</p>
                <p className="text-[10px] text-slate-500">Gross</p>
              </div>
              <div>
                <p className="text-[16px] font-bold text-slate-900 tabular-nums">{fmt.money(ytd.tax)}</p>
                <p className="text-[10px] text-slate-500">PAYG tax</p>
              </div>
              <div>
                <p className="text-[16px] font-bold text-slate-900 tabular-nums">{fmt.money(ytd.super)}</p>
                <p className="text-[10px] text-slate-500">Super</p>
              </div>
            </div>
          ) : (
            <p className="text-[12px] text-slate-400">Loading…</p>
          )}
        </Card>

        <Card className="p-4">
          <p className="text-sm font-bold text-slate-900 mb-3">Employment details</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {meta.map(([k, v]) => (
              <div key={k}>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{k}</p>
                <p className="text-[13px] font-medium text-slate-900 mt-0.5">{v}</p>
              </div>
            ))}
          </div>
        </Card>

        <p className="text-[11px] text-slate-400 leading-relaxed">
          Gross, PAYG and net are indicative estimates on the resident tax scales. Authoritative figures are
          calculated when you build a pay run.
        </p>
      </div>
    </SlideOver>
  );
}

export function Payroll() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const location = useLocation();
  const navigate = useNavigate();
  const [running, setRunning] = useState(false);
  const [runDetailId, setRunDetailId] = useState(null);

  // Longest-prefix match so /payroll doesn't shadow /payroll/payruns.
  const active =
    [...TABS].sort((a, b) => b.path.length - a.path.length).find((t) => location.pathname.startsWith(t.path))
      ?.id || 'overview';

  const startRun = () => {
    navigate('/payroll/payruns');
    setRunning(true);
  };

  if (running) {
    return (
      <PageShell title="Run payroll" subtitle="Review each employee, then approve and pay.">
        <PayRunWizard workspaceId={workspaceId} onExit={() => setRunning(false)} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Payroll"
      subtitle="Pay your team and keep super on track — with employee details encrypted at rest."
      actions={
        active === 'employees' ? null : (
          <Button variant="primary" onClick={startRun}>
            <I.play size={14} className="mr-1" /> Start pay run
          </Button>
        )
      }
    >
      <div className="flex items-center gap-1 border-b border-slate-200 -mt-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => navigate(t.path)}
            className={cn(
              'flex items-center gap-2 px-4 h-10 text-sm font-medium border-b-2 -mb-px transition-colors',
              active === t.id
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            <t.icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      <div className="pt-1">
        {active === 'overview' && (
          <PayrollOverview
            workspaceId={workspaceId}
            onStartRun={startRun}
            onOpenRuns={() => navigate('/payroll/payruns')}
          />
        )}
        {active === 'payruns' && (
          <PayRunHistory workspaceId={workspaceId} onStart={startRun} onOpen={setRunDetailId} />
        )}
        {active === 'employees' && <EmployeesTab workspaceId={workspaceId} />}
      </div>

      <PayRunDetail id={runDetailId} workspaceId={workspaceId} onClose={() => setRunDetailId(null)} />
    </PageShell>
  );
}
