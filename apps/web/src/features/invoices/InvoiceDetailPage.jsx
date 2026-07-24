import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import { useBusinessSettings } from '@/lib/queries/workspace';
import {
  useInvoice,
  useSendInvoice,
  useDeleteInvoice,
  useDownloadInvoicePdf,
  useApproveInvoice,
} from '@/lib/queries/invoice';
import { MarkPaidModal } from './MarkPaidModal';
import { InvoiceTemplate } from './InvoiceTemplates';
import { INVOICE_STATUS } from './constants';
import { balanceFor, daysOverdue, formatLongDate } from './helpers';

export function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const invoiceQ = useInvoice(workspaceId, id);
  const businessQ = useBusinessSettings(workspaceId);
  const deleteMut = useDeleteInvoice(workspaceId);
  const downloadMut = useDownloadInvoicePdf(workspaceId);
  const approveMut = useApproveInvoice(workspaceId);
  const [sendOpen, setSendOpen] = useState(false);
  const [markOpen, setMarkOpen] = useState(false);

  const downloadPdf = async (invoice) => {
    try {
      await downloadMut.mutateAsync({
        id: invoice.id,
        invoice_number: invoice.invoice_number,
      });
    } catch (err) {
      toast.error(err?.message || 'Could not download PDF');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  if (invoiceQ.isLoading) {
    return (
      <PageState
        icon={<I.loader size={24} className="animate-spin text-slate-300" />}
        title="Loading invoice…"
      />
    );
  }
  if (invoiceQ.isError || !invoiceQ.data) {
    return (
      <PageState
        icon={<I.alertTri size={28} className="text-rose-400" />}
        title="Couldn't load invoice"
        action={
          <Button variant="outline" size="sm" onClick={() => navigate('/invoices')}>
            Back to invoices
          </Button>
        }
      />
    );
  }

  const invoice = invoiceQ.data;
  const st = INVOICE_STATUS[invoice.status] || INVOICE_STATUS.draft;
  const od = daysOverdue(invoice);
  const balance = balanceFor(invoice);

  const onApprove = async () => {
    try {
      await approveMut.mutateAsync(invoice.id);
      toast.success(`${invoice.invoice_number} approved`);
    } catch (err) {
      toast.error(err?.message || 'Could not approve invoice');
    }
  };

  const onDelete = async () => {
    if (!window.confirm(`Delete ${invoice.invoice_number}? This cannot be undone.`)) return;
    try {
      await deleteMut.mutateAsync(invoice.id);
      toast.success(`${invoice.invoice_number} deleted`);
      navigate('/invoices');
    } catch (err) {
      toast.error(err?.message || 'Could not delete invoice');
    }
  };

  return (
    <div className="px-5 pb-12">
      {/* Sticky header bar — pin to top of the scroll port (top-0).
          AppLayout's `<main>` already adds the 56-px padding-top to
          clear the fixed global header. */}
      <div className="sticky top-0 z-30 -mx-5 px-5 bg-slate-100/90 backdrop-blur-md border-b border-slate-200/70">
        <div className="py-3 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
            aria-label="Back to invoices"
          >
            <I.arrowLeft size={15} />
          </button>
          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-xs text-slate-500">
              <button type="button" onClick={() => navigate('/invoices')} className="hover:text-slate-900">
                Invoices
              </button>
              <I.chevRight size={11} className="text-slate-300" />
              <span className="text-slate-900 font-medium">{invoice.invoice_number}</span>
            </nav>
            <div className="flex items-center gap-2.5 mt-0.5">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">{invoice.invoice_number}</h1>
              <Badge tone={st.tone} size="md">
                <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} /> {st.label}
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" onClick={() => navigate(`/invoices/${invoice.id}/edit`)}>
              <I.edit size={13} /> Edit
            </Button>
            <Button variant="outline" onClick={() => downloadPdf(invoice)} disabled={downloadMut.isPending}>
              {downloadMut.isPending ? (
                <>
                  <I.loader size={13} className="animate-spin" /> PDF
                </>
              ) : (
                <>
                  <I.printer size={13} /> PDF
                </>
              )}
            </Button>
            {invoice.status === 'draft' ? (
              <>
                <Button variant="outline" onClick={onApprove} disabled={approveMut.isPending}>
                  <I.checkCircle size={13} /> {approveMut.isPending ? 'Approving…' : 'Approve'}
                </Button>
                <Button variant="primary" onClick={() => setSendOpen(true)}>
                  <I.send size={13} /> Send invoice
                </Button>
              </>
            ) : invoice.status === 'approved' ? (
              <Button variant="primary" onClick={() => setSendOpen(true)}>
                <I.send size={13} /> Send invoice
              </Button>
            ) : balance > 0 && invoice.status !== 'void' ? (
              <>
                <Button variant="outline" onClick={() => setSendOpen(true)}>
                  <I.send size={13} /> Resend
                </Button>
                <Button variant="primary" onClick={() => setMarkOpen(true)}>
                  <I.dollar size={13} /> Record payment
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 mt-5">
        <InvoiceDocument
          invoice={invoice}
          balance={balance}
          od={od}
          workspace={currentWorkspace}
          businessSettings={businessQ.data}
        />
        <DetailSidebar
          invoice={invoice}
          balance={balance}
          od={od}
          onSend={() => setSendOpen(true)}
          onMarkPaid={() => setMarkOpen(true)}
          onEdit={() => navigate(`/invoices/${invoice.id}/edit`)}
          onDelete={onDelete}
        />
      </div>

      <SendInvoiceModal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        invoice={invoice}
        workspaceId={workspaceId}
      />

      <MarkPaidModal
        open={markOpen}
        onClose={() => setMarkOpen(false)}
        invoice={invoice}
        workspaceId={workspaceId}
        onPaid={() => invoiceQ.refetch()}
      />
    </div>
  );
}

// ── Invoice document (left column) ──────────────────────────────

function InvoiceDocument({ invoice, balance, od, workspace, businessSettings }) {
  const template = businessSettings?.invoice_template || 'editorial';
  return (
    <Card className="p-0 overflow-hidden">
      <InvoiceTemplate
        template={template}
        invoice={invoice}
        balance={balance}
        od={od}
        workspace={workspace}
        businessSettings={businessSettings}
      />
      {Array.isArray(invoice.attachments) && invoice.attachments.length > 0 ? (
        <div className="px-8 pb-8 -mt-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">Attachments</p>
          <ul className="space-y-1.5">
            {invoice.attachments.map((a) => (
              <li key={a.key || a.url} className="flex items-center gap-2 text-sm">
                <I.file size={14} className="text-slate-400" />
                <a
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-700 hover:text-slate-900 truncate"
                >
                  {a.name || 'Attachment'}
                </a>
                {a.size ? (
                  <span className="text-[11px] font-mono text-slate-400">
                    {(a.size / 1024).toFixed(0)} KB
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

// ── Sidebar ─────────────────────────────────────────────────────

function DetailSidebar({ invoice, balance, od, onSend, onMarkPaid, onEdit, onDelete }) {
  return (
    <aside className="space-y-4">
      <Card className="p-4">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Balance due</p>
        <p className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums">
          {fmt.moneyFull(balance)}
        </p>
        {od > 0 ? <p className="text-xs text-rose-600 mt-1 font-medium">{od} days overdue</p> : null}
      </Card>

      <Card className="p-4">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Customer</p>
        <div className="flex items-center gap-2.5">
          <Avatar name={invoice.customer_name} size={32} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{invoice.customer_name}</p>
            {invoice.customer_email ? (
              <p className="text-[11px] text-slate-500 truncate">{invoice.customer_email}</p>
            ) : null}
          </div>
        </div>
      </Card>

      {invoice.sent_at ? (
        <Card className="p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Last sent</p>
          <p className="text-sm text-slate-900">{formatLongDate(invoice.sent_at)}</p>
          {invoice.last_sent_to ? (
            <p className="text-[11px] text-slate-500 mt-0.5">to {invoice.last_sent_to}</p>
          ) : null}
          {invoice.sent_count > 1 ? (
            <p className="text-[11px] text-slate-400 mt-0.5">Sent {invoice.sent_count} times</p>
          ) : null}
        </Card>
      ) : null}

      <Card className="p-4">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">Actions</p>
        <div className="space-y-1">
          <ActionRow
            label={invoice.status === 'draft' ? 'Send invoice' : 'Send reminder'}
            onClick={onSend}
            icon={<I.send size={13} />}
          />
          {balance > 0 && invoice.status !== 'void' ? (
            <ActionRow label="Record payment" onClick={onMarkPaid} icon={<I.dollar size={13} />} />
          ) : null}
          <ActionRow label="Edit invoice" onClick={onEdit} icon={<I.edit size={13} />} />
          <ActionRow label="Delete invoice" onClick={onDelete} icon={<I.trash size={13} />} danger />
        </div>
      </Card>
    </aside>
  );
}

function ActionRow({ label, onClick, icon, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors',
        danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-50',
      )}
    >
      <span className={cn('shrink-0', danger ? 'text-rose-500' : 'text-slate-400')}>{icon}</span>
      {label}
    </button>
  );
}

// ── Send modal ──────────────────────────────────────────────────

function SendInvoiceModal({ open, onClose, invoice, workspaceId }) {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const sendMut = useSendInvoice(workspaceId);

  useEffect(() => {
    if (open) {
      setTo(invoice?.customer_email || '');
      setMessage('');
    }
  }, [open, invoice?.customer_email]);

  const isResend = invoice?.status !== 'draft' || (invoice?.sent_count || 0) > 0;

  const submit = async () => {
    try {
      await sendMut.mutateAsync({
        id: invoice.id,
        ...(to ? { to } : {}),
        ...(message ? { message } : {}),
      });
      toast.success(
        isResend
          ? `Resent ${invoice.invoice_number} to ${to || invoice.customer_email}`
          : `Sent ${invoice.invoice_number} to ${to || invoice.customer_email}`,
      );
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Could not send invoice');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isResend ? 'Resend invoice' : 'Send invoice'}
      description="We'll render a PDF, attach it, and email it to the customer."
      icon={<I.send size={16} />}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={sendMut.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={sendMut.isPending || !to.trim()}>
            {sendMut.isPending ? (
              <>
                <I.loader size={13} className="animate-spin" /> Sending…
              </>
            ) : (
              <>
                <I.send size={13} /> {isResend ? 'Resend' : 'Send'}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <Label className="mb-1.5 block">To</Label>
          <Input
            type="email"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="accounts@customer.com"
          />
        </div>
        <div>
          <Label className="mb-1.5 block">
            Message <span className="text-slate-400">(optional)</span>
          </Label>
          <Textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Add a short note above the standard 'please find attached' copy."
          />
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          The invoice PDF will be attached automatically. The customer will see your business name as the
          sender.
        </p>
      </div>
    </Modal>
  );
}

// ── Helpers ─────────────────────────────────────────────────────

function PageState({ icon, title, action }) {
  return (
    <div className="p-5">
      <Card className="p-12 text-center">
        <div className="mx-auto mb-3">{icon}</div>
        <p className="text-sm font-medium text-slate-700">{title}</p>
        {action ? <div className="mt-3">{action}</div> : null}
      </Card>
    </div>
  );
}
