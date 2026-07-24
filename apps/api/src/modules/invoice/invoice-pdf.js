import PDFDocument from 'pdfkit';

const COLOURS = {
  ink: '#0F172A',
  muted: '#64748B',
  rule: '#E2E8F0',
  accent: '#0F172A',
};

const THEMES = {
  editorial: { band: '#0F172A', accent: '#0F172A', wordmark: 'serif', label: 'Tax Invoice' },
  corporate: { band: '#1D4ED8', accent: '#1D4ED8', wordmark: 'block', label: 'INVOICE' },
  minimal: { band: null, accent: '#0F172A', wordmark: 'mono', label: 'TAX INVOICE' },
  bold: { band: '#0F172A', accent: '#0F172A', wordmark: 'block', label: 'INVOICE' },
  sidebar: { band: '#334155', accent: '#334155', wordmark: 'serif', label: 'Tax Invoice' },
  premium: { band: '#7C2D12', accent: '#B45309', wordmark: 'serif', label: 'Tax Invoice' },
};
function themeFor(businessSettings) {
  const tpl = businessSettings?.invoice_template || 'editorial';
  return THEMES[tpl] || THEMES.editorial;
}

const PAGE_MARGIN = 48;

function money(n) {
  const v = Number(n) || 0;
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(v);
}

function qty(n) {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, '');
}

const GST_LABEL = {
  gst: 'GST 10%',
  gst_free: 'GST-free',
  input_taxed: 'Input-taxed',
  export: 'Export',
};

/**
 * @param {{
 *   invoice: object,                  // projected invoice (from invoice.service)
 *   workspace: { name: string },
 *   businessSettings?: { abn_acn?: string|null, store_address?: string|null }|null,
 *   logoBuffer?: Buffer|null          // PNG/JPEG bytes; nullable, falls back to text-only header
 * }} args
 * @returns {Promise<Buffer>}
 */
export function renderInvoicePdfKit({ invoice, workspace, businessSettings, logoBuffer }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: PAGE_MARGIN,
      info: {
        Title: `Invoice ${invoice.invoice_number}`,
        Author: workspace?.name || 'Elvera',
        Producer: 'Elvera',
        Creator: 'Elvera',
        CreationDate: new Date(invoice.issue_date),
      },
    });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const theme = themeFor(businessSettings);
    try {
      drawHeader(doc, { invoice, workspace, businessSettings, logoBuffer, theme });
      drawBillTo(doc, invoice);
      drawLineItems(doc, invoice);
      drawTotals(doc, invoice, theme);
      drawPayment(doc, invoice, businessSettings);
      drawFooter(doc, invoice, businessSettings);
    } catch (err) {
      reject(err);
      return;
    }

    doc.end();
  });
}

// ── Sections ────────────────────────────────────────────────────

function drawHeader(doc, { invoice, workspace, businessSettings, logoBuffer, theme }) {
  const top = PAGE_MARGIN;
  if (theme.band) {
    doc.rect(0, 0, doc.page.width, 6).fill(theme.band);
  }

  const LOGO_H = 56;
  let textStartX = PAGE_MARGIN;
  let logoEmbedded = false;
  if (logoBuffer && Buffer.isBuffer(logoBuffer) && logoBuffer.length > 0) {
    try {
      doc.image(logoBuffer, PAGE_MARGIN, top, { height: LOGO_H });
      const last = doc.page.content?.[doc.page.content.length - 1];
      const placedWidth = last?.width || LOGO_H; // rough fallback
      textStartX = PAGE_MARGIN + placedWidth + 14;
      logoEmbedded = true;
    } catch {
      // Bad image bytes — fall through to text-only header.
    }
  }

  doc
    .font('Helvetica-Bold')
    .fillColor(COLOURS.ink)
    .fontSize(18)
    .text(workspace?.name || 'Your business', textStartX, top + (logoEmbedded ? 6 : 0));

  const abn = businessSettings?.abn || businessSettings?.abn_acn;
  const addr = businessSettings?.business_address;
  const contact = [businessSettings?.business_phone, businessSettings?.business_email]
    .filter(Boolean)
    .join('  ·  ');
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted);
  let y = top + (logoEmbedded ? 30 : 22);
  if (abn) {
    doc.text(`ABN ${abn}`, textStartX, y, { width: 280 });
    y += 12;
  }
  if (addr) {
    doc.text(addr, textStartX, y, { width: 280 });
    y += doc.heightOfString(addr, { width: 280 }) + 2;
  }
  if (contact) {
    doc.fontSize(9).text(contact, textStartX, y, { width: 280 });
  }

  const rightX = doc.page.width - PAGE_MARGIN - 200;
  if (theme.wordmark === 'mono') {
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor(theme.accent)
      .text(theme.label, rightX, top, { width: 200, align: 'right', characterSpacing: 2 });
  } else if (theme.wordmark === 'serif') {
    doc
      .font('Helvetica-BoldOblique')
      .fontSize(22)
      .fillColor(theme.accent)
      .text(theme.label, rightX, top, { width: 200, align: 'right' });
  } else {
    doc
      .font('Helvetica-Bold')
      .fontSize(26)
      .fillColor(theme.accent)
      .text(theme.label, rightX, top, { width: 200, align: 'right' });
  }
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.muted);
  let ry = top + 36;
  const labelValue = (label, value) => {
    doc.fillColor(COLOURS.muted).text(label, rightX, ry, { width: 200, align: 'right' });
    doc
      .fillColor(COLOURS.ink)
      .font('Helvetica-Bold')
      .text(value, rightX, ry + 12, { width: 200, align: 'right' });
    doc.font('Helvetica');
    ry += 30;
  };
  labelValue('Invoice number', invoice.invoice_number);
  labelValue('Issued', invoice.issue_date || '');
  if (invoice.due_date) labelValue('Due', invoice.due_date);
}

function drawBillTo(doc, invoice) {
  const y = 170;
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLOURS.muted)
    .text('BILL TO', PAGE_MARGIN, y, { characterSpacing: 1.5 });
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(COLOURS.ink)
    .text(invoice.customer_name || '', PAGE_MARGIN, y + 14);
  if (invoice.customer_email) {
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLOURS.muted)
      .text(invoice.customer_email, PAGE_MARGIN, y + 32);
  }
  if (invoice.customer_address) {
    doc.text(invoice.customer_address, PAGE_MARGIN, y + 46, { width: 260 });
  }
}

function drawLineItems(doc, invoice) {
  const startY = 250;
  // Column geometry: description / qty / rate / GST / amount
  const cols = {
    desc: { x: PAGE_MARGIN, width: 240 },
    qty: { x: PAGE_MARGIN + 240, width: 50, align: 'right' },
    rate: { x: PAGE_MARGIN + 290, width: 70, align: 'right' },
    gst: { x: PAGE_MARGIN + 360, width: 70, align: 'right' },
    amount: { x: PAGE_MARGIN + 430, width: 70, align: 'right' },
  };

  // Header
  doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted);
  doc.text('DESCRIPTION', cols.desc.x, startY, { characterSpacing: 1.2 });
  doc.text('QTY', cols.qty.x, startY, {
    width: cols.qty.width,
    align: cols.qty.align,
    characterSpacing: 1.2,
  });
  doc.text('RATE', cols.rate.x, startY, {
    width: cols.rate.width,
    align: cols.rate.align,
    characterSpacing: 1.2,
  });
  doc.text('GST', cols.gst.x, startY, {
    width: cols.gst.width,
    align: cols.gst.align,
    characterSpacing: 1.2,
  });
  doc.text('AMOUNT', cols.amount.x, startY, {
    width: cols.amount.width,
    align: cols.amount.align,
    characterSpacing: 1.2,
  });

  // Divider
  doc
    .moveTo(PAGE_MARGIN, startY + 14)
    .lineTo(doc.page.width - PAGE_MARGIN, startY + 14)
    .strokeColor(COLOURS.rule)
    .stroke();

  let y = startY + 22;
  doc.font('Helvetica').fontSize(10).fillColor(COLOURS.ink);
  for (const line of invoice.items || []) {
    const descHeight = doc.heightOfString(line.description || '', { width: cols.desc.width });
    const rowHeight = Math.max(18, descHeight + 4) + (line.sku ? 10 : 0);
    if (y + rowHeight > doc.page.height - PAGE_MARGIN - 160) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
    doc.fillColor(COLOURS.ink).text(line.description || '', cols.desc.x, y, { width: cols.desc.width });
    if (line.sku) {
      doc
        .fillColor(COLOURS.muted)
        .fontSize(8)
        .text(`SKU ${line.sku}`, cols.desc.x, y + descHeight, { width: cols.desc.width })
        .fontSize(10)
        .fillColor(COLOURS.ink);
    }
    doc.text(qty(line.quantity), cols.qty.x, y, { width: cols.qty.width, align: cols.qty.align });
    doc.text(money(line.rate), cols.rate.x, y, { width: cols.rate.width, align: cols.rate.align });
    doc
      .fillColor(COLOURS.muted)
      .fontSize(9)
      .text(GST_LABEL[line.gst_status] || '—', cols.gst.x, y + 1, {
        width: cols.gst.width,
        align: cols.gst.align,
      });
    doc
      .fillColor(COLOURS.ink)
      .fontSize(10)
      .text(money(line.amount), cols.amount.x, y, { width: cols.amount.width, align: cols.amount.align });
    y += rowHeight;
  }
  doc.y = y + 4;
  doc
    .moveTo(PAGE_MARGIN, doc.y)
    .lineTo(doc.page.width - PAGE_MARGIN, doc.y)
    .strokeColor(COLOURS.rule)
    .stroke();
}

function drawTotals(doc, invoice, theme = THEMES.editorial) {
  const labelX = doc.page.width - PAGE_MARGIN - 200;
  const valueX = doc.page.width - PAGE_MARGIN - 100;
  let y = doc.y + 16;

  const row = (label, value, opts = {}) => {
    const ink = opts.accent ? theme.accent : COLOURS.ink;
    doc
      .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(opts.large ? 12 : 10)
      .fillColor(opts.bold ? ink : COLOURS.muted)
      .text(label, labelX, y, { width: 100, align: 'left' });
    doc
      .font(opts.bold ? 'Helvetica-Bold' : 'Helvetica')
      .fillColor(ink)
      .text(value, valueX, y, { width: 100, align: 'right' });
    y += opts.large ? 22 : 16;
  };

  row('Subtotal', money(invoice.subtotal));
  row('GST 10%', money(invoice.gst_total));
  doc
    .moveTo(labelX, y + 2)
    .lineTo(doc.page.width - PAGE_MARGIN, y + 2)
    .strokeColor(COLOURS.rule)
    .stroke();
  y += 6;

  row('Total AUD', money(invoice.total), { bold: true, large: true, accent: true });
  if (Number(invoice.paid_amount) > 0) {
    row('Paid', `-${money(invoice.paid_amount)}`);
    row('Balance due AUD', money(Number(invoice.total) - Number(invoice.paid_amount)), {
      bold: true,
    });
  }
  doc.y = y + 8;
}

function drawPayment(doc, invoice, businessSettings) {
  const bs = businessSettings || {};
  const hasBank = bs.bank_bsb || bs.bank_account_number;
  const hasBpay = !!bs.bpay_biller_code;
  if (invoice.status === 'paid' || (!hasBank && !hasBpay)) return;

  let y = doc.y + 18;
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLOURS.muted)
    .text('HOW TO PAY', PAGE_MARGIN, y, { characterSpacing: 1.5 });
  y += 16;

  const line = (label, value, yy) => {
    doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text(label, PAGE_MARGIN, yy, { width: 70 });
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLOURS.ink)
      .text(value, PAGE_MARGIN + 72, yy, { width: 180 });
  };
  const colY = y;
  if (hasBank) {
    let yy = colY;
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLOURS.ink)
      .text('Bank transfer (EFT)', PAGE_MARGIN, yy);
    yy += 14;
    if (bs.bank_account_name) {
      line('Account', bs.bank_account_name, yy);
      yy += 13;
    }
    if (bs.bank_bsb) {
      line('BSB', bs.bank_bsb, yy);
      yy += 13;
    }
    if (bs.bank_account_number) {
      line('Account no.', bs.bank_account_number, yy);
      yy += 13;
    }
    line('Reference', invoice.invoice_number, yy);
    y = Math.max(y, yy + 16);
  }
  if (hasBpay) {
    const bx = PAGE_MARGIN + 270;
    let yy = colY;
    doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOURS.ink).text('BPAY', bx, yy);
    yy += 14;
    doc.font('Helvetica').fontSize(9).fillColor(COLOURS.muted).text('Biller code', bx, yy, { width: 70 });
    doc
      .font('Helvetica-Bold')
      .fillColor(COLOURS.ink)
      .text(bs.bpay_biller_code, bx + 72, yy, { width: 120 });
    yy += 13;
    doc.font('Helvetica').fillColor(COLOURS.muted).text('Ref', bx, yy, { width: 70 });
    doc
      .font('Helvetica-Bold')
      .fillColor(COLOURS.ink)
      .text(invoice.invoice_number, bx + 72, yy, { width: 120 });
    y = Math.max(y, yy + 16);
  }
  doc.y = y;
}

function drawFooter(doc, invoice, businessSettings) {
  const footerNote = businessSettings?.invoice_footer;
  if (!invoice.notes && !invoice.terms && !footerNote) return;
  const footerTop = doc.page.height - PAGE_MARGIN - 90;
  let y = Math.max(doc.y + 20, footerTop);
  if (invoice.terms) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLOURS.muted)
      .text('TERMS', PAGE_MARGIN, y, { characterSpacing: 1.5 });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLOURS.ink)
      .text(invoice.terms, PAGE_MARGIN, y + 14, { width: 280 });
    y += 40;
  }
  if (invoice.notes) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(COLOURS.muted)
      .text('NOTES', PAGE_MARGIN, y, { characterSpacing: 1.5 });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLOURS.ink)
      .text(invoice.notes, PAGE_MARGIN, y + 14, { width: doc.page.width - PAGE_MARGIN * 2 });
    y += doc.heightOfString(invoice.notes, { width: doc.page.width - PAGE_MARGIN * 2 }) + 24;
  }
  if (footerNote) {
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLOURS.muted)
      .text(footerNote, PAGE_MARGIN, y, { width: doc.page.width - PAGE_MARGIN * 2 });
  }
}
