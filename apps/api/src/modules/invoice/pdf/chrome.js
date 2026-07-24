import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { config } from '../../../lib/config.js';
import { logger } from '../../../lib/logger.js';

// Common Chrome/Chromium locations probed when PUPPETEER_EXECUTABLE_PATH /
// CHROME_PATH is not set. Production should set the env var explicitly.
const CANDIDATES = [
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

let resolvedPath;
function chromePath() {
  if (resolvedPath !== undefined) return resolvedPath;
  const configured = config.pdf.chromePath;
  if (configured && existsSync(configured)) {
    resolvedPath = configured;
  } else {
    resolvedPath = CANDIDATES.find((p) => existsSync(p)) || null;
  }
  return resolvedPath;
}

export function chromeAvailable() {
  return config.pdf.engine !== 'pdfkit' && !!chromePath();
}

let browserPromise;
async function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer
      .launch({
        executablePath: chromePath(),
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--font-render-hinting=none',
        ],
      })
      .catch((err) => {
        browserPromise = undefined; // allow a later retry after a failed launch
        throw err;
      });
  }
  return browserPromise;
}

/**
 * Render an HTML document to an A4 PDF buffer via headless Chrome. The browser
 * is launched once and reused; pages are created and closed per render.
 * @param {string} html
 * @returns {Promise<Buffer>}
 */
export async function htmlToPdf(html) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.emulateMediaType('screen');
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 15_000 });
    await page.evaluate(() => document.fonts.ready);
    const height = await page.evaluate(() => {
      const el = document.getElementById('sheet');
      return Math.ceil(el.getBoundingClientRect().height);
    });
    const pdf = await page.pdf({
      printBackground: true,
      width: '794px',
      height: `${Math.max(height, 1)}px`,
      pageRanges: '1',
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => {});
  }
}

export async function closeBrowser() {
  if (browserPromise) {
    try {
      const b = await browserPromise;
      await b.close();
    } catch (err) {
      logger.warn({ err }, 'invoice pdf: chrome close failed');
    }
    browserPromise = undefined;
  }
}
