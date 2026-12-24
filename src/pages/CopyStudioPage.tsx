import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  CheckCircle2,
  Search,
  Edit2,
  Archive,
  RotateCcw,
  Info,
  Wand2,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { COPY_STATUS_META, COPY_TEMPLATES } from '@/constants/config';
import type { CopyDraftRecord } from '@/types/models';
import { generateRuleBasedCopy } from '@/utils/calculations';
import { formatAppDate, hasPermission } from '@/utils/formatters';
import {
  Button,
  Card,
  DemoBadge,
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

export function CopyStudioPage() {
  const [searchParams] = useSearchParams();
  const {
    copyDrafts,
    products,
    categories,
    attributes,
    teamMembers,
    activeRole,
    settings,
    generateCopyDraftForProduct,
    updateCopyDraft,
    confirmCopyDraft,
    archiveCopyDraft,
    restoreCopyDraft,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'copy_studio', 'create');
  const canEdit = hasPermission(activeRole, 'copy_studio', 'edit');
  const canApprove = hasPermission(activeRole, 'copy_studio', 'approve');
  const canArchive = hasPermission(activeRole, 'copy_studio', 'archive');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'all');

  // Rule Generator Panel State
  const activeProducts = useMemo(() => products.filter((p) => p.status !== 'archived'), [products]);
  const [selectedProductId, setSelectedProductId] = useState(activeProducts[0]?.id ?? '');
  const [selectedTemplateId, setSelectedTemplateId] = useState(COPY_TEMPLATES[0].id);
  const [reviewerId, setReviewerId] = useState(
    teamMembers.find((m) => m.role === 'approval_reviewer')?.id ?? teamMembers[0]?.id ?? ''
  );

  // Edit Modal
  const [editing, setEditing] = useState<CopyDraftRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editStatus, setEditStatus] = useState<CopyDraftRecord['status']>('draft');

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const memberMap = useMemo(() => Object.fromEntries(teamMembers.map((m) => [m.id, m.name])), [teamMembers]);

  // Live deterministic preview
  const livePreview = useMemo(() => {
    const product = productMap[selectedProductId];
    if (!product) return null;
    const cat = categories.find((c) => c.id === product.categoryId);
    const catAttrs = attributes.filter((a) => a.categoryId === product.categoryId);
    return generateRuleBasedCopy(product, cat, catAttrs, selectedTemplateId);
  }, [selectedProductId, selectedTemplateId, productMap, categories, attributes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return copyDrafts.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        const prod = productMap[d.productId];
        return (
          d.refId.toLowerCase().includes(q) ||
          d.titleDraft.toLowerCase().includes(q) ||
          d.tags.toLowerCase().includes(q) ||
          (prod?.name ?? '').toLowerCase().includes(q) ||
          (prod?.sku ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [copyDrafts, query, statusFilter, productMap]);

  const handleGenerateAndSave = () => {
    if (!selectedProductId) return;
    const created = generateCopyDraftForProduct(selectedProductId, selectedTemplateId, reviewerId);
    if (created) {
      toast({
        title: 'Rule-based draft saved',
        description: `${created.refId} created (rule match ${created.matchScore}%). Please edit and confirm.`,
        variant: 'success',
      });
    }
  };

  const openEdit = (draft: CopyDraftRecord) => {
    setEditing(draft);
    setEditTitle(draft.titleDraft);
    setEditDesc(draft.descriptionTemplate);
    setEditTags(draft.tags);
    setEditStatus(draft.status);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editTitle.trim() || !editDesc.trim()) {
      toast({ title: 'Required fields missing', description: 'Title and description cannot be empty.', variant: 'error' });
      return;
    }
    updateCopyDraft(editing.id, {
      titleDraft: editTitle.trim(),
      descriptionTemplate: editDesc.trim(),
      tags: editTags.trim(),
      status: editStatus,
    });
    toast({ title: 'Copy draft updated', description: `${editing.refId} saved.`, variant: 'success' });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Assisted Copy Studio"
        description="Deterministic template-driven titles, descriptions, and tags. Transparent rules only — no generative AI model is used."
        demoBadge="Simulated / local demo"
      />

      {/* Transparent Rule Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-magenta-200 bg-magenta-50/70 px-4 py-3 text-xs text-magenta-900 dark:border-magenta-900 dark:bg-magenta-950/35 dark:text-magenta-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-magenta-600 dark:text-magenta-400" />
        <p>
          <strong>How this works (transparent local rules):</strong> Copy suggestions are assembled purely from editable string templates and your stored product attributes, INR price, GST rate, and category metadata. Match scores measure rule coverage (0–100%), not AI confidence. Every draft requires human review and confirmation.
        </p>
      </div>

      {/* Deterministic Copy Composer */}
      {canCreate && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-magenta-500" />
              <h2 className="font-display text-sm font-bold text-ink">Rule-Based Copy Composer</h2>
              <DemoBadge label="Deterministic template" />
            </div>
            <Button size="sm" onClick={handleGenerateAndSave} disabled={!selectedProductId}>
              <Sparkles className="h-3.5 w-3.5" />
              Save as Copy Draft
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <Field label="Select Product SKU">
                <Select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Copy Template">
                <Select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)}>
                  {COPY_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.tone})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Assign Reviewer">
                <Select value={reviewerId} onChange={(e) => setReviewerId(e.target.value)}>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.designation})
                    </option>
                  ))}
                </Select>
              </Field>
              {livePreview && (
                <div className="rounded-lg border border-line bg-canvas-subtle/60 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">Explained Rule Match Score</span>
                    <span className="font-mono font-bold text-magenta-600">{livePreview.matchScore}%</span>
                  </div>
                  <div className="space-y-1.5">
                    {livePreview.ruleTrace.map((rule) => (
                      <div key={rule.ruleName} className="flex items-start justify-between gap-2 text-[11px]">
                        <div className="text-ink-secondary">
                          <span className="font-medium text-ink">{rule.ruleName}:</span> {rule.detail}
                        </div>
                        <span className="font-mono shrink-0 text-emerald-600 dark:text-emerald-400">
                          +{rule.contribution}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7">
              {livePreview ? (
                <div className="h-full rounded-xl border border-line bg-canvas-subtle/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Live Local Preview (Simulated / Local Rule Output)
                    </span>
                    <span className="rounded-md bg-charcoal-900 px-2 py-0.5 text-[10px] font-semibold uppercase text-white dark:bg-magenta-500">
                      {livePreview.tone}
                    </span>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-ink-muted">Suggested Title</div>
                    <p className="mt-1 font-display text-base font-bold text-ink">{livePreview.titleDraft}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-ink-muted">Description Body</div>
                    <p className="mt-1 text-sm text-ink-secondary leading-relaxed">{livePreview.descriptionTemplate}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-ink-muted">Matched Attribute Snapshot</div>
                    <p className="mt-0.5 text-xs text-ink-secondary">{livePreview.attributeValuesSnapshot}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {livePreview.tags.split(',').map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-line bg-canvas-card px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
                      >
                        #{tag.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={<Sparkles className="h-5 w-5" />}
                  title="Select a product"
                  description="Choose any SKU on the left to preview deterministic template copy."
                />
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Search & Status Filter */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search copy drafts, SKU, tags..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All statuses</option>
            {Object.entries(COPY_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Drafts Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Title & Description Draft</th>
                <th className="px-4 py-3">Rule Match</th>
                <th className="px-4 py-3">Reviewer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((d) => {
                const prod = productMap[d.productId];
                return (
                  <tr key={d.id} className="hover:bg-canvas-subtle/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      <div>{d.refId}</div>
                      <div className="text-[10px]">Rev {d.revision}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink line-clamp-1 max-w-[170px]">{prod?.name ?? '—'}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{prod?.sku ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 max-w-[290px]">
                      <div className="font-semibold text-ink line-clamp-1">{d.titleDraft}</div>
                      <div className="text-[11px] text-ink-muted line-clamp-2">{d.descriptionTemplate}</div>
                      <div className="mt-1 text-[10px] text-magenta-600 dark:text-magenta-400 truncate">{d.tags}</div>
                    </td>
                    <td className="px-4 py-3 w-28">
                      <ProgressBar value={d.matchScore} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-secondary">{memberMap[d.reviewerId] ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge meta={COPY_STATUS_META[d.status]} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">
                      {formatAppDate(d.updatedAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {canApprove && d.status !== 'confirmed' && d.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => {
                              confirmCopyDraft(d.id);
                              toast({ title: 'Copy confirmed', description: `${d.refId} marked confirmed by human reviewer.`, variant: 'success' });
                            }}
                            className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                            title="Confirm copy draft"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(d)}
                            className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                            title="Edit draft"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive &&
                          (d.status === 'archived' ? (
                            <button
                              type="button"
                              onClick={() => restoreCopyDraft(d.id)}
                              className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                              title="Restore"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => archiveCopyDraft(d.id)}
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
      </Card>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Copy Draft — ${editing?.refId ?? ''}`}
        subtitle="Human-edited copy increments the revision counter."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveEdit}>Save Revision</Button>
          </>
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Field label="Title Draft" required>
            <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </Field>
          <Field label="Description Copy" required>
            <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="min-h-[120px]" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Tags (comma-separated)">
              <Input value={editTags} onChange={(e) => setEditTags(e.target.value)} />
            </Field>
            <Field label="Workflow Status">
              <Select value={editStatus} onChange={(e) => setEditStatus(e.target.value as CopyDraftRecord['status'])}>
                {Object.entries(COPY_STATUS_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </Select>
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
