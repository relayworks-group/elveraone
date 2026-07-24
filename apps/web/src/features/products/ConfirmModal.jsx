import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';

const TONE_ICON = {
  red: <I.alertTri size={16} />,
  amber: <I.alertTri size={16} />,
  blue: <I.info size={16} />,
  slate: <I.info size={16} />,
};

const TONE_BUTTON = {
  red: 'destructive',
  amber: 'primary',
  blue: 'primary',
  slate: 'default',
};

/**
 * Small wrapper around <Modal> for one-question confirmations.
 * Kept local to features/products since other features will grow their own
 * patterns; if usage proliferates we'll move it into components/ui.
 */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'red',
  busy,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      description={description}
      icon={TONE_ICON[tone] || TONE_ICON.slate}
      tone={tone}
      footer={
        <>
          <Button size="sm" variant="outline" type="button" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            size="sm"
            variant={TONE_BUTTON[tone] || 'default'}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    />
  );
}
