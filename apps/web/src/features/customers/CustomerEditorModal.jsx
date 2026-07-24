import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

// Minimal "Add customer" modal — matches the prototype: name +
// email + phone + location + segment tile picker. No tags / notes /
// status here; the detail page handles those after the customer
// exists. The same modal is reused for Edit (`customer` prop set).
export function CustomerEditorModal({ open, onClose, customer, onSubmit, busy }) {
  const isEdit = !!customer;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [segment, setSegment] = useState('retail');
  const [marketingConsent, setMarketingConsent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(customer?.name || '');
    setEmail(customer?.email || '');
    setPhone(customer?.phone || '');
    // The list/detail UI treats `city` as a free-form location string
    // (e.g. "Surry Hills NSW"); preserve that single-field UX in the
    // modal too rather than splitting into city/state inputs.
    setLocation(customer?.city || '');
    setSegment(customer?.segment || 'retail');
    setMarketingConsent(!!customer?.marketing_consent);
  }, [open, customer]);

  const valid = useMemo(
    () => name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    [name, email],
  );

  const submit = () => {
    if (!valid) return;
    // Pass through what the form collects; leave the rest of the
    // customer's existing fields alone on edit (server PATCH merges).
    onSubmit({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim() || undefined,
      city: location.trim() || undefined,
      segment,
      marketing_consent: marketingConsent,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={isEdit ? 'Edit customer' : 'Add customer'}
      description={
        isEdit ? 'Update contact details for this customer.' : 'Create a new record in your customer book.'
      }
      icon={<I.users size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid || busy}>
            {busy ? (
              <>
                <I.loader size={13} className="animate-spin" /> {isEdit ? 'Saving…' : 'Adding…'}
              </>
            ) : (
              <>
                <I.plus size={13} /> {isEdit ? 'Save changes' : 'Add customer'}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Full name / business" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mia Cheng"
              autoFocus
            />
          </Field>
          <Field label="Email" required>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+61 4XX XXX XXX" />
          </Field>
          <Field label="Location">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Suburb, State"
            />
          </Field>
        </div>

        <div>
          <Label className="mb-1.5 block">Segment</Label>
          <div className="grid grid-cols-2 gap-2">
            <SegmentTile
              icon={I.users}
              label="Retail"
              active={segment === 'retail'}
              onClick={() => setSegment('retail')}
            />
            <SegmentTile
              icon={I.building}
              label="Wholesale"
              active={segment === 'wholesale'}
              onClick={() => setSegment('wholesale')}
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300"
          />
          <span className="text-sm">
            <span className="font-medium text-slate-800">Marketing consent</span>
            <span className="block text-[12px] text-slate-500">
              Customer agreed to receive marketing email/SMS. Required to include them in campaigns.
            </span>
          </span>
        </label>
      </div>
    </Modal>
  );
}

function Field({ label, required, children }) {
  return (
    <div>
      <Label className="mb-1.5 block">
        {label} {required ? <span className="text-rose-500">*</span> : null}
      </Label>
      {children}
    </div>
  );
}

function SegmentTile({ icon: Ic, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2.5 h-12 px-3.5 rounded-lg border transition-colors text-sm font-semibold text-left',
        active
          ? 'bg-slate-900 text-white border-slate-900'
          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
      )}
    >
      <Ic size={15} className={active ? 'text-white' : 'text-slate-500'} />
      {label}
    </button>
  );
}
