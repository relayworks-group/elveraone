import { cn } from '@/lib/cn';
import { Switch } from '@/components/ui/switch';
import { CHANNELS, channelsOf } from './constants';

/**
 * Compact 3-chip toggle row used in the products table. Each chip shows a
 * short label and flips green/dark when enabled.
 */
export function ChannelChips({ product, onToggle }) {
  const chans = channelsOf(product);
  return (
    <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {CHANNELS.map((ch) => {
        const on = !!chans[ch.id];
        return (
          <button
            key={ch.id}
            onClick={() => onToggle?.(ch.field, !on)}
            title={`${ch.label} — click to ${on ? 'hide' : 'show'}`}
            className={cn(
              'inline-flex items-center justify-center w-7 h-6 rounded-md text-[10px] font-mono font-bold border transition-colors',
              on
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-300 border-slate-200 hover:border-slate-300 hover:text-slate-500',
            )}
          >
            {ch.short}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Big row used inside the product editor's Visibility section. One row per
 * channel — icon + label + description + toggle.
 */
export function ChannelRow({ channel, value, onChange }) {
  const Icon = channel.icon;
  return (
    <div
      className={cn(
        'flex items-start gap-3 p-3 rounded-lg border transition-colors',
        value ? 'border-slate-300 bg-slate-50/60' : 'border-slate-200',
      )}
    >
      <div
        className={cn(
          'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
          value ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-400',
        )}
      >
        {Icon ? <Icon size={15} /> : null}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900">{channel.label}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{channel.desc}</p>
      </div>
      <Switch checked={!!value} onCheckedChange={(v) => onChange?.(v)} />
    </div>
  );
}
