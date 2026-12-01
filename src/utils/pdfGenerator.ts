import { jsPDF } from 'jspdf';
import { Factura } from '../types';

export interface InvoicePdfData {
  numero: number;
  fecha: string;
  cliente: string;
  ruc?: string;
  telefono?: string;
  correo?: string;
  direccion?: string;
  taxRate: number;
  total: number;
  items: Array<{
    producto: string;
    cant: number;
    pu: number;
  }>;
  notas?: string;
}

export interface InvoicePageSlice<T> {
  pageNumber: number;
  items: T[];
  startIndex: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  totalPages: number;
}

/**
 * Universal pagination algorithm matching Letter paper dimensions:
 * - Page 1 holds up to 17 items if 1 page only (with Totals block)
 * - Page 1 holds 18 items if multi-page (Totals placed on subsequent page)
 * - Continuation pages hold up to 24 items
 * - Final continuation page holds up to 18 items when combined with Totals & Notes
 */
export function paginateInvoiceItems<T>(items: T[]): InvoicePageSlice<T>[] {
  if (!items || items.length === 0) {
    return [
      {
        pageNumber: 1,
        items: [],
        startIndex: 0,
        isFirstPage: true,
        isLastPage: true,
        totalPages: 1,
      },
    ];
  }

  if (items.length <= 17) {
    return [
      {
        pageNumber: 1,
        items,
        startIndex: 0,
        isFirstPage: true,
        isLastPage: true,
        totalPages: 1,
      },
    ];
  }

  const pages: InvoicePageSlice<T>[] = [];
  const P1_CAPACITY = 18;
  const CONT_CAPACITY = 24;
  const LAST_WITH_TOTALS_CAPACITY = 18;

  let currentIndex = 0;
  let pageNum = 1;

  // Page 1
  const p1Items = items.slice(0, P1_CAPACITY);
  currentIndex += p1Items.length;
  pages.push({
    pageNumber: pageNum++,
    items: p1Items,
    startIndex: 0,
    isFirstPage: true,
    isLastPage: false,
    totalPages: 1,
  });

  // Continuation pages
  while (currentIndex < items.length) {
    const remaining = items.length - currentIndex;

    if (remaining <= LAST_WITH_TOTALS_CAPACITY) {
      const lastItems = items.slice(currentIndex);
      pages.push({
        pageNumber: pageNum++,
        items: lastItems,
        startIndex: currentIndex,
        isFirstPage: false,
        isLastPage: true,
        totalPages: 1,
      });
      break;
    } else {
      const batch = items.slice(currentIndex, currentIndex + CONT_CAPACITY);
      currentIndex += batch.length;
      pages.push({
        pageNumber: pageNum++,
        items: batch,
        startIndex: currentIndex - batch.length,
        isFirstPage: false,
        isLastPage: currentIndex >= items.length,
        totalPages: 1,
      });
    }
  }

  pages[pages.length - 1].isLastPage = true;
  const total = pages.length;
  pages.forEach((p) => {
    p.totalPages = total;
  });

  return pages;
}

/**
 * Creates an authentic, high-precision vector PDF document of the Industria Delili S.A.
 * commercial invoice using pure jsPDF with full multi-page support (1/3, 2/3, 3/3).
 *
 * Guaranteed features:
 * - Dynamic pagination across 1, 2, 3 or more pages with zero content cutoff.
 * - Repeating table headers on continuation pages.
 * - Subtotal, ITBMS, Total a Pagar, and Notes placed cleanly on the final page.
 * - Official Bank Footnote (Banco General 04-72-98-801371-6) on EVERY page.
 * - Dynamic page indicator (Página 1/3, Página 2/3, Página 3/3) on every page.
 */
export function generateInvoicePdfDocument(data: InvoicePdfData): {
  blob: Blob;
  file: File;
  filename: string;
  pageCount: number;
} {
  const invoiceNum = data.numero;
  const cleanClient = (data.cliente || 'Cliente').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Factura_N${invoiceNum}_${cleanClient}.pdf`;

  // Letter format: 215.9 x 279.4 mm
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = 215.9;
  const pageHeight = 279.4;
  const marginX = 14;
  const printableWidth = pageWidth - marginX * 2; // ~187.9 mm
  const maxContentY = 256; // Leave space for footer at y=264

  // Column definitions (Sum = 187.9 mm)
  const colCantW = 18;
  const colPuW = 34;
  const colTotW = 36;
  const colDescW = printableWidth - colCantW - colPuW - colTotW; // ~99.9 mm

  const colCantX = marginX;
  const colDescX = colCantX + colCantW;
  const colPuX = colDescX + colDescW;
  const colTotX = colPuX + colPuW;

  // Helper: Draw Table Header Bar
  const drawTableHeader = (y: number): number => {
    doc.setFillColor(30, 41, 59); // Slate 800
    doc.rect(marginX, y, printableWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);

    doc.text('Cant.', colCantX + colCantW / 2, y + 5.5, { align: 'center' });
    doc.text('Descripción del Producto', colDescX + 3, y + 5.5);
    doc.text('P. Unitario ($)', colPuX + colPuW - 3, y + 5.5, { align: 'right' });
    doc.text('Total ($)', colTotX + colTotW - 3, y + 5.5, { align: 'right' });

    return y + 8;
  };

  // Helper: Draw Continuation Header on Page 2, 3, etc.
  const drawContinuationHeader = (): number => {
    let y = 13;

    // Small Logo badge
    doc.setFillColor(79, 70, 229); // Indigo 600
    doc.roundedRect(marginX, y, 9, 9, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('D', marginX + 3.2, y + 6.8);

    // Company & Invoice Header
    doc.setTextColor(30, 27, 75); // Indigo 950
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('INDUSTRIA DELILI S.A.', marginX + 12, y + 5);

    doc.setFontSize(9);
    doc.setTextColor(79, 70, 229);
    doc.text(`— Factura Comercial No. #${data.numero}`, marginX + 64, y + 5);

    // Right side: date & continuation notice
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Fecha: ${data.fecha}`, marginX + printableWidth, y + 4.5, { align: 'right' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('(Continuación de Factura)', marginX + printableWidth, y + 8.5, { align: 'right' });

    y += 12;

    // Divider Line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, marginX + printableWidth, y);

    y += 3;

    // Table Header Bar
    return drawTableHeader(y);
  };

  // ==========================================
  // PAGE 1: Brand, Meta, Client Card & Header
  // ==========================================
  let currentY = 16;

  // 1. Company Brand Header
  doc.setFillColor(79, 70, 229); // Indigo 600
  doc.roundedRect(marginX, currentY, 12, 12, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('D', marginX + 3.8, currentY + 8.5);

  doc.setTextColor(30, 27, 75); // Indigo 950
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('INDUSTRIA DELILI S.A.', marginX + 16, currentY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // Slate 600
  doc.text('RUC: 15566924-2-2018 DV 44  |  Tel: 238-0925 / 0926', marginX + 16, currentY + 10.5);
  doc.text('Urb. Bella Vista, Calle Aquilino De la Guardia, Ciudad de Panamá', marginX + 16, currentY + 14.5);
  doc.text('ventas@delilipanama.com  |  www.delili.com', marginX + 16, currentY + 18.5);

  // 2. Invoice Meta Box (Right Side)
  const metaBoxWidth = 65;
  const metaBoxX = pageWidth - marginX - metaBoxWidth;
  doc.setFillColor(248, 250, 252); // Slate 50
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.roundedRect(metaBoxX, currentY, metaBoxWidth, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(79, 70, 229); // Indigo 600
  doc.text('FACTURA COMERCIAL', metaBoxX + 6, currentY + 5.5);

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('No. Factura:', metaBoxX + 6, currentY + 11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 27, 75);
  doc.text(`#${data.numero}`, metaBoxX + metaBoxWidth - 6, currentY + 11.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Fecha Emisión:', metaBoxX + 6, currentY + 17);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${data.fecha}`, metaBoxX + metaBoxWidth - 6, currentY + 17, { align: 'right' });

  currentY += 26;

  // 3. Client & Billing Information Card
  const clientCardH = 31;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, currentY, printableWidth, clientCardH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('CLIENTE / RAZÓN SOCIAL:', marginX + 5, currentY + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  const clientLine = data.ruc ? `${data.cliente} / ${data.ruc}` : data.cliente;
  doc.text(clientLine, marginX + 5, currentY + 11.5);

  doc.setDrawColor(226, 232, 240);
  doc.line(marginX + 5, currentY + 14.5, marginX + printableWidth - 5, currentY + 14.5);

  const col1X = marginX + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('TELÉFONO:', col1X, currentY + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.telefono || '-', col1X + 17, currentY + 20);

  const col2X = marginX + 75;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('CORREO:', col2X, currentY + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(data.correo || '-', col2X + 14, currentY + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text('DIRECCIÓN:', col1X, currentY + 26.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const dirClean = data.direccion?.trim() ? data.direccion.trim() : 'Ciudad de Panamá';
  doc.text(dirClean, col1X + 17, currentY + 26.5);

  currentY += clientCardH + 5;

  // 4. Products Table on Page 1
  currentY = drawTableHeader(currentY);

  // 5. Render Line Items with Dynamic Pagination
  let subtotal = 0;
  doc.setFontSize(8.5);

  data.items.forEach((item, index) => {
    const itemTotal = (item.cant || 0) * (item.pu || 0);
    subtotal += itemTotal;

    // Check how many lines the product description takes
    const descLines = doc.splitTextToSize(item.producto, colDescW - 6);
    const lineCount = Math.max(1, descLines.length);
    const rowH = Math.max(7.5, lineCount * 4 + 3);

    // If row doesn't fit on current page, create a new page with continuation header
    if (currentY + rowH > maxContentY) {
      doc.addPage();
      currentY = drawContinuationHeader();
    }

    // Alternating row background
    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, currentY, printableWidth, rowH, 'F');
    }

    // Row border bottom
    doc.setDrawColor(241, 245, 249);
    doc.setLineWidth(0.2);
    doc.line(marginX, currentY + rowH, marginX + printableWidth, currentY + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);

    // Quantity (centered)
    doc.text(String(item.cant), colCantX + colCantW / 2, currentY + 5, { align: 'center' });

    // Description (multi-line supported)
    doc.text(descLines, colDescX + 3, currentY + 4.8);

    // Unit Price (right aligned)
    doc.text(`$${Number(item.pu || 0).toFixed(2)}`, colPuX + colPuW - 3, currentY + 5, { align: 'right' });

    // Row Total (right aligned, bold)
    doc.setFont('helvetica', 'bold');
    doc.text(`$${itemTotal.toFixed(2)}`, colTotX + colTotW - 3, currentY + 5, { align: 'right' });

    currentY += rowH;
  });

  currentY += 4;

  // 6. Totals & Notes Section (Ensure it fits, or add page if needed)
  const totalsBlockHeight = 34;
  if (currentY + totalsBlockHeight > maxContentY) {
    doc.addPage();
    currentY = drawContinuationHeader();
  }

  const taxRate = data.taxRate || 0;
  const taxAmount = subtotal * (taxRate / 100);
  const totalFinal = subtotal + taxAmount;

  const notesWidth = printableWidth - 75;
  const totalsBoxWidth = 70;
  const totalsBoxX = marginX + printableWidth - totalsBoxWidth;

  // Notes Box (Left)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, currentY, notesWidth - 4, 30, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('NOTAS Y CONDICIONES:', marginX + 4, currentY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const noteContent = data.notas?.trim()
    ? data.notas.trim()
    : 'Factura comercial emitida por Industrias Delili S.A. Mercancía entregada a entera satisfacción del cliente.';
  const splitNotes = doc.splitTextToSize(noteContent, notesWidth - 12);
  doc.text(splitNotes, marginX + 4, currentY + 11);

  // Totals Box (Right)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(totalsBoxX, currentY, totalsBoxWidth, 30, 2, 2, 'FD');

  // Subtotal
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Subtotal:', totalsBoxX + 4, currentY + 7);
  doc.setTextColor(15, 23, 42);
  doc.text(`$${subtotal.toFixed(2)}`, totalsBoxX + totalsBoxWidth - 4, currentY + 7, { align: 'right' });

  // ITBMS
  doc.setTextColor(100, 116, 139);
  doc.text(`ITBMS (${taxRate.toFixed(2)}%):`, totalsBoxX + 4, currentY + 14);
  doc.setTextColor(15, 23, 42);
  doc.text(`$${taxAmount.toFixed(2)}`, totalsBoxX + totalsBoxWidth - 4, currentY + 14, { align: 'right' });

  // Total Final Highlighted Indigo Bar
  doc.setFillColor(79, 70, 229); // Indigo 600
  doc.roundedRect(totalsBoxX + 2, currentY + 18, totalsBoxWidth - 4, 10, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text('TOTAL A PAGAR:', totalsBoxX + 5, currentY + 24.5);
  doc.setFontSize(11);
  doc.text(`$${totalFinal.toFixed(2)}`, totalsBoxX + totalsBoxWidth - 5, currentY + 24.5, { align: 'right' });

  // ========================================================
  // 7. FOOTERS & PAGINATION ON EVERY SINGLE PAGE (1/3, 2/3, 3/3)
  // ========================================================
  const totalPages = doc.getNumberOfPages();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const footerY = 264;

    // Divider line
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginX, footerY, marginX + printableWidth, footerY);

    // Left: Company Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Industrias Delili S.A.', marginX, footerY + 5.5);

    // Center: Bank Information Pill
    const bankBoxW = 78;
    const bankBoxX = marginX + (printableWidth - bankBoxW) / 2;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bankBoxX, footerY + 1.2, bankBoxW, 6.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Banco General · Ahorros · ', bankBoxX + 3.5, footerY + 5.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('04-72-98-801371-6', bankBoxX + bankBoxW - 3.5, footerY + 5.3, { align: 'right' });

    // Right: Page Indicator "Página 1/3, 2/3, 3/3"
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(79, 70, 229); // Indigo 600
    const pageLabel = `Página ${p}/${totalPages}`;
    doc.text(pageLabel, marginX + printableWidth, footerY + 5.5, { align: 'right' });
  }

  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  return { blob, file, filename, pageCount: totalPages };
}

/**
 * Universal Share & Download function:
 * 1. Checks if native sharing of files is supported (iOS Safari, Android Chrome).
 *    If supported, shares the complete multi-page .pdf File directly, enabling:
 *    - WhatsApp (sends complete PDF)
 *    - Correo / Gmail (attaches complete PDF)
 *    - "Guardar en Archivos" (saves real multi-page .pdf into iOS Files)
 *    - AirPrint
 * 2. If sharing is not supported or declined, initiates direct browser download.
 */
export async function shareOrDownloadInvoicePdf(
  file: File,
  blob: Blob,
  filename: string,
  shareTitle: string,
  shareText: string
): Promise<{ success: boolean; action: 'shared' | 'downloaded' | 'cancelled' }> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;

  // Test if navigator.share supports sharing this file
  if (nav && typeof nav.share === 'function') {
    let canShareFile = false;
    try {
      if (typeof nav.canShare === 'function') {
        canShareFile = nav.canShare({ files: [file] });
      }
    } catch {
      canShareFile = false;
    }

    if (canShareFile) {
      try {
        await nav.share({
          files: [file],
          title: shareTitle,
          text: shareText,
        });
        return { success: true, action: 'shared' };
      } catch (err: any) {
        if (err && (err.name === 'AbortError' || err.code === 20)) {
          // User opened the share sheet and dismissed it
          return { success: true, action: 'cancelled' };
        }
        console.warn('Native file share failed, proceeding to direct download:', err);
      }
    }
  }

  // Fallback: Browser download of PDF
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 20000);
    return { success: true, action: 'downloaded' };
  } catch (err) {
    console.error('Direct PDF download error:', err);
    return { success: false, action: 'downloaded' };
  }
}
