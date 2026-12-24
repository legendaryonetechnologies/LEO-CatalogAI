import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  BookOpen,
  Printer,
  Download,
  Copy,
  Archive,
  RotateCcw,
  Edit2,
  Eye,
  Search,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { COLLECTION_STATUS_META } from '@/constants/config';
import type { CollectionOrdering, CollectionRecord, CollectionTemplate } from '@/types/models';
import { sortCollectionProducts } from '@/utils/calculations';
import { exportCataloguePDF } from '@/utils/exports';
import { formatINR, hasPermission } from '@/utils/formatters';
import { BrandLogo } from '@/components/BrandLogo';
import {
  Button,
  Card,
  DemoBadge,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui/Primitives';

export function CollectionsPage() {
  const [searchParams] = useSearchParams();
  const {
    collections,
    products,
    categories,
    attributes,
    copyDrafts,
    settings,
    activeRole,
    addCollection,
    updateCollection,
    duplicateCollection,
    archiveCollection,
    restoreCollection,
    recordExportJob,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'collections', 'create');
  const canEdit = hasPermission(activeRole, 'collections', 'edit');
  const canArchive = hasPermission(activeRole, 'collections', 'archive');
  const canExport = hasPermission(activeRole, 'collections', 'export');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [previewCol, setPreviewCol] = useState<CollectionRecord | null>(collections[0] ?? null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CollectionRecord | null>(null);

  const emptyForm = {
    name: '',
    audience: '',
    subtitle: 'Curated Studio Edition',
    coverText: '',
    seasonTag: 'Pongal 2027',
    template: 'lookbook_grid' as CollectionTemplate,
    ordering: 'manual' as CollectionOrdering,
    accentTheme: 'magenta' as CollectionRecord['accentTheme'],
    status: 'draft' as CollectionRecord['status'],
    selectedProductIds: [] as string[],
  };
  const [form, setForm] = useState(emptyForm);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filteredCollections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return collections.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.refId.toLowerCase().includes(q) ||
        c.audience.toLowerCase().includes(q)
      );
    });
  }, [collections, query]);

  const activeProducts = useMemo(() => products.filter((p) => p.status !== 'archived'), [products]);

  const previewProducts = useMemo(() => {
    if (!previewCol) return [];
    const selected = previewCol.selectedProductIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    return sortCollectionProducts(selected, previewCol.ordering, attributes, copyDrafts);
  }, [previewCol, products, attributes, copyDrafts]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, selectedProductIds: activeProducts.slice(0, 4).map((p) => p.id) });
    setFormOpen(true);
  };

  const openEdit = (col: CollectionRecord) => {
    setEditing(col);
    setForm({
      name: col.name,
      audience: col.audience,
      subtitle: col.subtitle,
      coverText: col.coverText,
      seasonTag: col.seasonTag,
      template: col.template,
      ordering: col.ordering,
      accentTheme: col.accentTheme,
      status: col.status,
      selectedProductIds: [...col.selectedProductIds],
    });
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.audience.trim() || form.selectedProductIds.length === 0) {
      toast({
        title: 'Missing required fields',
        description: 'Enter collection name, audience, and select at least 1 SKU.',
        variant: 'error',
      });
      return;
    }
    if (editing) {
      updateCollection(editing.id, form);
      setPreviewCol({ ...editing, ...form });
      toast({ title: 'Collection updated', description: `${form.name} saved.`, variant: 'success' });
    } else {
      const created = addCollection(form);
      setPreviewCol(created);
      toast({ title: 'Collection created', description: `${created.refId} ready for preview.`, variant: 'success' });
    }
    setFormOpen(false);
  };

  const handleExportPDF = (col: CollectionRecord) => {
    const selected = sortCollectionProducts(
      col.selectedProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
      col.ordering,
      attributes,
      copyDrafts
    );
    exportCataloguePDF({
      title: col.name,
      subtitle: col.subtitle || 'LEO CatalogAI Curated Catalogue',
      settings,
      products: selected,
      categoryMap,
      collection: col,
    });
    recordExportJob({
      collectionId: col.id,
      format: 'pdf',
      generatedDate: new Date().toISOString().slice(0, 10),
      exportLocationNote: settings.defaultExportLocationNote,
      simulatedChannel: 'Local Download Only',
      itemCount: selected.length,
      scopeSummary: `${selected.length} SKUs · ${col.name}`,
      estimatedTotalValue: selected.reduce((s, p) => s + p.price, 0),
      status: 'generated',
    });
    toast({ title: 'PDF generated locally', description: `${col.name} exported and logged.`, variant: 'success' });
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <PageHeader
          title="Catalogue Collections"
          description="Image-first catalogue composer. Curate SKU collections, switch layout templates, preview pages, and export printable PDFs."
          demoBadge="Local preview & PDF"
          actions={
            canCreate && (
              <Button size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Collection
              </Button>
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Collections List */}
        <div className="space-y-3 xl:col-span-4 no-print">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search collections..."
              className="h-9 pl-8 text-xs"
            />
          </div>

          <div className="space-y-2.5">
            {filteredCollections.map((col) => {
              const isSelected = previewCol?.id === col.id;
              return (
                <Card
                  key={col.id}
                  className={`p-4 cursor-pointer transition-all ${
                    isSelected ? 'border-magenta-500 ring-1 ring-magenta-500/30' : 'hover:border-line-strong'
                  }`}
                  onClick={() => setPreviewCol(col)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] text-ink-muted">{col.refId} · {col.seasonTag}</div>
                      <h3 className="mt-0.5 text-sm font-bold text-ink line-clamp-1">{col.name}</h3>
                      <p className="text-xs text-ink-muted truncate">{col.audience}</p>
                    </div>
                    <StatusBadge meta={COLLECTION_STATUS_META[col.status]} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-ink-secondary">
                    <span>{col.selectedProductIds.length} SKUs · {col.template.replace('_', ' ')}</span>
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setPreviewCol(col)}
                        className="rounded p-1 hover:bg-canvas-subtle"
                        title="Preview"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(col)}
                          className="rounded p-1 hover:bg-canvas-subtle"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => {
                            const c = duplicateCollection(col.id);
                            if (c) toast({ title: 'Duplicated', description: `Created ${c.refId}.`, variant: 'success' });
                          }}
                          className="rounded p-1 hover:bg-canvas-subtle"
                          title="Duplicate"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canArchive &&
                        (col.status === 'archived' ? (
                          <button
                            type="button"
                            onClick={() => restoreCollection(col.id)}
                            className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                            title="Restore"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => archiveCollection(col.id)}
                            className="rounded p-1 text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                            title="Archive"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Right: Image-First Catalogue Composer Preview */}
        <div className="xl:col-span-8">
          {!previewCol ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="Select a collection to preview"
              description="Choose a collection from the left or create a new one to compose your catalogue."
            />
          ) : (
            <Card className="overflow-hidden print-card">
              {/* Composer Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas-subtle/60 px-4 py-3 no-print">
                <div className="flex items-center gap-2">
                  <DemoBadge label="Printable demo catalogue" />
                  <span className="text-xs text-ink-muted">{previewProducts.length} items</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canExport && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="h-3.5 w-3.5" />
                        Print Preview
                      </Button>
                      <Button size="sm" onClick={() => handleExportPDF(previewCol)}>
                        <Download className="h-3.5 w-3.5" />
                        Export PDF
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Cover Band */}
              <div className="bg-charcoal-900 text-white px-6 py-7 border-b-4 border-magenta-500">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 max-w-xl">
                    <div className="flex items-center gap-2.5">
                      <BrandLogo compact />
                      <span className="text-xs font-semibold tracking-wider uppercase text-magenta-300">
                        {settings.businessName} · {previewCol.seasonTag}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-extrabold tracking-tight">
                      {previewCol.name}
                    </h2>
                    <p className="text-sm text-charcoal-100 leading-relaxed">
                      {previewCol.coverText || previewCol.subtitle}
                    </p>
                  </div>
                  <div className="text-right text-xs text-charcoal-200 space-y-1">
                    <div className="font-mono font-semibold text-white">{previewCol.refId}</div>
                    <div>Audience: {previewCol.audience}</div>
                    <div className="text-magenta-300 font-medium">Simulated Local Catalogue</div>
                  </div>
                </div>
              </div>

              {/* Rendered Layout Template */}
              <div className="p-6">
                {previewCol.template === 'price_sheet' || previewCol.template === 'compact_list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-line text-[11px] font-semibold uppercase text-ink-muted">
                        <tr>
                          <th className="py-2 pr-3">Preview</th>
                          <th className="py-2 px-2">SKU</th>
                          <th className="py-2 px-2">Product</th>
                          <th className="py-2 px-2">Category</th>
                          <th className="py-2 px-2 text-right">Price (₹)</th>
                          <th className="py-2 pl-2 text-right">GST</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {previewProducts.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-3">
                              {p.imageUrl ? (
                                <img src={p.imageUrl} alt={p.name} className="h-11 w-11 rounded-md object-cover border border-line" />
                              ) : (
                                <div className="h-11 w-11 rounded-md border border-dashed border-line bg-canvas-subtle" />
                              )}
                            </td>
                            <td className="py-2.5 px-2 font-mono text-ink-muted">{p.sku}</td>
                            <td className="py-2.5 px-2">
                              <div className="font-semibold text-ink">{p.name}</div>
                              <div className="text-[11px] text-ink-muted">{p.brand}</div>
                            </td>
                            <td className="py-2.5 px-2 text-ink-secondary">{categoryMap[p.categoryId]}</td>
                            <td className="py-2.5 px-2 text-right font-mono font-bold text-ink">{formatINR(p.price)}</td>
                            <td className="py-2.5 pl-2 text-right font-mono text-ink-muted">{p.gstRate}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div
                    className={`grid gap-4 ${
                      previewCol.template === 'editorial_spread'
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {previewProducts.map((p) => {
                      const confirmedCopy = copyDrafts.find(
                        (d) => d.productId === p.id && d.status !== 'archived'
                      );
                      return (
                        <div key={p.id} className="overflow-hidden rounded-xl border border-line bg-canvas-card print-card">
                          <div className="aspect-[4/3] bg-canvas-subtle overflow-hidden">
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                                Image pending
                              </div>
                            )}
                          </div>
                          <div className="p-3.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-ink-muted">
                              <span>{p.sku}</span>
                              <span>{p.brand}</span>
                            </div>
                            <h4 className="text-sm font-bold text-ink leading-snug line-clamp-1">{p.name}</h4>
                            <p className="text-[11px] text-ink-muted line-clamp-2">
                              {confirmedCopy?.descriptionTemplate || p.shortDesc || categoryMap[p.categoryId]}
                            </p>
                            <div className="flex items-baseline justify-between pt-1.5 border-t border-line">
                              <span className="font-display text-base font-extrabold text-magenta-600 dark:text-magenta-400">
                                {formatINR(p.price)}
                              </span>
                              <span className="text-[10px] text-ink-muted">MRP {formatINR(p.mrp)} · GST {p.gstRate}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-ink-muted">
                  <span>Powered by Legendary One · {settings.website}</span>
                  <span>{settings.legalNote}</span>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Create / Edit Collection Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Collection — ${editing.refId}` : 'Create Catalogue Collection'}
        subtitle="Select SKUs, layout template, and ordering."
        maxWidth="max-w-3xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>{editing ? 'Save Changes' : 'Create Collection'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Collection Name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Target Audience" required>
              <Input value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} placeholder="e.g. Retail Shoppers, Wedding Buyers" />
            </Field>
            <Field label="Layout Template">
              <Select value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value as CollectionTemplate })}>
                <option value="lookbook_grid">Lookbook Grid (Image-First)</option>
                <option value="editorial_spread">Editorial Spread (2-Col)</option>
                <option value="price_sheet">Wholesale Price Sheet (Table)</option>
                <option value="compact_list">Compact List</option>
              </Select>
            </Field>
            <Field label="SKU Ordering">
              <Select value={form.ordering} onChange={(e) => setForm({ ...form, ordering: e.target.value as CollectionOrdering })}>
                <option value="manual">Manual Selection Order</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
                <option value="completeness_desc">Highest Completeness First</option>
              </Select>
            </Field>
            <Field label="Season Tag">
              <Input value={form.seasonTag} onChange={(e) => setForm({ ...form, seasonTag: e.target.value })} />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CollectionRecord['status'] })}>
                {Object.entries(COLLECTION_STATUS_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Cover Text">
            <Textarea value={form.coverText} onChange={(e) => setForm({ ...form, coverText: e.target.value })} />
          </Field>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-ink">
              Select SKUs ({form.selectedProductIds.length} selected)
            </div>
            <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-line p-2.5 sm:grid-cols-2">
              {activeProducts.map((p) => {
                const checked = form.selectedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2.5 rounded-lg border p-2 text-xs cursor-pointer ${
                      checked ? 'border-magenta-400 bg-magenta-50/40 dark:bg-magenta-950/30' : 'border-line'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setForm({
                          ...form,
                          selectedProductIds: checked
                            ? form.selectedProductIds.filter((id) => id !== p.id)
                            : [...form.selectedProductIds, p.id],
                        })
                      }
                      className="rounded border-line-strong text-magenta-500 focus:ring-magenta-500"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">{p.name}</div>
                      <div className="font-mono text-[10px] text-ink-muted">{p.sku} · {formatINR(p.price)}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
