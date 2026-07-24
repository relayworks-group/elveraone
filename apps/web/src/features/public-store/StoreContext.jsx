import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCustomerMe } from '@/lib/queries/public-store';

/**
 * Public storefront context: the resolved store identity, a `storeBase` path
 * for building links, and a lightweight client-side cart.
 *
 * Cart lines are keyed by product + variation, so "Tee — Small" and
 * "Tee — Large" are separate lines with their own price. The cart is
 * display-only and persisted in sessionStorage per store, so it lives only
 * for the current browser session — closing the tab empties it. It never
 * sends a client-computed total to any create/payment endpoint — the
 * server-side checkout recomputes everything from trusted state.
 */
const StoreContext = createContext(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within <StoreProvider>');
  return ctx;
}

const cartStorageKey = (slug) => `elvera:cart:${slug}`;

const lineKey = (productId, variationId) => `${productId}::${variationId || ''}`;

function loadCart(slug) {
  try {
    const raw = sessionStorage.getItem(cartStorageKey(slug));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    // Items saved before variation support have no `key` — derive one.
    return parsed.map((i) => ({ ...i, key: i.key || lineKey(i.id, i.variation_id) }));
  } catch {
    return [];
  }
}

export function StoreProvider({ slug, store, settings, children }) {
  const storeBase = `/store/${slug}`;
  const [items, setItems] = useState(() => loadCart(slug));
  // Slide-in cart drawer. Opened from the chrome's cart icon and after
  // add-to-cart, so the customer sees what just happened without losing
  // their place on the page.
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Product search overlay, triggered from the nav chrome on any page.
  const [searchOpen, setSearchOpen] = useState(false);

  // Signed-in customer (storefront account), or null. The session is a
  // cookie; this query reads it and 401 → null without erroring.
  const qc = useQueryClient();
  const customerQ = useCustomerMe(slug);
  const customer = customerQ.data || null;
  // Call after login/register/logout to re-read the session cookie and
  // drop any per-customer cached data (e.g. order history).
  const refreshCustomer = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['public-store', slug, 'customer'] });
  }, [qc, slug]);

  // Persist + reload when the store (slug) changes.
  useEffect(() => {
    setItems(loadCart(slug));
  }, [slug]);

  useEffect(() => {
    try {
      sessionStorage.setItem(cartStorageKey(slug), JSON.stringify(items));
    } catch {
      /* storage full / disabled — cart stays in-memory for the session */
    }
  }, [slug, items]);

  /**
   * Add a product (optionally a specific variation) to the cart.
   * The display price prefers the variation's pricing when present.
   */
  const addItem = useCallback((product, qty = 1, variation = null) => {
    setItems((prev) => {
      const key = lineKey(product.id, variation?.id);
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i));
      }
      const priced = variation || product;
      // Same sale-price rule as every display surface: a sale price only
      // counts when it actually undercuts the regular price.
      const onSale = priced.sale_price != null && Number(priced.sale_price) < Number(priced.price);
      const price = onSale ? Number(priced.sale_price) : Number(priced.price) || 0;
      return [
        ...prev,
        {
          key,
          id: product.id,
          variation_id: variation?.id || null,
          variation_name: variation?.name || null,
          name: product.name,
          price,
          image_url: variation?.image_url || product.image_url || product.images?.[0] || null,
          qty,
        },
      ];
    });
    setDrawerOpen(true);
  }, []);

  const setQty = useCallback((key, qty) => {
    setItems((prev) =>
      qty <= 0 ? prev.filter((i) => i.key !== key) : prev.map((i) => (i.key === key ? { ...i, qty } : i)),
    );
  }, []);

  const removeItem = useCallback((key) => setItems((prev) => prev.filter((i) => i.key !== key)), []);
  const clearCart = useCallback(() => setItems([]), []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const value = useMemo(() => {
    const count = items.reduce((n, i) => n + i.qty, 0);
    // Display-only subtotal. Authoritative totals come from the server at checkout.
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    return {
      slug,
      store,
      settings,
      storeBase,
      cart: { items, count, subtotal },
      addItem,
      setQty,
      removeItem,
      clearCart,
      drawerOpen,
      openDrawer,
      closeDrawer,
      searchOpen,
      openSearch,
      closeSearch,
      customer,
      customerLoading: customerQ.isLoading,
      refreshCustomer,
    };
  }, [
    slug,
    store,
    settings,
    storeBase,
    items,
    addItem,
    setQty,
    removeItem,
    clearCart,
    drawerOpen,
    openDrawer,
    closeDrawer,
    searchOpen,
    openSearch,
    closeSearch,
    customer,
    customerQ.isLoading,
    refreshCustomer,
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
