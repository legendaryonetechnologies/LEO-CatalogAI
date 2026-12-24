import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AppSettings, CollectionRecord, ProductRecord } from '@/types/models';
import { formatINR } from '@/utils/formatters';

export function downloadCSV(filename: string, rows: Record<string, string | number | boolean>[]): void {
  const csv = Papa.unparse(rows);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean>[]
): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function downloadJSON(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCataloguePDF(params: {
  title: string;
  subtitle: string;
  settings: AppSettings;
  products: ProductRecord[];
  categoryMap: Record<string, string>;
  collection?: CollectionRecord;
}): void {
  const { title, subtitle, settings, products, categoryMap, collection } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Charcoal header band with electric magenta accent bar
  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 82, 'F');
  doc.setFillColor(230, 0, 122);
  doc.rect(0, 82, doc.internal.pageSize.getWidth(), 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('LEO CatalogAI', 40, 36);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(220, 220, 226);
  doc.text(`${settings.businessName}  |  Powered by Legendary One`, 40, 54);
  doc.text(`Simulated / local demo export  •  ${new Date().toLocaleDateString('en-IN')}`, 40, 69);

  // Title block
  doc.setTextColor(24, 24, 27);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 40, 118);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(90, 90, 100);
  doc.text(subtitle, 40, 134);

  let yPos = 152;
  if (collection) {
    doc.setFontSize(9.5);
    doc.setTextColor(60, 60, 68);
    doc.text(`Audience: ${collection.audience}   |   Season: ${collection.seasonTag}   |   Template: ${collection.template}`, 40, yPos);
    yPos += 14;
    if (collection.coverText) {
      const wrapped = doc.splitTextToSize(collection.coverText, 515);
      doc.text(wrapped, 40, yPos);
      yPos += wrapped.length * 12 + 8;
    }
  }

  const totalValue = products.reduce((s, p) => s + p.price, 0);
  const tableRows = products.map((p, idx) => [
    String(idx + 1),
    p.sku,
    p.name,
    categoryMap[p.categoryId] ?? '—',
    p.brand,
    formatINR(p.price),
    `${p.gstRate}%`,
    p.status.replace('_', ' '),
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [['#', 'SKU', 'Product Name', 'Category', 'Brand', 'Price (INR)', 'GST', 'Status']],
    body: tableRows,
    styles: { fontSize: 8.5, cellPadding: 6, textColor: [24, 24, 27] },
    headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 248, 245] },
    margin: { left: 40, right: 40 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? yPos + 40;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 24, 27);
  doc.text(`Total Items: ${products.length}    |    Sum of Unit Prices: ${formatINR(totalValue)}`, 40, finalY + 24);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(120, 120, 128);
  doc.text(
    `Note: ${settings.legalNote}  |  ${settings.website}`,
    40,
    doc.internal.pageSize.getHeight() - 28
  );

  const safeFile = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  doc.save(`${safeFile || 'leo-catalogai-export'}.pdf`);
}

export function exportReportTablePDF(params: {
  title: string;
  subtitle: string;
  settings: AppSettings;
  headers: string[];
  rows: (string | number)[][];
}): void {
  const { title, subtitle, settings, headers, rows } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');
  doc.setFillColor(230, 0, 122);
  doc.rect(0, 68, doc.internal.pageSize.getWidth(), 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`LEO CatalogAI — ${title}`, 36, 32);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.businessName}  |  ${subtitle}  |  Simulated / local demo report`, 36, 50);

  autoTable(doc, {
    startY: 92,
    head: [headers],
    body: rows.map((r) => r.map(String)),
    styles: { fontSize: 8.5, cellPadding: 5.5 },
    headStyles: { fillColor: [230, 0, 122], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [250, 248, 245] },
    margin: { left: 36, right: 36 },
  });

  const safeFile = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`leo-catalogai-${safeFile}.pdf`);
}
