import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { useCreatePurchaseOrder, useUpdatePurchaseOrder } from '@/lib/queries/purchase-order';
import { PageShell } from '@/components/ui/page-shell';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { PurchaseOrdersList } from './PurchaseOrdersList';
import { PurchaseOrderFormPage } from './PurchaseOrderFormPage';
import { PurchaseOrderDetail } from './PurchaseOrderDetail';

export function PurchaseOrders() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  // null (list) | 'new' | { mode: 'detail'|'edit', po }
  const [route, setRoute] = useState(null);
  const createPO = useCreatePurchaseOrder(workspaceId);
  const updatePO = useUpdatePurchaseOrder(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route?.mode === 'edit') {
        const updated = await updatePO.mutateAsync({ id: route.po.id, ...values });
        toast.success('Purchase order updated');
        setRoute({ mode: 'detail', po: updated.data });
      } else {
        const created = await createPO.mutateAsync(values);
        toast.success('Purchase order created');
        setRoute({ mode: 'detail', po: created.data });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to save purchase order');
    }
  };

  return (
    <PageShell
      title="Purchase orders"
      subtitle="Order stock from vendors, then receive it to update inventory and your ledger."
    >
      {route === 'new' || route?.mode === 'edit' ? (
        <div className="pt-4">
          <PurchaseOrderFormPage
            po={route?.mode === 'edit' ? route.po : null}
            onCancel={() => setRoute(route?.mode === 'edit' ? { mode: 'detail', po: route.po } : null)}
            onSave={handleSave}
            saving={createPO.isPending || updatePO.isPending}
          />
        </div>
      ) : route?.mode === 'detail' ? (
        <div className="pt-4">
          <PurchaseOrderDetail
            workspaceId={workspaceId}
            purchaseOrderId={route.po.id}
            onBack={() => setRoute(null)}
            onEdit={(po) => setRoute({ mode: 'edit', po })}
          />
        </div>
      ) : (
        <div className="pt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="md" variant="primary" onClick={() => setRoute('new')}>
              <I.plus size={14} /> New purchase order
            </Button>
          </div>
          <PurchaseOrdersList
            workspaceId={workspaceId}
            onCreate={() => setRoute('new')}
            onOpen={(po) => setRoute({ mode: 'detail', po })}
          />
        </div>
      )}
    </PageShell>
  );
}
