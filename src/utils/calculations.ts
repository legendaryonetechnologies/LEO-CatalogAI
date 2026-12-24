import type {
  AttributeRecord,
  CategoryRecord,
  CollectionOrdering,
  CollectionRecord,
  CopyDraftRecord,
  CopyRuleTrace,
  CopyTemplateDefinition,
  ExportRecord,
  ProductCompletenessResult,
  ProductRecord,
  QualityRecord,
} from '@/types/models';
import { COPY_TEMPLATES } from '@/constants/config';
import { formatINR, roundCurrency } from '@/utils/formatters';

/**
 * Computes deterministic catalogue completeness score for a product based on:
 * - Core fields (SKU, name, category, image preview, nonnegative price > 0, brand)
 * - Required active attributes for the product's category
 * - Presence of confirmed or drafted copy
 */
export function computeProductCompleteness(
  product: ProductRecord,
  attributes: AttributeRecord[],
  copyDrafts?: CopyDraftRecord[]
): ProductCompletenessResult {
  const categoryRequiredAttrs = attributes.filter(
    (a) => a.categoryId === product.categoryId && a.required && a.status === 'active'
  );

  const missingCoreFields: string[] = [];
  if (!product.sku?.trim()) missingCoreFields.push('SKU');
  if (!product.name?.trim()) missingCoreFields.push('Product Name');
  if (!product.categoryId?.trim()) missingCoreFields.push('Category');
  if (!product.imageUrl?.trim()) missingCoreFields.push('Local Image Preview');
  if (!Number.isFinite(product.price) || product.price <= 0) missingCoreFields.push('Valid Price (₹)');
  if (!product.brand?.trim()) missingCoreFields.push('Brand');

  const missingRequiredAttributes: AttributeRecord[] = [];
  for (const attr of categoryRequiredAttrs) {
    const val = product.attributes[attr.key];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '');
    if (isEmpty) {
      missingRequiredAttributes.push(attr);
    }
  }

  const coreCheckCount = 6;
  const attrCheckCount = categoryRequiredAttrs.length;
  const hasCopyCheck = copyDrafts ? 1 : 0;

  const hasValidCopy = copyDrafts
    ? copyDrafts.some(
        (d) =>
          d.productId === product.id &&
          d.status !== 'archived' &&
          d.titleDraft.trim().length > 0 &&
          d.descriptionTemplate.trim().length > 0
      )
    : false;

  const totalChecks = coreCheckCount + attrCheckCount + hasCopyCheck;
  const passedCore = coreCheckCount - missingCoreFields.length;
  const passedAttrs = attrCheckCount - missingRequiredAttributes.length;
  const passedChecks = passedCore + passedAttrs + (hasCopyCheck && hasValidCopy ? 1 : 0);

  const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0;
  const allMissingLabels = [
    ...missingCoreFields,
    ...missingRequiredAttributes.map((a) => a.attributeName),
    ...(hasCopyCheck && !hasValidCopy ? ['Copy Draft'] : []),
  ];

  return {
    score,
    totalChecks,
    passedChecks,
    missingRequiredAttributes,
    missingCoreFields,
    allMissingLabels,
    isReadyForApproval: missingCoreFields.length === 0 && missingRequiredAttributes.length === 0,
  };
}

/**
 * Deterministic rule-based copy generator (NO generative AI / NO external API).
 * Returns title, description, tags, transparent rule trace, and explained match score.
 */
export function generateRuleBasedCopy(
  product: ProductRecord,
  category: CategoryRecord | undefined,
  categoryAttrs: AttributeRecord[],
  templateId: string
): {
  titleDraft: string;
  descriptionTemplate: string;
  tags: string;
  attributeValuesSnapshot: string;
  matchScore: number;
  ruleTrace: CopyRuleTrace[];
  tone: CopyTemplateDefinition['tone'];
} {
  const tpl = COPY_TEMPLATES.find((t) => t.id === templateId) ?? COPY_TEMPLATES[0];
  const filledPairs: string[] = [];
  let primaryAttr = category?.name ?? 'Catalogue Item';

  for (const attr of categoryAttrs) {
    if (attr.status === 'archived') continue;
    const raw = product.attributes[attr.key];
    if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
      const displayVal = attr.unit ? `${raw} ${attr.unit}` : String(raw);
      filledPairs.push(`${attr.attributeName}: ${displayVal}`);
      if (filledPairs.length === 1) {
        primaryAttr = displayVal;
      }
    }
  }

  // Include any ad-hoc attribute keys not in schema
  for (const [k, v] of Object.entries(product.attributes)) {
    const inSchema = categoryAttrs.some((a) => a.key === k);
    if (!inSchema && v !== undefined && v !== null && String(v).trim() !== '') {
      filledPairs.push(`${k}: ${v}`);
    }
  }

  const attrList = filledPairs.length > 0 ? filledPairs.join(', ') : 'standard retail specifications';
  const replacements: Record<string, string> = {
    '{{name}}': product.name || 'Untitled Product',
    '{{sku}}': product.sku || 'SKU-PENDING',
    '{{brand}}': product.brand || 'House Brand',
    '{{category}}': category?.name || 'General',
    '{{primaryAttr}}': primaryAttr,
    '{{attrList}}': attrList,
    '{{price}}': formatINR(product.price),
    '{{mrp}}': formatINR(product.mrp > 0 ? product.mrp : product.price),
    '{{gstRate}}': String(product.gstRate),
    '{{stockQty}}': String(product.stockQty),
  };

  let titleDraft = tpl.titlePattern;
  let descriptionTemplate = tpl.bodyPattern;
  for (const [token, val] of Object.entries(replacements)) {
    titleDraft = titleDraft.split(token).join(val);
    descriptionTemplate = descriptionTemplate.split(token).join(val);
  }

  const catTag = (category?.name ?? 'general').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const brandTag = (product.brand ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const tagsArr = Array.from(
    new Set([catTag, brandTag, ...tpl.tagKeywords].filter(Boolean))
  ).slice(0, 7);

  // Transparent deterministic match score calculation
  const ruleTrace: CopyRuleTrace[] = [
    {
      ruleName: 'Identity & SKU Token Fill',
      detail: product.name && product.sku ? 'Product name and SKU resolved.' : 'Missing name or SKU.',
      contribution: product.name && product.sku ? 25 : 10,
    },
    {
      ruleName: 'Category Context Rule',
      detail: category ? `Matched category "${category.name}".` : 'No category matched.',
      contribution: category ? 20 : 0,
    },
    {
      ruleName: 'Attribute Coverage Rule',
      detail:
        filledPairs.length > 0
          ? `Injected ${filledPairs.length} populated attribute(s) into template.`
          : 'No attributes populated; fallback phrase used.',
      contribution: Math.min(35, filledPairs.length * 10),
    },
    {
      ruleName: 'Pricing & GST Rule',
      detail: product.price > 0 ? `Formatted INR price (${formatINR(product.price)}) & GST ${product.gstRate}%.` : 'Price missing or zero.',
      contribution: product.price > 0 ? 20 : 0,
    },
  ];

  const matchScore = Math.min(
    100,
    ruleTrace.reduce((acc, r) => acc + r.contribution, 0)
  );

  return {
    titleDraft,
    descriptionTemplate,
    tags: tagsArr.join(', '),
    attributeValuesSnapshot: filledPairs.join(' · ') || 'No attributes recorded',
    matchScore,
    ruleTrace,
    tone: tpl.tone,
  };
}

export function sortCollectionProducts(
  products: ProductRecord[],
  ordering: CollectionOrdering,
  attributes: AttributeRecord[],
  copyDrafts: CopyDraftRecord[]
): ProductRecord[] {
  const list = [...products];
  switch (ordering) {
    case 'price_asc':
      return list.sort((a, b) => a.price - b.price);
    case 'price_desc':
      return list.sort((a, b) => b.price - a.price);
    case 'name_asc':
      return list.sort((a, b) => a.name.localeCompare(b.name));
    case 'completeness_desc':
      return list.sort(
        (a, b) =>
          computeProductCompleteness(b, attributes, copyDrafts).score -
          computeProductCompleteness(a, attributes, copyDrafts).score
      );
    case 'manual':
    default:
      return list;
  }
}

export interface DashboardMetrics {
  totalActiveProducts: number;
  missingFieldsCount: number;
  draftsCount: number;
  pendingApprovalCount: number;
  approvedListingsCount: number;
  avgCompleteness: number;
  openQualityIssues: number;
  totalExports: number;
  simulatedPublishedExports: number;
  catalogueStockValue: number;
  categoryBreakdown: Array<{ category: string; total: number; approved: number; avgScore: number }>;
  statusBreakdown: Array<{ status: string; label: string; count: number }>;
  weeklyActivityTrend: Array<{ label: string; products: number; approved: number; exports: number }>;
}

export function computeDashboardMetrics(params: {
  products: ProductRecord[];
  attributes: AttributeRecord[];
  copyDrafts: CopyDraftRecord[];
  collections: CollectionRecord[];
  qualityChecks: QualityRecord[];
  exports: ExportRecord[];
  categories: CategoryRecord[];
}): DashboardMetrics {
  const { products, attributes, copyDrafts, qualityChecks, exports, categories } = params;
  const activeProducts = products.filter((p) => p.status !== 'archived');

  const completenessScores = activeProducts.map((p) =>
    computeProductCompleteness(p, attributes, copyDrafts)
  );
  const missingFieldsCount = completenessScores.filter((c) => !c.isReadyForApproval).length;
  const avgCompleteness =
    completenessScores.length > 0
      ? Math.round(completenessScores.reduce((s, c) => s + c.score, 0) / completenessScores.length)
      : 0;

  const draftsCount = copyDrafts.filter(
    (d) => d.status === 'draft' || d.status === 'in_review' || d.status === 'needs_revision'
  ).length;

  const pendingApprovalCount = activeProducts.filter((p) => p.status === 'pending_approval').length;
  const approvedListingsCount = activeProducts.filter((p) => p.status === 'approved').length;

  const openQualityIssues = qualityChecks.filter(
    (q) => q.status === 'open' || q.status === 'in_review' || q.status === 'changes_requested'
  ).length;

  const activeExports = exports.filter((e) => e.status !== 'archived');
  const simulatedPublishedExports = activeExports.filter(
    (e) => e.status === 'simulated_published'
  ).length;

  const catalogueStockValue = roundCurrency(
    activeProducts.reduce((sum, p) => sum + Math.max(0, p.price) * Math.max(0, p.stockQty), 0)
  );

  const categoryBreakdown = categories.map((cat) => {
    const inCat = activeProducts.filter((p) => p.categoryId === cat.id);
    const approved = inCat.filter((p) => p.status === 'approved').length;
    const avgScore =
      inCat.length > 0
        ? Math.round(
            inCat.reduce(
              (s, p) => s + computeProductCompleteness(p, attributes, copyDrafts).score,
              0
            ) / inCat.length
          )
        : 0;
    return {
      category: cat.name,
      total: inCat.length,
      approved,
      avgScore,
    };
  });

  const statusOrder: Array<{ key: ProductRecord['status']; label: string }> = [
    { key: 'imported', label: 'Imported' },
    { key: 'incomplete', label: 'Missing Fields' },
    { key: 'enriched', label: 'Enriched' },
    { key: 'pending_approval', label: 'Pending Approval' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];

  const statusBreakdown = statusOrder.map((s) => ({
    status: s.key,
    label: s.label,
    count: activeProducts.filter((p) => p.status === s.key).length,
  }));

  // Compute real dated trend buckets across the last 6 weeks ending Dec 24, 2026
  const weeks = [
    { label: 'Nov W3', start: '2026-11-12', end: '2026-11-18' },
    { label: 'Nov W4', start: '2026-11-19', end: '2026-11-25' },
    { label: 'Dec W1', start: '2026-11-26', end: '2026-12-02' },
    { label: 'Dec W2', start: '2026-12-03', end: '2026-12-09' },
    { label: 'Dec W3', start: '2026-12-10', end: '2026-12-16' },
    { label: 'Dec W4', start: '2026-12-17', end: '2026-12-31' },
  ];

  const weeklyActivityTrend = weeks.map((w) => ({
    label: w.label,
    products: activeProducts.filter((p) => {
      const d = p.createdAt.slice(0, 10);
      return d >= w.start && d <= w.end;
    }).length,
    approved: activeProducts.filter((p) => {
      const d = (p.approvedAt ?? p.updatedAt).slice(0, 10);
      return p.status === 'approved' && d >= w.start && d <= w.end;
    }).length,
    exports: activeExports.filter((e) => {
      const d = e.generatedDate.slice(0, 10);
      return d >= w.start && d <= w.end;
    }).length,
  }));

  return {
    totalActiveProducts: activeProducts.length,
    missingFieldsCount,
    draftsCount,
    pendingApprovalCount,
    approvedListingsCount,
    avgCompleteness,
    openQualityIssues,
    totalExports: activeExports.length,
    simulatedPublishedExports,
    catalogueStockValue,
    categoryBreakdown,
    statusBreakdown,
    weeklyActivityTrend,
  };
}
