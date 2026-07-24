import { useState } from 'react';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { CustomerRegisterSchema, CustomerLoginSchema } from '@elvera/shared';
import { useTheme, schemeOf, stack, buttonStyle, tint } from '@/features/storefront/document/theme';
import {
  registerCustomer,
  loginCustomer,
  logoutCustomer,
  useCustomerOrders,
} from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';

/**
 * Customer account page (/store/:slug/account) — the header's "Sign in"
 * target. Signed-out visitors get working sign-in / create-account forms;
 * signed-in shoppers get their profile, order history and a sign-out.
 */
export function AccountPage() {
  const { customer, customerLoading } = useStore();
  return (
    <StoreChrome>
      {customerLoading ? <AccountLoading /> : customer ? <AccountDashboard /> : <AuthForms />}
    </StoreChrome>
  );
}

function AccountLoading() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center text-slate-300">
      <I.loader size={24} className="animate-spin" />
    </div>
  );
}

// ── Signed-out: sign in / create account ──
function AuthForms() {
  const { slug, settings, refreshCustomer } = useStore();
  const theme = useTheme();
  const scheme = schemeOf(theme, 's1');
  const [mode, setMode] = useState('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});

    const schema = mode === 'register' ? CustomerRegisterSchema : CustomerLoginSchema;
    const payload = mode === 'register' ? form : { email: form.email, password: form.password };
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors(Object.fromEntries(Object.entries(flat).map(([k, v]) => [k, v?.[0]])));
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        await registerCustomer(slug, parsed.data);
      } else {
        await loginCustomer(slug, parsed.data);
      }
      refreshCustomer();
      toast.success(
        mode === 'register' ? `Welcome to ${settings?.store_name || 'the store'}!` : 'Signed in.',
      );
    } catch (err) {
      toast.error(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = {
    borderRadius: theme.button.radius,
    background: `${scheme.text}07`,
    color: scheme.text,
    border: `1px solid ${scheme.text}1f`,
  };

  return (
    <div
      className="max-w-md mx-auto px-6 py-14"
      style={{ fontFamily: stack(theme.bodyFont), color: scheme.text }}
    >
      <h1
        className="text-3xl font-bold tracking-tight text-center"
        style={{ fontFamily: stack(theme.headingFont) }}
      >
        {mode === 'signin' ? 'Welcome back' : 'Create your account'}
      </h1>
      <p className="text-sm text-center mt-2" style={{ color: scheme.muted }}>
        {mode === 'signin'
          ? 'Sign in to track orders and check out faster.'
          : 'Save your details for faster checkout and order history.'}
      </p>

      <div
        className="mt-7 inline-flex w-full p-1 rounded-lg"
        style={{ background: `${scheme.text}0a` }}
        role="tablist"
      >
        {[
          { id: 'signin', label: 'Sign in' },
          { id: 'register', label: 'Create account' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={mode === t.id}
            onClick={() => {
              setMode(t.id);
              setErrors({});
            }}
            className={cn('flex-1 h-9 rounded-md text-sm font-semibold transition-colors')}
            style={
              mode === t.id
                ? { background: scheme.btnBg, color: scheme.btnText, borderRadius: theme.button.radius }
                : { color: scheme.muted }
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {mode === 'register' && (
          <Field label="Full name" error={errors.name}>
            <input
              autoComplete="name"
              placeholder="Jane Doe"
              value={form.name}
              onChange={set('name')}
              className="w-full h-12 px-4 text-sm outline-none"
              style={inputStyle}
            />
          </Field>
        )}
        <Field label="Email" error={errors.email}>
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={set('email')}
            className="w-full h-12 px-4 text-sm outline-none"
            style={inputStyle}
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <input
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            placeholder="••••••••"
            value={form.password}
            onChange={set('password')}
            className="w-full h-12 px-4 text-sm outline-none"
            style={inputStyle}
          />
        </Field>
        <button
          type="submit"
          disabled={busy}
          className="w-full h-12 text-sm font-semibold hover:opacity-90 disabled:opacity-60 inline-flex items-center justify-center gap-2"
          style={buttonStyle(theme, scheme)}
        >
          {busy ? '…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1.5">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

// ── Signed-in: profile + order history ──
const STATUS_TONE = {
  paid: { fg: '#047857', bg: 'rgba(5,150,105,0.12)' },
  pending: { fg: '#B45309', bg: 'rgba(217,119,6,0.12)' },
  refunded: { fg: '#6D28D9', bg: 'rgba(109,40,217,0.12)' },
  cancelled: { fg: '#64748B', bg: 'rgba(100,116,139,0.14)' },
  failed: { fg: '#BE123C', bg: 'rgba(190,18,60,0.12)' },
};

function initials(name, email) {
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

const money = (n, ccy) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: ccy || 'AUD' }).format(Number(n) || 0);

function AccountDashboard() {
  const { slug, storeBase, customer, refreshCustomer } = useStore();
  const theme = useTheme();
  const scheme = schemeOf(theme, 's1');
  const accent = schemeOf(theme, 's4');
  const ordersQ = useCustomerOrders(slug, true);
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logoutCustomer(slug);
      refreshCustomer();
      toast.success('Signed out.');
    } catch {
      toast.error('Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  };

  const orders = ordersQ.data || [];
  const spent = orders.filter((o) => o.status === 'paid').reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  const ccy = orders[0]?.currency || 'AUD';
  const memberSince = customer.created_at
    ? new Date(customer.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;

  const card = {
    background: tint(scheme.text, 0.04),
    border: `1px solid ${tint(scheme.text, 0.08)}`,
    borderRadius: theme.radius,
  };

  return (
    <div
      className="max-w-3xl mx-auto px-6 py-14"
      style={{ fontFamily: stack(theme.bodyFont), color: scheme.text }}
    >
      {/* Profile header */}
      <div className="flex items-center gap-4 sm:gap-5">
        <span
          className="w-16 h-16 rounded-full grid place-items-center text-xl font-bold shrink-0"
          style={{ background: accent.btnBg, color: accent.btnText, fontFamily: stack(theme.headingFont) }}
        >
          {initials(customer.name, customer.email)}
        </span>
        <div className="min-w-0 flex-1">
          <h1
            className="text-[28px] sm:text-3xl font-bold tracking-tight leading-tight"
            style={{ fontFamily: stack(theme.headingFont) }}
          >
            Hi, {customer.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="text-sm mt-1 truncate" style={{ color: scheme.muted }}>
            {customer.email}
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="inline-flex items-center gap-1.5 h-10 px-3.5 text-sm font-medium disabled:opacity-60 shrink-0 hover:opacity-80 transition-opacity"
          style={{
            border: `1px solid ${tint(scheme.text, 0.14)}`,
            color: scheme.text,
            borderRadius: theme.button.radius,
          }}
        >
          <I.logout size={14} /> <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-8">
        <Stat
          label="Orders"
          value={ordersQ.isLoading ? '—' : orders.length}
          card={card}
          scheme={scheme}
          theme={theme}
        />
        <Stat
          label="Total spent"
          value={ordersQ.isLoading ? '—' : money(spent, ccy)}
          card={card}
          scheme={scheme}
          theme={theme}
        />
        <Stat
          label="Member since"
          value={memberSince || '—'}
          card={card}
          scheme={scheme}
          theme={theme}
          className="hidden sm:block"
        />
      </div>

      {/* Order history */}
      <div className="flex items-baseline justify-between mt-12 mb-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: scheme.muted }}>
          Order history
        </h2>
        {orders.length > 0 && (
          <span className="text-xs" style={{ color: scheme.muted }}>
            {orders.length} order{orders.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {ordersQ.isLoading ? (
        <div className="py-14 flex justify-center" style={{ color: scheme.muted }}>
          <I.loader size={22} className="animate-spin" />
        </div>
      ) : orders.length === 0 ? (
        <div className="p-12 text-center" style={card}>
          <span
            className="w-12 h-12 rounded-full grid place-items-center mx-auto mb-4"
            style={{ background: tint(scheme.text, 0.06), color: scheme.muted }}
          >
            <I.pkg size={22} />
          </span>
          <p className="text-base font-semibold" style={{ fontFamily: stack(theme.headingFont) }}>
            No orders yet
          </p>
          <p className="text-sm mt-1" style={{ color: scheme.muted }}>
            When you place an order, it&rsquo;ll show up here.
          </p>
          <a
            href={storeBase}
            className="inline-flex items-center gap-1.5 mt-5 h-11 px-6 text-sm font-semibold hover:opacity-90"
            style={buttonStyle(theme, scheme)}
          >
            Start shopping <I.arrowRight size={14} />
          </a>
        </div>
      ) : (
        <ul
          className="divide-y"
          style={{ borderRadius: theme.radius, ...card, borderColor: undefined, overflow: 'hidden' }}
        >
          {orders.map((o) => {
            const tone = STATUS_TONE[o.status] || STATUS_TONE.pending;
            return (
              <li
                key={o.id}
                className="flex items-center gap-4 px-5 py-4"
                style={{ borderColor: tint(scheme.text, 0.08) }}
              >
                <span
                  className="w-10 h-10 rounded-full grid place-items-center shrink-0"
                  style={{ background: tint(scheme.text, 0.06), color: scheme.text }}
                >
                  <I.pkg size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold tracking-tight">
                    Order #{o.id.slice(-8).toUpperCase()}
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: scheme.muted }}>
                    {new Date(o.created_at).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <span
                  className="text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full shrink-0"
                  style={{ background: tone.bg, color: tone.fg }}
                >
                  {o.status}
                </span>
                <p className="text-sm font-semibold tabular-nums text-right shrink-0 w-20">
                  {money(o.total, o.currency)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, card, scheme, theme, className = '' }) {
  return (
    <div className={cn('px-4 py-4', className)} style={card}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: scheme.muted }}>
        {label}
      </p>
      <p
        className="text-xl font-bold tabular-nums mt-1.5 tracking-tight"
        style={{ fontFamily: stack(theme.headingFont), color: scheme.text }}
      >
        {value}
      </p>
    </div>
  );
}
