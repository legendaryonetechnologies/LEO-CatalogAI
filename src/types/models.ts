export type UserRole = 'admin' | 'merchant' | 'catalogue_manager' | 'designer' | 'approval_reviewer';

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'archive' | 'export';

export type ModuleKey =
  | 'dashboard'
  | 'products'
  | 'attributes'
  | 'copy_studio'
  | 'collections'
  | 'quality'
  | 'exports'
  | 'reports'
  | 'settings';

export type ProductStatus =
  | 'imported'
  | 'incomplete'
  | 'enriched'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'archived';

export type AttributeType = 'text' | 'number' | 'currency' | 'select' | 'boolean';
export type AttributeStatus = 'active' | 'draft' | 'archived';

export type CopyTone = 'editorial' | 'concise' | 'festive' | 'technical' | 'wholesale';
export type CopyStatus = 'draft' | 'in_review' | 'confirmed' | 'needs_revision' | 'archived';

export type CollectionTemplate = 'lookbook_grid' | 'editorial_spread' | 'price_sheet' | 'compact_list';
export type CollectionOrdering = 'manual' | 'price_asc' | 'price_desc' | 'name_asc' | 'completeness_desc';
export type CollectionStatus = 'draft' | 'ready' | 'approved' | 'published_demo' | 'archived';

export type QualitySeverity = 'blocker' | 'warning' | 'info';
export type QualityStatus =
  | 'open'
  | 'in_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'resolved'
  | 'archived';

export type ExportFormat = 'pdf' | 'csv' | 'xlsx' | 'print' | 'publish_demo';
export type ExportStatus = 'queued' | 'generated' | 'simulated_published' | 'failed_demo' | 'archived';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  isDefault?: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  designation: string;
  branchId: string;
  avatarInitials: string;
  active: boolean;
}

export interface CategoryRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultGstRate: number;
  hsnPrefix: string;
}

export interface ProductRecord {
  id: string;
  refId: string;
  sku: string;
  name: string;
  categoryId: string;
  imageUrl: string;
  imageFileName: string;
  imageNote: string;
  attributes: Record<string, string | number | boolean>;
  price: number;
  mrp: number;
  gstRate: number;
  stockQty: number;
  brand: string;
  branchId: string;
  shortDesc: string;
  status: ProductStatus;
  importedVia?: 'manual' | 'csv' | 'seed' | 'duplicate';
  approvedPriceSnapshot?: number;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface AttributeRecord {
  id: string;
  refId: string;
  categoryId: string;
  attributeName: string;
  key: string;
  type: AttributeType;
  allowedValues: string; // comma-separated options or numeric range note
  minNumeric?: number;
  maxNumeric?: number;
  required: boolean;
  unit: string;
  status: AttributeStatus;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface CopyRuleTrace {
  ruleName: string;
  detail: string;
  contribution: number;
}

export interface CopyDraftRecord {
  id: string;
  refId: string;
  productId: string;
  templateId: string;
  tone: CopyTone;
  attributeValuesSnapshot: string;
  titleDraft: string;
  descriptionTemplate: string;
  tags: string; // comma-separated
  reviewerId: string;
  matchScore: number; // deterministic rule coverage 0-100
  ruleTrace: CopyRuleTrace[];
  revision: number;
  status: CopyStatus;
  userConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionRecord {
  id: string;
  refId: string;
  name: string;
  audience: string;
  selectedProductIds: string[];
  ordering: CollectionOrdering;
  coverText: string;
  subtitle: string;
  template: CollectionTemplate;
  seasonTag: string;
  accentTheme: 'magenta' | 'charcoal' | 'plum' | 'slate';
  status: CollectionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface QualityRevisionEntry {
  id: string;
  revision: number;
  actorName: string;
  action: string;
  comment: string;
  timestamp: string;
}

export interface QualityRecord {
  id: string;
  refId: string;
  productId: string;
  missingField: string;
  issue: string;
  severity: QualitySeverity;
  reviewerId: string;
  revision: number;
  notes: string;
  status: QualityStatus;
  history: QualityRevisionEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ExportRecord {
  id: string;
  refId: string;
  collectionId: string;
  format: ExportFormat;
  generatedDate: string;
  exportLocationNote: string;
  simulatedChannel: string;
  itemCount: number;
  scopeSummary: string;
  estimatedTotalValue: number;
  status: ExportStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  entityType: 'product' | 'attribute' | 'copy_draft' | 'collection' | 'quality' | 'export' | 'settings' | 'system';
  entityId: string;
  entityRef: string;
  action: string;
  description: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success' | 'error';
  linkTo: string;
  read: boolean;
  timestamp: string;
}

export interface ReferenceFormats {
  productPrefix: string;
  attributePrefix: string;
  copyPrefix: string;
  collectionPrefix: string;
  qualityPrefix: string;
  exportPrefix: string;
}

export interface AppSettings {
  businessName: string;
  tagline: string;
  legalNote: string;
  gstinDemo: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  currency: 'INR';
  dateFormat: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  defaultGstRate: number;
  theme: 'light' | 'dark';
  languageLabel: 'English (India)';
  operatingHours: string;
  holidayNote: string;
  enableLowCompletenessAlerts: boolean;
  enableApprovalReminders: boolean;
  defaultExportLocationNote: string;
  referenceFormats: ReferenceFormats;
}

export interface CopyTemplateDefinition {
  id: string;
  name: string;
  tone: CopyTone;
  titlePattern: string;
  bodyPattern: string;
  tagKeywords: string[];
  description: string;
}

export interface CatalogStoreState {
  schemaVersion: number;
  activeRole: UserRole;
  activeUserId: string;
  activeBranchFilter: string; // 'all' or branchId
  categories: CategoryRecord[];
  branches: Branch[];
  teamMembers: TeamMember[];
  products: ProductRecord[];
  attributes: AttributeRecord[];
  copyDrafts: CopyDraftRecord[];
  collections: CollectionRecord[];
  qualityChecks: QualityRecord[];
  exports: ExportRecord[];
  activities: ActivityEntry[];
  notifications: AppNotification[];
  settings: AppSettings;
  lastBackupAt?: string;
}

export interface ProductCompletenessResult {
  score: number;
  totalChecks: number;
  passedChecks: number;
  missingRequiredAttributes: AttributeRecord[];
  missingCoreFields: string[];
  allMissingLabels: string[];
  isReadyForApproval: boolean;
}
