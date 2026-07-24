import { Link, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';

const TONES = {
  blue: 'bg-blue-100 text-blue-700',
  purple: 'bg-purple-100 text-purple-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  orange: 'bg-orange-100 text-orange-700',
  pink: 'bg-pink-100 text-pink-700',
  cyan: 'bg-cyan-100 text-cyan-700',
  amber: 'bg-amber-100 text-amber-700',
};

export function GetStarted() {
  const navigate = useNavigate();
  const { user, currentWorkspace, hasWorkspace } = useAuth();

  useEffect(() => {
    if (!hasWorkspace) navigate('/onboarding', { replace: true });
  }, [hasWorkspace, navigate]);

  if (!hasWorkspace) return null;

  const firstName = user?.name?.split(' ')[0];

  // TODO: derive `done` from server state once an onboarding-progress endpoint exists.
  // For now, only "Add business details" is considered done because the workspace was just created.
  const tasks = [
    {
      id: 'business',
      label: 'Review business details',
      desc: 'ABN, address, logo',
      done: true,
      icon: I.building,
      tone: 'blue',
      to: '/settings',
    },
    {
      id: 'accounts',
      label: 'Review your chart of accounts',
      desc: '21 accounts created',
      done: true,
      icon: I.sheet,
      tone: 'purple',
      to: '/accounts',
    },
    {
      id: 'bank',
      label: 'Connect your bank',
      desc: 'Pull transactions automatically',
      done: false,
      icon: I.bank,
      tone: 'emerald',
      to: '/banking',
    },
    {
      id: 'invoice',
      label: 'Send your first invoice',
      desc: 'Create + email in under a minute',
      done: false,
      icon: I.file,
      tone: 'orange',
      to: '/invoices',
    },
    {
      id: 'inventory',
      label: 'Add your products',
      desc: 'Import from CSV or add manually',
      done: false,
      icon: I.pkg,
      tone: 'pink',
      to: '/products',
    },
    {
      id: 'storefront',
      label: 'Launch your storefront',
      desc: 'Hosted online store',
      done: false,
      icon: I.store,
      tone: 'cyan',
      to: '/storefront',
    },
    {
      id: 'team',
      label: 'Invite your team',
      desc: 'Up to 5 seats on Trial',
      done: false,
      icon: I.users,
      tone: 'amber',
      to: '/settings?tab=members',
    },
  ];

  const done = tasks.filter((t) => t.done).length;
  const pct = Math.round((done / tasks.length) * 100);

  const planLabel =
    currentWorkspace?.plan === 'trial' ? '30-day trial · 23 days left' : currentWorkspace?.plan;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-end justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome{firstName ? `, ${firstName}` : ''}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Let's get your workspace ready. We'll check things off as you complete them.
          </p>
        </div>
        {planLabel && (
          <Badge tone="amber" size="md">
            {planLabel}
          </Badge>
        )}
      </div>

      <Card className="p-5 mb-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Setup progress</p>
            <p className="text-xs text-slate-500">
              {done} of {tasks.length} tasks complete
            </p>
          </div>
          <p className="text-2xl font-bold text-slate-900">{pct}%</p>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tasks.map((t) => {
          const Icon = t.icon;
          return (
            <Link to={t.to} key={t.id}>
              <Card
                className={cn(
                  'p-4 hover:shadow-md transition-all cursor-pointer h-full',
                  t.done && 'opacity-70',
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                      t.done ? 'bg-emerald-100 text-emerald-600' : TONES[t.tone],
                    )}
                  >
                    {t.done ? <I.check size={18} /> : <Icon size={18} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={cn(
                        'text-sm font-semibold text-slate-900',
                        t.done && 'line-through text-slate-500',
                      )}
                    >
                      {t.label}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{t.desc}</p>
                  </div>
                  {!t.done && <I.chevRight size={16} className="text-slate-300 mt-2 shrink-0" />}
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="mt-8">
        <h2 className="text-base font-semibold text-slate-900 mb-3">Learn the basics</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { t: 'Getting started with Elvera', d: 'Video · 4 min' },
            { t: 'Bank reconciliation basics', d: 'Video · 5 min' },
            { t: 'Creating invoices', d: 'Video · 4 min' },
          ].map((r) => (
            <a
              key={r.t}
              href="#"
              className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-white hover:shadow-sm cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 text-slate-400">
                <I.play size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800">{r.t}</p>
                <p className="text-xs text-slate-400">{r.d}</p>
              </div>
              <I.external size={14} className="text-slate-300 shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
