import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  useDiscountCodes,
  useCreateDiscountCode,
  useUpdateDiscountCode,
  useDeleteDiscountCode,
  flattenDiscountCodes,
} from '@/lib/queries/discount-code';
import { DiscountsList } from './DiscountsList';
import { DiscountEditorPage } from './DiscountEditorPage';

/**
 * Orchestrator. Internal `route` state mirrors the products page:
 *   null       → list
 *   'new'      → blank editor (create)
 *   discount   → editor pre-filled (edit)
 */
export function Discounts() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [route, setRoute] = useState(null);

  const discountsQ = useDiscountCodes(workspaceId, { limit: 100 });
  const discounts = flattenDiscountCodes(discountsQ);

  const createDiscount = useCreateDiscountCode(workspaceId);
  const updateDiscount = useUpdateDiscountCode(workspaceId);
  const deleteDiscount = useDeleteDiscountCode(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route && route !== 'new') {
        await updateDiscount.mutateAsync({ id: route.id, ...values });
        toast.success('Discount updated');
      } else {
        await createDiscount.mutateAsync(values);
        toast.success('Discount created');
      }
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save discount');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDiscount.mutateAsync(id);
      toast.success('Discount deleted');
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete discount');
    }
  };

  // Small N — sequential is fine until we ship a dedicated bulk endpoint.
  const handleBulkDelete = async (ids) => {
    try {
      for (const id of ids) {
        await deleteDiscount.mutateAsync(id);
      }
      toast.success(`${ids.length} discount${ids.length === 1 ? '' : 's'} deleted`);
    } catch (err) {
      toast.error(err.message || 'Bulk delete failed');
    }
  };

  if (route !== null) {
    return (
      <DiscountEditorPage
        discount={route === 'new' ? null : route}
        onCancel={() => setRoute(null)}
        onSave={handleSave}
        onDelete={handleDelete}
        saving={createDiscount.isPending || updateDiscount.isPending}
        deleting={deleteDiscount.isPending}
      />
    );
  }

  return (
    <DiscountsList
      discounts={discounts}
      query={discountsQ}
      onCreate={() => setRoute('new')}
      onOpen={(d) => setRoute(d)}
      onBulkDelete={handleBulkDelete}
    />
  );
}
