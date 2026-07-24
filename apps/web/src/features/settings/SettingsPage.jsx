import { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { ProfileTab } from './ProfileTab';
import { GeneralTab } from './GeneralTab';
import { BillingTab } from './BillingTab';
import { PaymentsTab } from './PaymentsTab';
import { InvoiceTemplatesTab } from './InvoiceTemplatesTab';
import { MembersTab } from './MembersTab';
import { SecurityTab } from './SecurityTab';
import { IntegrationsTab } from './IntegrationsTab';
import { NotificationsTab } from './NotificationsTab';

const TABS = [
  { id: 'profile', label: 'My profile', icon: I.users, component: ProfileTab },
  { id: 'general', label: 'General', icon: I.settings, component: GeneralTab },
  { id: 'billing', label: 'Billing', icon: I.card, component: BillingTab },
  { id: 'payments', label: 'Payments', icon: I.card, component: PaymentsTab },
  { id: 'invoice-templates', label: 'Invoice templates', icon: I.file, component: InvoiceTemplatesTab },
  { id: 'members', label: 'Members', icon: I.users, component: MembersTab },
  { id: 'security', label: 'Security', icon: I.shieldCheck, component: SecurityTab },
  { id: 'integrations', label: 'Integrations', icon: I.external, component: IntegrationsTab },
  { id: 'notifications', label: 'Notifications', icon: I.bell, component: NotificationsTab },
];

function TabButton({ tab, isActive, onSelect }) {
  const Icon = tab.icon;
  const iconRef = useRef(null);
  const animate = () => iconRef.current?.startAnimation?.();
  const reset = () => iconRef.current?.stopAnimation?.();

  return (
    <button
      onClick={() => onSelect(tab.id)}
      onMouseEnter={animate}
      onMouseLeave={reset}
      onFocus={animate}
      onBlur={reset}
      className={cn(
        'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left',
        isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
      )}
    >
      <Icon ref={iconRef} size={14} />
      <span>{tab.label}</span>
    </button>
  );
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get('tab') || 'general';
  const active = TABS.find((t) => t.id === activeId) || TABS[0];
  const Active = active.component;

  const setTab = (id) => setSearchParams({ tab: id }, { replace: true });

  return (
    <div className="p-5">
      <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-6">
        <nav className="lg:sticky lg:top-0 lg:self-start">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight mb-3 px-2">Settings</h1>
          <div className="space-y-1">
            {TABS.map((t) => (
              <TabButton key={t.id} tab={t} isActive={active.id === t.id} onSelect={setTab} />
            ))}
          </div>
        </nav>
        <div className="min-w-0">
          <Active />
        </div>
      </div>
    </div>
  );
}
