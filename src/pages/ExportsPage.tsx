import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Share2,
  Info,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { EXPORT_STATUS_META } from '@/constants/config';
import type { ExportFormat } from '@/types/models';
import { downloadCSV, downloadExcel, exportCataloguePDF } from '@/utils/exports';
import { sortCollectionProducts } from '@/utils/calculations';
import { formatAppDate, formatINR, hasPermission } from '@/utils/formatters';
import {
  Button,
  Card,
  DemoBadge,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/Primitives';

export function ExportsPage() {
  const {
    exports: exportJobs,
    collections,
    products,
    categories,
    attributes,
    copyDrafts,
    settings,
    activeRole,
    recordExportJob,
    archiveExportJob,
    restoreExportJob,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'exports', 'create');
  const canArchive = hasPermission(activeRole, 'exports', 'archive');

  const activeCollections = useMemo(
    () => collections.filter((c) => c.status !== 'archived'),
    [collections]
  );
  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );
  const collectionMap = useMemo(
    () => Object.fromEntries(collections.map((c) => [c.id, c.name])),
    [collections]
  );

  const [collectionId, setCollectionId] = useState(activeCollections[0]?.id ?? '');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [channel, setChannel] = useState('Local Download Only');
  const [note, setNote] = useState(settings.defaultExportLocationNote);
  const [statusFilter, setStatusFilter] = useState('all');

  const selectedCollection = collections.find((c) => c.id === collectionId);

  const filteredExports = useMemo(() => {
    return exportJobs.filter((e) => statusFilter === 'all' || e.status === statusFilter);
  }, [exportJobs, statusFilter]);

  const handleRunExport = () => {
    if (!selectedCollection) return;
    const selectedProducts = sortCollectionProducts(
      selectedCollection.selectedProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
      selectedCollection.ordering,
      attributes,
      copyDrafts
    );
    const totalVal = selectedProducts.reduce((s, p) => s + p.price, 0);

    if (format === 'pdf') {
      exportCataloguePDF({
        title: selectedCollection.name,
        subtitle: selectedCollection.subtitle || 'Curated Catalogue Export',
        settings,
        products: selectedProducts,
        categoryMap,
        collection: selectedCollection,
      });
    } else if (format === 'csv' || format === 'xlsx') {
      const rows = selectedProducts.map((p) => ({
        SKU: p.sku,
        Name: p.name,
        Category: categoryMap[p.categoryId] ?? '—',
        Brand: p.brand,
        PriceINR: p.price,
        MRPINR: p.mrp,
        GSTPercent: p.gstRate,
        Status: p.status,
      }));
      if (format === 'csv') {
        downloadCSV(`${selectedCollection.refId.toLowerCase()}-catalogue`, rows);
      } else {
        downloadExcel(`${selectedCollection.refId.toLowerCase()}-catalogue`, 'Catalogue', rows);
      }
    } else if (format === 'print') {
      window.print();
    }

    const isPublishDemo = format === 'publish_demo';
    const created = recordExportJob({
      collectionId: selectedCollection.id,
      format,
      generatedDate: new Date().toISOString().slice(0, 10),
      exportLocationNote: isPublishDemo
        ? 'SIMULATED STATUS ONLY — no external shop, marketplace, or API was contacted.'
        : note,
      simulatedChannel: isPublishDemo ? 'Demo Web Storefront (Simulated)' : channel,
      itemCount: selectedProducts.length,
      scopeSummary: `${selectedProducts.length} SKUs · ${selectedCollection.name}`,
      estimatedTotalValue: totalVal,
      status: isPublishDemo ? 'simulated_published' : 'generated',
    });

    toast({
      title: isPublishDemo ? 'Simulated publish recorded' : `${format.toUpperCase()} export generated`,
      description: isPublishDemo
        ? `${created.refId} marked Published (Demo). No external site was modified.`
        : `${created.refId} downloaded locally.`,
      variant: 'success',
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Export & Publish Demo"
        description="Generate real local PDF/CSV/Excel files from your curated collections, or simulate publishing status with zero external API calls."
        demoBadge="Simulated / local demo"
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
        <p>
          <strong>Important:</strong> PDF, CSV, and Excel exports download real files directly inside your browser. The <em>Publish Demo</em> option only updates local demo status inside this browser — it does <strong>not</strong> connect to Shopify, Amazon, WooCommerce, or any external shop.
        </p>
      </div>

      {/* Export / Publish Composer */}
      {canCreate && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-magenta-500" />
              <h2 className="font-display text-sm font-bold text-ink">Run Export or Simulated Publish</h2>
              <DemoBadge label="No external upload" />
            </div>
            <Button size="sm" onClick={handleRunExport} disabled={!selectedCollection}>
              {format === 'pdf' ? (
                <FileText className="h-3.5 w-3.5" />
              ) : format === 'csv' || format === 'xlsx' ? (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              ) : format === 'print' ? (
                <Printer className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {format === 'publish_demo' ? 'Simulate Publish (Demo)' : `Export ${format.toUpperCase()}`}
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Catalogue Collection">
              <Select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                {activeCollections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.selectedProductIds.length} SKUs)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Output Format">
              <Select value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
                <option value="pdf">PDF Catalogue (Local Download)</option>
                <option value="csv">CSV Spreadsheet (Local Download)</option>
                <option value="xlsx">Excel Workbook .xlsx (Local Download)</option>
                <option value="print">Print Preview (Browser Print)</option>
                <option value="publish_demo">Publish Demo (Simulated Status Only)</option>
              </Select>
            </Field>
            <Field label="Channel Label">
              <Select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="Local Download Only">Local Download Only</option>
                <option value="Print-Ready Sheet">Print-Ready Sheet</option>
                <option value="Demo Web Storefront (Simulated)">Demo Web Storefront (Simulated)</option>
                <option value="Demo Marketplace Feed (Simulated)">Demo Marketplace Feed (Simulated)</option>
              </Select>
            </Field>
            <Field label="Export Location Note">
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
        </Card>
      )}

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-ink">Export & Simulated Publish History</h2>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 w-auto text-xs">
          <option value="all">All statuses</option>
          {Object.entries(EXPORT_STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </Select>
      </div>

      {/* History Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Collection</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Generated Date</th>
                <th className="px-4 py-3 text-right">Value (₹)</th>
                <th className="px-4 py-3">Location Note</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredExports.map((e) => (
                <tr key={e.id} className="hover:bg-canvas-subtle/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">{e.refId}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{collectionMap[e.collectionId] ?? '—'}</div>
                    <div className="text-[11px] text-ink-muted">{e.itemCount} SKUs · {e.createdBy}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-canvas-subtle px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink">
                      {e.format.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{e.simulatedChannel}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink-muted">
                    {formatAppDate(e.generatedDate, settings.dateFormat)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-ink">
                    {formatINR(e.estimatedTotalValue)}
                  </td>
                  <td className="px-4 py-3 max-w-[230px] text-[11px] text-ink-muted truncate" title={e.exportLocationNote}>
                    {e.exportLocationNote}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge meta={EXPORT_STATUS_META[e.status]} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canArchive &&
                      (e.status === 'archived' ? (
                        <button
                          type="button"
                          onClick={() => restoreExportJob(e.id)}
                          className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                          title="Restore"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => archiveExportJob(e.id)}
                          className="rounded-md p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                          title="Archive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
