import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { TABS } from './constants';

const ICONS = {
  reconcile: I.check,
  accounts: I.bank,
  rules: I.filter,
};

/**
 * Underline tab bar, matching Payroll's.
 *
 * Deliberately not SettingsPage's left rail: the reconcile screen is a wide
 * split row and cannot spare ~200px of chrome for three items. Also not
 * @radix-ui/react-tabs — every tab bar in this app is hand-rolled, and a third
 * idiom for one feature is a net loss.
 */
export function BankingTabs({ active, onChange, unmatchedCount }) {
  return (
    <div className="flex items-center gap-1 border-b border-slate-200 -mt-1">
      {TABS.map((tab) => {
        const Icon = ICONS[tab.id];
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex items-center gap-2 px-4 h-10 text-sm font-medium border-b-2 -mb-px transition-colors',
              isActive
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            <Icon size={15} /> {tab.label}
            {tab.id === 'reconcile' && unmatchedCount > 0 && (
              <Badge tone={isActive ? 'dark' : 'slate'} size="xs">
                {unmatchedCount > 99 ? '99+' : unmatchedCount}
              </Badge>
            )}
          </button>
        );
      })}
    </div>
  );
}
