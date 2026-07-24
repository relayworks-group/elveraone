import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { I } from '@/components/ui/icon';

/**
 * Per-row action dropdown for the discounts table. Edit + Delete only —
 * bulk activate/deactivate lives on the bulk bar when multiple rows are
 * selected; single-row activation flips via the editor's Save & activate.
 */
export function DiscountActionsMenu({ onEdit, onDelete }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label="Discount actions"
          className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors data-[state=open]:bg-slate-100 data-[state=open]:text-slate-700"
        >
          <I.moreHor size={14} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
          className="z-50 min-w-[160px] bg-white rounded-lg shadow-lg border border-slate-200 py-1 anim-fade"
        >
          <DropdownMenu.Item
            onSelect={() => onEdit?.()}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-700 outline-none cursor-pointer data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900"
          >
            <I.edit size={13} className="text-slate-400" /> Edit
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-slate-100" />

          <DropdownMenu.Item
            onSelect={() => onDelete?.()}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 outline-none cursor-pointer data-[highlighted]:bg-red-50"
          >
            <I.trash size={13} /> Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
