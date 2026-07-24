import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { I } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/cn';
import { uploadToLibrary } from '@/lib/queries/media';
import { MediaPicker } from './MediaPicker';

/** Inspector form primitives for the section editor. */

export function Field({ label, hint, children }) {
  return (
    <div className="mb-3.5 last:mb-0">
      {label ? <Label className="mb-1.5 block text-xs font-medium text-slate-700">{label}</Label> : null}
      {children}
      {hint ? <p className="text-[11px] text-slate-400 mt-1">{hint}</p> : null}
    </div>
  );
}

export function PanelSection({ icon: Icon, title, children, actions }) {
  return (
    <div className="px-4 py-3.5 border-b border-slate-100 last:border-b-0">
      <div className="flex items-center gap-1.5 mb-2.5">
        {Icon ? <Icon size={11} className="text-slate-400" /> : null}
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex-1">{title}</p>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex p-0.5 rounded-lg border border-slate-200 bg-white w-full">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 h-8 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1',
            value === o.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900',
          )}
        >
          {o.icon ? <o.icon size={12} /> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 6, step = 1 }) {
  const v = Number(value ?? min);
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, v - step))}
        className="w-8 h-8 hover:bg-slate-50 inline-flex items-center justify-center text-slate-600"
      >
        <I.minus size={12} />
      </button>
      <span className="w-12 text-center text-sm font-mono tabular-nums">{v}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, v + step))}
        className="w-8 h-8 hover:bg-slate-50 inline-flex items-center justify-center text-slate-600"
      >
        <I.plus size={12} />
      </button>
    </div>
  );
}

export function Slider({ value, onChange, min = 0, max = 100, step = 1, unit = '' }) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value ?? min}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-slate-900"
      />
      <span className="text-xs font-mono tabular-nums text-slate-500 w-12 text-right">
        {value ?? min}
        {unit}
      </span>
    </div>
  );
}

export function ColorField({ value, onChange }) {
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden h-9 w-full">
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#000000'}
        onChange={(e) => onChange(e.target.value)}
        className="w-9 h-full border-0 bg-transparent cursor-pointer p-0"
        style={{ appearance: 'none' }}
      />
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="#000000"
        className="flex-1 px-2 text-xs font-mono outline-none bg-transparent min-w-0"
      />
    </div>
  );
}

/**
 * URL input + direct upload + library picker. Uploads are recorded in
 * the workspace media library so they're reusable everywhere.
 */
export function ImageField({ value, onChange, workspaceId }) {
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const asset = await uploadToLibrary(file, workspaceId, qc);
      onChange(asset.url);
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
          <img src={value} alt="" className="w-full h-24 object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-white/90 text-slate-600 hover:text-rose-600 inline-flex items-center justify-center shadow"
            aria-label="Remove image"
          >
            <I.x size={12} />
          </button>
        </div>
      ) : null}
      <div className="flex gap-2">
        <Input
          value={value || ''}
          placeholder="https://… or upload"
          onChange={(e) => onChange(e.target.value)}
          className="h-9 text-xs"
        />
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          title="Choose from library"
          className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0"
        >
          <I.image size={12} />
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
        >
          {busy ? <I.refresh size={12} className="animate-spin" /> : <I.upload size={12} />}
          Upload
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={onFile}
        />
      </div>
      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={onChange}
        workspaceId={workspaceId}
      />
    </div>
  );
}

export function SchemePicker({ theme, value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {theme.schemes.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onChange(s.id)}
          title={s.name || s.id}
          className={cn(
            'h-12 rounded-lg border-2 overflow-hidden transition-all',
            value === s.id ? 'border-slate-900 scale-[1.02]' : 'border-slate-200 hover:border-slate-300',
          )}
          style={{ background: s.bg }}
        >
          <span className="block mx-auto mt-1.5 w-6 h-1.5 rounded-full" style={{ background: s.text }} />
          <span className="block mx-auto mt-1 w-4 h-1.5 rounded-full" style={{ background: s.btnBg }} />
          <span className="block text-[8px] font-mono mt-0.5" style={{ color: s.muted }}>
            {s.id}
          </span>
        </button>
      ))}
    </div>
  );
}
