import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { useCreateExpense, useUpdateExpense, useDeleteExpense } from '@/lib/queries/expense';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { ExpensesList } from './ExpensesList';
import { ExpenseFormPage } from './ExpenseFormPage';

export function Expenses() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  // null (list) | 'new' | { mode: 'edit', expense }
  const [route, setRoute] = useState(null);
  const createExpense = useCreateExpense(workspaceId);
  const updateExpense = useUpdateExpense(workspaceId);
  const deleteExpense = useDeleteExpense(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route?.mode === 'edit') {
        await updateExpense.mutateAsync({ id: route.expense.id, ...values });
        toast.success('Expense updated');
      } else {
        await createExpense.mutateAsync(values);
        toast.success('Expense recorded');
      }
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save expense');
    }
  };

  const handleDelete = async (expense) => {
    try {
      await deleteExpense.mutateAsync(expense.id);
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err.message || 'Failed to delete expense');
    }
  };

  return (
    <PageShell
      title="Expenses"
      subtitle="Track vendor spend with GST — each expense posts to your ledger automatically."
    >
      {route === 'new' || route?.mode === 'edit' ? (
        <div className="pt-4">
          <ExpenseFormPage
            workspaceId={workspaceId}
            expense={route?.mode === 'edit' ? route.expense : null}
            onCancel={() => setRoute(null)}
            onSave={handleSave}
            saving={createExpense.isPending || updateExpense.isPending}
          />
        </div>
      ) : (
        <div className="pt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="md" variant="primary" onClick={() => setRoute('new')}>
              <I.plus size={14} /> Record expense
            </Button>
          </div>
          <ExpensesList
            workspaceId={workspaceId}
            onCreate={() => setRoute('new')}
            onEdit={(expense) => setRoute({ mode: 'edit', expense })}
            onDelete={handleDelete}
          />
        </div>
      )}
    </PageShell>
  );
}
