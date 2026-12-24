import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  AlertCircle,
  FileEdit,
  CheckCircle2,
  Gauge,
  Share2,
  ArrowRight,
  Upload,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { useCatalogStore } from '@/store/useCatalogStore';
import { computeDashboardMetrics, computeProductCompleteness } from '@/utils/calculations';
import { formatAppDateTime, formatINR } from '@/utils/formatters';
import { PRODUCT_STATUS_META, ROLE_META } from '@/constants/config';
import { Button, Card, DemoBadge, PageHeader, ProgressBar, StatusBadge } from '@/components/ui/Primitives';

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    products,
    attributes,
    copyDrafts,
    collections,
    qualityChecks,
    exports: exportJobs,
    categories,
    activities,
    activeBranchFilter,
    activeRole,
    settings,
  } = useCatalogStore();

  const branchProducts = useMemo(() => {
    if (activeBranchFilter === 'all') return products;
    return products.filter((p) => p.branchId === activeBranchFilter);
  }, [products, activeBranchFilter]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        products: branchProducts,
        attributes,
        copyDrafts,
        collections,
        qualityChecks,
        exports: exportJobs,
        categories,
      }),
    [branchProducts, attributes, copyDrafts, collections, qualityChecks, exportJobs, categories]
  );

  const actionQueue = useMemo(() => {
    return branchProducts
      .filter((p) => p.status !== 'archived')
      .map((p) => ({
        product: p,
        completeness: computeProductCompleteness(p, attributes, copyDrafts),
      }))
      .filter((item) => !item.completeness.isReadyForApproval || item.product.status === 'pending_approval')
      .sort((a, b) => a.completeness.score - b.completeness.score)
      .slice(0, 5);
  }, [branchProducts, attributes, copyDrafts]);

  const kpis = [
    {
      label: 'Products Missing Fields',
      value: metrics.missingFieldsCount,
      hint: `of ${metrics.totalActiveProducts} active SKUs`,
      icon: <AlertCircle className="h-4 w-4 text-amber-600" />,
      bg: 'bg-amber-50 dark:bg-amber-950/40',
      to: '/products?status=incomplete',
    },
    {
      label: 'Copy Drafts in Work',
      value: metrics.draftsCount,
      hint: 'Draft / in review / revision',
      icon: <FileEdit className="h-4 w-4 text-magenta-600" />,
      bg: 'bg-magenta-50 dark:bg-magenta-950/40',
      to: '/copy-studio',
    },
    {
      label: 'Approved Listings',
      value: metrics.approvedListingsCount,
      hint: `${metrics.pendingApprovalCount} awaiting review`,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
      bg: 'bg-emerald-50 dark:bg-emerald-950/40',
      to: '/products?status=approved',
    },
    {
      label: 'Catalogue Completeness',
      value: `${metrics.avgCompleteness}%`,
      hint: 'Schema + image + price + copy',
      icon: <Gauge className="h-4 w-4 text-sky-600" />,
      bg: 'bg-sky-50 dark:bg-sky-950/40',
      to: '/reports',
    },
    {
      label: 'Exports & Demo Publishes',
      value: metrics.totalExports,
      hint: `${metrics.simulatedPublishedExports} simulated publish`,
      icon: <Share2 className="h-4 w-4 text-violet-600" />,
      bg: 'bg-violet-50 dark:bg-violet-950/40',
      to: '/exports',
    },
  ];

  const isDark = settings.theme === 'dark';
  const gridStroke = isDark ? '#2d2d34' : '#e6e1d9';
  const tickColor = isDark ? '#9898a1' : '#71717a';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalogue Studio Dashboard"
        description={`Welcome to ${settings.businessName}. Active persona: ${ROLE_META[activeRole].label}. All metrics are computed live from local browser records.`}
        demoBadge="Simulated / local demo"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/copy-studio')}>
              <Sparkles className="h-3.5 w-3.5 text-magenta-500" />
              Assisted Copy
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/collections')}>
              <BookOpen className="h-3.5 w-3.5" />
              Compose Catalogue
            </Button>
            <Button size="sm" onClick={() => navigate('/products?action=new')}>
              <Upload className="h-3.5 w-3.5" />
              Add / Import SKU
            </Button>
          </>
        }
      />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => navigate(kpi.to)}
            className="group flex flex-col justify-between rounded-xl border border-line bg-canvas-card p-4 text-left shadow-soft transition-all hover:border-magenta-400 hover:shadow-card"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">{kpi.label}</span>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${kpi.bg}`}>
                {kpi.icon}
              </span>
            </div>
            <div className="mt-3">
              <div className="font-display text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-ink-muted">
                <span className="truncate">{kpi.hint}</span>
                <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-magenta-500" />
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* End-to-End Workflow Strip */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-magenta-500" />
            <h2 className="font-display text-sm font-bold text-ink">End-to-End Catalogue Pipeline</h2>
          </div>
          <span className="text-xs text-ink-muted">
            Demo stock valuation: <strong className="text-ink font-mono">{formatINR(metrics.catalogueStockValue)}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[
            { step: '1. Import SKU', count: metrics.totalActiveProducts, note: 'CSV or manual', to: '/products' },
            { step: '2. Attributes', count: attributes.filter((a) => a.status === 'active').length, note: 'Schema rules', to: '/attributes' },
            { step: '3. Copy Studio', count: copyDrafts.filter((d) => d.status !== 'archived').length, note: 'Rule templates', to: '/copy-studio' },
            { step: '4. Approve', count: metrics.openQualityIssues, note: 'Open queue items', to: '/quality' },
            { step: '5. Export / Demo', count: metrics.totalExports, note: 'PDF / CSV / XLSX', to: '/exports' },
          ].map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => navigate(item.to)}
              className="rounded-lg border border-line bg-canvas-subtle/60 p-3 text-left transition-colors hover:border-magenta-400 hover:bg-canvas-card"
            >
              <div className="text-[11px] font-semibold text-magenta-600 dark:text-magenta-400">{item.step}</div>
              <div className="mt-1 font-display text-lg font-bold text-ink tabular-nums">{item.count}</div>
              <div className="text-[10px] text-ink-muted">{item.note}</div>
            </button>
          ))}
        </div>
      </Card>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Category Readiness Overview</h2>
              <p className="text-xs text-ink-muted">Active vs approved SKUs grouped by category</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/reports')}>
              Drill down
            </Button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.categoryBreakdown} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#1c1c21' : '#ffffff',
                    borderColor: gridStroke,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" name="Active SKUs" fill="#3f3f46" radius={[6, 6, 0, 0]} />
                <Bar dataKey="approved" name="Approved" fill="#e6007a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Weekly Catalogue Throughput</h2>
              <p className="text-xs text-ink-muted">Computed from dated product, approval, and export records</p>
            </div>
            <DemoBadge label="Local history" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.weeklyActivityTrend} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={{ stroke: gridStroke }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#1c1c21' : '#ffffff',
                    borderColor: gridStroke,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="products" name="Products Added" stroke="#3f3f46" fill="#3f3f46" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="approved" name="Approved" stroke="#e6007a" fill="#e6007a" fillOpacity={0.16} strokeWidth={2} />
                <Area type="monotone" dataKey="exports" name="Exports" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Action Queue + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Actionable Review Queue</h2>
              <p className="text-xs text-ink-muted">Products missing required fields or waiting for approval</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/quality')}>
              <ShieldCheck className="h-3.5 w-3.5" />
              Open Queue
            </Button>
          </div>
          {actionQueue.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line p-6 text-center text-xs text-ink-muted">
              All active SKUs are complete and approved.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="pb-2.5 pr-3">Product</th>
                    <th className="pb-2.5 px-2">Status</th>
                    <th className="pb-2.5 px-2 w-28">Completeness</th>
                    <th className="pb-2.5 px-2">Missing / Action</th>
                    <th className="pb-2.5 pl-2 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {actionQueue.map(({ product, completeness }) => (
                    <tr key={product.id} className="hover:bg-canvas-subtle/50">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-9 w-9 rounded-lg object-cover border border-line shrink-0"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-amber-400 bg-amber-50 text-[10px] font-semibold text-amber-700">
                              No img
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-ink max-w-[200px]">{product.name}</div>
                            <div className="text-[11px] font-mono text-ink-muted">{product.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <StatusBadge meta={PRODUCT_STATUS_META[product.status]} />
                      </td>
                      <td className="py-2.5 px-2">
                        <ProgressBar value={completeness.score} />
                      </td>
                      <td className="py-2.5 px-2 text-ink-secondary max-w-[180px] truncate">
                        {completeness.allMissingLabels.length > 0
                          ? completeness.allMissingLabels.join(', ')
                          : 'Ready for reviewer'}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/products?q=${encodeURIComponent(product.sku)}`)}
                        >
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-ink">Recent Activity</h2>
            <Clock className="h-4 w-4 text-ink-muted" />
          </div>
          <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
            {activities.slice(0, 7).map((act) => (
              <div key={act.id} className="relative pl-4 border-l-2 border-line">
                <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-magenta-500" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">{act.action}</span>
                  <span className="font-mono text-[10px] text-ink-muted">{act.entityRef}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-ink-secondary leading-snug">{act.description}</p>
                <p className="mt-0.5 text-[10px] text-ink-muted">
                  {act.actorName} · {formatAppDateTime(act.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
