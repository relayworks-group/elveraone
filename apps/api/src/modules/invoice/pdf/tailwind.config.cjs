// Generates the print stylesheet for the invoice PDF renderer. Scans the same
// React templates the web app uses so the emitted CSS contains exactly the
// utilities (including arbitrary values like px-[48px]) they reference.
// Regenerate with: npm run pdf:css -w apps/api
const { resolve } = require('node:path');
const web = (p) => resolve(__dirname, '../../../../../web/src/features/invoices', p);

module.exports = {
  content: [web('InvoiceTemplates.jsx'), web('constants.js')],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        display: ['"Fraunces"', 'ui-serif', 'serif'],
      },
    },
  },
  corePlugins: { preflight: true },
  plugins: [],
};
