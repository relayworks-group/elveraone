import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { I } from '@/components/ui/icon';
import { useSendSms } from '@/lib/queries/sms';

const SEGMENT = 160;

/**
 * Send a real SMS to one recipient. Opened from a customer (number prefilled,
 * still editable) or standalone (type any number). The API resolves the
 * number back to a customer when it matches, logs the send on their timeline
 * and enforces STOP opt-outs.
 */
export function SendSmsModal({ open, onClose, workspaceId, customer = null }) {
  const [phone, setPhone] = useState('');
  const [body, setBody] = useState('');
  const send = useSendSms(workspaceId);

  // Re-prime the form each time the modal opens (possibly for a different
  // customer). Deliberately not reset on close so a mis-click doesn't lose
  // a drafted message.
  useEffect(() => {
    if (open) {
      setPhone(customer?.phone || '');
      setBody('');
    }
  }, [open, customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const segments = Math.max(1, Math.ceil(body.length / SEGMENT));
  const canSend = body.trim().length > 0 && (phone.trim().length > 0 || customer?.id);

  const submit = async (e) => {
    e?.preventDefault();
    try {
      const res = await send.mutateAsync({
        customer_id: customer?.id,
        phone: phone.trim() || undefined,
        body: body.trim(),
      });
      toast.success(`SMS sent to ${res.data.to}`);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to send SMS');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? `Send SMS to ${customer.name}` : 'Send SMS'}
      description={
        customer
          ? 'Sends a real text message and logs it on their timeline.'
          : 'Send a text to any number. If it matches a customer, the send is logged on their timeline.'
      }
      icon={<I.smartphone size={18} />}
      tone="blue"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={send.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!canSend || send.isPending}>
            {send.isPending ? 'Sending…' : 'Send SMS'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="sms-phone">Phone number</Label>
          <Input
            id="sms-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+61 412 345 678"
            inputMode="tel"
            autoComplete="tel"
          />
          {customer && phone && customer.phone && phone !== customer.phone && (
            <p className="text-xs text-amber-600 mt-1">
              Different from {customer.name}&rsquo;s saved number ({customer.phone}).
            </p>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="sms-body">Message</Label>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {body.length} chars · {segments} segment{segments === 1 ? '' : 's'}
            </span>
          </div>
          <Textarea
            id="sms-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            maxLength={1600}
            placeholder="Hi! Your order is ready for pickup."
          />
        </div>
      </form>
    </Modal>
  );
}
