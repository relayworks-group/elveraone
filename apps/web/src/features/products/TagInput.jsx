import { useRef, useState } from 'react';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { TAG_TONES, SUGGESTED_TAGS } from './constants';

// Tone class mapping. Kept tight so the same colour scheme is used wherever
// tags render — chips in the input, badges in the table, badges in the
// storefront preview.
const TONE_CLASS = {
  slate: 'bg-slate-100 text-slate-700',
  amber: 'bg-amber-100 text-amber-700',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-700',
  purple: 'bg-purple-100 text-purple-700',
  blue: 'bg-blue-100 text-blue-700',
  pink: 'bg-pink-100 text-pink-700',
  orange: 'bg-orange-100 text-orange-700',
  cyan: 'bg-cyan-100 text-cyan-700',
};

export function toneForTag(tag) {
  return TAG_TONES[tag] || 'slate';
}

/**
 * Chip-style tag input matching the Claude Design. Enter or comma adds a
 * tag; Backspace at an empty input removes the last one. Click × to remove.
 * Suggested tags appear as dashed clickable chips below.
 */
export function TagInput({ value = [], onChange, suggestions = SUGGESTED_TAGS }) {
  const [input, setInput] = useState('');
  const inputRef = useRef(null);

  const tags = Array.isArray(value) ? value : [];

  const add = (raw) => {
    const t = String(raw ?? input).trim();
    if (!t) return;
    // Case-insensitive de-dup; preserve original casing of whichever the user
    // already had.
    if (tags.some((existing) => existing.toLowerCase() === t.toLowerCase())) {
      setInput('');
      return;
    }
    onChange?.([...tags, t]);
    setInput('');
  };

  const remove = (tag) => onChange?.(tags.filter((t) => t !== tag));

  const remaining = (suggestions || []).filter(
    (s) => !tags.some((existing) => existing.toLowerCase() === s.toLowerCase()),
  );

  return (
    <div>
      <div
        className="flex items-center gap-1.5 flex-wrap min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-200 bg-white focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/10 cursor-text"
        onClick={() => inputRef.current?.focus()}
      >
        {tags.map((t) => (
          <span
            key={t}
            className={cn(
              'inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-md text-[11px] font-medium',
              TONE_CLASS[toneForTag(t)],
            )}
          >
            {t}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                remove(t);
              }}
              className="w-4 h-4 rounded inline-flex items-center justify-center hover:bg-black/10"
              aria-label={`Remove ${t}`}
            >
              <I.x size={9} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            } else if (e.key === 'Backspace' && !input && tags.length > 0) {
              remove(tags[tags.length - 1]);
            }
          }}
          onBlur={() => input && add()}
          placeholder={tags.length === 0 ? 'Type a tag and press Enter…' : ''}
          className="flex-1 min-w-[120px] h-7 px-1 text-sm outline-none bg-transparent placeholder:text-slate-400"
        />
      </div>

      {remaining.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap mt-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-1">
            Suggested
          </span>
          {remaining.slice(0, 8).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => add(t)}
              className="inline-flex items-center gap-1 h-6 px-2 rounded-md text-[11px] text-slate-600 border border-dashed border-slate-300 hover:border-slate-900 hover:text-slate-900"
            >
              <I.plus size={9} /> {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TagBadgeList({ tags = [], max = 2 }) {
  if (!tags || tags.length === 0) {
    return <span className="text-[10px] text-slate-300">—</span>;
  }
  const visible = tags.slice(0, max);
  return (
    <div className="inline-flex items-center gap-1 flex-wrap max-w-[180px]">
      {visible.map((t) => (
        <span
          key={t}
          className={cn(
            'inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold',
            TONE_CLASS[toneForTag(t)],
          )}
        >
          {t}
        </span>
      ))}
      {tags.length > max && (
        <span className="text-[10px] font-mono text-slate-400">+{tags.length - max}</span>
      )}
    </div>
  );
}
