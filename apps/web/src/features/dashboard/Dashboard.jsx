import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BarChart } from '@/components/ui/bar-chart';
import { Donut } from '@/components/ui/donut';
import { Sparkline } from '@/components/ui/sparkline';
import { NativeSelect } from '@/components/ui/native-select';
import { Avatar } from '@/components/ui/avatar';
import { Placeholder } from '@/components/ui/placeholder';
import { Checkbox } from '@/components/ui/checkbox';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';

const REV_DATA = [42, 38, 45, 51, 49, 58, 62, 55, 71, 68, 79, 84];
const EXP_DATA = [18, 16, 22, 21, 20, 24, 28, 23, 30, 28, 32, 35];
const REV_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const AR_AGING = [
  { range: '0–30 days', amount: 12420, count: 8, color: '#0ea5e9' },
  { range: '31–60 days', amount: 4860, count: 3, color: '#f59e0b' },
  { range: '61–90 days', amount: 2120, count: 2, color: '#ef4444' },
  { range: '90+ days', amount: 880, count: 1, color: '#7f1d1d' },
];

const RECENT_ORDERS = [
  { id: '#2287', customer: 'Atlas Coffee Co.', items: 3, total: 84.5, status: 'paid', when: '2m ago' },
  { id: '#2286', customer: 'Mia Cheng', items: 1, total: 22.0, status: 'paid', when: '14m ago' },
  { id: '#2285', customer: 'Greenleaf Cafe', items: 8, total: 312.0, status: 'fulfilled', when: '32m ago' },
  { id: '#2284', customer: 'Daniel Ortega', items: 2, total: 56.5, status: 'pending', when: '1h ago' },
  {
    id: '#2283',
    customer: 'Northstar Logistics',
    items: 12,
    total: 1284.0,
    status: 'fulfilled',
    when: '3h ago',
  },
];

const LOW_STOCK = [
  { name: 'Espresso beans · House blend 1kg', sku: 'EB-HB-1K', qty: 4, reorder: 12, tone: 'red' },
  { name: 'Cold brew bottle 500ml', sku: 'CB-500', qty: 8, reorder: 24, tone: 'amber' },
  { name: 'Oat milk · case of 12', sku: 'OM-C12', qty: 11, reorder: 20, tone: 'amber' },
];

const TASKS = [
  { l: 'Reconcile NAB feed (47 transactions)', due: 'Today', done: false, tone: 'red' },
  { l: 'Approve payrun for 1–14 Nov', due: 'Tomorrow', done: false, tone: 'amber' },
  { l: 'Send follow-up on overdue INV-2014', due: 'Today', done: false, tone: 'red' },
  { l: 'Update product photos · Espresso line', due: 'Fri', done: true, tone: 'slate' },
  { l: 'Review Q3 BAS draft', due: 'Mon', done: false, tone: 'slate' },
];

const ACTIVITY = [
  { who: 'Maya Chen', what: 'paid INV-2031', when: '2m ago', icon: I.checkCircle, tone: 'green' },
  { who: 'You', what: 'created expense · $128.40', when: '14m ago', icon: I.receipt, tone: 'amber' },
  { who: 'Stripe', what: 'deposited $4,210 to NAB Business', when: '1h ago', icon: I.bank, tone: 'blue' },
  { who: 'Daniel O.', what: 'commented on PO-1098', when: '3h ago', icon: I.mail, tone: 'purple' },
];

const NOTIF_TONES = {
  green: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  blue: 'bg-blue-100 text-blue-700',
  purple: 'bg-purple-100 text-purple-700',
};

const QUICK_ACTIONS = [
  { l: 'New invoice', icon: I.file, color: 'bg-blue-50 text-blue-600' },
  { l: 'Add expense', icon: I.receipt, color: 'bg-red-50 text-red-600' },
  { l: 'Record sale', icon: I.cart, color: 'bg-emerald-50 text-emerald-600' },
  { l: 'New product', icon: I.pkg, color: 'bg-purple-50 text-purple-600' },
  { l: 'New customer', icon: I.users, color: 'bg-orange-50 text-orange-600' },
  { l: 'Reconcile', icon: I.bank, color: 'bg-cyan-50 text-cyan-600' },
];

const STATUS_BADGE = {
  paid: ['Paid', 'green'],
  fulfilled: ['Fulfilled', 'blue'],
  pending: ['Pending', 'amber'],
  refunded: ['Refunded', 'slate'],
};

const SPARK_COLOR = {
  blue: '#3b82f6',
  emerald: '#10b981',
  amber: '#f59e0b',
  purple: '#8b5cf6',
};

function StatCard({ label, value, delta, trend = 'up', color = 'blue', tiny }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div
          className={cn(
            'px-1.5 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-0.5',
            trend === 'up' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
          )}
        >
          {trend === 'up' ? <I.trend size={10} /> : <I.trendDown size={10} />} {delta}
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900 mt-1.5 tracking-tight tabular-nums">{value}</p>
      {tiny && (
        <div className="mt-2">
          <Sparkline points={tiny} color={SPARK_COLOR[color]} width={200} height={28} />
        </div>
      )}
    </Card>
  );
}

function OrderStatusBadge({ status }) {
  const [label, tone] = STATUS_BADGE[status] || STATUS_BADGE.pending;
  return <Badge tone={tone}>{label}</Badge>;
}

function QuickActionsCard() {
  return (
    <Card className="p-4">
      <p className="text-sm font-semibold text-slate-900 mb-3">Quick actions</p>
      <div className="grid grid-cols-3 gap-2">
        {QUICK_ACTIONS.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.l}
              type="button"
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', a.color)}>
                <Icon size={16} />
              </div>
              <span className="text-[11px] font-medium text-slate-700 text-center leading-tight">{a.l}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function today() {
  return new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="p-5 space-y-5">
      {/* Under-development banner */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5">
        <I.alertTri size={16} className="text-amber-600 mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-900">Dashboard is under development</p>
          <p className="text-xs text-amber-700 mt-0.5">
            The numbers below are placeholder data. Real metrics will appear automatically once the sales,
            accounting, banking and inventory modules ship.
          </p>
        </div>
      </div>

      {/* Header row */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <p className="text-xs text-slate-500">
            {greeting()}
            {firstName ? `, ${firstName}` : ''} · <span className="text-slate-400">{today()}</span>
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <NativeSelect className="w-36" defaultValue="30">
            <option value="30">Last 30 days</option>
            <option value="month">This month</option>
            <option value="q">This quarter</option>
            <option value="y">This year</option>
          </NativeSelect>
          <Button size="sm" variant="outline">
            <I.download size={14} /> Export
          </Button>
          <Button size="sm" variant="primary">
            <I.plus size={14} /> New invoice
          </Button>
        </div>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Revenue"
          value={fmt.money(84210)}
          delta="12.4%"
          color="emerald"
          tiny={[3, 4, 3, 5, 4, 6, 5, 7, 6, 8, 7, 9]}
        />
        <StatCard
          label="Expenses"
          value={fmt.money(32480)}
          delta="3.1%"
          trend="down"
          color="amber"
          tiny={[5, 4, 5, 3, 4, 3, 4, 3, 3, 2, 3, 2]}
        />
        <StatCard
          label="Net profit"
          value={fmt.money(51730)}
          delta="18.2%"
          color="blue"
          tiny={[2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9]}
        />
        <StatCard
          label="Outstanding AR"
          value={fmt.money(20280)}
          delta="2.4%"
          trend="down"
          color="purple"
          tiny={[8, 7, 8, 7, 6, 7, 6, 5, 6, 5, 5, 4]}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Revenue vs Expenses</p>
              <p className="text-xs text-slate-500">Last 12 months</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" /> Expenses
              </span>
            </div>
          </div>
          <BarChart
            data={REV_DATA.map((v, i) => [v, EXP_DATA[i]])}
            height={200}
            labels={REV_LABELS}
            seriesNames={['Revenue', 'Expenses']}
            color="#3b82f6"
            altColor="#cbd5e1"
          />
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-slate-900">Accounts receivable</p>
            <button type="button" className="text-xs text-slate-500 hover:text-slate-900">
              View all →
            </button>
          </div>
          <div className="flex items-center gap-4">
            <Donut
              size={120}
              thickness={16}
              segments={AR_AGING.map((a) => ({ label: a.range, value: a.amount, color: a.color }))}
            />
            <div className="flex-1 min-w-0">
              <p className="text-2xl font-bold text-slate-900 tabular-nums">{fmt.money(20280)}</p>
              <p className="text-xs text-slate-500 mb-2.5">14 open invoices</p>
              <div className="space-y-1">
                {AR_AGING.map((a) => (
                  <div key={a.range} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: a.color }} />
                      <span className="text-slate-600 truncate">{a.range}</span>
                    </span>
                    <span className="font-medium text-slate-900 tabular-nums shrink-0">
                      {fmt.money(a.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Lower row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Recent orders */}
        <Card className="p-0 lg:col-span-2 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Recent orders</p>
            <button type="button" className="text-xs text-slate-500 hover:text-slate-900">
              View all →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {RECENT_ORDERS.map((o) => (
              <div
                key={o.id}
                className="px-5 py-2.5 flex items-center gap-3 hover:bg-slate-50/70 cursor-pointer"
              >
                <div className="text-xs font-mono text-slate-500 w-14 shrink-0">{o.id}</div>
                <Avatar name={o.customer} size={28} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{o.customer}</p>
                  <p className="text-[11px] text-slate-400">
                    {o.items} items · {o.when}
                  </p>
                </div>
                <OrderStatusBadge status={o.status} />
                <p className="text-sm font-semibold text-slate-900 w-20 text-right tabular-nums shrink-0">
                  {fmt.moneyFull(o.total)}
                </p>
              </div>
            ))}
          </div>
        </Card>

        {/* Sidebar widgets */}
        <div className="space-y-3">
          <QuickActionsCard />
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-slate-900">Low stock</p>
              <Badge tone="red" size="xs">
                {LOW_STOCK.length}
              </Badge>
            </div>
            <div className="space-y-2">
              {LOW_STOCK.map((p) => (
                <div key={p.sku} className="flex items-center gap-2.5">
                  <Placeholder label="" className="w-8 h-8 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">{p.name}</p>
                    <p className="text-[10px] text-slate-400">
                      {p.qty} of {p.reorder} reorder pt.
                    </p>
                  </div>
                  <Badge tone={p.tone} size="xs">
                    {p.qty} left
                  </Badge>
                </div>
              ))}
            </div>
            <button type="button" className="text-xs text-blue-600 font-medium mt-3 hover:text-blue-700">
              Create purchase order →
            </button>
          </Card>
        </div>
      </div>

      {/* Tasks + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-slate-900">My tasks</p>
            <button type="button" className="text-xs text-slate-500 hover:text-slate-900">
              + Add
            </button>
          </div>
          <div className="space-y-1.5">
            {TASKS.map((t, i) => (
              <div key={i} className="flex items-center gap-2.5 p-2 rounded hover:bg-slate-50">
                <Checkbox checked={t.done} onCheckedChange={() => {}} />
                <span
                  className={cn('text-xs flex-1', t.done ? 'text-slate-400 line-through' : 'text-slate-700')}
                >
                  {t.l}
                </span>
                <Badge tone={t.tone} size="xs">
                  {t.due}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-sm font-semibold text-slate-900 mb-3">Activity</p>
          <div className="space-y-3">
            {ACTIVITY.map((a, i) => {
              const Icon = a.icon;
              return (
                <div key={i} className="flex gap-2.5">
                  <div
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center shrink-0',
                      NOTIF_TONES[a.tone],
                    )}
                  >
                    <Icon size={12} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">{a.who}</span> {a.what}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{a.when}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
