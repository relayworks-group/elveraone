import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useUpdateStoreSettings } from '@/lib/queries/storefront';
import { storeHost } from '../lib/view-store-url';

const SECTIONS = [
  { id: 'general', label: 'General' },
  { id: 'domains', label: 'Domains & SSL' },
  { id: 'theme', label: 'Theme & branding' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'taxes', label: 'Taxes & shipping' },
  { id: 'seo', label: 'SEO & analytics' },
  { id: 'integrations', label: 'Integrations' },
];

export function SettingsTab({ workspaceId, settings }) {
  const [active, setActive] = useState('general');
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-5">
      <Card className="p-2 self-start">
        <ul className="space-y-0.5">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => setActive(s.id)}
                className={cn(
                  'w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors',
                  active === s.id
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-50',
                )}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-4">
        {active === 'general' && <GeneralSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'domains' && <DomainsSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'theme' && <ThemeBrandingSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'navigation' && <NavigationSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'checkout' && <CheckoutSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'taxes' && <TaxesShippingSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'seo' && <SeoSettings workspaceId={workspaceId} settings={settings} />}
        {active === 'integrations' && <IntegrationsSettings workspaceId={workspaceId} settings={settings} />}
      </div>
    </div>
  );
}

// Generic shared form helpers
function useDirtyForm(seed) {
  const seedKey = JSON.stringify(seed);
  const [form, setForm] = useState(seed);
  useEffect(() => {
    setForm(JSON.parse(seedKey));
  }, [seedKey]);
  const dirty = JSON.stringify(form) !== seedKey;
  return { form, setForm, dirty };
}

function SaveBar({ saving, dirty, onSave, onReset }) {
  return (
    <div className="flex items-center justify-end gap-2 sticky bottom-3 z-10">
      {dirty ? (
        <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded-md font-medium flex items-center gap-1 shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Unsaved
        </span>
      ) : null}
      {onReset && dirty ? (
        <Button variant="outline" onClick={onReset}>
          Discard
        </Button>
      ) : null}
      <Button onClick={onSave} disabled={!dirty || saving} className="shadow-lg">
        <I.checkCircle size={13} /> Save changes
      </Button>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <Label className="mb-1.5 block text-xs">{label}</Label>
      {children}
      {hint ? <p className="text-[11px] text-slate-400 mt-1">{hint}</p> : null}
    </div>
  );
}

// ─── General ───
function GeneralSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    store_name: settings?.store_name || '',
    store_tagline: settings?.store_tagline || '',
    store_email: settings?.store_email || '',
    store_phone: settings?.store_phone || '',
    store_address: settings?.store_address || '',
    abn_acn: settings?.abn_acn || '',
    gst_registered: settings?.gst_registered ?? true,
  };
  const { form, setForm, dirty } = useDirtyForm(seed);
  const set = (k, v) => setForm({ ...form, [k]: v });
  const save = async () => {
    try {
      await update.mutateAsync(form);
      toast.success('Saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };
  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Store details</p>
        <p className="text-xs text-slate-500 mb-5">Basic information about your storefront.</p>
        <div className="space-y-4 max-w-lg">
          <Field label="Store name">
            <Input
              value={form.store_name}
              onChange={(e) => set('store_name', e.target.value)}
              placeholder="My Store"
            />
          </Field>
          <Field label="Tagline">
            <Input
              value={form.store_tagline}
              onChange={(e) => set('store_tagline', e.target.value)}
              placeholder="Built with care."
            />
          </Field>
          <Field label="Contact email">
            <Input
              type="email"
              value={form.store_email}
              onChange={(e) => set('store_email', e.target.value)}
              placeholder="hello@example.com"
            />
          </Field>
          <Field label="Phone">
            <Input
              value={form.store_phone}
              onChange={(e) => set('store_phone', e.target.value)}
              placeholder="+61 …"
            />
          </Field>
          <Field label="Address">
            <Textarea
              rows={2}
              value={form.store_address}
              onChange={(e) => set('store_address', e.target.value)}
            />
          </Field>
          <Field label="ABN / ACN">
            <Input
              value={form.abn_acn}
              onChange={(e) => set('abn_acn', e.target.value)}
              placeholder="AU business number"
            />
          </Field>
          <div className="flex items-end justify-between pt-1">
            <div>
              <Label className="block text-xs">GST registered</Label>
              <p className="text-[11px] text-slate-400 mt-0.5">Apply 10% GST on storefront orders.</p>
            </div>
            <Switch checked={!!form.gst_registered} onCheckedChange={(v) => set('gst_registered', v)} />
          </div>
        </div>
      </Card>
      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

// ─── Domains & SSL ───
function DomainsSettings({ workspaceId, settings }) {
  const { currentWorkspace } = useAuth();
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    custom_domain: settings?.custom_domain || '',
    alias_domains: Array.isArray(settings?.alias_domains) ? settings.alias_domains : [],
  };
  const { form, setForm, dirty } = useDirtyForm(seed);
  const [newAlias, setNewAlias] = useState('');

  // Platform-assigned location (always shown as the "Default" row, regardless
  // of any custom domain). Derived from VITE_STOREFRONT_BASE_URL.
  const platformHost = storeHost({ workspace: currentWorkspace, ignoreCustomDomain: true });
  const cnameHint = 'Point your domain’s CNAME at your storefront host';

  const save = async () => {
    try {
      await update.mutateAsync(form);
      toast.success('Domains saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  const addAlias = () => {
    const v = newAlias.trim().toLowerCase();
    if (!v) return;
    if (form.alias_domains.includes(v) || v === form.custom_domain) {
      toast.error('That domain is already in the list');
      return;
    }
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(v)) {
      toast.error('Enter a valid hostname (e.g. shop.example.com)');
      return;
    }
    setForm({ ...form, alias_domains: [...form.alias_domains, v] });
    setNewAlias('');
  };

  const removeAlias = (host) =>
    setForm({ ...form, alias_domains: form.alias_domains.filter((d) => d !== host) });

  return (
    <>
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Domains</p>
            <p className="text-xs text-slate-500 mt-0.5">SSL is auto-issued and renews automatically.</p>
          </div>
        </div>
        <div className="space-y-2">
          <DomainRow domain={platformHost} primary ssl />
          {form.custom_domain ? <DomainRow domain={form.custom_domain} ssl /> : null}
          {form.alias_domains.map((d) => (
            <DomainRow key={d} domain={d} ssl alias onRemove={() => removeAlias(d)} />
          ))}
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Primary custom domain" hint={cnameHint}>
            <Input
              value={form.custom_domain}
              onChange={(e) => setForm({ ...form, custom_domain: e.target.value.toLowerCase().trim() })}
              placeholder="shop.example.com"
            />
          </Field>
          <Field label="Add an alias domain" hint="Aliases redirect 301 → primary">
            <div className="flex gap-2">
              <Input
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAlias();
                  }
                }}
                placeholder="www.example.com"
              />
              <Button variant="outline" onClick={addAlias} disabled={!newAlias.trim()}>
                <I.plus size={12} /> Add
              </Button>
            </div>
          </Field>
        </div>
      </Card>
      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

function DomainRow({ domain, primary, alias, ssl, onRemove }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200">
      <I.globe size={14} className="text-slate-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-mono text-sm font-semibold text-slate-900 truncate">{domain}</p>
          {primary && (
            <Badge tone="slate" size="xs">
              Default
            </Badge>
          )}
          {alias && (
            <Badge tone="slate" size="xs">
              Alias
            </Badge>
          )}
        </div>
      </div>
      {ssl && (
        <Badge tone="green" size="sm">
          <I.shieldCheck size={11} /> SSL active
        </Badge>
      )}
      {onRemove ? (
        <button
          onClick={onRemove}
          className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
          title="Remove alias"
        >
          <I.trash size={12} />
        </button>
      ) : null}
    </div>
  );
}

// ─── Theme & branding ───
function ThemeBrandingSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    store_logo: settings?.store_logo || '',
    store_logo_size: settings?.store_logo_size || '48px',
    global_heading_color: settings?.global_heading_color || '#0f172a',
    global_body_color: settings?.global_body_color || '#475569',
    global_font: settings?.global_font || 'Inter',
  };
  const { form, setForm, dirty } = useDirtyForm(seed);
  const set = (k, v) => setForm({ ...form, [k]: v });
  const save = async () => {
    try {
      await update.mutateAsync(form);
      toast.success('Branding saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };
  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Theme & branding</p>
        <p className="text-xs text-slate-500 mb-5">
          Quick theme presets live on the <span className="font-medium text-slate-700">Theme</span> tab.
          Override individual values here.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
          <Field
            label="Logo URL"
            hint="Leave empty to use your workspace logo. Upload images in Storefront → Library, then paste the URL here."
          >
            <Input
              value={form.store_logo}
              onChange={(e) => set('store_logo', e.target.value)}
              placeholder="https://…/logo.png"
            />
          </Field>
          <Field label="Logo size" hint="e.g. 48px, 3rem">
            <Input
              value={form.store_logo_size}
              onChange={(e) => set('store_logo_size', e.target.value)}
              placeholder="48px"
            />
          </Field>
          <Field label="Heading colour">
            <ColorInput value={form.global_heading_color} onChange={(v) => set('global_heading_color', v)} />
          </Field>
          <Field label="Body colour">
            <ColorInput value={form.global_body_color} onChange={(v) => set('global_body_color', v)} />
          </Field>
          <Field label="Font family">
            <select
              value={form.global_font}
              onChange={(e) => set('global_font', e.target.value)}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="Inter">Inter</option>
              <option value="Roboto">Roboto</option>
              <option value="Poppins">Poppins</option>
              <option value="Playfair Display">Playfair Display</option>
              <option value="Georgia">Georgia</option>
              <option value="JetBrains Mono">JetBrains Mono</option>
            </select>
          </Field>
        </div>
      </Card>
      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

function ColorInput({ value, onChange }) {
  return (
    <div className="inline-flex items-center w-full rounded-lg border border-slate-200 bg-white overflow-hidden h-10">
      <input
        type="color"
        value={value || '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="w-10 h-full border-0 bg-transparent cursor-pointer p-0"
      />
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#000000"
        className="flex-1 px-2 text-sm font-mono outline-none bg-transparent"
      />
    </div>
  );
}

// ─── Navigation ───
function NavigationSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    navigation_links: Array.isArray(settings?.navigation_links) ? settings.navigation_links : [],
    footer_text: settings?.footer_text || '',
  };
  const { form, setForm, dirty } = useDirtyForm(seed);

  const save = async () => {
    try {
      const navigation_links = form.navigation_links.filter((l) => l.label?.trim() && l.url?.trim());
      await update.mutateAsync({ navigation_links, footer_text: form.footer_text });
      toast.success('Navigation saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  const setLink = (i, next) => {
    const copy = [...form.navigation_links];
    copy[i] = { ...copy[i], ...next };
    setForm({ ...form, navigation_links: copy });
  };
  const removeLink = (i) =>
    setForm({ ...form, navigation_links: form.navigation_links.filter((_, idx) => idx !== i) });
  const addLink = () =>
    setForm({ ...form, navigation_links: [...form.navigation_links, { label: '', url: '/' }] });
  const moveLink = (i, dir) => {
    const ni = dir === 'up' ? i - 1 : i + 1;
    if (ni < 0 || ni >= form.navigation_links.length) return;
    const copy = [...form.navigation_links];
    [copy[i], copy[ni]] = [copy[ni], copy[i]];
    setForm({ ...form, navigation_links: copy });
  };

  return (
    <>
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Main navigation</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Reorder with arrows. Appears in the header on every page.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={addLink}>
            <I.plus size={12} /> Add menu item
          </Button>
        </div>
        <div className="space-y-2">
          {form.navigation_links.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
              No menu items yet — click Add menu item to start.
            </p>
          ) : (
            form.navigation_links.map((m, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg border border-slate-200">
                <div className="flex flex-col gap-0.5">
                  <button
                    onClick={() => moveLink(i, 'up')}
                    disabled={i === 0}
                    className="w-5 h-5 rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <I.chevUp size={11} />
                  </button>
                  <button
                    onClick={() => moveLink(i, 'down')}
                    disabled={i === form.navigation_links.length - 1}
                    className="w-5 h-5 rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <I.chevDown size={11} />
                  </button>
                </div>
                <I.grip size={14} className="text-slate-300" />
                <Input
                  value={m.label}
                  onChange={(e) => setLink(i, { label: e.target.value })}
                  placeholder="Label"
                  className="flex-1"
                />
                <Input
                  value={m.url}
                  onChange={(e) => setLink(i, { url: e.target.value })}
                  placeholder="/path-or-url"
                  className="flex-1 font-mono"
                />
                <button
                  onClick={() => removeLink(i)}
                  className="w-7 h-7 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                >
                  <I.trash size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Footer</p>
        <p className="text-xs text-slate-500 mb-3">Copyright line shown at the bottom of every page.</p>
        <Textarea
          rows={2}
          value={form.footer_text}
          onChange={(e) => setForm({ ...form, footer_text: e.target.value })}
          placeholder={`© ${new Date().getFullYear()} Your Store. All rights reserved.`}
        />
      </Card>

      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

// ─── Checkout ───
function CheckoutSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seedPm = settings?.payment_methods || {};
  const seed = {
    payment_methods: {
      stripe_enabled: !!seedPm.stripe_enabled,
      stripe_key: seedPm.stripe_key || '',
      paypal_enabled: !!seedPm.paypal_enabled,
      paypal_email: seedPm.paypal_email || '',
      afterpay_enabled: !!seedPm.afterpay_enabled,
      apple_pay_enabled: !!seedPm.apple_pay_enabled,
      google_pay_enabled: !!seedPm.google_pay_enabled,
      zip_enabled: !!seedPm.zip_enabled,
    },
    guest_checkout_enabled: settings?.guest_checkout_enabled ?? true,
  };
  const { form, setForm, dirty } = useDirtyForm(seed);
  const setPay = (k, v) => setForm({ ...form, payment_methods: { ...form.payment_methods, [k]: v } });

  const save = async () => {
    try {
      await update.mutateAsync({
        payment_methods: form.payment_methods,
        guest_checkout_enabled: form.guest_checkout_enabled,
      });
      toast.success('Checkout saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Payment methods</p>
        <p className="text-xs text-slate-500 mb-5">Toggle each method visitors can choose at checkout.</p>
        <div className="space-y-3">
          <PaymentRow
            label="Stripe (cards)"
            desc="Accept Visa, Mastercard, Amex via Stripe."
            enabled={form.payment_methods.stripe_enabled}
            onToggle={(v) => setPay('stripe_enabled', v)}
          >
            {form.payment_methods.stripe_enabled ? (
              <Input
                value={form.payment_methods.stripe_key}
                onChange={(e) => setPay('stripe_key', e.target.value)}
                placeholder="Publishable key (pk_live_…)"
                className="mt-2"
              />
            ) : null}
          </PaymentRow>
          <PaymentRow
            label="PayPal"
            desc="Visitors check out via PayPal."
            enabled={form.payment_methods.paypal_enabled}
            onToggle={(v) => setPay('paypal_enabled', v)}
          >
            {form.payment_methods.paypal_enabled ? (
              <Input
                value={form.payment_methods.paypal_email}
                onChange={(e) => setPay('paypal_email', e.target.value)}
                placeholder="PayPal account email"
                className="mt-2"
              />
            ) : null}
          </PaymentRow>
          <PaymentRow
            label="Afterpay"
            desc="4 interest-free instalments. 4.17% + 30c per order."
            enabled={form.payment_methods.afterpay_enabled}
            onToggle={(v) => setPay('afterpay_enabled', v)}
          />
          <PaymentRow
            label="Zip Pay"
            desc="Buy now, pay later. 3.99% + 30c per order."
            enabled={form.payment_methods.zip_enabled}
            onToggle={(v) => setPay('zip_enabled', v)}
          />
          <PaymentRow
            label="Apple Pay"
            desc="One-tap checkout on Safari and iOS. Requires Stripe."
            enabled={form.payment_methods.apple_pay_enabled}
            onToggle={(v) => setPay('apple_pay_enabled', v)}
          />
          <PaymentRow
            label="Google Pay"
            desc="One-tap checkout on Chrome and Android. Requires Stripe."
            enabled={form.payment_methods.google_pay_enabled}
            onToggle={(v) => setPay('google_pay_enabled', v)}
          />
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Checkout behaviour</p>
        <div className="space-y-3 mt-4">
          <PaymentRow
            label="Guest checkout"
            desc="Allow customers to check out without creating an account."
            enabled={form.guest_checkout_enabled}
            onToggle={(v) => setForm({ ...form, guest_checkout_enabled: v })}
          />
        </div>
      </Card>

      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

function PaymentRow({ label, desc, enabled, onToggle, children }) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border border-slate-200">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
        {children}
      </div>
      <Switch checked={enabled} onCheckedChange={onToggle} />
    </div>
  );
}

// ─── Taxes & shipping ───
function TaxesShippingSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    gst_registered: settings?.gst_registered ?? true,
    free_shipping_threshold:
      settings?.free_shipping_threshold != null ? Number(settings.free_shipping_threshold) : null,
    shipping_zones: Array.isArray(settings?.shipping_zones) ? settings.shipping_zones : [],
  };
  const { form, setForm, dirty } = useDirtyForm(seed);

  const setZone = (i, next) => {
    const copy = [...form.shipping_zones];
    copy[i] = { ...copy[i], ...next };
    setForm({ ...form, shipping_zones: copy });
  };
  const removeZone = (i) =>
    setForm({ ...form, shipping_zones: form.shipping_zones.filter((_, idx) => idx !== i) });
  const addZone = () =>
    setForm({
      ...form,
      shipping_zones: [
        ...form.shipping_zones,
        {
          id: `tmp-${Math.random().toString(36).slice(2, 8)}`,
          label: 'New zone',
          countries: ['AU'],
          rate: 0,
          free_over: null,
        },
      ],
    });

  const save = async () => {
    try {
      await update.mutateAsync({
        gst_registered: form.gst_registered,
        free_shipping_threshold: form.free_shipping_threshold,
        shipping_zones: form.shipping_zones,
      });
      toast.success('Shipping saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Tax (GST)</p>
        <p className="text-xs text-slate-500 mb-4">Australian GST is 10%. Apply automatically on orders.</p>
        <div className="flex items-start justify-between p-3 rounded-lg border border-slate-200">
          <div>
            <p className="text-sm font-medium text-slate-900">GST registered</p>
            <p className="text-xs text-slate-500 mt-0.5">Adds 10% GST to taxable line items at checkout.</p>
          </div>
          <Switch
            checked={!!form.gst_registered}
            onCheckedChange={(v) => setForm({ ...form, gst_registered: v })}
          />
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Shipping zones</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Per-region flat rates. Add a zone for every region you ship to.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={addZone}>
            <I.plus size={12} /> Add zone
          </Button>
        </div>
        {form.shipping_zones.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
            No zones yet. Add one to charge shipping at checkout.
          </p>
        ) : (
          <div className="space-y-3">
            {form.shipping_zones.map((z, i) => (
              <div
                key={z.id || i}
                className="p-3 rounded-lg border border-slate-200 grid grid-cols-1 md:grid-cols-[1.5fr_2fr_1fr_1fr_auto] gap-2 items-end"
              >
                <Field label="Label">
                  <Input
                    value={z.label || ''}
                    onChange={(e) => setZone(i, { label: e.target.value })}
                    placeholder="Australia"
                  />
                </Field>
                <Field label="Countries (ISO codes)" hint="Comma-separated. e.g. AU, NZ">
                  <Input
                    value={(z.countries || []).join(', ')}
                    onChange={(e) =>
                      setZone(i, {
                        countries: e.target.value
                          .split(',')
                          .map((c) => c.trim().toUpperCase())
                          .filter(Boolean),
                      })
                    }
                  />
                </Field>
                <Field label="Rate (AUD)">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={z.rate ?? ''}
                    onChange={(e) => setZone(i, { rate: e.target.value === '' ? 0 : Number(e.target.value) })}
                  />
                </Field>
                <Field label="Free over (AUD)">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={z.free_over ?? ''}
                    onChange={(e) =>
                      setZone(i, {
                        free_over: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                    placeholder="—"
                  />
                </Field>
                <button
                  onClick={() => removeZone(i)}
                  className="w-9 h-9 rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center mb-[1px]"
                  title="Remove zone"
                >
                  <I.trash size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 pt-5 border-t border-slate-100 max-w-sm">
          <Field
            label="Global free-shipping threshold (AUD)"
            hint="Optional. Overrides per-zone free-over when lower."
          >
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.free_shipping_threshold ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  free_shipping_threshold: e.target.value === '' ? null : Number(e.target.value),
                })
              }
              placeholder="—"
            />
          </Field>
        </div>
      </Card>

      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

// ─── SEO ───
function SeoSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    seo_title: settings?.seo_title || '',
    seo_description: settings?.seo_description || '',
    og_image_url: settings?.og_image_url || '',
  };
  const { form, setForm, dirty } = useDirtyForm(seed);
  const set = (k, v) => setForm({ ...form, [k]: v });

  const save = async () => {
    try {
      await update.mutateAsync(form);
      toast.success('SEO saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  const titleLen = (form.seo_title || '').length;
  const descLen = (form.seo_description || '').length;

  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">SEO & analytics</p>
        <p className="text-xs text-slate-500 mb-5">Meta titles, descriptions and social-share image.</p>
        <div className="space-y-4 max-w-lg">
          <Field label="Site title (homepage)" hint={`${titleLen}/60 characters`}>
            <Input
              value={form.seo_title}
              onChange={(e) => set('seo_title', e.target.value.slice(0, 160))}
              placeholder={
                settings?.store_name ? `${settings.store_name} · Australia` : 'Your store · Australia'
              }
            />
          </Field>
          <Field label="Meta description" hint={`${descLen}/160 characters · target 150–160`}>
            <Textarea
              rows={2}
              value={form.seo_description}
              onChange={(e) => set('seo_description', e.target.value.slice(0, 320))}
              placeholder="A short description visitors see in search results."
            />
          </Field>
          <Field
            label="Social share image (URL)"
            hint="1200×630 recommended. Used by Facebook, X, LinkedIn previews."
          >
            <Input
              value={form.og_image_url}
              onChange={(e) => set('og_image_url', e.target.value)}
              placeholder="https://…/og-image.png"
            />
          </Field>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
              Search preview
            </p>
            <div className="p-4 rounded-lg border border-slate-200 bg-white">
              <p className="text-xs text-emerald-700">{settings?.custom_domain || 'yourstore.example.com'}</p>
              <p className="text-base text-blue-700 mt-0.5 font-medium leading-tight">
                {form.seo_title || settings?.store_name || 'Your store · Untitled'}
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {form.seo_description ||
                  settings?.store_tagline ||
                  'Add a meta description so this looks great in search results.'}
              </p>
            </div>
          </div>

          <Field label="Sitemap">
            <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <I.checkCircle size={14} className="text-emerald-500" />
              <span className="text-xs text-slate-700 flex-1">Auto-generated for all published pages</span>
              {settings?.custom_domain ? (
                <a
                  href={`https://${settings.custom_domain}/sitemap.xml`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-xs text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <I.external size={11} /> View
                </a>
              ) : null}
            </div>
          </Field>
        </div>
      </Card>
      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}

// ─── Integrations ───
const INTEGRATION_DEFS = [
  { key: 'google_analytics', name: 'Google Analytics 4', placeholder: 'G-XXXXXXX', ic: 'globe' },
  { key: 'meta_pixel', name: 'Meta Pixel', placeholder: 'Pixel id (1234567890)', ic: 'globe' },
  { key: 'klaviyo', name: 'Klaviyo', placeholder: 'Public API key (pk_…)', ic: 'mail' },
  { key: 'tiktok_pixel', name: 'TikTok Pixel', placeholder: 'Pixel id', ic: 'globe' },
];

function IntegrationsSettings({ workspaceId, settings }) {
  const update = useUpdateStoreSettings(workspaceId);
  const seed = {
    integrations: settings?.integrations || {},
  };
  const { form, setForm, dirty } = useDirtyForm(seed);

  const setOne = (key, patch) =>
    setForm({
      ...form,
      integrations: {
        ...form.integrations,
        [key]: { ...(form.integrations[key] || {}), ...patch },
      },
    });

  const save = async () => {
    try {
      // Drop integrations where account_id is blank AND enabled is false so
      // we don't carry around empty rows.
      const clean = {};
      for (const [k, v] of Object.entries(form.integrations || {})) {
        if (!v) continue;
        const hasValue = v.enabled || (v.account_id && v.account_id.trim());
        if (hasValue) clean[k] = { enabled: !!v.enabled, account_id: (v.account_id || '').trim() };
      }
      await update.mutateAsync({ integrations: clean });
      toast.success('Integrations saved');
    } catch (err) {
      toast.error(err.message || 'Save failed');
    }
  };

  return (
    <>
      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-900 mb-1">Integrations</p>
        <p className="text-xs text-slate-500 mb-5">Connect analytics, email and ad platforms.</p>
        <div className="space-y-2">
          {INTEGRATION_DEFS.map((it) => {
            const cur = form.integrations[it.key] || {};
            const connected = cur.enabled && cur.account_id;
            const Ic = I[it.ic] || I.globe;
            return (
              <div key={it.key} className="p-3 rounded-lg border border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center">
                    <Ic size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{it.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{it.placeholder}</p>
                  </div>
                  {connected ? (
                    <Badge tone="green" size="sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Connected
                    </Badge>
                  ) : (
                    <Badge tone="slate" size="sm">
                      Not connected
                    </Badge>
                  )}
                  <Switch checked={!!cur.enabled} onCheckedChange={(v) => setOne(it.key, { enabled: v })} />
                </div>
                {cur.enabled ? (
                  <Input
                    value={cur.account_id || ''}
                    onChange={(e) => setOne(it.key, { account_id: e.target.value })}
                    placeholder={it.placeholder}
                    className="mt-2 font-mono"
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>
      <SaveBar saving={update.isPending} dirty={dirty} onSave={save} onReset={() => setForm(seed)} />
    </>
  );
}
