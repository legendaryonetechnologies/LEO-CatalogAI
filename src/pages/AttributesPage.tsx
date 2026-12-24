import React, { useMemo, useState } from 'react';
import { Plus, Search, Edit2, Archive, RotateCcw, CheckCircle2, AlertCircle, Tags } from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { ATTRIBUTE_STATUS_META } from '@/constants/config';
import type { AttributeRecord, AttributeType } from '@/types/models';
import { validateAttribute, type ValidationErrors } from '@/utils/validation';
import { formatAppDate, hasPermission } from '@/utils/formatters';
import {
  Button,
  Card,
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

export function AttributesPage() {
  const {
    attributes,
    categories,
    products,
    activeRole,
    settings,
    addAttribute,
    updateAttribute,
    archiveAttribute,
    restoreAttribute,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'attributes', 'create');
  const canEdit = hasPermission(activeRole, 'attributes', 'edit');
  const canArchive = hasPermission(activeRole, 'attributes', 'archive');

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AttributeRecord | null>(null);

  const emptyForm = {
    categoryId: categories[0]?.id ?? '',
    attributeName: '',
    type: 'text' as AttributeType,
    allowedValues: '',
    minNumeric: undefined as number | undefined,
    maxNumeric: undefined as number | undefined,
    required: true,
    unit: '',
    status: 'active' as AttributeRecord['status'],
    description: '',
  };
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<ValidationErrors>({});

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attributes.filter((a) => {
      if (categoryFilter !== 'all' && a.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (q) {
        return (
          a.attributeName.toLowerCase().includes(q) ||
          a.refId.toLowerCase().includes(q) ||
          (categoryMap[a.categoryId] ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [attributes, query, categoryFilter, statusFilter, categoryMap]);

  // Completeness summary per category
  const categoryStats = useMemo(() => {
    return categories.map((cat) => {
      const catAttrs = attributes.filter((a) => a.categoryId === cat.id && a.status === 'active');
      const reqAttrs = catAttrs.filter((a) => a.required);
      const catProducts = products.filter((p) => p.categoryId === cat.id && p.status !== 'archived');
      let totalSlots = catProducts.length * reqAttrs.length;
      let filledSlots = 0;
      for (const p of catProducts) {
        for (const a of reqAttrs) {
          const val = p.attributes[a.key];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            filledSlots++;
          }
        }
      }
      const fillPct = totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 100;
      return { cat, totalAttrs: catAttrs.length, reqCount: reqAttrs.length, productCount: catProducts.length, fillPct };
    });
  }, [categories, attributes, products]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (attr: AttributeRecord) => {
    setEditing(attr);
    setForm({
      categoryId: attr.categoryId,
      attributeName: attr.attributeName,
      type: attr.type,
      allowedValues: attr.allowedValues,
      minNumeric: attr.minNumeric,
      maxNumeric: attr.maxNumeric,
      required: attr.required,
      unit: attr.unit,
      status: attr.status,
      description: attr.description,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAttribute(form, attributes, editing?.id);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    if (editing) {
      updateAttribute(editing.id, form);
      toast({ title: 'Attribute updated', description: `${form.attributeName} saved.`, variant: 'success' });
    } else {
      const created = addAttribute(form);
      toast({ title: 'Attribute created', description: `${created.refId} added to schema.`, variant: 'success' });
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attributes & Categories"
        description="Define reusable category schemas, required fields, units, and allowed values for product completeness checks."
        actions={
          canCreate && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Attribute
            </Button>
          )
        }
      />

      {/* Category Completeness Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {categoryStats.map(({ cat, totalAttrs, reqCount, productCount, fillPct }) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
            className={`rounded-xl border p-3.5 text-left transition-all ${
              categoryFilter === cat.id
                ? 'border-magenta-500 bg-magenta-50/40 dark:bg-magenta-950/30'
                : 'border-line bg-canvas-card hover:border-line-strong'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold text-ink-muted">{cat.code} · GST {cat.defaultGstRate}%</span>
              <span className="text-[10px] text-ink-muted">{productCount} SKUs</span>
            </div>
            <div className="mt-1 text-sm font-bold text-ink line-clamp-1">{cat.name}</div>
            <div className="mt-1 text-[11px] text-ink-muted">
              {totalAttrs} attrs ({reqCount} required)
            </div>
            <div className="mt-2.5">
              <ProgressBar value={fillPct} />
            </div>
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search attribute name, ref ID..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      </Card>

      {/* Attributes Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Tags className="h-5 w-5" />}
          title="No attributes found"
          description="Adjust your search or category filter, or create a new reusable schema attribute."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Attribute Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Allowed Values / Bounds</th>
                  <th className="px-4 py-3">Required</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-canvas-subtle/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted">{a.refId}</td>
                    <td className="px-4 py-3 font-medium text-ink">{categoryMap[a.categoryId] ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{a.attributeName}</div>
                      {a.description && <div className="text-[11px] text-ink-muted line-clamp-1">{a.description}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-canvas-subtle px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                        {a.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary max-w-[220px] truncate">{a.allowedValues || 'Free text'}</td>
                    <td className="px-4 py-3">
                      {a.required ? (
                        <span className="inline-flex items-center gap-1 text-magenta-600 dark:text-magenta-400 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-ink-muted">
                          <AlertCircle className="h-3.5 w-3.5" /> Optional
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-ink-secondary">{a.unit || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge meta={ATTRIBUTE_STATUS_META[a.status]} />
                    </td>
                    <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                      {formatAppDate(a.updatedAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                            title="Edit attribute"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive &&
                          (a.status === 'archived' ? (
                            <button
                              type="button"
                              onClick={() => {
                                restoreAttribute(a.id);
                                toast({ title: 'Restored', description: `${a.attributeName} active again.`, variant: 'success' });
                              }}
                              className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                              title="Restore"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                archiveAttribute(a.id);
                                toast({ title: 'Archived', description: `${a.attributeName} archived.` });
                              }}
                              className="rounded-md p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                              title="Archive"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Attribute — ${editing.refId}` : 'Create Schema Attribute'}
        subtitle="Changes immediately recompute product completeness scores across the workspace."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>{editing ? 'Save Changes' : 'Create Attribute'}</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Category" required error={errors.categoryId}>
              <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Attribute Name" required error={errors.attributeName}>
              <Input
                value={form.attributeName}
                onChange={(e) => setForm({ ...form, attributeName: e.target.value })}
                placeholder="e.g. Wash Care"
              />
            </Field>
            <Field label="Type" required error={errors.type}>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AttributeType })}>
                <option value="text">Text</option>
                <option value="select">Select (Dropdown Options)</option>
                <option value="number">Number</option>
                <option value="currency">Currency (₹)</option>
                <option value="boolean">Boolean (Yes/No)</option>
              </Select>
            </Field>
            <Field label="Unit (optional)">
              <Input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="e.g. cm, g, m, TC"
              />
            </Field>
          </div>
          <Field
            label={form.type === 'select' ? 'Allowed Values (comma-separated)' : 'Allowed Values / Range Note'}
            required={form.type === 'select'}
            error={errors.allowedValues}
          >
            <Input
              value={form.allowedValues}
              onChange={(e) => setForm({ ...form, allowedValues: e.target.value })}
              placeholder={form.type === 'select' ? 'Dry Clean, Hand Wash, Machine Wash' : 'e.g. 100 to 600'}
            />
          </Field>
          {(form.type === 'number' || form.type === 'currency') && (
            <div className="grid grid-cols-2 gap-4">
              <Field label="Min Numeric Bound" error={errors.minNumeric}>
                <Input
                  type="number"
                  value={form.minNumeric ?? ''}
                  onChange={(e) => setForm({ ...form, minNumeric: e.target.value === '' ? undefined : Number(e.target.value) })}
                />
              </Field>
              <Field label="Max Numeric Bound">
                <Input
                  type="number"
                  value={form.maxNumeric ?? ''}
                  onChange={(e) => setForm({ ...form, maxNumeric: e.target.value === '' ? undefined : Number(e.target.value) })}
                />
              </Field>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={form.required}
                onChange={(e) => setForm({ ...form, required: e.target.checked })}
                className="rounded border-line-strong text-magenta-500 focus:ring-magenta-500"
              />
              Required for approval readiness
            </label>
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttributeRecord['status'] })} className="h-8 w-auto text-xs">
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </Select>
          </div>
          <Field label="Description">
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain how merchandisers should fill this attribute."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
