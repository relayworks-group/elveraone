import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

/**
 * Per-row action dropdown for the products table + grid card.
 * Triggers the parent's `onEdit` / `onDelete` callbacks — the parent owns
 * the confirm-modal flow for deletes.
 */
export function RowActionsMenu({ onEdit, onDelete, align = 'end' }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label="Product actions"
          className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors data-[state=open]:bg-slate-100 data-[state=open]:text-slate-700"
        >
          <I.moreHor size={14} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
          className="z-50 min-w-[160px] bg-white rounded-lg shadow-lg border border-slate-200 py-1 anim-fade"
        >
          <DropdownMenu.Item
            onSelect={() => onEdit?.()}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 text-sm text-slate-700 outline-none cursor-pointer',
              'data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900',
            )}
          >
            <I.edit size={13} className="text-slate-400" /> Edit
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />

          <DropdownMenu.Item
            onSelect={() => onDelete?.()}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 outline-none cursor-pointer',
              'data-[highlighted]:bg-red-50',
            )}
          >
            <I.trash size={13} /> Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
