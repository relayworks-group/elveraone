import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { usePublicCategories, usePublicProducts } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { StoreChrome } from './StoreChrome';
import { PageBlocks } from './PageBlocks';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
];

// Public category listing. Resolves the category by slug, then lists its
// website-visible products (the API already enforces visibility).
export function CategoryPage() {
  const { categorySlug } = useParams();
  const { slug, storeBase } = useStore();
  const categoriesQ = usePublicCategories(slug);
  const [sort, setSort] = useState('newest');

  // No :categorySlug → the bare /category route: a "shop all" listing of
  // every visible product, themed by the store-wide category page.
  const showAll = !categorySlug;
  const category = useMemo(
    () => (showAll ? null : (categoriesQ.data || []).find((c) => c.slug === categorySlug)),
    [categoriesQ.data, categorySlug, showAll],
  );

  const notFound = !showAll && categoriesQ.isSuccess && !category;
  const productsQ = usePublicProducts(showAll || category ? slug : null, {
    ...(showAll ? {} : { category_id: category?.id }),
    limit: 60,
  });
  const products = useMemo(() => {
    const list = [...(productsQ.data?.data || [])];
    const price = (p) =>
      p.sale_price != null && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price)
        ? Number(p.sale_price)
        : Number(p.price) || 0;
    switch (sort) {
      case 'price_asc':
        return list.sort((a, b) => price(a) - price(b));
      case 'price_desc':
        return list.sort((a, b) => price(b) - price(a));
      case 'name':
        return list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      default:
        return list;
    }
  }, [productsQ.data, sort]);
  const loading = categoriesQ.isLoading || ((showAll || category) && productsQ.isLoading);
  const heading = category?.name || (showAll ? 'All products' : categorySlug);

  if (notFound) {
    return (
      <StoreChrome>
        <div className="min-h-[50vh] flex flex-col items-center justify-center text-center px-6">
          <I.tag size={28} className="text-slate-300 mb-3" />
          <h1 className="text-xl font-bold text-slate-900">Collection not found</h1>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            This collection doesn&rsquo;t exist or was removed.
          </p>
          <a href={storeBase} className="text-sm font-semibold text-slate-900 underline">
            Back to home
          </a>
        </div>
      </StoreChrome>
    );
  }

  return (
    <StoreChrome>
      {/* Merchant-authored banner blocks for this category (or the
          store-wide category page) render above the grid. */}
      <PageBlocks pageType="category" pageSlug={categorySlug || ''} />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <nav className="text-xs text-slate-500 mb-4 flex items-center gap-1.5">
          <a href={storeBase} className="hover:text-slate-900">
            Home
          </a>
          <I.chevRight size={11} className="text-slate-300" />
          <span className="text-slate-700">{heading}</span>
        </nav>

        <div className="flex items-end justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
            {heading}
            {!loading && (
              <span className="ml-3 text-sm font-normal text-slate-400 font-mono">
                {products.length} item{products.length === 1 ? '' : 's'}
              </span>
            )}
          </h1>
          <label className="inline-flex items-center gap-2 text-xs text-slate-500">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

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
          <div className="sf-grid sf-cols-4">
            {products.map((p) => {
              const img = p.image_url || p.images?.[0];
              const onSale =
                p.sale_price != null && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price);
              const price = onSale ? Number(p.sale_price) : Number(p.price) || 0;
              const soldOut = p.in_stock === false;
              return (
                <a key={p.id} href={`${storeBase}/product/${p.id}`} className="group block">
                  <div className="relative aspect-square bg-slate-100 rounded-md overflow-hidden">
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
                    {onSale && !soldOut && (
                      <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                        Sale
                      </span>
                    )}
                    {soldOut && (
                      <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-900/80 text-white">
                        Sold out
                      </span>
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
