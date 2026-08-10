import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { explainError } from '@/lib/explain-error';
import { useApplyReconciliationRules } from '@/lib/queries/reconciliation';

/**
 * Back-apply the active rules to the existing feed. Shared by the reconcile
 * rail and the rules tab.
 *
 * The outcome is two numbers, so it goes in a toast with a jump-to-review
 * action rather than a modal.
 */
export function ApplyRulesButton({ workspaceId, onReview, className, variant = 'outline' }) {
  const applyMut = useApplyReconciliationRules(workspaceId);

  async function run() {
    try {
      const res = await applyMut.mutateAsync();
      const { auto_matched: autoMatched = 0, suggested = 0 } = res?.data || {};

      if (!autoMatched && !suggested) {
        toast('No new matches', {
          description: 'Every transaction already has a suggestion or has been reconciled.',
        });
        return;
      }
      toast.success('Rules applied', {
        description: `${autoMatched} auto-reconciled · ${suggested} suggested`,
        ...(onReview ? { action: { label: 'Review', onClick: onReview } } : {}),
      });
    } catch (err) {
      toast.error(explainError(err, "Couldn't apply your rules."));
    }
  }

  return (
    <Button size="sm" variant={variant} className={className} disabled={applyMut.isPending} onClick={run}>
      <I.sparkles size={14} className="mr-1.5" />
      {applyMut.isPending ? 'Applying…' : 'Apply rules now'}
    </Button>
  );
}
