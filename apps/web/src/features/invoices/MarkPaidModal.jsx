import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { useMarkInvoicePaid, useAssetAccounts } from '@/lib/queries/invoice';

// Modal that records a payment against an invoice + posts the journal
// (server-side). Pre-fills the amount with the outstanding balance so
// the common case ("full payment received") is a single button press.
//
// Required fields: amount, payment_date, bank_account_id.
// Optional: payment_method, reference, note.
export function MarkPaidModal({ open, onClose, invoice, workspaceId, onPaid }) {
  const balance = useMemo(() => {
    if (!invoice) return 0;
    return Math.max(0, Number(invoice.total ?? 0) - Number(invoice.paid_amount ?? 0));
  }, [invoice]);

  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [bankAccountId, setBankAccountId] = useState('');
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  const accountsQ = useAssetAccounts(workspaceId);
  const accounts = useMemo(() => accountsQ.data || [], [accountsQ.data]);
  const markMut = useMarkInvoicePaid(workspaceId);

  useEffect(() => {
    if (!open) return;
    setAmount(balance > 0 ? balance.toFixed(2) : '');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setMethod('bank_transfer');
    setReference('');
    setNote('');
    const defaultBank =
      accounts.find((a) => a.system_key === 'cash_at_bank') || accounts.find((a) => a.type === 'asset');
    setBankAccountId((current) => current || defaultBank?.id || '');
  }, [open, balance, accounts]);

  const valid = Number(amount) > 0 && Number(amount) <= balance + 0.005 && !!paymentDate && !!bankAccountId;

  const submit = async () => {
    if (!valid) return;
    try {
      await markMut.mutateAsync({
        id: invoice.id,
        amount: Number(amount),
        payment_date: paymentDate,
        bank_account_id: bankAccountId,
        payment_method: method,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
      });
      toast.success(
        Number(amount) >= balance - 0.005
          ? `${invoice.invoice_number} marked as paid`
          : `Recorded ${fmt.moneyFull(Number(amount))} against ${invoice.invoice_number}`,
      );
      onPaid?.();
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Could not record payment');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Record payment"
      description="Posts a bank-to-AR journal and updates the invoice status."
      icon={<I.dollar size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={markMut.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid || markMut.isPending}>
            {markMut.isPending ? (
              <>
                <I.loader size={13} className="animate-spin" /> Recording…
              </>
            ) : (
              <>
                <I.checkCircle size={13} /> Record payment
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2.5 flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Outstanding</span>
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {fmt.moneyFull(balance)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="mb-1.5 block">
              Amount <span className="text-rose-500">*</span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                $
              </span>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-6 font-mono tabular-nums"
                placeholder="0.00"
              />
            </div>
            {Number(amount) > balance + 0.005 ? (
              <p className="text-[11px] text-rose-600 mt-1">Cannot exceed the outstanding balance.</p>
            ) : null}
          </div>
          <div>
            <Label className="mb-1.5 block">
              Date <span className="text-rose-500">*</span>
            </Label>
            <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
        </div>

        <div>
          <Label className="mb-1.5 block">
            Deposit to <span className="text-rose-500">*</span>
          </Label>
          {accountsQ.isLoading ? (
            <p className="text-xs text-slate-400 py-2">Loading accounts…</p>
          ) : accounts.length === 0 ? (
            <p className="text-xs text-rose-600 py-2">
              No asset accounts found — add one in your Chart of Accounts first.
            </p>
          ) : (
            <NativeSelect value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>

        <div>
          <Label className="mb-1.5 block">Payment method</Label>
          <NativeSelect value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="bank_transfer">Bank transfer</option>
            <option value="card">Card</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="other">Other</option>
          </NativeSelect>
        </div>

        <div>
          <Label className="mb-1.5 block">
            Reference <span className="text-slate-400">(optional)</span>
          </Label>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="EFT 4421 / Ch #102"
          />
        </div>

        <div>
          <Label className="mb-1.5 block">
            Note <span className="text-slate-400">(optional)</span>
          </Label>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything else you want to remember about this payment."
          />
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          We&rsquo;ll record this against the invoice and post the journal — DR Bank / CR Accounts Receivable
          on accrual basis, DR Bank / CR Sales+GST on cash basis.
        </p>
      </div>
    </Modal>
  );
}
