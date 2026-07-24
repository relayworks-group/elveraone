import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import {
  useMediaAssets,
  useRenameMediaAsset,
  useDeleteMediaAsset,
  uploadToLibrary,
} from '@/lib/queries/media';
import { ConfirmModal } from '@/features/products/ConfirmModal';

/**
 * Storefront → Library: the workspace media library. Upload images once,
 * reuse them anywhere — heroes, banners, galleries, category cards. The
 * editor's image picker reads from the same catalogue.
 */

const fmtBytes = (b) => {
  if (!b && b !== 0) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};

export function LibraryTab({ workspaceId }) {
  const qc = useQueryClient();
  const mediaQ = useMediaAssets(workspaceId);
  const renameAsset = useRenameMediaAsset(workspaceId);
  const deleteAsset = useDeleteMediaAsset(workspaceId);

  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [detail, setDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const inputRef = useRef(null);

  const media = mediaQ.data || [];
  const list = media.filter((m) => !q || (m.name || '').toLowerCase().includes(q.toLowerCase()));
  const totalBytes = media.reduce((a, m) => a + (m.size || 0), 0);

  const handleFiles = async (files) => {
    const images = [...(files || [])].filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    setBusy(true);
    let uploaded = 0;
    for (const f of images) {
      try {
        await uploadToLibrary(f, workspaceId, qc);
        uploaded += 1;
      } catch (err) {
        toast.error(`${f.name}: ${err.message || 'upload failed'}`);
      }
    }
    setBusy(false);
    if (uploaded) toast.success(`Uploaded ${uploaded} image${uploaded === 1 ? '' : 's'}`);
  };

  const copy = (m) => {
    navigator.clipboard?.writeText(m.url).then(
      () => toast.success('URL copied to clipboard'),
      () => toast.error('Couldn’t copy — your browser blocked it'),
    );
  };

  const performDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteAsset.mutateAsync(confirmDelete.id);
      toast.success('Image removed from library');
      setConfirmDelete(null);
      setDetail((d) => (d?.id === confirmDelete.id ? null : d));
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  return (
    <div className="space-y-4">
      {/* Upload / dropzone */}
      <Card className="p-5">
        <div className="flex items-start gap-4 flex-wrap">
          <div className="flex-1 min-w-[240px]">
            <p className="text-sm font-semibold text-slate-900">Media library</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Upload images once and reuse them anywhere — heroes, banners, galleries and category cards.
              Everything here shows up in the editor&rsquo;s image picker.
            </p>
          </div>
          <Button variant="primary" disabled={busy} onClick={() => inputRef.current?.click()}>
            <I.upload size={13} /> Upload images
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'mt-4 rounded-xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer',
            over ? 'border-slate-900 bg-slate-50' : 'border-slate-300 hover:border-slate-400',
          )}
        >
          <I.image size={20} className="mx-auto text-slate-300 mb-1.5" />
          <p className="text-xs text-slate-500">
            {busy ? 'Uploading…' : 'Drag & drop images here, or click to browse'}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">PNG, JPG or WebP · up to 5MB each</p>
        </div>
      </Card>

      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search media…"
            className="pl-9 h-9"
          />
        </div>
        <span className="text-xs text-slate-500">
          {media.length} {media.length === 1 ? 'item' : 'items'} · {fmtBytes(totalBytes)} used
        </span>
      </div>

      {/* Grid */}
      {mediaQ.isLoading ? (
        <div className="py-16 flex items-center justify-center text-slate-300">
          <I.loader size={22} className="animate-spin" />
        </div>
      ) : list.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {list.map((m) => (
            <MediaCard
              key={m.id}
              m={m}
              onCopy={copy}
              onRename={(id, name) => renameAsset.mutate({ id, name })}
              onDelete={setConfirmDelete}
              onOpen={setDetail}
            />
          ))}
        </div>
      ) : media.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mx-auto mb-3">
            <I.image size={20} className="text-slate-400" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Your library is empty</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
            Upload your product shots, lifestyle photos and logos here. They&rsquo;ll be ready to drop into
            any section while you customise your theme.
          </p>
          <Button variant="primary" className="mt-4" onClick={() => inputRef.current?.click()}>
            <I.upload size={13} /> Upload your first image
          </Button>
        </Card>
      ) : (
        <Card className="p-10 text-center">
          <I.search size={18} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm text-slate-500">No media matches “{q}”.</p>
        </Card>
      )}

      <MediaDetail m={detail} onClose={() => setDetail(null)} onCopy={copy} onDelete={setConfirmDelete} />

      <ConfirmModal
        open={!!confirmDelete}
        busy={deleteAsset.isPending}
        onClose={() => setConfirmDelete(null)}
        onConfirm={performDelete}
        title={`Remove "${confirmDelete?.name || 'this image'}"?`}
        description="Pages already using this image keep working — it's only removed from the library."
        confirmLabel="Remove"
        tone="red"
      />
    </div>
  );
}

function MediaCard({ m, onCopy, onRename, onDelete, onOpen }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(m.name || 'image');
  const commit = () => {
    setEditing(false);
    if (name.trim() && name.trim() !== m.name) onRename(m.id, name.trim());
  };
  return (
    <Card className="overflow-hidden group/lib flex flex-col">
      <div className="relative aspect-square bg-slate-100 cursor-zoom-in" onClick={() => onOpen(m)}>
        <img src={m.url} alt={m.name} className="w-full h-full object-cover" loading="lazy" />
        <div className="absolute inset-0 bg-slate-900/0 group-hover/lib:bg-slate-900/35 transition-colors" />
        <div className="absolute top-2 right-2 flex gap-1.5 opacity-0 group-hover/lib:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCopy(m);
            }}
            title="Copy URL"
            className="w-7 h-7 rounded-md bg-white/95 hover:bg-white text-slate-700 hover:text-slate-900 flex items-center justify-center shadow-sm"
          >
            <I.copy size={12} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(m);
            }}
            title="Delete"
            className="w-7 h-7 rounded-md bg-white/95 hover:bg-white text-slate-700 hover:text-rose-600 flex items-center justify-center shadow-sm"
          >
            <I.trash size={12} />
          </button>
        </div>
      </div>
      <div className="p-2.5">
        {editing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                setName(m.name);
                setEditing(false);
              }
            }}
            className="w-full h-7 px-1.5 text-xs font-medium text-slate-900 border border-slate-300 rounded outline-none focus:ring-2 focus:ring-slate-400/40"
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            title="Rename"
            className="block w-full text-left text-xs font-medium text-slate-800 truncate hover:text-slate-900"
          >
            {m.name || 'image'}
          </button>
        )}
        <p className="text-[10px] font-mono text-slate-400 mt-1">
          {m.width ? `${m.width}×${m.height}` : 'image'} · {fmtBytes(m.size)}
        </p>
      </div>
    </Card>
  );
}

function MediaDetail({ m, onClose, onCopy, onDelete }) {
  if (!m) return null;
  return (
    <div
      className="fixed inset-0 z-[110] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-6 anim-fade"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-3xl w-full flex flex-col sm:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-100 flex items-center justify-center p-4 sm:w-2/3">
          <img src={m.url} alt={m.name} className="max-h-[60vh] max-w-full object-contain rounded" />
        </div>
        <div className="p-5 sm:w-1/3 flex flex-col">
          <p className="text-sm font-bold text-slate-900 break-words">{m.name || 'image'}</p>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-400">Dimensions</dt>
              <dd className="font-mono text-slate-700">{m.width ? `${m.width}×${m.height}` : '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Size</dt>
              <dd className="font-mono text-slate-700">{fmtBytes(m.size)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Added</dt>
              <dd className="font-mono text-slate-700">
                {m.created_at ? new Date(m.created_at).toLocaleDateString() : '—'}
              </dd>
            </div>
          </dl>
          <div className="mt-auto pt-5 flex flex-col gap-2">
            <Button variant="outline" onClick={() => onCopy(m)}>
              <I.copy size={13} /> Copy URL
            </Button>
            <Button
              variant="outline"
              onClick={() => onDelete(m)}
              className="!text-rose-600 hover:!bg-rose-50"
            >
              <I.trash size={13} /> Delete
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
