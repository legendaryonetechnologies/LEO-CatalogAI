import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Papa from 'papaparse';
import {
  Plus,
  Upload,
  Search,
  LayoutGrid,
  List,
  Download,
  Edit2,
  Copy,
  Archive,
  RotateCcw,
  Eye,
  Sparkles,
  ImagePlus,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import {
  PRODUCT_STATUS_META,
  PERMITTED_PRODUCT_TRANSITIONS,
} from '@/constants/config';
import type { ProductRecord, ProductStatus } from '@/types/models';
import { computeProductCompleteness } from '@/utils/calculations';
import { validateProduct, type ValidationErrors } from '@/utils/validation';
import { downloadCSV, downloadExcel } from '@/utils/exports';
import { formatAppDate, formatINR, hasPermission } from '@/utils/formatters';
import {
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui/Primitives';

interface CsvMapping {
  sku: string;
  name: string;
  category: string;
  price: string;
  mrp: string;
  brand: string;
  stockQty: string;
}

export function ProductImportPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    products,
    categories,
    branches,
    attributes,
    copyDrafts,
    qualityChecks,
    activeRole,
    activeBranchFilter,
    settings,
    addProduct,
    bulkImportProducts,
    updateProduct,
    duplicateProduct,
    archiveProduct,
    restoreProduct,
    bulkArchiveProducts,
    transitionProductStatus,
    generateCopyDraftForProduct,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'products', 'create');
  const canEdit = hasPermission(activeRole, 'products', 'edit');
  const canArchive = hasPermission(activeRole, 'products', 'archive');
  const canApprove = hasPermission(activeRole, 'products', 'approve');
  const canExport = hasPermission(activeRole, 'products', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'table' | 'gallery'>('table');
  const [sortKey, setSortKey] = useState<'updatedAt' | 'price' | 'name' | 'completeness'>('updatedAt');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Modals & Drawers
  const [formOpen, setFormOpen] = useState(searchParams.get('action') === 'new');
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [detailProduct, setDetailProduct] = useState<ProductRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductRecord | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);

  // Product Form State
  const emptyForm = {
    sku: '',
    name: '',
    categoryId: categories[0]?.id ?? '',
    brand: '',
    branchId: branches[0]?.id ?? '',
    price: 0,
    mrp: 0,
    gstRate: settings.defaultGstRate,
    stockQty: 10,
    imageUrl: '',
    imageFileName: '',
    imageNote: 'Local preview only — no image recognition performed',
    shortDesc: '',
    status: 'imported' as ProductStatus,
    attributes: {} as Record<string, string | number | boolean>,
  };
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<ValidationErrors>({});

  // CSV Import Wizard State
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvMapping, setCsvMapping] = useState<CsvMapping>({
    sku: '',
    name: '',
    category: '',
    price: '',
    mrp: '',
    brand: '',
    stockQty: '',
  });
  const [csvError, setCsvError] = useState('');

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (activeBranchFilter !== 'all' && p.branchId !== activeBranchFilter) return false;
        if (statusFilter === 'incomplete') {
          const c = computeProductCompleteness(p, attributes, copyDrafts);
          if (p.status === 'archived' || c.isReadyForApproval) return false;
        } else if (statusFilter !== 'all' && p.status !== statusFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        if (q) {
          return (
            p.sku.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.refId.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortKey === 'price') return b.price - a.price;
        if (sortKey === 'name') return a.name.localeCompare(b.name);
        if (sortKey === 'completeness') {
          return (
            computeProductCompleteness(b, attributes, copyDrafts).score -
            computeProductCompleteness(a, attributes, copyDrafts).score
          );
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [products, query, statusFilter, categoryFilter, activeBranchFilter, sortKey, attributes, copyDrafts]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const paginatedProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  const categoryAttrsForForm = useMemo(
    () => attributes.filter((a) => a.categoryId === form.categoryId && a.status === 'active'),
    [attributes, form.categoryId]
  );

  const openCreateForm = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setFormErrors({});
    setFormOpen(true);
    if (searchParams.get('action') === 'new') {
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const openEditForm = (product: ProductRecord) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      brand: product.brand,
      branchId: product.branchId,
      price: product.price,
      mrp: product.mrp,
      gstRate: product.gstRate,
      stockQty: product.stockQty,
      imageUrl: product.imageUrl,
      imageFileName: product.imageFileName,
      imageNote: product.imageNote,
      shortDesc: product.shortDesc,
      status: product.status,
      attributes: { ...product.attributes },
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleLocalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file type', description: 'Please select a PNG, JPG, or WEBP image.', variant: 'error' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        imageUrl: String(reader.result ?? ''),
        imageFileName: file.name,
        imageNote: `Local preview: ${file.name} (stored locally; no image recognition)`,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProduct(form, products, editingProduct?.id);
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    if (editingProduct) {
      updateProduct(editingProduct.id, form);
      toast({ title: 'Product updated', description: `${form.sku} saved locally.`, variant: 'success' });
    } else {
      const created = addProduct({ ...form, importedVia: 'manual' });
      toast({
        title: 'Product added',
        description: `${created.refId} (${created.sku}) created in catalogue.`,
        variant: 'success',
      });
    }
    setFormOpen(false);
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvError('');
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const headers = res.meta.fields ?? [];
        if (headers.length === 0 || res.data.length === 0) {
          setCsvError('No valid rows found in CSV.');
          return;
        }
        setCsvHeaders(headers);
        setCsvRows(res.data);
        const findHeader = (keys: string[]) =>
          headers.find((h) => keys.some((k) => h.toLowerCase().includes(k))) ?? '';
        setCsvMapping({
          sku: findHeader(['sku', 'code', 'id']),
          name: findHeader(['name', 'title', 'product']),
          category: findHeader(['category', 'cat', 'group']),
          price: findHeader(['price', 'rate', 'sp']),
          mrp: findHeader(['mrp', 'list']),
          brand: findHeader(['brand', 'maker', 'label']),
          stockQty: findHeader(['stock', 'qty', 'quantity']),
        });
      },
      error: () => setCsvError('Failed to parse CSV file.'),
    });
  };

  const loadSampleCsvData = () => {
    const sampleHeaders = ['SKU', 'Product Name', 'Category', 'Price', 'MRP', 'Brand', 'Stock'];
    const sampleRows = [
      { SKU: 'KCH-COT-601', 'Product Name': 'Kanchipuram Soft Cotton Saree', Category: 'Handloom Sarees', Price: '2150', MRP: '2600', Brand: 'Kaveri Looms', Stock: '18' },
      { SKU: 'TNJ-BRS-602', 'Product Name': 'Thanjavur Miniature Brass Bell', Category: 'Brass & Home Decor', Price: '890', MRP: '1100', Brand: 'Chola Foundry', Stock: '30' },
      { SKU: 'KCH-SLK-101', 'Product Name': 'Duplicate Test Saree', Category: 'Handloom Sarees', Price: '14850', MRP: '17500', Brand: 'Kaveri Looms', Stock: '1' },
    ];
    setCsvHeaders(sampleHeaders);
    setCsvRows(sampleRows);
    setCsvMapping({
      sku: 'SKU',
      name: 'Product Name',
      category: 'Category',
      price: 'Price',
      mrp: 'MRP',
      brand: 'Brand',
      stockQty: 'Stock',
    });
    setCsvError('');
  };

  const csvPreviewItems = useMemo(() => {
    if (!csvMapping.sku || !csvMapping.name) return [];
    const existingSkus = new Set(products.map((p) => p.sku.toLowerCase()));
    return csvRows.map((row) => {
      const sku = (row[csvMapping.sku] ?? '').trim();
      const name = (row[csvMapping.name] ?? '').trim();
      const catLabel = (row[csvMapping.category] ?? '').trim().toLowerCase();
      const matchedCat =
        categories.find((c) => c.name.toLowerCase().includes(catLabel) || c.code.toLowerCase() === catLabel) ??
        categories[0];
      const price = Math.max(0, Number(row[csvMapping.price] ?? 0) || 0);
      const mrp = Math.max(price, Number(row[csvMapping.mrp] ?? price) || price);
      const brand = (row[csvMapping.brand] ?? 'House Brand').trim();
      const stockQty = Math.max(0, Math.round(Number(row[csvMapping.stockQty] ?? 0) || 0));
      const isDuplicate = sku ? existingSkus.has(sku.toLowerCase()) : false;
      const isInvalid = !sku || !name;
      return { sku, name, categoryId: matchedCat.id, categoryName: matchedCat.name, price, mrp, brand, stockQty, isDuplicate, isInvalid };
    });
  }, [csvRows, csvMapping, products, categories]);

  const handleConfirmCsvImport = () => {
    const valid = csvPreviewItems.filter((item) => !item.isDuplicate && !item.isInvalid);
    if (valid.length === 0) {
      toast({ title: 'Nothing to import', description: 'All rows are invalid or duplicates.', variant: 'warning' });
      return;
    }
    const result = bulkImportProducts(
      valid.map((v) => ({
        sku: v.sku,
        name: v.name,
        categoryId: v.categoryId,
        imageUrl: '',
        imageFileName: '',
        imageNote: 'Imported via CSV — upload local image preview',
        attributes: {},
        price: v.price,
        mrp: v.mrp,
        gstRate: categories.find((c) => c.id === v.categoryId)?.defaultGstRate ?? settings.defaultGstRate,
        stockQty: v.stockQty,
        brand: v.brand,
        branchId: branches[0].id,
        shortDesc: '',
        status: 'imported',
      }))
    );
    toast({
      title: 'CSV import completed',
      description: `Imported ${result.imported} SKU(s), skipped ${result.skippedDuplicates} duplicate(s).`,
      variant: 'success',
    });
    setCsvOpen(false);
    setCsvRows([]);
  };

  const handleExportFiltered = (format: 'csv' | 'xlsx') => {
    const rows = filteredProducts.map((p) => {
      const comp = computeProductCompleteness(p, attributes, copyDrafts);
      return {
        ReferenceID: p.refId,
        SKU: p.sku,
        Name: p.name,
        Category: categoryMap[p.categoryId] ?? '—',
        Brand: p.brand,
        PriceINR: p.price,
        MRPINR: p.mrp,
        GSTPercent: p.gstRate,
        Stock: p.stockQty,
        CompletenessPercent: comp.score,
        MissingFields: comp.allMissingLabels.join('; '),
        Status: PRODUCT_STATUS_META[p.status].label,
        Updated: formatAppDate(p.updatedAt, settings.dateFormat),
      };
    });
    if (format === 'csv') {
      downloadCSV('leo-catalogai-products-filtered', rows);
    } else {
      downloadExcel('leo-catalogai-products-filtered', 'Products', rows);
    }
    toast({
      title: `${format.toUpperCase()} exported`,
      description: `Exported ${rows.length} filtered SKU(s) locally.`,
      variant: 'success',
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === paginatedProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(paginatedProducts.map((p) => p.id));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Import"
        description="Manage product SKUs, local image previews (no image recognition claimed), attributes, and CSV import mapping."
        demoBadge="Local storage only"
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExportFiltered('csv')}>
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExportFiltered('xlsx')}>
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </Button>
              </>
            )}
            {canCreate && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setCsvOpen(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV
                </Button>
                <Button size="sm" onClick={openCreateForm}>
                  <Plus className="h-3.5 w-3.5" />
                  New Product
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search SKU, name, ref ID, brand..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-auto text-xs"
            >
              <option value="all">All statuses</option>
              <option value="incomplete">Missing fields (computed)</option>
              {(Object.keys(PRODUCT_STATUS_META) as ProductStatus[]).map((s) => (
                <option key={s} value={s}>
                  {PRODUCT_STATUS_META[s].label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-auto text-xs"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Sort products"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
              className="h-9 w-auto text-xs"
            >
              <option value="updatedAt">Sort: Recently updated</option>
              <option value="completeness">Sort: Completeness</option>
              <option value="price">Sort: Price (high–low)</option>
              <option value="name">Sort: Name (A–Z)</option>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && canArchive && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  bulkArchiveProducts(selectedIds);
                  toast({ title: 'Bulk archived', description: `${selectedIds.length} SKU(s) archived.`, variant: 'default' });
                  setSelectedIds([]);
                }}
              >
                <Archive className="h-3.5 w-3.5" />
                Archive ({selectedIds.length})
              </Button>
            )}
            <div className="inline-flex rounded-lg border border-line bg-canvas-subtle p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-md p-1.5 ${viewMode === 'table' ? 'bg-canvas-card text-ink shadow-sm' : 'text-ink-muted'}`}
                aria-label="Table view"
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                className={`rounded-md p-1.5 ${viewMode === 'gallery' ? 'bg-canvas-card text-ink shadow-sm' : 'text-ink-muted'}`}
                aria-label="Gallery view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Main List or Gallery */}
      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No products match these filters"
          description="Try clearing search text, changing status/category filters, or importing a new SKU."
          action={
            <Button variant="outline" size="sm" onClick={() => { setQuery(''); setStatusFilter('all'); setCategoryFilter('all'); }}>
              Reset filters
            </Button>
          }
        />
      ) : viewMode === 'gallery' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {paginatedProducts.map((p) => {
            const comp = computeProductCompleteness(p, attributes, copyDrafts);
            return (
              <Card key={p.id} className="overflow-hidden flex flex-col">
                <div className="relative aspect-square bg-canvas-subtle">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-ink-muted">
                      <ImagePlus className="h-6 w-6 text-amber-500" />
                      <span className="text-[11px] font-medium">No local image</span>
                    </div>
                  )}
                  <div className="absolute left-2.5 top-2.5">
                    <StatusBadge meta={PRODUCT_STATUS_META[p.status]} />
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-3.5 space-y-2">
                  <div>
                    <div className="font-mono text-[10px] text-ink-muted">{p.refId} · {p.sku}</div>
                    <h3 className="mt-0.5 text-sm font-semibold text-ink line-clamp-1">{p.name}</h3>
                    <div className="text-xs text-ink-muted">{categoryMap[p.categoryId]}</div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold text-ink">{formatINR(p.price)}</span>
                    <span className="text-[11px] text-ink-muted">GST {p.gstRate}%</span>
                  </div>
                  <ProgressBar value={comp.score} />
                  <div className="mt-auto flex items-center justify-between pt-2 border-t border-line">
                    <Button variant="ghost" size="sm" onClick={() => setDetailProduct(p)}>
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                    {canEdit && (
                      <Button variant="ghost" size="sm" onClick={() => openEditForm(p)}>
                        <Edit2 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="w-9 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={paginatedProducts.length > 0 && selectedIds.length === paginatedProducts.length}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible products"
                      className="rounded border-line-strong text-magenta-500 focus:ring-magenta-500"
                    />
                  </th>
                  <th className="px-3 py-3">Ref / SKU</th>
                  <th className="px-3 py-3">Product & Preview</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Attributes</th>
                  <th className="px-3 py-3 text-right">Price (₹)</th>
                  <th className="px-3 py-3 w-32">Completeness</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paginatedProducts.map((p) => {
                  const comp = computeProductCompleteness(p, attributes, copyDrafts);
                  const attrEntries = Object.entries(p.attributes).filter(([, v]) => String(v ?? '').trim() !== '');
                  return (
                    <tr key={p.id} className="hover:bg-canvas-subtle/40">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                            )
                          }
                          aria-label={`Select ${p.sku}`}
                          className="rounded border-line-strong text-magenta-500 focus:ring-magenta-500"
                        />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono text-[11px] font-medium text-ink">{p.refId}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{p.sku}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg border border-line object-cover shrink-0"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-dashed border-amber-400 bg-amber-50 text-[9px] font-semibold text-amber-700 text-center leading-tight">
                              No Img
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setDetailProduct(p)}
                              className="font-semibold text-ink hover:text-magenta-600 text-left line-clamp-1"
                            >
                              {p.name}
                            </button>
                            <div className="text-[11px] text-ink-muted">{p.brand}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-secondary">
                        {categoryMap[p.categoryId] ?? '—'}
                      </td>
                      <td className="px-3 py-3 max-w-[190px]">
                        <div className="text-[11px] text-ink-secondary line-clamp-2">
                          {attrEntries.length > 0
                            ? attrEntries.map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(' · ')
                            : 'No attributes'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="font-mono font-semibold text-ink">{formatINR(p.price)}</div>
                        <div className="text-[10px] text-ink-muted">GST {p.gstRate}%</div>
                      </td>
                      <td className="px-3 py-3">
                        <ProgressBar value={comp.score} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusBadge meta={PRODUCT_STATUS_META[p.status]} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-muted">
                        {formatAppDate(p.updatedAt, settings.dateFormat)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setDetailProduct(p)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                            title="View detail"
                            aria-label={`View ${p.sku}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                              title="Edit"
                              aria-label={`Edit ${p.sku}`}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canCreate && (
                            <button
                              type="button"
                              onClick={() => {
                                const c = duplicateProduct(p.id);
                                if (c) toast({ title: 'Duplicated', description: `Created ${c.sku}`, variant: 'success' });
                              }}
                              className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                              title="Duplicate"
                              aria-label={`Duplicate ${p.sku}`}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canArchive &&
                            (p.status === 'archived' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  restoreProduct(p.id);
                                  toast({ title: 'Restored', description: `${p.sku} restored.`, variant: 'success' });
                                }}
                                className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                                title="Restore"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(p)}
                                className="rounded-md p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                                title="Archive"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-ink-muted">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredProducts.length)} of{' '}
              {filteredProducts.length} SKU(s)
            </span>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <span className="px-2 font-mono">
                {page} / {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProduct ? `Edit Product — ${editingProduct.refId}` : 'Add New Product'}
        subtitle="Local browser form with inline validation and dynamic category attributes."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveProduct}>
              {editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveProduct} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SKU" required error={formErrors.sku}>
              <Input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="e.g. KCH-SLK-105"
              />
            </Field>
            <Field label="Product Name" required error={formErrors.name}>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Soft Silk Checks Saree"
              />
            </Field>
            <Field label="Category" required error={formErrors.categoryId}>
              <Select
                value={form.categoryId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    categoryId: e.target.value,
                    gstRate: categories.find((c) => c.id === e.target.value)?.defaultGstRate ?? form.gstRate,
                  })
                }
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Brand">
              <Input
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g. Kaveri Looms"
              />
            </Field>
            <Field label="Selling Price (₹)" required error={formErrors.price}>
              <Input
                type="number"
                min={0}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              />
            </Field>
            <Field label="MRP (₹)" error={formErrors.mrp}>
              <Input
                type="number"
                min={0}
                value={form.mrp}
                onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
              />
            </Field>
            <Field label="GST Rate (%)" error={formErrors.gstRate} hint="Demo config">
              <Select value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}>
                <option value={0}>0%</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
                <option value={28}>28%</option>
              </Select>
            </Field>
            <Field label="Branch">
              <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {/* Local Image Upload */}
          <div className="rounded-xl border border-line bg-canvas-subtle/50 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas-card flex items-center justify-center">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="Local preview" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-ink-muted" />
                )}
              </div>
              <div className="flex-1 space-y-1.5">
                <div className="text-xs font-semibold text-ink">Local Image Preview (No Image Recognition)</div>
                <p className="text-[11px] text-ink-muted">
                  Attach a PNG/JPG/WEBP from your device for local browser preview only. No image is uploaded to any server or AI model.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-canvas-card px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas-subtle">
                    <Upload className="h-3.5 w-3.5" />
                    Choose Local Image
                    <input type="file" accept="image/*" className="hidden" onChange={handleLocalImageUpload} />
                  </label>
                  {form.imageUrl && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setForm({ ...form, imageUrl: '', imageFileName: '' })}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Category Attributes */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Category Schema Attributes ({categoryMap[form.categoryId]})
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {categoryAttrsForForm.map((attr) => {
                const val = form.attributes[attr.key] ?? (attr.type === 'boolean' ? false : '');
                if (attr.type === 'select') {
                  const options = attr.allowedValues.split(',').map((s) => s.trim()).filter(Boolean);
                  return (
                    <Field key={attr.id} label={attr.attributeName} required={attr.required}>
                      <Select
                        value={String(val)}
                        onChange={(e) =>
                          setForm({ ...form, attributes: { ...form.attributes, [attr.key]: e.target.value } })
                        }
                      >
                        <option value="">Select {attr.attributeName}</option>
                        {options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  );
                }
                if (attr.type === 'boolean') {
                  return (
                    <label key={attr.id} className="flex items-center gap-2 rounded-lg border border-line p-2.5 text-xs font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          setForm({ ...form, attributes: { ...form.attributes, [attr.key]: e.target.checked } })
                        }
                        className="rounded border-line-strong text-magenta-500 focus:ring-magenta-500"
                      />
                      {attr.attributeName}
                    </label>
                  );
                }
                return (
                  <Field
                    key={attr.id}
                    label={`${attr.attributeName}${attr.unit ? ` (${attr.unit})` : ''}`}
                    required={attr.required}
                  >
                    <Input
                      type={attr.type === 'number' || attr.type === 'currency' ? 'number' : 'text'}
                      value={String(val)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          attributes: {
                            ...form.attributes,
                            [attr.key]:
                              attr.type === 'number' || attr.type === 'currency'
                                ? e.target.value === ''
                                  ? ''
                                  : Number(e.target.value)
                                : e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                );
              })}
            </div>
          </div>

          <Field label="Short Description">
            <Textarea
              value={form.shortDesc}
              onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
              placeholder="Optional internal note or catalogue summary"
            />
          </Field>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name ?? ''}
        subtitle={detailProduct ? `${detailProduct.refId} · ${detailProduct.sku}` : ''}
        footer={
          detailProduct && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const draft = generateCopyDraftForProduct(detailProduct.id, 'tpl-editorial');
                  if (draft) {
                    toast({
                      title: 'Rule-based copy drafted',
                      description: `Created ${draft.refId} (${draft.matchScore}% rule match). Open Copy Studio to edit.`,
                      variant: 'success',
                    });
                  }
                }}
              >
                <Sparkles className="h-3.5 w-3.5 text-magenta-500" />
                Generate Copy Draft
              </Button>
              {canEdit && (
                <Button
                  size="sm"
                  onClick={() => {
                    const p = detailProduct;
                    setDetailProduct(null);
                    openEditForm(p);
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit SKU
                </Button>
              )}
            </>
          )
        }
      >
        {detailProduct && (() => {
          const liveProduct = products.find((p) => p.id === detailProduct.id) ?? detailProduct;
          const comp = computeProductCompleteness(liveProduct, attributes, copyDrafts);
          const linkedCopies = copyDrafts.filter((d) => d.productId === liveProduct.id);
          const linkedQuality = qualityChecks.filter((q) => q.productId === liveProduct.id);
          const allowedNext = PERMITTED_PRODUCT_TRANSITIONS[liveProduct.status] ?? [];
          return (
            <div className="space-y-5">
              <div className="flex gap-4">
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-line bg-canvas-subtle">
                  {liveProduct.imageUrl ? (
                    <img src={liveProduct.imageUrl} alt={liveProduct.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-ink-muted">No image</div>
                  )}
                </div>
                <div className="space-y-1.5 min-w-0">
                  <StatusBadge meta={PRODUCT_STATUS_META[liveProduct.status]} />
                  <div className="font-display text-xl font-bold text-ink">{formatINR(liveProduct.price)}</div>
                  <div className="text-xs text-ink-muted">
                    MRP {formatINR(liveProduct.mrp)} · GST {liveProduct.gstRate}% · Stock {liveProduct.stockQty}
                  </div>
                  <div className="pt-1">
                    <ProgressBar value={comp.score} />
                  </div>
                </div>
              </div>

              {comp.allMissingLabels.length > 0 && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Missing fields: </span>
                    {comp.allMissingLabels.join(', ')}
                  </div>
                </div>
              )}

              {/* Workflow transitions */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Workflow Transitions</h3>
                <div className="flex flex-wrap gap-1.5">
                  {allowedNext.map((next) => {
                    const needsApprovePerm = next === 'approved' || next === 'rejected';
                    const disabled = needsApprovePerm && !canApprove;
                    return (
                      <Button
                        key={next}
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => {
                          const res = transitionProductStatus(liveProduct.id, next);
                          if (!res.ok) {
                            toast({ title: 'Transition blocked', description: res.reason, variant: 'warning' });
                          } else {
                            toast({
                              title: 'Status updated',
                              description: `${liveProduct.sku} → ${PRODUCT_STATUS_META[next].label}`,
                              variant: 'success',
                            });
                          }
                        }}
                      >
                        Move to {PRODUCT_STATUS_META[next].label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Attributes */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Attributes</h3>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(liveProduct.attributes).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-line bg-canvas-subtle/50 p-2.5 text-xs">
                      <div className="text-[10px] uppercase text-ink-muted">{k.replace(/_/g, ' ')}</div>
                      <div className="font-semibold text-ink mt-0.5">{String(v) || '—'}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Linked Copy Drafts */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Linked Copy Drafts ({linkedCopies.length})
                </h3>
                {linkedCopies.length === 0 ? (
                  <p className="text-xs text-ink-muted">No copy drafts yet. Use Assisted Copy Studio.</p>
                ) : (
                  linkedCopies.map((d) => (
                    <div key={d.id} className="rounded-lg border border-line p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold text-ink">
                        <span className="truncate">{d.titleDraft}</span>
                        <span className="font-mono text-[10px] text-magenta-600">{d.matchScore}% match</span>
                      </div>
                      <p className="text-ink-muted line-clamp-2">{d.descriptionTemplate}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Linked Quality Checks */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Quality & Approval History ({linkedQuality.length})
                </h3>
                {linkedQuality.length === 0 ? (
                  <p className="text-xs text-ink-muted">No quality records linked yet.</p>
                ) : (
                  linkedQuality.map((q) => (
                    <div key={q.id} className="rounded-lg border border-line p-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-ink">{q.refId}</span>
                        <span className="text-[10px] uppercase text-ink-muted">{q.status.replace('_', ' ')}</span>
                      </div>
                      <p className="text-ink-secondary">{q.issue}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}
      </Drawer>

      {/* CSV Import Wizard Modal */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="CSV Import Mapping & Validation"
        subtitle="Preview column mapping, check duplicate SKUs, and import locally without uploading to any server."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCsvOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" disabled={csvPreviewItems.filter((i) => !i.isDuplicate && !i.isInvalid).length === 0} onClick={handleConfirmCsvImport}>
              Import {csvPreviewItems.filter((i) => !i.isDuplicate && !i.isInvalid).length} Valid Row(s)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas-subtle/50 p-3.5">
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-charcoal-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-charcoal-800 dark:bg-magenta-500">
                <Upload className="h-3.5 w-3.5" />
                Select Local CSV File
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFileChange} />
              </label>
              <Button variant="outline" size="sm" onClick={loadSampleCsvData}>
                Load Sample CSV
              </Button>
            </div>
            <span className="text-[11px] text-ink-muted">Duplicate SKUs are safely skipped</span>
          </div>

          {csvError && <p className="text-xs font-medium text-rose-600">{csvError}</p>}

          {csvHeaders.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(['sku', 'name', 'category', 'price', 'mrp', 'brand', 'stockQty'] as Array<keyof CsvMapping>).map((key) => (
                  <Field key={key} label={key.toUpperCase()} required={key === 'sku' || key === 'name'}>
                    <Select
                      value={csvMapping[key]}
                      onChange={(e) => setCsvMapping({ ...csvMapping, [key]: e.target.value })}
                      className="text-xs"
                    >
                      <option value="">— Skip —</option>
                      {csvHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas-subtle text-[11px] font-semibold uppercase text-ink-muted">
                    <tr>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2 text-right">Price</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {csvPreviewItems.slice(0, 12).map((row, i) => (
                      <tr key={i} className={row.isDuplicate || row.isInvalid ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}>
                        <td className="px-3 py-2 font-mono">{row.sku || '—'}</td>
                        <td className="px-3 py-2">{row.name || '—'}</td>
                        <td className="px-3 py-2 text-ink-muted">{row.categoryName}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatINR(row.price)}</td>
                        <td className="px-3 py-2">
                          {row.isInvalid ? (
                            <span className="text-rose-600 font-medium">Missing SKU/name</span>
                          ) : row.isDuplicate ? (
                            <span className="text-amber-700 font-medium">Duplicate SKU (skip)</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                              <CheckCircle2 className="h-3 w-3" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title="Archive Product SKU?"
        description={`"${archiveTarget?.name}" (${archiveTarget?.sku}) will be archived rather than deleted so historical collections, copy drafts, and approval logs stay intact. You can restore it anytime.`}
        confirmLabel="Archive SKU"
        onConfirm={() => {
          if (archiveTarget) {
            archiveProduct(archiveTarget.id);
            toast({ title: 'Archived', description: `${archiveTarget.sku} moved to archived.`, variant: 'default' });
          }
        }}
      />
    </div>
  );
}
