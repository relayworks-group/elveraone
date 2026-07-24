import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ALLOWED_IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@elvera/shared';
import { uploadImage } from '@/lib/upload';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { LazyImage } from '@/components/ui/lazy-image';
import { cn } from '@/lib/cn';

const TILE_COUNT = 4;
const SLOT_LABELS = ['Primary', 'Image 2', 'Image 3', 'Image 4'];

/**
 * Product image gallery matching the design's 4-tile layout:
 *   slot 0 → `image_url` (primary, shown across storefront + POS + list)
 *   slots 1–3 → `images[0..2]` (storefront gallery)
 *
 * Uploads use the same presigned-S3 flow as avatars and workspace logos,
 * just with `purpose: 'product_image'` so the API stores them under
 * `workspaces/<workspaceId>/products/<ulid>.<ext>`.
 *
 * @param {{
 *   primary: string|null,
 *   gallery: string[],
 *   workspaceId: string,
 *   onChange: (next: { primary: string|null, gallery: string[] }) => void,
 * }} props
 */
export function ProductImageGallery({ primary, gallery = [], workspaceId, onChange }) {
  const slots = [primary || null, gallery[0] || null, gallery[1] || null, gallery[2] || null];

  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [urlDraft, setUrlDraft] = useState('');
  const dropFileInputRef = useRef(null);

  const commit = (nextSlots) => {
    onChange({
      primary: nextSlots[0] || null,
      gallery: nextSlots.slice(1).filter(Boolean),
    });
  };

  const validate = (file) => {
    if (!ALLOWED_IMAGE_CONTENT_TYPES.includes(file.type)) {
      toast.error('Please choose a PNG, JPEG, or WebP image.');
      return false;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image must be 5MB or smaller.');
      return false;
    }
    return true;
  };

  const uploadToSlot = async (idx, file) => {
    if (!validate(file)) return;
    setUploadingIdx(idx);
    try {
      const url = await uploadImage(file, 'product_image', workspaceId);
      const next = [...slots];
      next[idx] = url;
      commit(next);
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploadingIdx(null);
    }
  };

  const removeSlot = (idx) => {
    const next = [...slots];
    next[idx] = null;
    // Promote later slots up so there are no holes in the gallery — keeps
    // the storefront's image order intuitive.
    const compacted = [next[0], ...next.slice(1).filter(Boolean)];
    while (compacted.length < TILE_COUNT) compacted.push(null);
    commit(compacted);
  };

  // Multi-file picker (dropzone button) — fills slots in order from the first empty one.
  const onDropPick = async (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    let cursor = slots.findIndex((s) => !s);
    if (cursor === -1) {
      toast.error('All 4 image slots are full. Remove one to add more.');
      return;
    }
    for (const file of list) {
      if (cursor >= TILE_COUNT) break;
      await uploadToSlot(cursor, file);
      cursor += 1;
    }
  };

  const addUrl = () => {
    const u = urlDraft.trim();
    if (!u) return;
    try {
      new URL(u);
    } catch {
      toast.error('Please enter a valid URL.');
      return;
    }
    const idx = slots.findIndex((s) => !s);
    if (idx === -1) {
      toast.error('All 4 image slots are full. Remove one to add more.');
      return;
    }
    const next = [...slots];
    next[idx] = u;
    commit(next);
    setUrlDraft('');
  };

  const anyUploading = uploadingIdx !== null;
  const allFull = slots.every((s) => !!s);
  const lockAdd = anyUploading || allFull;
  const dropLabel = anyUploading
    ? 'Uploading…'
    : allFull
      ? 'All 4 image slots are full — remove one to add more'
      : 'Click to upload — fills empty slots in order';

  return (
    <div className="space-y-3">
      {/* 4 tiles */}
      <div className="grid grid-cols-4 gap-2">
        {slots.map((url, idx) => (
          <ImageDropTile
            key={idx}
            url={url}
            label={SLOT_LABELS[idx]}
            isPrimary={idx === 0}
            uploading={uploadingIdx === idx}
            disabled={anyUploading && uploadingIdx !== idx}
            onPick={(file) => uploadToSlot(idx, file)}
            onRemove={() => removeSlot(idx)}
          />
        ))}
      </div>

      {/* Wide dropzone — multi-file picker that fills remaining slots */}
      <button
        type="button"
        onClick={() => dropFileInputRef.current?.click()}
        disabled={lockAdd}
        className={cn(
          'w-full h-11 rounded-lg border-2 border-dashed text-sm flex items-center justify-center gap-2 transition-colors',
          lockAdd
            ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600',
        )}
      >
        {anyUploading ? <I.refresh size={14} className="animate-spin" /> : <I.upload size={14} />}
        {dropLabel}
      </button>
      <input
        ref={dropFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          onDropPick(e.target.files);
          e.target.value = '';
        }}
      />

      {/* OR divider */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-[10px] uppercase tracking-wider">
          <span className="bg-white px-2 text-slate-400 font-mono">OR</span>
        </div>
      </div>

      {/* URL input */}
      <div className="flex gap-2">
        <Input
          type="url"
          placeholder="https://example.com/image.jpg"
          className="flex-1"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          disabled={lockAdd}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!lockAdd) addUrl();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={addUrl} disabled={lockAdd || !urlDraft.trim()}>
          Add URL
        </Button>
      </div>
    </div>
  );
}

function ImageDropTile({ url, label, isPrimary, uploading, disabled, onPick, onRemove }) {
  const inputRef = useRef(null);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={cn(
          'aspect-square w-full rounded-lg border-2 border-dashed transition-colors flex items-center justify-center overflow-hidden',
          uploading || disabled
            ? 'border-slate-200 bg-slate-50 cursor-not-allowed opacity-70'
            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer',
        )}
        disabled={uploading || disabled}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <I.refresh size={16} className="animate-spin" />
            <span className="text-[10px] font-mono">Uploading…</span>
          </div>
        ) : url ? (
          <LazyImage src={url} alt={label} />
        ) : (
          <div className="text-center">
            <I.image size={18} className="mx-auto text-slate-300 mb-1" />
            <p className="text-[10px] text-slate-400 font-mono">{label}</p>
          </div>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
      {isPrimary && (
        <span className="absolute bottom-1.5 left-1.5 text-[9px] font-mono uppercase tracking-wider bg-slate-900 text-white px-1.5 py-0.5 rounded pointer-events-none">
          Primary
        </span>
      )}
      {url && !uploading && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label="Remove image"
          className={cn(
            'absolute top-1.5 right-1.5 w-5 h-5 rounded-md',
            'bg-white/90 border border-slate-200 text-slate-500 hover:text-red-600',
            'flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100',
            'group-hover:opacity-100 transition-opacity',
          )}
        >
          <I.x size={11} />
        </button>
      )}
    </div>
  );
}
