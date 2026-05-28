import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { usePublicCategories, usePublicProducts } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';

// Public category listing. Resolves the category by slug, then lists its
// website-visible products (the API already enforces visibility).
export function CategoryPage() {
  const { categorySlug } = useParams();
  const { slug, storeBase } = useStore();
  const categoriesQ = usePublicCategories(slug);

  const category = useMemo(
    () => (categoriesQ.data || []).find((c) => c.slug === categorySlug),
    [categoriesQ.data, categorySlug],
  );

  const productsQ = usePublicProducts(slug, { category_id: category?.id, limit: 60 });
  const products = productsQ.data?.data || [];
  const loading = categoriesQ.isLoading || (category && productsQ.isLoading);

  return (
    <StoreChrome>
      <div className="max-w-6xl mx-auto px-6 py-10">
        <nav className="text-xs text-slate-500 mb-4 flex items-center gap-1.5">
          <a href={storeBase} className="hover:text-slate-900">
            Home
          </a>
          <I.chevRight size={11} className="text-slate-300" />
          <span className="text-slate-700">{category?.name || categorySlug}</span>
        </nav>

        <h1 className="text-3xl font-bold tracking-tight mb-8" style={{ letterSpacing: '-0.02em' }}>
          {category?.name || 'Collection'}
        </h1>

        {loading ? (
          <div className="py-20 flex items-center justify-center text-slate-300">
            <I.loader size={24} className="animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <div className="py-20 text-center">
            <I.pkg size={28} className="text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">Nothing here yet</p>
            <p className="text-xs text-slate-500 mt-1">This collection has no products right now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((p) => {
              const img = p.image_url || p.images?.[0];
              const onSale = p.sale_price != null && Number(p.sale_price) < Number(p.price);
              const price = onSale ? Number(p.sale_price) : Number(p.price) || 0;
              return (
                <a key={p.id} href={`${storeBase}/product/${p.id}`} className="group block">
                  <div className="aspect-square bg-slate-100 rounded-md overflow-hidden">
                    {img ? (
                      <img
                        src={img}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <I.image size={28} />
                      </div>
                    )}
                  </div>
                  <p className="text-sm font-semibold mt-2 truncate">{p.name}</p>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-mono text-slate-700">${price.toFixed(2)}</span>
                    {onSale && (
                      <span className="text-[11px] font-mono text-slate-400 line-through">
                        ${Number(p.price).toFixed(2)}
                      </span>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </StoreChrome>
  );
}
