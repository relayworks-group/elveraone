import { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useBusinessSettings, useUpdateBusinessSettings } from '@/lib/queries/workspace';
import { INVOICE_TEMPLATES, InvoiceTemplate, SAMPLE_INVOICE } from '@/features/invoices/InvoiceTemplates';

const DESIGN_WIDTH = 794; // A4 @ 96dpi

// A scaled, non-interactive render of a template with sample data + the
// merchant's real branding settings. Uses CSS `zoom` so the layout box
// shrinks too (unlike transform:scale) — the container sizes to the scaled
// content. `clipHeight` clips to the top for a thumbnail.
function ScaledInvoice({ templateId, businessSettings, workspace, zoom, clipHeight }) {
  return (
    <div
      className="bg-white overflow-hidden flex justify-center items-start"
      style={clipHeight ? { height: clipHeight } : undefined}
    >
      <div style={{ zoom, width: DESIGN_WIDTH }}>
        <InvoiceTemplate
          template={templateId}
          invoice={SAMPLE_INVOICE}
          businessSettings={businessSettings}
          workspace={workspace}
          balance={SAMPLE_INVOICE.total}
          od={0}
        />
      </div>
    </div>
  );
}

export function InvoiceTemplatesTab() {
  const { currentWorkspace } = useAuth();
  const settingsQ = useBusinessSettings(currentWorkspace?.id);
  const update = useUpdateBusinessSettings(currentWorkspace?.id);
  const [preview, setPreview] = useState(null); // template id for the modal
  const [applying, setApplying] = useState(null);

  const bs = settingsQ.data || {};
  const current = bs.invoice_template || 'editorial';
  const hasBranding = !!(bs.business_address || bs.bank_bsb || bs.bpay_biller_code || bs.business_phone);

  const apply = async (id) => {
    if (id === current) return;
    setApplying(id);
    try {
      await update.mutateAsync({ invoice_template: id });
      toast.success(`${INVOICE_TEMPLATES.find((t) => t.id === id)?.name} template applied`);
    } catch (err) {
      toast.error(err?.message || 'Could not apply template');
    } finally {
      setApplying(null);
    }
  };

  if (settingsQ.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center">
        <I.loader size={20} className="text-slate-400 animate-spin" />
      </Card>
    );
  }

  return (
    <div>
      {!hasBranding && (
        <div className="mb-4 flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-100 text-xs text-amber-800">
          <I.info size={14} className="shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            These previews use sample data. Add your logo, address and bank details in{' '}
            <span className="font-semibold">Settings → General → Invoicing &amp; payments</span> and
            they&rsquo;ll appear on every invoice.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {INVOICE_TEMPLATES.map((t) => {
          const active = t.id === current;
          return (
            <Card
              key={t.id}
              className={cn('overflow-hidden flex flex-col', active && 'ring-2 ring-slate-900')}
            >
              <button
                type="button"
                onClick={() => setPreview(t.id)}
                className="relative block border-b border-slate-100 bg-slate-50 group"
                title="Click to preview"
              >
                <ScaledInvoice
                  templateId={t.id}
                  businessSettings={bs}
                  workspace={currentWorkspace}
                  zoom={0.46}
                  clipHeight={300}
                />
                <span className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent pointer-events-none" />
                {active && (
                  <span className="absolute top-2.5 left-2.5">
                    <Badge tone="green" size="sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> In use
                    </Badge>
                  </span>
                )}
                <span className="absolute inset-0 grid place-items-center bg-slate-900/0 group-hover:bg-slate-900/20 opacity-0 group-hover:opacity-100 transition-all">
                  <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white text-slate-900 text-xs font-semibold shadow">
                    <I.eye size={13} /> Preview
                  </span>
                </span>
              </button>
              <div className="p-4 flex flex-col flex-1">
                <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed flex-1">{t.desc}</p>
                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="outline" className="flex-1" onClick={() => setPreview(t.id)}>
                    <I.eye size={12} /> Preview
                  </Button>
                  <Button
                    size="sm"
                    variant={active ? 'outline' : 'primary'}
                    className="flex-1"
                    disabled={active || applying === t.id}
                    onClick={() => apply(t.id)}
                  >
                    {active ? 'In use' : applying === t.id ? 'Applying…' : 'Use template'}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Invoice preview" size="xl">
        {preview && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 overflow-hidden bg-white max-h-[70vh] overflow-y-auto">
              <ScaledInvoice
                templateId={preview}
                businessSettings={bs}
                workspace={currentWorkspace}
                zoom={0.6}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Preview with sample data. {preview === current ? 'This template is in use.' : ''}
              </p>
              <Button
                variant="primary"
                disabled={preview === current || applying === preview}
                onClick={() => apply(preview).then(() => setPreview(null))}
              >
                {preview === current ? 'In use' : 'Use this template'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
