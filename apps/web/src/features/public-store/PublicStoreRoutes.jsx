import { Routes, Route } from 'react-router-dom';
import { PublicStoreLayout } from './PublicStoreLayout';
import { StorefrontHome, CustomPage } from './StorefrontPage';
import { ProductDetailPage } from './ProductDetailPage';
import { CategoryPage } from './CategoryPage';
import { CartPage } from './CartPage';
import { CheckoutPage } from './CheckoutPage';

// Self-contained public storefront router. Mounted in App at `/store/*`
// (no auth guard, no app layout). Tenant = the :slug segment.
//
// Production note: on a real storefront host (custom domain or
// <slug>.<storefront-base>) the slug comes from the hostname instead of the
// path; this path-based form is what makes it work in local dev without
// wildcard DNS. Both feed the same X-Storefront-Slug header to the API.
export function PublicStoreRoutes() {
  return (
    <Routes>
      <Route path=":slug" element={<PublicStoreLayout />}>
        <Route index element={<StorefrontHome />} />
        <Route path="product/:productSlug" element={<ProductDetailPage />} />
        <Route path="category/:categorySlug" element={<CategoryPage />} />
        <Route path="page/:pageSlug" element={<CustomPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
      </Route>
    </Routes>
  );
}
