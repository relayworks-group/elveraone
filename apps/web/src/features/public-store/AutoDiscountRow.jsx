import { I } from '@/components/ui/icon';
import { useAutoDiscount } from '@/lib/queries/public-store';

function money(n) {
  return `$${(Number(n) || 0).toFixed(2)}`;
}

// Human label for the automatic discount by type.
function describe(d) {
  if (d.type === 'free_gift') return d.name || 'Free gift';
  if (d.type === 'percentage') return `${d.value}% off${d.name ? ` · ${d.name}` : ''}`;
  if (d.type === 'fixed') return `${money(d.value)} off${d.name ? ` · ${d.name}` : ''}`;
  if (d.type === 'bogo') return `Buy one, get one free${d.name ? ` · ${d.name}` : ''}`;
  return d.name || d.code || 'Discount';
}

/**
 * Shows the best automatic (no-code) discount for a cart: a Gift / $ / % / BOGO
 * promo line. Renders nothing when none applies. `lines` is [{ product_id, qty,
 * variation_id? }].
 */
export function AutoDiscountRow({ slug, lines, email, className }) {
  const { data: discount } = useAutoDiscount(slug, lines, email);
  if (!discount) return null;

  const isGift = discount.type === 'free_gift';
  const amount = Number(discount.discount_amount) || 0;

  return (
    <div className={className}>
      <div className="flex items-center justify-between text-sm">
        <span className="inline-flex items-center gap-1.5 text-emerald-700">
          <I.gift size={13} className="shrink-0" />
          <span className="truncate">{describe(discount)}</span>
          <span className="text-[10px] font-medium text-emerald-600 uppercase tracking-wide">auto</span>
        </span>
        {!isGift && amount > 0 ? (
          <span className="font-mono tabular-nums text-emerald-600">−{money(amount)}</span>
        ) : (
          <span className="text-[11px] text-emerald-600">added</span>
        )}
      </div>
    </div>
  );
}
