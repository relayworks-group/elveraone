import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { I } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import {
  useProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  flattenProducts,
} from '@/lib/queries/product';
import { ProductsList } from './ProductsList';
import { ProductFormPage } from './ProductFormPage';

/**
 * Top-level Products page. Internal `route` state toggles between the
 * catalogue list and the full-page form.
 *
 *   route === null     → list
 *   route === 'new'    → blank form (create)
 *   route === product  → form pre-filled (edit)
 *
 * The "Manually add product" CTA opens a warning modal first — manual
 * adds are only meant for non-tracked items (services, digital goods).
 * Tracked products are sourced from Purchase Orders, where receiving stock
 * creates the product with the correct cost and on-hand quantity.
 */
export function Products() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [route, setRoute] = useState(null);
  const [warningOpen, setWarningOpen] = useState(false);

  const productsQ = useProducts(workspaceId, { limit: 100 });
  const products = flattenProducts(productsQ);
  const createProduct = useCreateProduct(workspaceId);
  const updateProduct = useUpdateProduct(workspaceId);
  const deleteProduct = useDeleteProduct(workspaceId);

  const handleSave = async (values) => {
    try {
      if (route && route !== 'new') {
        await updateProduct.mutateAsync({ id: route.id, ...values });
        toast.success('Product updated');
      } else {
        await createProduct.mutateAsync(values);
        toast.success('Product created');
      }
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save product');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteProduct.mutateAsync(id);
      toast.success('Product deleted');
      setRoute(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete product');
    }
  };

  const handleBulkDelete = async (ids) => {
    // Naive sequential delete is fine while the list is small. Swap to a
    // bulk endpoint when one ships.
    try {
      for (const id of ids) {
        await deleteProduct.mutateAsync(id);
      }
      toast.success(`${ids.length} product${ids.length === 1 ? '' : 's'} deleted`);
    } catch (err) {
      toast.error(err.message || 'Bulk delete failed');
    }
  };

  const handleBulkUpdate = async (ids, patch) => {
    try {
      for (const id of ids) {
        await updateProduct.mutateAsync({ id, ...patch });
      }
      if (ids.length > 1) {
        toast.success(`Updated ${ids.length} products`);
      }
    } catch (err) {
      toast.error(err.message || 'Bulk update failed');
    }
  };

  if (route !== null) {
    return (
      <ProductFormPage
        product={route === 'new' ? null : route}
        onCancel={() => setRoute(null)}
        onSave={handleSave}
        onDelete={handleDelete}
        saving={createProduct.isPending || updateProduct.isPending}
        deleting={deleteProduct.isPending}
      />
    );
  }

  return (
    <>
      <ProductsList
        products={products}
        query={productsQ}
        onCreate={() => setWarningOpen(true)}
        onEdit={(p) => setRoute(p)}
        onBulkDelete={handleBulkDelete}
        onBulkUpdate={handleBulkUpdate}
      />

      <Modal
        open={warningOpen}
        onClose={() => setWarningOpen(false)}
        title="Manually add a product"
        description="This flow creates a non-tracked product — used for services, digital items, or one-off non-stock SKUs."
        icon={<I.alertTri size={16} />}
        tone="amber"
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setWarningOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setWarningOpen(false);
                setRoute('new');
              }}
            >
              Continue
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed">
            <strong className="text-slate-900">
              Tracked products should be created by raising a Purchase Order first.
            </strong>{' '}
            When you receive stock against the PO, the product is added to your catalogue automatically with
            the correct cost price and on-hand quantity.
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700 mb-2">Use manual add for:</p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li className="flex gap-2">
                <I.check size={11} className="text-slate-500 mt-0.5 shrink-0" /> Services (e.g. brew classes,
                repairs)
              </li>
              <li className="flex gap-2">
                <I.check size={11} className="text-slate-500 mt-0.5 shrink-0" /> Digital goods (e.g. gift
                cards, downloads)
              </li>
              <li className="flex gap-2">
                <I.check size={11} className="text-slate-500 mt-0.5 shrink-0" /> Non-stock items you sell
                occasionally
              </li>
            </ul>
          </div>
          <p className="text-xs text-slate-500">
            You can still enable &ldquo;Track inventory&rdquo; later — Elvera will prompt you to add opening
            stock via a PO when you do.
          </p>
        </div>
      </Modal>
    </>
  );
}
