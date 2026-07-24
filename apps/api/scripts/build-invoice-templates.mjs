// Pre-build the invoice-template bundle shipped with the API so production
// hosts render the exact web design without needing apps/web/src at runtime.
// Run from CI / before deploy (and after any change to the web templates):
//   npm run pdf:bundle -w apps/api
import { buildBundle } from '../src/modules/invoice/pdf/build-templates.js';

const out = await buildBundle();
// eslint-disable-next-line no-console -- CLI build script
console.log(`invoice templates bundled → ${out}`);
