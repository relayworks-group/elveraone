import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { I } from '@/components/ui/icon';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useMediaAssets, uploadToLibrary } from '@/lib/queries/media';

/**
 * "Choose from library" modal for the editor's image fields. Lists the
 * workspace media library with search; uploading here records to the
 * library too, so the asset is reusable next time.
 */
export function MediaPicker({ open, onClose, onPick, workspaceId }) {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const mediaQ = useMediaAssets(workspaceId);

  const media = mediaQ.data || [];
  const list = media.filter((m) => !q || (m.name || '').toLowerCase().includes(q.toLowerCase()));

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const asset = await uploadToLibrary(file, workspaceId, qc);
      onPick(asset.url);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Media library"
      description="Pick an image, or upload a new one — it’s saved to your library for reuse."
      size="xl"
      icon={<I.image size={16} />}
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="relative flex-1">
          <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search media…"
            className="pl-9 h-9"
          />
        </div>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? <I.refresh size={12} className="animate-spin" /> : <I.upload size={12} />} Upload
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={onFile}
        />
      </div>

      {mediaQ.isLoading ? (
        <div className="py-12 flex items-center justify-center text-slate-300">
          <I.loader size={20} className="animate-spin" />
        </div>
      ) : list.length === 0 ? (
        <div className="py-12 text-center">
          <I.image size={22} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm text-slate-500">
            {media.length === 0
              ? 'Your library is empty — upload your first image.'
              : `No media matches “${q}”.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {list.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onPick(m.url);
                onClose();
              }}
              title={m.name}
              className="group relative aspect-square rounded-lg overflow-hidden border border-slate-200 hover:border-slate-900 bg-slate-100 transition-colors"
            >
              <img src={m.url} alt={m.name} className="w-full h-full object-cover" loading="lazy" />
              <span className="absolute inset-x-0 bottom-0 px-1.5 py-1 bg-gradient-to-t from-black/60 to-transparent text-left">
                <span className="text-[10px] text-white font-medium truncate block">{m.name}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
