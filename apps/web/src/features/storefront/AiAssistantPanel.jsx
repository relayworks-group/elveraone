import { useState } from 'react';
import { toast } from 'sonner';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useAiUsage, useStorefrontEdit } from '@/lib/queries/ai';

const EXAMPLES = [
  'Redesign this page to look more professional',
  'Add a testimonials section',
  'Add an FAQ about shipping and returns',
];

/**
 * Floating AI assistant for the storefront editor (Jira 10.4). Talks only to
 * POST /ai/storefront-edit — the server validates the proposed change against
 * the block schemas and returns the new blocks (no client-side LLM call). The
 * result is injected into the editor's working draft via `onApply`, so the
 * change shows on the canvas immediately; the merchant saves to publish.
 *
 * @param {{ workspaceId: string, pageId: string, blocks: Array,
 *           onApply: (blocks: Array) => void }} props
 */
export function AiAssistantPanel({ workspaceId, pageId, blocks, onApply }) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const edit = useStorefrontEdit(workspaceId);
  const usageQ = useAiUsage(workspaceId);
  const usage = usageQ.data?.data;

  const submit = async () => {
    const text = instruction.trim();
    if (!text) return;
    setLastResult(null);
    try {
      const res = await edit.mutateAsync({ page_id: pageId, instruction: text, blocks });
      const next = res?.data?.blocks;
      // eslint-disable-next-line no-console -- temporary diagnostic
      console.log('[AI assistant] response:', res?.data);
      // Guard: only apply a non-empty section list, so an unexpected response
      // can never blank the canvas.
      if (!Array.isArray(next) || next.length === 0) {
        toast.error(`The assistant returned no sections (action: ${res?.data?.applied ?? 'none'}).`);
        return;
      }
      onApply?.(next); // inject into the editor's working draft
      setLastResult({ ...res.data, count: next.length });
      setInstruction('');
      toast.success(`Applied ${res.data?.applied} — ${next.length} section${next.length === 1 ? '' : 's'}`, {
        description: res.data?.summary,
      });
    } catch (err) {
      toast.error(err.message || 'The assistant could not make that change');
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 h-11 px-4 rounded-full bg-slate-900 text-white shadow-lg hover:bg-slate-800"
      >
        <I.sparkles size={16} /> AI assistant
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 w-[340px] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden anim-slide-up">
      <div className="flex items-center gap-2 px-4 py-3 bg-slate-900 text-white">
        <I.sparkles size={16} />
        <p className="text-sm font-semibold flex-1">AI assistant</p>
        <button
          onClick={() => setOpen(false)}
          className="p-1 -m-1 rounded hover:bg-white/10"
          aria-label="Close"
        >
          <I.x size={15} />
        </button>
      </div>

      <div className="p-4 space-y-3">
        <p className="text-[12px] text-slate-500 leading-relaxed">
          Describe a change and I&apos;ll update the canvas. Changes are validated server-side and land in
          your draft — press <span className="font-medium text-slate-700">Save</span> to publish them.
        </p>

        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          }}
          rows={3}
          placeholder="e.g. Add a hero banner saying Summer Sale"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none"
        />

        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => setInstruction(ex)}
              className="text-[11px] px-2 py-1 rounded-md border border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            >
              {ex}
            </button>
          ))}
        </div>

        <button
          onClick={submit}
          disabled={edit.isPending || !instruction.trim()}
          className={cn(
            'w-full h-9 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5',
            edit.isPending || !instruction.trim()
              ? 'bg-slate-100 text-slate-400'
              : 'bg-slate-900 text-white hover:bg-slate-800',
          )}
        >
          {edit.isPending ? (
            <>
              <I.loader size={14} className="animate-spin" /> Working…
            </>
          ) : (
            <>
              <I.sparkles size={14} /> Apply change
            </>
          )}
        </button>

        {lastResult && (
          <div className="flex gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-100 text-[12px] text-emerald-800">
            <I.checkCircle size={14} className="shrink-0 mt-0.5 text-emerald-600" />
            <span>
              {lastResult.applied} · {lastResult.count} section{lastResult.count === 1 ? '' : 's'} on the
              canvas. {lastResult.summary ? `${lastResult.summary} ` : ''}Review, then Save to publish.
            </span>
          </div>
        )}

        {usage && usage.budget != null && (
          <p className="text-[11px] text-slate-400">
            {usage.remaining.toLocaleString()} of {usage.budget.toLocaleString()} daily AI tokens left.
          </p>
        )}
      </div>
    </div>
  );
}
