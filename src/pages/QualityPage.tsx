import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  History,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { useToastStore } from '@/store/useToastStore';
import { QUALITY_STATUS_META } from '@/constants/config';
import type { QualityRecord, QualitySeverity, QualityStatus } from '@/types/models';
import { formatAppDate, formatAppDateTime, hasPermission } from '@/utils/formatters';
import {
  Button,
  Card,
  Drawer,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui/Primitives';

export function QualityPage() {
  const [searchParams] = useSearchParams();
  const {
    qualityChecks,
    products,
    teamMembers,
    activeRole,
    settings,
    addQualityCheck,
    updateQualityStatus,
    archiveQualityCheck,
    restoreQualityCheck,
  } = useCatalogStore();
  const toast = useToastStore((s) => s.push);

  const canCreate = hasPermission(activeRole, 'quality', 'create');
  const canApprove = hasPermission(activeRole, 'quality', 'approve');
  const canArchive = hasPermission(activeRole, 'quality', 'archive');

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<QualityRecord | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const [form, setForm] = useState({
    productId: products[0]?.id ?? '',
    missingField: '',
    issue: '',
    severity: 'warning' as QualitySeverity,
    reviewerId: teamMembers.find((m) => m.role === 'approval_reviewer')?.id ?? teamMembers[0]?.id ?? '',
    notes: '',
  });

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const memberMap = useMemo(() => Object.fromEntries(teamMembers.map((m) => [m.id, m.name])), [teamMembers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return qualityChecks.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (severityFilter !== 'all' && item.severity !== severityFilter) return false;
      if (q) {
        const prod = productMap[item.productId];
        return (
          item.refId.toLowerCase().includes(q) ||
          item.issue.toLowerCase().includes(q) ||
          item.missingField.toLowerCase().includes(q) ||
          (prod?.sku ?? '').toLowerCase().includes(q) ||
          (prod?.name ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [qualityChecks, query, statusFilter, severityFilter, productMap]);

  const counts = useMemo(() => {
    return {
      blockers: qualityChecks.filter((q) => q.severity === 'blocker' && q.status === 'open').length,
      inReview: qualityChecks.filter((q) => q.status === 'in_review').length,
      changes: qualityChecks.filter((q) => q.status === 'changes_requested').length,
      approved: qualityChecks.filter((q) => q.status === 'approved').length,
    };
  }, [qualityChecks]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productId || !form.issue.trim()) {
      toast({ title: 'Required fields missing', description: 'Select a product and describe the issue.', variant: 'error' });
      return;
    }
    const created = addQualityCheck({
      ...form,
      missingField: form.missingField.trim() || 'General Review',
      revision: 1,
      status: 'open',
    });
    toast({ title: 'Quality check logged', description: `${created.refId} added to queue.`, variant: 'success' });
    setCreateOpen(false);
    setForm({ ...form, missingField: '', issue: '', notes: '' });
  };

  const handleStatusAction = (id: string, nextStatus: QualityStatus, comment: string) => {
    updateQualityStatus(id, nextStatus, comment);
    toast({
      title: `Status → ${QUALITY_STATUS_META[nextStatus].label}`,
      description: 'Linked product record and revision history updated.',
      variant: nextStatus === 'approved' ? 'success' : nextStatus === 'rejected' ? 'error' : 'default',
    });
    setReviewComment('');
    setDetailItem((prev) => (prev && prev.id === id ? null : prev));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quality & Approval"
        description="Approval queue for missing images, prices, or attributes. Every decision appends to the immutable revision history."
        actions={
          canCreate && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Log Issue / Check
            </Button>
          )
        }
      />

      {/* Queue Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Open Blockers', value: counts.blockers, cls: 'text-rose-600' },
          { label: 'In Review Queue', value: counts.inReview, cls: 'text-sky-600' },
          { label: 'Changes Requested', value: counts.changes, cls: 'text-amber-600' },
          { label: 'Approved Checks', value: counts.approved, cls: 'text-emerald-600' },
        ].map((c) => (
          <Card key={c.label} className="p-4">
            <div className="text-xs text-ink-muted">{c.label}</div>
            <div className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${c.cls}`}>{c.value}</div>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ref ID, SKU, issue..." className="h-9 pl-8 text-xs" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All statuses</option>
            {Object.entries(QUALITY_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
          <Select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="h-9 w-auto text-xs">
            <option value="all">All severities</option>
            <option value="blocker">Blocker</option>
            <option value="warning">Warning</option>
            <option value="info">Info / Ready</option>
          </Select>
        </div>
      </Card>

      {/* Queue Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-line bg-canvas-subtle/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Missing Field</th>
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Reviewer</th>
                <th className="px-4 py-3">Rev</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((q) => {
                const prod = productMap[q.productId];
                const sevClass =
                  q.severity === 'blocker'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : q.severity === 'warning'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300';
                return (
                  <tr key={q.id} className="hover:bg-canvas-subtle/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">{q.refId}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink line-clamp-1 max-w-[170px]">{prod?.name ?? '—'}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{prod?.sku ?? '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">{q.missingField}</td>
                    <td className="px-4 py-3 max-w-[240px]">
                      <button
                        type="button"
                        onClick={() => setDetailItem(q)}
                        className="text-left text-ink hover:text-magenta-600 line-clamp-2"
                      >
                        {q.issue}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${sevClass}`}>
                        {q.severity}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-secondary">{memberMap[q.reviewerId] ?? '—'}</td>
                    <td className="px-4 py-3 font-mono text-ink-muted">v{q.revision}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge meta={QUALITY_STATUS_META[q.status]} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-muted">
                      {formatAppDate(q.updatedAt, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItem(q)}
                          className="rounded-md p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                          title="Review & history"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        {canApprove && q.status !== 'approved' && q.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleStatusAction(q.id, 'approved', 'Quick approved from queue.')}
                            className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                            title="Approve"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive &&
                          (q.status === 'archived' ? (
                            <button
                              type="button"
                              onClick={() => restoreQualityCheck(q.id)}
                              className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50"
                              title="Restore"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => archiveQualityCheck(q.id)}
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

      {/* Review Drawer with Revision History */}
      <Drawer
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? `${detailItem.refId} — Review & History` : ''}
        subtitle={detailItem ? productMap[detailItem.productId]?.name : ''}
      >
        {detailItem && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge meta={QUALITY_STATUS_META[detailItem.status]} />
              <span className="font-mono text-xs text-ink-muted">Revision v{detailItem.revision}</span>
            </div>
            <div className="rounded-xl border border-line bg-canvas-subtle/50 p-3.5 space-y-1.5 text-xs">
              <div><span className="font-semibold text-ink">Missing Field:</span> {detailItem.missingField}</div>
              <div><span className="font-semibold text-ink">Issue:</span> {detailItem.issue}</div>
              <div><span className="font-semibold text-ink">Reviewer:</span> {memberMap[detailItem.reviewerId] ?? '—'}</div>
            </div>

            {canApprove && (
              <div className="space-y-3 rounded-xl border border-line p-4">
                <Field label="Reviewer Comment">
                  <Textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Add decision note for the revision log..."
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      handleStatusAction(detailItem.id, 'approved', reviewComment || 'Approved after review.')
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Listing
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleStatusAction(
                        detailItem.id,
                        'changes_requested',
                        reviewComment || 'Changes requested before publish.'
                      )
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Request Changes
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() =>
                      handleStatusAction(detailItem.id, 'rejected', reviewComment || 'Rejected during QA review.')
                    }
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Append-Only Revision History
              </h3>
              <div className="space-y-3">
                {detailItem.history.map((h) => (
                  <div key={h.id} className="border-l-2 border-magenta-400 pl-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">v{h.revision} · {h.action}</span>
                      <span className="text-[10px] text-ink-muted">{formatAppDateTime(h.timestamp)}</span>
                    </div>
                    <p className="mt-0.5 text-ink-secondary">{h.comment}</p>
                    <p className="text-[10px] text-ink-muted">By {h.actorName}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Log New Issue Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Quality Issue or Approval Check"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreate}>Log Check</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Product SKU" required>
            <Select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              {products.filter((p) => p.status !== 'archived').map((p) => (
                <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Missing Field / Area">
              <Input value={form.missingField} onChange={(e) => setForm({ ...form, missingField: e.target.value })} placeholder="e.g. Image, Price, Colorway" />
            </Field>
            <Field label="Severity">
              <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as QualitySeverity })}>
                <option value="blocker">Blocker</option>
                <option value="warning">Warning</option>
                <option value="info">Info / Ready</option>
              </Select>
            </Field>
          </div>
          <Field label="Issue Description" required>
            <Textarea value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} />
          </Field>
          <Field label="Assign Reviewer">
            <Select value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.designation})</option>
              ))}
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}
