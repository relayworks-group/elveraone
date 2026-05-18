import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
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
 * Top-level Products page. Internal `route` state toggles between the catalogue
 * list and the full-page form — matches the Claude Design product flow, where
 * editing replaces the list rather than opening a modal/slide-over.
 *
 *   route === null   → list
 *   route === 'new'  → blank form (create)
 *   route === product → form pre-filled (edit)
 */
export function Products() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [route, setRoute] = useState(null);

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
      toast.success(`Updated ${ids.length} product${ids.length === 1 ? '' : 's'}`);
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
    <ProductsList
      products={products}
      query={productsQ}
      onCreate={() => setRoute('new')}
      onEdit={(p) => setRoute(p)}
      onBulkDelete={handleBulkDelete}
      onBulkUpdate={handleBulkUpdate}
    />
  );
}
