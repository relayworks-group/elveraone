import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';

/**
 * Public storefront context: the resolved store identity, a `storeBase` path
 * for building links, and a lightweight client-side cart.
 *
 * The cart is display-only and persisted in localStorage per store. It never
 * sends a client-computed total to any create/payment endpoint — the
 * server-side checkout (EPIC 4) recomputes everything from trusted state.
 */
const StoreContext = createContext(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within <StoreProvider>');
  return ctx;
}

const cartStorageKey = (slug) => `elvera:cart:${slug}`;

function loadCart(slug) {
  try {
    const raw = localStorage.getItem(cartStorageKey(slug));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ slug, store, settings, children }) {
  const storeBase = `/store/${slug}`;
  const [items, setItems] = useState(() => loadCart(slug));

  // Persist + reload when the store (slug) changes.
  useEffect(() => {
    setItems(loadCart(slug));
  }, [slug]);

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey(slug), JSON.stringify(items));
    } catch {
      /* storage full / disabled — cart stays in-memory for the session */
    }
  }, [slug, items]);

  const addItem = useCallback((product, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + qty } : i));
      }
      const price = product.sale_price != null ? Number(product.sale_price) : Number(product.price) || 0;
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price,
          image_url: product.image_url || product.images?.[0] || null,
          qty,
        },
      ];
    });
  }, []);

  const setQty = useCallback((id, qty) => {
    setItems((prev) =>
      qty <= 0 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, qty } : i)),
    );
  }, []);

  const removeItem = useCallback((id) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const clearCart = useCallback(() => setItems([]), []);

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
    };
  }, [slug, store, settings, storeBase, items, addItem, setQty, removeItem, clearCart]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
