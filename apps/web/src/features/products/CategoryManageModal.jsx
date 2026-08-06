import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { uploadImage } from '@/lib/upload';
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  useDeleteCategory,
} from '@/lib/queries/category';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { ConfirmModal } from '@/components/ui/confirm-modal';

/**
 * Manage categories — list, add, rename, delete.
 *
 * Permission model mirrors the API:
 *   - Member+ can add and rename
 *   - Admin/owner can delete
 *
 * `onPickAfterCreate` is an optional callback so the product form can
 * auto-select a newly-created category in its own field.
 */
export function CategoryManageModal({ open, onClose, onPickAfterCreate }) {
  const { currentWorkspace, currentRole } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const canDelete = currentRole === 'admin' || currentRole === 'owner';

  const categoriesQ = useCategories(workspaceId);
  const createCategory = useCreateCategory(workspaceId);
  const updateCategory = useUpdateCategory(workspaceId);
  const deleteCategory = useDeleteCategory(workspaceId);

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // Storefront card image upload — one shared <input type=file>, routed to
  // the row whose camera button opened it.
  const [uploadingId, setUploadingId] = useState(null);
  const imageTargetRef = useRef(null);
  const fileInputRef = useRef(null);

  // Reset transient state when the modal closes
  useEffect(() => {
    if (!open) {
      setNewName('');
      setEditingId(null);
      setEditDraft('');
      setConfirmDeleteId(null);
      setUploadingId(null);
      imageTargetRef.current = null;
    }
  }, [open]);

  const categories = categoriesQ.data || [];
  const confirmTarget = categories.find((c) => c.id === confirmDeleteId);

  const onAdd = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const res = await createCategory.mutateAsync({ name });
      const created = res?.data;
      toast.success(`Added "${created?.name || name}"`);
      setNewName('');
      onPickAfterCreate?.(created);
    } catch (err) {
      toast.error(err.message || 'Failed to add category');
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditDraft(cat.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft('');
  };

  const saveEdit = async () => {
    const name = editDraft.trim();
    if (!name || !editingId) return;
    const current = categories.find((c) => c.id === editingId);
    if (current && current.name === name) {
      cancelEdit();
      return;
    }
    try {
      await updateCategory.mutateAsync({ id: editingId, name });
      toast.success('Category renamed');
      cancelEdit();
    } catch (err) {
      toast.error(err.message || 'Failed to rename category');
    }
  };

  const performDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      await deleteCategory.mutateAsync(confirmDeleteId);
      toast.success('Category deleted');
      setConfirmDeleteId(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete category');
    }
  };

  const pickImageFor = (cat) => {
    imageTargetRef.current = cat;
    fileInputRef.current?.click();
  };

  const onImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const cat = imageTargetRef.current;
    if (!file || !cat) return;
    setUploadingId(cat.id);
    try {
      const url = await uploadImage(file, 'category_image', workspaceId);
      await updateCategory.mutateAsync({ id: cat.id, name: cat.name, image_url: url });
      toast.success(`Image set for "${cat.name}"`);
    } catch (err) {
      toast.error(err.message || 'Failed to upload image');
    } finally {
      setUploadingId(null);
      imageTargetRef.current = null;
    }
  };

  const removeImageFor = async (cat) => {
    setUploadingId(cat.id);
    try {
      await updateCategory.mutateAsync({ id: cat.id, name: cat.name, image_url: null });
      toast.success('Image removed');
    } catch (err) {
      toast.error(err.message || 'Failed to remove image');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Manage categories"
        description="Group products in your catalogue and storefront. Renames apply everywhere."
        icon={<I.tag size={16} />}
        tone="slate"
        footer={
          <Button size="sm" variant="outline" type="button" onClick={onClose}>
            Close
          </Button>
        }
      >
        {/* Add new */}
        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/40">
          <Label className="mb-1.5 block">Add a category</Label>
          <div className="flex gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Cold drinks"
              disabled={createCategory.isPending}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAdd();
                }
              }}
            />
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onAdd}
              disabled={!newName.trim() || createCategory.isPending}
            >
              {createCategory.isPending ? 'Adding…' : 'Add'}
            </Button>
          </div>
        </div>

        {/* List */}
        <div className="mt-4">
          {categoriesQ.isLoading ? (
            <div className="py-8 flex items-center justify-center text-slate-400">
              <I.refresh size={18} className="animate-spin" />
            </div>
          ) : categories.length === 0 ? (
            <div className="py-10 text-center">
              <I.tag size={22} className="text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">No categories yet</p>
              <p className="text-xs text-slate-500 mt-1">Add one above to start grouping your products.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {categories.map((c) => {
                const isEditing = editingId === c.id;
                return (
                  <li
                    key={c.id}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2.5',
                      isEditing ? 'bg-slate-50' : 'hover:bg-slate-50/60',
                    )}
                  >
                    {isEditing ? (
                      <EditRow
                        value={editDraft}
                        setValue={setEditDraft}
                        onSave={saveEdit}
                        onCancel={cancelEdit}
                        saving={updateCategory.isPending}
                      />
                    ) : (
                      <>
                        {/* Storefront card image — shown on category tiles in
                            the page editor and the public store. */}
                        <span className="w-9 h-7 rounded-md overflow-hidden bg-slate-100 shrink-0 inline-flex items-center justify-center">
                          {uploadingId === c.id ? (
                            <I.refresh size={12} className="animate-spin text-slate-400" />
                          ) : c.image_url ? (
                            <img src={c.image_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <I.image size={12} className="text-slate-300" />
                          )}
                        </span>
                        <span className="flex-1 text-sm text-slate-900 truncate">{c.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">{c.slug}</span>
                        <button
                          type="button"
                          onClick={() => pickImageFor(c)}
                          disabled={uploadingId === c.id}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          aria-label="Set image"
                          title={c.image_url ? 'Replace image' : 'Set image'}
                        >
                          <I.camera size={13} />
                        </button>
                        {c.image_url ? (
                          <button
                            type="button"
                            onClick={() => removeImageFor(c)}
                            disabled={uploadingId === c.id}
                            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            aria-label="Remove image"
                            title="Remove image"
                          >
                            <I.imageOff size={13} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          aria-label="Rename"
                          title="Rename"
                        >
                          <I.edit size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => canDelete && setConfirmDeleteId(c.id)}
                          className={cn(
                            'p-1.5 rounded-md transition-colors',
                            canDelete
                              ? 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                              : 'text-slate-300 cursor-not-allowed',
                          )}
                          aria-label="Delete"
                          title={canDelete ? 'Delete' : 'Only admins can delete categories'}
                          disabled={!canDelete}
                        >
                          <I.trash size={13} />
                        </button>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={onImageFile}
      />

      <ConfirmModal
        open={!!confirmDeleteId}
        busy={deleteCategory.isPending}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={performDelete}
        title={`Delete "${confirmTarget?.name || 'this category'}"?`}
        description="Products in this category keep their data but become uncategorised."
        confirmLabel="Delete"
        tone="red"
      />
    </>
  );
}

function EditRow({ value, setValue, onSave, onCancel, saving }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <>
      <I.tag size={13} className="text-slate-400 shrink-0" />
      <Input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={saving}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSave();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
        className="flex-1 h-8"
      />
      <Button type="button" size="sm" variant="primary" onClick={onSave} disabled={saving || !value.trim()}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={saving}>
        Cancel
      </Button>
    </>
  );
}
