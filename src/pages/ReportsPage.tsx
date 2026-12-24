import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { computeDashboardMetrics, computeProductCompleteness } from '@/utils/calculations';
import { downloadCSV, downloadExcel, exportReportTablePDF } from '@/utils/exports';
import { calculateGstBreakdown, formatINR } from '@/utils/formatters';
import { Button, Card, PageHeader, ProgressBar, Select } from '@/components/ui/Primitives';

const PIE_COLORS = ['#0ea5e9', '#f59e0b', '#8b5cf6', '#e6007a', '#10b981', '#f43f5e'];

export function ReportsPage() {
  const {
    products,
    attributes,
    copyDrafts,
    collections,
    qualityChecks,
    exports: exportJobs,
    categories,
    branches,
    settings,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const [branchFilter, setBranchFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.status === 'archived') return false;
      if (branchFilter !== 'all' && p.branchId !== branchFilter) return false;
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      return true;
    });
  }, [products, branchFilter, categoryFilter]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        products: filteredProducts,
        attributes,
        copyDrafts,
        collections,
        qualityChecks,
        exports: exportJobs,
        categories,
      }),
    [filteredProducts, attributes, copyDrafts, collections, qualityChecks, exportJobs, categories]
  );

  const detailRows = useMemo(() => {
    return filteredProducts.map((p) => {
      const comp = computeProductCompleteness(p, attributes, copyDrafts);
      const gst = calculateGstBreakdown(p.price, p.stockQty, p.gstRate);
      return {
        sku: p.sku,
        name: p.name,
        category: categories.find((c) => c.id === p.categoryId)?.name ?? '—',
        price: p.price,
        stock: p.stockQty,
        gstRate: p.gstRate,
        taxableStockValue: gst.taxableAmount,
        taxAmount: gst.taxAmount,
        totalWithGst: gst.grandTotal,
        score: comp.score,
        missing: comp.allMissingLabels.join(', ') || 'Complete',
        status: p.status.replace('_', ' '),
      };
    });
  }, [filteredProducts, attributes, copyDrafts, categories]);

  const handleExport = (type: 'csv' | 'xlsx' | 'pdf') => {
    if (type === 'csv' || type === 'xlsx') {
      const rows = detailRows.map((r) => ({
        SKU: r.sku,
        Product: r.name,
        Category: r.category,
        UnitPriceINR: r.price,
        StockQty: r.stock,
        GSTRatePercent: r.gstRate,
        TaxableValueINR: r.taxableStockValue,
        GSTAmountINR: r.taxAmount,
        TotalWithGSTINR: r.totalWithGst,
        CompletenessPercent: r.score,
        MissingFields: r.missing,
        Status: r.status,
      }));
      if (type === 'csv') downloadCSV('leo-catalogai-report', rows);
      else downloadExcel('leo-catalogai-report', 'CatalogueReport', rows);
    } else {
      exportReportTablePDF({
        title: 'Catalogue Completeness & Valuation Report',
        subtitle: `Branch: ${branchFilter === 'all' ? 'All Tamil Nadu Branches' : branchFilter} | Rows: ${detailRows.length}`,
        settings,
        headers: ['SKU', 'Product', 'Category', 'Price (₹)', 'Stock', 'GST%', 'Total w/ GST', 'Score', 'Status'],
        rows: detailRows.map((r) => [
          r.sku,
          r.name,
          r.category,
          formatINR(r.price),
          r.stock,
          `${r.gstRate}%`,
          formatINR(r.totalWithGst),
          `${r.score}%`,
          r.status,
        ]),
      });
    }
    toast({ title: `Report exported (${type.toUpperCase()})`, description: `${detailRows.length} rows included.`, variant: 'success' });
  };

  const totals = useMemo(() => {
    return detailRows.reduce(
      (acc, r) => ({
        stock: acc.stock + r.stock,
        taxable: acc.taxable + r.taxableStockValue,
        tax: acc.tax + r.taxAmount,
        total: acc.total + r.totalWithGst,
      }),
      { stock: 0, taxable: 0, tax: 0, total: 0 }
    );
  }, [detailRows]);

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#2d2d34' : '#e6e1d9';
  const tickColor = isDark ? '#9898a1' : '#71717a';

  return (
    <div className="space-y-5">
      <div className="no-print">
        <PageHeader
          title="Reports & Analytics"
          description="Live completeness, workflow stage distribution, and INR GST stock valuation reports computed directly from stored records."
          demoBadge="Demo GST calculation"
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </Button>
              <Button variant="outline" size="sm" onClick={() => handleExport('pdf')}>
                <FileText className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print
              </Button>
            </>
          }
        />
      </div>

      {/* Filters */}
      <Card className="p-3.5 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All branches (Tamil Nadu)</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <span className="text-xs text-ink-muted ml-auto">
            Showing exact filtered scope: <strong className="text-ink">{detailRows.length} SKUs</strong>
          </span>
        </div>
      </Card>

      {/* Summary Totals */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Avg Completeness</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-ink">{metrics.avgCompleteness}%</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Missing Fields SKUs</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-600">{metrics.missingFieldsCount}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Taxable Stock Value</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-ink font-mono">{formatINR(totals.taxable)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Est. Value incl. Demo GST</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-magenta-600 font-mono">{formatINR(totals.total)}</div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-display text-sm font-bold text-ink mb-4">Completeness Score by Category (%)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.categoryBreakdown} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip />
                <Bar dataKey="avgScore" name="Avg Completeness %" fill="#e6007a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-sm font-bold text-ink mb-4">Workflow Stage Distribution</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metrics.statusBreakdown.filter((s) => s.count > 0)}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {metrics.statusBreakdown.filter((s) => s.count > 0).map((entry, idx) => (
                    <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Detailed Report Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-line px-4 py-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-ink">SKU-Level Completeness & Valuation Table</h2>
          <span className="text-[11px] text-ink-muted">Demo GST calculation only (not legal/tax advice)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">GST</th>
                <th className="px-4 py-3 text-right">Value incl. GST</th>
                <th className="px-4 py-3 w-32">Score</th>
                <th className="px-4 py-3">Missing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {detailRows.map((r) => (
                <tr key={r.sku} className="hover:bg-canvas-subtle/40">
                  <td className="px-4 py-2.5 font-mono text-ink-muted">{r.sku}</td>
                  <td className="px-4 py-2.5 font-semibold text-ink">{r.name}</td>
                  <td className="px-4 py-2.5 text-ink-secondary">{r.category}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{formatINR(r.price)}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{r.stock}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-ink-muted">{r.gstRate}%</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-ink">{formatINR(r.totalWithGst)}</td>
                  <td className="px-4 py-2.5"><ProgressBar value={r.score} /></td>
                  <td className="px-4 py-2.5 text-[11px] text-ink-muted max-w-[180px] truncate">{r.missing}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-line bg-canvas-subtle/60 font-semibold text-ink">
              <tr>
                <td colSpan={4} className="px-4 py-2.5">Filtered Totals ({detailRows.length} SKUs)</td>
                <td className="px-4 py-2.5 text-right font-mono">{totals.stock}</td>
                <td className="px-4 py-2.5 text-right font-mono">{formatINR(totals.tax)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-magenta-600">{formatINR(totals.total)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
}
