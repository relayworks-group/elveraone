import { useEffect, useRef, useState } from 'react';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { usePublicProducts } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';

/**
 * Full-width product search, opened from the nav's search icon. Queries
 * the public product list (`?q=`) with a short debounce; results link
 * straight to the product page.
 */
export function SearchOverlay() {
  const { slug, storeBase, searchOpen, closeSearch } = useStore();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  // Debounce keystrokes → query.
  useEffect(() => {
    const t = setTimeout(() => setQuery(input.trim()), 250);
    return () => clearTimeout(t);
  }, [input]);

  // Focus on open, reset on close, Escape closes.
  useEffect(() => {
    if (searchOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      const onKey = (e) => {
        if (e.key === 'Escape') closeSearch();
      };
      window.addEventListener('keydown', onKey);
      return () => {
        clearTimeout(t);
        window.removeEventListener('keydown', onKey);
      };
    }
    setInput('');
    setQuery('');
    return undefined;
  }, [searchOpen, closeSearch]);

  const resultsQ = usePublicProducts(searchOpen && query ? slug : null, { q: query, limit: 12 });
  const results = resultsQ.data?.data || [];

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-[120]">
      <div className="absolute inset-0 bg-slate-900/45" onClick={closeSearch} />
      <div className="absolute top-0 inset-x-0 bg-white shadow-xl">
        <div className="max-w-3xl mx-auto px-6 py-5">
          <div className="flex items-center gap-3">
            <I.search size={17} className="text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search products…"
              aria-label="Search products"
              className="flex-1 h-11 text-base outline-none placeholder:text-slate-400"
            />
            <button
              onClick={closeSearch}
              aria-label="Close search"
              className="w-9 h-9 rounded-md hover:bg-slate-100 inline-flex items-center justify-center text-slate-500"
            >
              <I.x size={16} />
            </button>
          </div>

          {query ? (
            <div className="border-t border-slate-100 mt-3 pt-4 pb-2 max-h-[60vh] overflow-y-auto">
              {resultsQ.isLoading ? (
                <div className="py-10 flex items-center justify-center text-slate-300">
                  <I.loader size={20} className="animate-spin" />
                </div>
              ) : results.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">Nothing matches “{query}”.</p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {results.map((p) => {
                    const img = p.image_url || p.images?.[0];
                    const onSale = p.sale_price != null && Number(p.sale_price) < Number(p.price);
                    const price = onSale ? Number(p.sale_price) : Number(p.price) || 0;
                    return (
                      <li key={p.id}>
                        <a
                          href={`${storeBase}/product/${p.id}`}
                          onClick={closeSearch}
                          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50"
                        >
                          <span className="w-12 h-12 rounded-md bg-slate-100 overflow-hidden shrink-0 inline-flex items-center justify-center">
                            {img ? (
                              <img src={img} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <I.image size={16} className="text-slate-300" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-slate-900 truncate">
                              {p.name}
                            </span>
                            <span
                              className={cn(
                                'text-xs font-mono',
                                p.in_stock === false ? 'text-slate-400' : 'text-slate-500',
                              )}
                            >
                              {p.in_stock === false ? 'Sold out · ' : ''}${price.toFixed(2)}
                              {onSale && (
                                <span className="ml-1 line-through text-slate-300">
                                  ${Number(p.price || 0).toFixed(2)}
                                </span>
                              )}
                            </span>
                          </span>
                          <I.chevRight size={13} className="text-slate-300 shrink-0" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
