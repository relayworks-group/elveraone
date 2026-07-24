import { Routes, Route } from 'react-router-dom';
import { PublicStoreLayout } from './PublicStoreLayout';
import { StorefrontHome, CustomPage, ProductIndexRedirect } from './StorefrontPage';
import { ProductDetailPage } from './ProductDetailPage';
import { CategoryPage } from './CategoryPage';
import { CartPage } from './CartPage';
import { CheckoutPage } from './CheckoutPage';
import { PaymentSuccessPage } from './PaymentSuccessPage';
import { AccountPage } from './AccountPage';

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
        {/* Bare /category = "shop all" (every visible product, themed by the
            store-wide category page). Bare /product is the product template —
            no standalone page, so it resolves to the first real product. */}
        <Route path="category" element={<CategoryPage />} />
        <Route path="product" element={<ProductIndexRedirect />} />
        <Route path="page/:pageSlug" element={<CustomPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        {/* Stripe success_url target. order_id + session_id come in
            via the query string; the page itself never finalises the
            order — the webhook does. */}
        <Route path="checkout/success" element={<PaymentSuccessPage />} />
        <Route path="account" element={<AccountPage />} />
        {/* Pretty custom-page URLs: /store/acme/about. Declared LAST so
            the static segments above always win; /page/:pageSlug stays as
            the canonical alias. This is the path the editor shows and the
            one merchants naturally type into menu links. */}
        <Route path=":pageSlug" element={<CustomPage />} />
      </Route>
    </Routes>
  );
}
