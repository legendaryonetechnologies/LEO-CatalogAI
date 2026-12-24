import type {
  CollectionStatus,
  CopyStatus,
  CopyTemplateDefinition,
  ExportStatus,
  ModuleKey,
  PermissionAction,
  ProductStatus,
  QualityStatus,
  UserRole,
} from '@/types/models';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_catalogai_store_v1';

export const PRODUCT_BRAND = {
  company: 'Legendary One',
  name: 'LEO CatalogAI',
  tagline: 'Where Innovation Meets Excellence',
  website: 'https://www.legendaryone.in',
  logoLocal: '/logo.png',
  logoRemote: 'https://www.legendaryone.in/logo.png',
  poweredBy: 'Powered by Legendary One',
};

export interface StatusMeta {
  label: string;
  colorClass: string;
  dotClass: string;
}

export const PRODUCT_STATUS_META: Record<ProductStatus, StatusMeta> = {
  imported: {
    label: 'Imported',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  incomplete: {
    label: 'Missing Fields',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  enriched: {
    label: 'Enriched',
    colorClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
    dotClass: 'bg-violet-500',
  },
  pending_approval: {
    label: 'Pending Approval',
    colorClass: 'bg-magenta-50 text-magenta-700 border-magenta-200 dark:bg-magenta-950/50 dark:text-magenta-300 dark:border-magenta-800',
    dotClass: 'bg-magenta-500',
  },
  approved: {
    label: 'Approved',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rejected',
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const ATTRIBUTE_STATUS_META: Record<'active' | 'draft' | 'archived', StatusMeta> = {
  active: {
    label: 'Active',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  draft: {
    label: 'Draft',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const COPY_STATUS_META: Record<CopyStatus, StatusMeta> = {
  draft: {
    label: 'Draft',
    colorClass: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-zinc-500',
  },
  in_review: {
    label: 'In Review',
    colorClass: 'bg-magenta-50 text-magenta-700 border-magenta-200 dark:bg-magenta-950/50 dark:text-magenta-300 dark:border-magenta-800',
    dotClass: 'bg-magenta-500',
  },
  confirmed: {
    label: 'Confirmed',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  needs_revision: {
    label: 'Needs Revision',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const COLLECTION_STATUS_META: Record<CollectionStatus, StatusMeta> = {
  draft: {
    label: 'Draft',
    colorClass: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-zinc-500',
  },
  ready: {
    label: 'Ready to Review',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  approved: {
    label: 'Approved',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  published_demo: {
    label: 'Published (Demo)',
    colorClass: 'bg-magenta-50 text-magenta-700 border-magenta-200 dark:bg-magenta-950/50 dark:text-magenta-300 dark:border-magenta-800',
    dotClass: 'bg-magenta-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const QUALITY_STATUS_META: Record<QualityStatus, StatusMeta> = {
  open: {
    label: 'Open Issue',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
  },
  in_review: {
    label: 'In Review',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  changes_requested: {
    label: 'Changes Requested',
    colorClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    dotClass: 'bg-orange-500',
  },
  approved: {
    label: 'Approved',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rejected',
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  resolved: {
    label: 'Resolved',
    colorClass: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    dotClass: 'bg-teal-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const EXPORT_STATUS_META: Record<ExportStatus, StatusMeta> = {
  queued: {
    label: 'Queued',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-sky-500',
  },
  generated: {
    label: 'Export Generated',
    colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  simulated_published: {
    label: 'Simulated Publish',
    colorClass: 'bg-magenta-50 text-magenta-700 border-magenta-200 dark:bg-magenta-950/50 dark:text-magenta-300 dark:border-magenta-800',
    dotClass: 'bg-magenta-500',
  },
  failed_demo: {
    label: 'Demo Failed',
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-400 dark:border-zinc-700',
    dotClass: 'bg-zinc-400',
  },
};

export const ROLE_META: Record<UserRole, { label: string; description: string }> = {
  admin: {
    label: 'Admin (Demo)',
    description: 'Full simulated access across catalogue modules, approvals, exports, and settings.',
  },
  merchant: {
    label: 'Merchant',
    description: 'Imports SKUs, sets pricing, views collections, and initiates export previews.',
  },
  catalogue_manager: {
    label: 'Catalogue Manager',
    description: 'Owns attribute schemas, copy studio workflows, collections, and exports.',
  },
  designer: {
    label: 'Designer',
    description: 'Manages local product imagery, editorial copy, and lookbook collection layouts.',
  },
  approval_reviewer: {
    label: 'Approval Reviewer',
    description: 'Audits completeness, approves or requests revisions on listings and copy.',
  },
};

export const PERMISSIONS_MATRIX: Record<UserRole, Record<ModuleKey, PermissionAction[]>> = {
  admin: {
    dashboard: ['view'],
    products: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    attributes: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    copy_studio: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    collections: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    quality: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    exports: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'export'],
  },
  merchant: {
    dashboard: ['view'],
    products: ['view', 'create', 'edit', 'export'],
    attributes: ['view'],
    copy_studio: ['view', 'create'],
    collections: ['view', 'create', 'edit', 'export'],
    quality: ['view'],
    exports: ['view', 'create', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
  catalogue_manager: {
    dashboard: ['view'],
    products: ['view', 'create', 'edit', 'archive', 'export'],
    attributes: ['view', 'create', 'edit', 'archive', 'export'],
    copy_studio: ['view', 'create', 'edit', 'archive', 'export'],
    collections: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    quality: ['view', 'create', 'edit'],
    exports: ['view', 'create', 'export'],
    reports: ['view', 'export'],
    settings: ['view', 'edit'],
  },
  designer: {
    dashboard: ['view'],
    products: ['view', 'edit'],
    attributes: ['view'],
    copy_studio: ['view', 'create', 'edit'],
    collections: ['view', 'create', 'edit', 'export'],
    quality: ['view', 'edit'],
    exports: ['view', 'create', 'export'],
    reports: ['view'],
    settings: ['view'],
  },
  approval_reviewer: {
    dashboard: ['view'],
    products: ['view', 'approve', 'export'],
    attributes: ['view', 'approve'],
    copy_studio: ['view', 'edit', 'approve'],
    collections: ['view', 'approve', 'export'],
    quality: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    exports: ['view', 'approve', 'export'],
    reports: ['view', 'export'],
    settings: ['view'],
  },
};

export const COPY_TEMPLATES: CopyTemplateDefinition[] = [
  {
    id: 'tpl-editorial',
    name: 'Editorial Showcase',
    tone: 'editorial',
    titlePattern: '{{name}} — {{primaryAttr}} | {{brand}}',
    bodyPattern:
      'Discover the {{name}} from {{brand}}, curated for our {{category}} catalogue. Crafted with {{attrList}}, it brings dependable everyday craft and standout finish at {{price}}. Designed for discerning buyers looking for verified specifications before ordering.',
    tagKeywords: ['curated', 'editorial', 'verified-specs', 'india-retail'],
    description: 'Warm, magazine-style description ideal for lookbooks and hero product pages.',
  },
  {
    id: 'tpl-concise',
    name: 'Concise Commerce Card',
    tone: 'concise',
    titlePattern: '{{brand}} {{name}} ({{sku}})',
    bodyPattern:
      '{{name}} in {{category}}. Key specs: {{attrList}}. Listed at {{price}} (MRP {{mrp}}, GST {{gstRate}}%). Ready for catalogue inclusion once reviewed.',
    tagKeywords: ['quick-shop', 'sku-ready', 'compact'],
    description: 'Short, scannable specification summary for dense price sheets and listings.',
  },
  {
    id: 'tpl-festive',
    name: 'Festive & Gifting Edition',
    tone: 'festive',
    titlePattern: 'Festive Pick: {{name}} by {{brand}}',
    bodyPattern:
      'Celebrate the season with the {{name}} ({{category}}). Highlighting {{attrList}}, this piece is thoughtfully positioned at {{price}} for festive gifting, family occasions, and seasonal retail displays across Tamil Nadu.',
    tagKeywords: ['festive', 'gifting', 'seasonal-edit', 'tamil-nadu'],
    description: 'Seasonal merchandising copy suited for Pongal, Deepavali, and wedding collections.',
  },
  {
    id: 'tpl-technical',
    name: 'Technical Spec Sheet',
    tone: 'technical',
    titlePattern: '{{name}} — {{category}} Spec ({{sku}})',
    bodyPattern:
      'Specification summary for {{name}} (SKU: {{sku}}). Category: {{category}}. Brand: {{brand}}. Attributes: {{attrList}}. Unit Price: {{price}} (excl./incl. per configured GST {{gstRate}}%). Current stock indicator: {{stockQty}} units.',
    tagKeywords: ['spec-sheet', 'structured-data', 'attributes'],
    description: 'Clear, attribute-first copy focused on precision and completeness checks.',
  },
  {
    id: 'tpl-wholesale',
    name: 'Wholesale / B2B Line Sheet',
    tone: 'wholesale',
    titlePattern: 'Wholesale: {{brand}} {{name}} — {{primaryAttr}}',
    bodyPattern:
      'B2B catalogue entry for {{name}} (SKU: {{sku}}). Category: {{category}}. Verified details: {{attrList}}. Indicative unit rate: {{price}} (MRP {{mrp}}). Available demo inventory: {{stockQty}} units for trade line-sheet previews.',
    tagKeywords: ['wholesale', 'b2b', 'line-sheet', 'trade'],
    description: 'Trade-ready phrasing designed for distributor PDFs and bulk buyer decks.',
  },
];

export const PERMITTED_PRODUCT_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  imported: ['incomplete', 'enriched', 'pending_approval', 'archived'],
  incomplete: ['enriched', 'imported', 'archived'],
  enriched: ['pending_approval', 'incomplete', 'archived'],
  pending_approval: ['approved', 'rejected', 'enriched', 'archived'],
  approved: ['pending_approval', 'archived'],
  rejected: ['enriched', 'incomplete', 'pending_approval', 'archived'],
  archived: ['imported', 'enriched', 'incomplete'],
};
