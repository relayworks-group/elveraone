import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BankAccountCreateSchema, BankAccountUpdateSchema } from '@elvera/shared';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { I } from '@/components/ui/icon';

const EMPTY = {
  name: '',
  chart_account_id: '',
  institution: '',
  masked_number: '',
  currency: 'AUD',
  is_active: true,
};

function defaultsFrom(account) {
  if (!account) return EMPTY;
  return {
    name: account.name || '',
    chart_account_id: account.chart_account_id || '',
    institution: account.institution || '',
    masked_number: account.masked_number || '',
    currency: account.currency || 'AUD',
    is_active: account.is_active !== false,
  };
}

export function BankAccountModal({ open, onClose, onSubmit, initial, assetAccounts, loadingAccounts, busy }) {
  const isEdit = !!initial;
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? BankAccountUpdateSchema : BankAccountCreateSchema),
    defaultValues: defaultsFrom(initial),
  });

  // Re-seed whenever the modal opens on a different row — the RHF equivalent of
  // the `seed` state trick in Expenses.jsx.
  useEffect(() => {
    if (open) reset(defaultsFrom(initial));
  }, [open, initial, reset]);

  const isActive = watch('is_active');
  // A brand-new workspace lazy-seeds its chart on first read, so an empty list
  // while loading is expected — don't let the merchant save into the void.
  const noAccounts = !loadingAccounts && assetAccounts.length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit bank account' : 'Add a bank account'}
      description={
        isEdit
          ? 'Rename the feed or change the ledger account it posts into.'
          : 'Track an account you reconcile by hand, without connecting a bank feed.'
      }
      icon={<I.bank size={16} />}
      footer={
        <>
          <Button size="sm" variant="outline" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" type="button" disabled={busy || noAccounts} onClick={handleSubmit(onSubmit)}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Add account'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label htmlFor="ba-name">Account name</Label>
          <Input id="ba-name" {...register('name')} placeholder="Westpac Business One" />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div>
          <Label htmlFor="ba-chart">Linked ledger account</Label>
          <NativeSelect id="ba-chart" {...register('chart_account_id')} disabled={loadingAccounts}>
            <option value="">{loadingAccounts ? 'Loading accounts…' : 'Choose an account…'}</option>
            {assetAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} · {a.name}
              </option>
            ))}
          </NativeSelect>
          <p className="mt-1 text-xs text-slate-500">
            The ledger account this feed posts into — usually 1100 Cash at Bank. It must be an asset account.
          </p>
          {errors.chart_account_id && (
            <p className="mt-1 text-xs text-red-600">{errors.chart_account_id.message}</p>
          )}
          {noAccounts && (
            <p className="mt-1 text-xs text-amber-700">
              No asset accounts found. Add one in your chart of accounts first.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ba-institution">Institution</Label>
            <Input id="ba-institution" {...register('institution')} placeholder="Westpac" />
          </div>
          <div>
            <Label htmlFor="ba-masked">Account number (last digits)</Label>
            <Input id="ba-masked" {...register('masked_number')} placeholder="••••4321" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
          <div>
            <p className="text-sm font-medium text-slate-800">Active</p>
            <p className="text-xs text-slate-500">Inactive accounts stay in your history but stop syncing.</p>
          </div>
          <Switch checked={!!isActive} onCheckedChange={(v) => setValue('is_active', v)} />
        </div>
      </div>
    </Modal>
  );
}
