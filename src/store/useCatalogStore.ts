import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  ActivityEntry,
  AppSettings,
  AttributeRecord,
  CatalogStoreState,
  CollectionRecord,
  CopyDraftRecord,
  ExportRecord,
  ProductRecord,
  ProductStatus,
  QualityRecord,
  QualityStatus,
  UserRole,
} from '@/types/models';
import { SCHEMA_VERSION, STORAGE_KEY } from '@/constants/config';
import { createInitialSeedState } from '@/data/seed';
import { generateId, generateRefId, slugifyKey } from '@/utils/formatters';
import { computeProductCompleteness, generateRuleBasedCopy } from '@/utils/calculations';

interface CatalogStoreActions {
  // Session / Role / Branch
  setActiveRole: (role: UserRole) => void;
  setActiveBranchFilter: (branchId: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;

  // Products
  addProduct: (input: Omit<ProductRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'createdBy'>) => ProductRecord;
  bulkImportProducts: (items: Array<Omit<ProductRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'createdBy'>>) => { imported: number; skippedDuplicates: number };
  updateProduct: (id: string, patch: Partial<ProductRecord>) => void;
  duplicateProduct: (id: string) => ProductRecord | null;
  archiveProduct: (id: string) => void;
  restoreProduct: (id: string) => void;
  bulkArchiveProducts: (ids: string[]) => void;
  transitionProductStatus: (id: string, nextStatus: ProductStatus, note?: string) => { ok: boolean; reason?: string };

  // Attributes
  addAttribute: (input: Omit<AttributeRecord, 'id' | 'refId' | 'key' | 'createdAt' | 'updatedAt'>) => AttributeRecord;
  updateAttribute: (id: string, patch: Partial<AttributeRecord>) => void;
  archiveAttribute: (id: string) => void;
  restoreAttribute: (id: string) => void;

  // Copy Studio
  generateCopyDraftForProduct: (productId: string, templateId: string, reviewerId?: string) => CopyDraftRecord | null;
  addCopyDraft: (input: Omit<CopyDraftRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt'>) => CopyDraftRecord;
  updateCopyDraft: (id: string, patch: Partial<CopyDraftRecord>) => void;
  confirmCopyDraft: (id: string) => void;
  archiveCopyDraft: (id: string) => void;
  restoreCopyDraft: (id: string) => void;

  // Collections
  addCollection: (input: Omit<CollectionRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt'>) => CollectionRecord;
  updateCollection: (id: string, patch: Partial<CollectionRecord>) => void;
  duplicateCollection: (id: string) => CollectionRecord | null;
  archiveCollection: (id: string) => void;
  restoreCollection: (id: string) => void;

  // Quality & Approval
  addQualityCheck: (input: Omit<QualityRecord, 'id' | 'refId' | 'history' | 'createdAt' | 'updatedAt'>) => QualityRecord;
  updateQualityStatus: (id: string, nextStatus: QualityStatus, comment: string) => void;
  archiveQualityCheck: (id: string) => void;
  restoreQualityCheck: (id: string) => void;

  // Exports & Publish Demo
  recordExportJob: (input: Omit<ExportRecord, 'id' | 'refId' | 'createdAt' | 'updatedAt' | 'createdBy'>) => ExportRecord;
  archiveExportJob: (id: string) => void;
  restoreExportJob: (id: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Settings & Data Management
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateLastBackupAt: () => void;
  restoreFromBackup: (data: unknown) => { ok: boolean; message: string };
  resetDemoData: () => void;
}

export type CatalogStore = CatalogStoreState & CatalogStoreActions;

function getActor(state: CatalogStoreState) {
  const user = state.teamMembers.find((m) => m.role === state.activeRole) ?? state.teamMembers[0];
  return {
    name: user?.name ?? 'Demo User',
    role: state.activeRole,
  };
}

function appendActivity(
  state: CatalogStoreState,
  entry: Omit<ActivityEntry, 'id' | 'actorName' | 'actorRole' | 'timestamp'>
): ActivityEntry[] {
  const actor = getActor(state);
  const newEntry: ActivityEntry = {
    id: generateId('act'),
    ...entry,
    actorName: actor.name,
    actorRole: actor.role,
    timestamp: new Date().toISOString(),
  };
  return [newEntry, ...state.activities].slice(0, 200);
}

export const useCatalogStore = create<CatalogStore>()(
  persist(
    (set, get) => ({
      ...createInitialSeedState(),

      setActiveRole: (role) =>
        set((state) => {
          const member = state.teamMembers.find((m) => m.role === role);
          return {
            activeRole: role,
            activeUserId: member?.id ?? state.activeUserId,
          };
        }),

      setActiveBranchFilter: (branchId) => set({ activeBranchFilter: branchId }),

      setTheme: (theme) =>
        set((state) => ({
          settings: { ...state.settings, theme },
        })),

      addProduct: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const actor = getActor(state);
        const refId = generateRefId(
          state.settings.referenceFormats.productPrefix,
          state.products.map((p) => p.refId)
        );
        const record: ProductRecord = {
          ...input,
          id: generateId('prd'),
          refId,
          createdAt: now,
          updatedAt: now,
          createdBy: actor.name,
        };
        const completeness = computeProductCompleteness(record, state.attributes);
        if (!completeness.isReadyForApproval && record.status === 'imported') {
          record.status = 'incomplete';
        }
        set({
          products: [record, ...state.products],
          activities: appendActivity(state, {
            entityType: 'product',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Product Created',
            description: `Added "${record.name}" (SKU: ${record.sku}) — completeness ${completeness.score}%.`,
          }),
        });
        return record;
      },

      bulkImportProducts: (items) => {
        const state = get();
        const existingSkus = new Set(state.products.map((p) => p.sku.toLowerCase()));
        const existingRefs = state.products.map((p) => p.refId);
        const actor = getActor(state);
        const now = new Date().toISOString();
        const created: ProductRecord[] = [];
        let skippedDuplicates = 0;

        for (const item of items) {
          const skuKey = item.sku.trim().toLowerCase();
          if (!skuKey || existingSkus.has(skuKey)) {
            skippedDuplicates++;
            continue;
          }
          existingSkus.add(skuKey);
          const refId = generateRefId(state.settings.referenceFormats.productPrefix, existingRefs);
          existingRefs.push(refId);
          const prod: ProductRecord = {
            ...item,
            id: generateId('prd'),
            refId,
            importedVia: 'csv',
            createdAt: now,
            updatedAt: now,
            createdBy: actor.name,
          };
          const comp = computeProductCompleteness(prod, state.attributes);
          prod.status = comp.isReadyForApproval ? 'imported' : 'incomplete';
          created.push(prod);
        }

        if (created.length > 0) {
          set({
            products: [...created, ...state.products],
            activities: appendActivity(state, {
              entityType: 'product',
              entityId: created[0].id,
              entityRef: `${created.length} SKUs`,
              action: 'CSV Import Completed',
              description: `Imported ${created.length} product(s) locally (${skippedDuplicates} duplicate(s) skipped).`,
            }),
          });
        }
        return { imported: created.length, skippedDuplicates };
      },

      updateProduct: (id, patch) =>
        set((state) => {
          const target = state.products.find((p) => p.id === id);
          if (!target) return state;
          const updated: ProductRecord = {
            ...target,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          return {
            products: state.products.map((p) => (p.id === id ? updated : p)),
            activities: appendActivity(state, {
              entityType: 'product',
              entityId: updated.id,
              entityRef: updated.refId,
              action: 'Product Updated',
              description: `Updated details for "${updated.name}" (${updated.sku}).`,
            }),
          };
        }),

      duplicateProduct: (id) => {
        const state = get();
        const orig = state.products.find((p) => p.id === id);
        if (!orig) return null;
        const now = new Date().toISOString();
        const actor = getActor(state);
        const refId = generateRefId(
          state.settings.referenceFormats.productPrefix,
          state.products.map((p) => p.refId)
        );
        let suffix = 1;
        let newSku = `${orig.sku}-COPY`;
        while (state.products.some((p) => p.sku.toLowerCase() === newSku.toLowerCase())) {
          suffix++;
          newSku = `${orig.sku}-COPY${suffix}`;
        }
        const clone: ProductRecord = {
          ...orig,
          id: generateId('prd'),
          refId,
          sku: newSku,
          name: `${orig.name} (Copy)`,
          attributes: { ...orig.attributes },
          status: 'imported',
          importedVia: 'duplicate',
          approvedPriceSnapshot: undefined,
          approvedAt: undefined,
          createdAt: now,
          updatedAt: now,
          createdBy: actor.name,
        };
        set({
          products: [clone, ...state.products],
          activities: appendActivity(state, {
            entityType: 'product',
            entityId: clone.id,
            entityRef: clone.refId,
            action: 'Product Duplicated',
            description: `Duplicated from ${orig.refId} as ${clone.sku}.`,
          }),
        });
        return clone;
      },

      archiveProduct: (id) =>
        set((state) => {
          const target = state.products.find((p) => p.id === id);
          if (!target) return state;
          return {
            products: state.products.map((p) =>
              p.id === id ? { ...p, status: 'archived', updatedAt: new Date().toISOString() } : p
            ),
            activities: appendActivity(state, {
              entityType: 'product',
              entityId: target.id,
              entityRef: target.refId,
              action: 'Product Archived',
              description: `Archived "${target.name}" (${target.sku}). Historical records preserved.`,
            }),
          };
        }),

      restoreProduct: (id) =>
        set((state) => {
          const target = state.products.find((p) => p.id === id);
          if (!target) return state;
          const comp = computeProductCompleteness(target, state.attributes);
          const restoredStatus: ProductStatus = comp.isReadyForApproval ? 'enriched' : 'incomplete';
          return {
            products: state.products.map((p) =>
              p.id === id ? { ...p, status: restoredStatus, updatedAt: new Date().toISOString() } : p
            ),
            activities: appendActivity(state, {
              entityType: 'product',
              entityId: target.id,
              entityRef: target.refId,
              action: 'Product Restored',
              description: `Restored "${target.name}" to status "${restoredStatus}".`,
            }),
          };
        }),

      bulkArchiveProducts: (ids) =>
        set((state) => {
          const now = new Date().toISOString();
          const idSet = new Set(ids);
          return {
            products: state.products.map((p) =>
              idSet.has(p.id) ? { ...p, status: 'archived', updatedAt: now } : p
            ),
            activities: appendActivity(state, {
              entityType: 'product',
              entityId: ids[0] ?? 'bulk',
              entityRef: `${ids.length} SKUs`,
              action: 'Bulk Archive',
              description: `Archived ${ids.length} selected product(s).`,
            }),
          };
        }),

      transitionProductStatus: (id, nextStatus, note) => {
        const state = get();
        const target = state.products.find((p) => p.id === id);
        if (!target) return { ok: false, reason: 'Product not found.' };

        const comp = computeProductCompleteness(target, state.attributes);
        if ((nextStatus === 'pending_approval' || nextStatus === 'approved') && !comp.isReadyForApproval) {
          return {
            ok: false,
            reason: `Cannot move to ${nextStatus.replace('_', ' ')}: missing ${comp.allMissingLabels.join(', ')}.`,
          };
        }

        const now = new Date().toISOString();
        const actor = getActor(state);
        const updatedProduct: ProductRecord = {
          ...target,
          status: nextStatus,
          approvedPriceSnapshot: nextStatus === 'approved' ? target.price : target.approvedPriceSnapshot,
          approvedAt: nextStatus === 'approved' ? now : target.approvedAt,
          updatedAt: now,
        };

        // Cross-module side effect: when submitted for approval, create a Quality queue entry if none open
        let nextQualityChecks = state.qualityChecks;
        if (nextStatus === 'pending_approval') {
          const hasOpen = state.qualityChecks.some(
            (q) => q.productId === id && (q.status === 'open' || q.status === 'in_review')
          );
          if (!hasOpen) {
            const qRef = generateRefId(
              state.settings.referenceFormats.qualityPrefix,
              state.qualityChecks.map((q) => q.refId)
            );
            const reviewer = state.teamMembers.find((m) => m.role === 'approval_reviewer') ?? state.teamMembers[0];
            nextQualityChecks = [
              {
                id: generateId('qar'),
                refId: qRef,
                productId: id,
                missingField: 'None (Ready)',
                issue: note || `Submitted for approval review: ${target.name}`,
                severity: 'info',
                reviewerId: reviewer.id,
                revision: 1,
                notes: 'Auto-queued upon status transition.',
                status: 'in_review',
                history: [
                  {
                    id: generateId('hist'),
                    revision: 1,
                    actorName: actor.name,
                    action: 'Submitted for Approval',
                    comment: note || 'All required core fields and attributes passed.',
                    timestamp: now,
                  },
                ],
                createdAt: now,
                updatedAt: now,
              },
              ...state.qualityChecks,
            ];
          }
        }

        set({
          products: state.products.map((p) => (p.id === id ? updatedProduct : p)),
          qualityChecks: nextQualityChecks,
          activities: appendActivity(state, {
            entityType: 'product',
            entityId: target.id,
            entityRef: target.refId,
            action: `Status → ${nextStatus.replace('_', ' ')}`,
            description: note || `Moved "${target.name}" to ${nextStatus.replace('_', ' ')}.`,
          }),
        });
        return { ok: true };
      },

      addAttribute: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const refId = generateRefId(
          state.settings.referenceFormats.attributePrefix,
          state.attributes.map((a) => a.refId)
        );
        const record: AttributeRecord = {
          ...input,
          id: generateId('atr'),
          refId,
          key: slugifyKey(input.attributeName),
          createdAt: now,
          updatedAt: now,
        };
        set({
          attributes: [record, ...state.attributes],
          activities: appendActivity(state, {
            entityType: 'attribute',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Attribute Created',
            description: `Added "${record.attributeName}" (${record.type}${record.required ? ', required' : ''}).`,
          }),
        });
        return record;
      },

      updateAttribute: (id, patch) =>
        set((state) => {
          const target = state.attributes.find((a) => a.id === id);
          if (!target) return state;
          const updated: AttributeRecord = {
            ...target,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          return {
            attributes: state.attributes.map((a) => (a.id === id ? updated : a)),
            activities: appendActivity(state, {
              entityType: 'attribute',
              entityId: updated.id,
              entityRef: updated.refId,
              action: 'Attribute Updated',
              description: `Updated schema attribute "${updated.attributeName}".`,
            }),
          };
        }),

      archiveAttribute: (id) =>
        set((state) => {
          const target = state.attributes.find((a) => a.id === id);
          if (!target) return state;
          return {
            attributes: state.attributes.map((a) =>
              a.id === id ? { ...a, status: 'archived', updatedAt: new Date().toISOString() } : a
            ),
            activities: appendActivity(state, {
              entityType: 'attribute',
              entityId: target.id,
              entityRef: target.refId,
              action: 'Attribute Archived',
              description: `Archived attribute "${target.attributeName}".`,
            }),
          };
        }),

      restoreAttribute: (id) =>
        set((state) => {
          const target = state.attributes.find((a) => a.id === id);
          if (!target) return state;
          return {
            attributes: state.attributes.map((a) =>
              a.id === id ? { ...a, status: 'active', updatedAt: new Date().toISOString() } : a
            ),
            activities: appendActivity(state, {
              entityType: 'attribute',
              entityId: target.id,
              entityRef: target.refId,
              action: 'Attribute Restored',
              description: `Restored attribute "${target.attributeName}" to active.`,
            }),
          };
        }),

      generateCopyDraftForProduct: (productId, templateId, reviewerId) => {
        const state = get();
        const product = state.products.find((p) => p.id === productId);
        if (!product) return null;
        const cat = state.categories.find((c) => c.id === product.categoryId);
        const catAttrs = state.attributes.filter((a) => a.categoryId === product.categoryId);
        const generated = generateRuleBasedCopy(product, cat, catAttrs, templateId);
        const now = new Date().toISOString();
        const refId = generateRefId(
          state.settings.referenceFormats.copyPrefix,
          state.copyDrafts.map((d) => d.refId)
        );
        const defaultReviewer =
          reviewerId ||
          state.teamMembers.find((m) => m.role === 'approval_reviewer')?.id ||
          state.teamMembers[0].id;

        const record: CopyDraftRecord = {
          id: generateId('cpy'),
          refId,
          productId,
          templateId,
          tone: generated.tone,
          attributeValuesSnapshot: generated.attributeValuesSnapshot,
          titleDraft: generated.titleDraft,
          descriptionTemplate: generated.descriptionTemplate,
          tags: generated.tags,
          reviewerId: defaultReviewer,
          matchScore: generated.matchScore,
          ruleTrace: generated.ruleTrace,
          revision: 1,
          status: 'draft',
          userConfirmed: false,
          createdAt: now,
          updatedAt: now,
        };

        set({
          copyDrafts: [record, ...state.copyDrafts],
          activities: appendActivity(state, {
            entityType: 'copy_draft',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Templated Copy Generated',
            description: `Generated rule-based copy draft for "${product.name}" (rule match ${record.matchScore}%).`,
          }),
        });
        return record;
      },

      addCopyDraft: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const refId = generateRefId(
          state.settings.referenceFormats.copyPrefix,
          state.copyDrafts.map((d) => d.refId)
        );
        const record: CopyDraftRecord = {
          ...input,
          id: generateId('cpy'),
          refId,
          createdAt: now,
          updatedAt: now,
        };
        set({
          copyDrafts: [record, ...state.copyDrafts],
          activities: appendActivity(state, {
            entityType: 'copy_draft',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Copy Draft Created',
            description: `Saved copy draft "${record.titleDraft.slice(0, 48)}".`,
          }),
        });
        return record;
      },

      updateCopyDraft: (id, patch) =>
        set((state) => {
          const target = state.copyDrafts.find((d) => d.id === id);
          if (!target) return state;
          const updated: CopyDraftRecord = {
            ...target,
            ...patch,
            revision: target.revision + 1,
            updatedAt: new Date().toISOString(),
          };
          return {
            copyDrafts: state.copyDrafts.map((d) => (d.id === id ? updated : d)),
            activities: appendActivity(state, {
              entityType: 'copy_draft',
              entityId: updated.id,
              entityRef: updated.refId,
              action: 'Copy Draft Updated',
              description: `Updated copy draft (Rev ${updated.revision}).`,
            }),
          };
        }),

      confirmCopyDraft: (id) =>
        set((state) => {
          const target = state.copyDrafts.find((d) => d.id === id);
          if (!target) return state;
          const now = new Date().toISOString();
          const nextProducts = state.products.map((p) => {
            if (p.id !== target.productId) return p;
            if (p.status === 'imported' || p.status === 'incomplete') {
              const comp = computeProductCompleteness(p, state.attributes);
              return {
                ...p,
                status: comp.isReadyForApproval ? ('enriched' as ProductStatus) : p.status,
                shortDesc: target.descriptionTemplate.slice(0, 120),
                updatedAt: now,
              };
            }
            return p;
          });
          return {
            copyDrafts: state.copyDrafts.map((d) =>
              d.id === id
                ? { ...d, status: 'confirmed', userConfirmed: true, updatedAt: now }
                : d
            ),
            products: nextProducts,
            activities: appendActivity(state, {
              entityType: 'copy_draft',
              entityId: target.id,
              entityRef: target.refId,
              action: 'Copy Confirmed',
              description: `Human reviewer confirmed copy draft ${target.refId}.`,
            }),
          };
        }),

      archiveCopyDraft: (id) =>
        set((state) => ({
          copyDrafts: state.copyDrafts.map((d) =>
            d.id === id ? { ...d, status: 'archived', updatedAt: new Date().toISOString() } : d
          ),
        })),

      restoreCopyDraft: (id) =>
        set((state) => ({
          copyDrafts: state.copyDrafts.map((d) =>
            d.id === id ? { ...d, status: 'draft', updatedAt: new Date().toISOString() } : d
          ),
        })),

      addCollection: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const refId = generateRefId(
          state.settings.referenceFormats.collectionPrefix,
          state.collections.map((c) => c.refId)
        );
        const record: CollectionRecord = {
          ...input,
          id: generateId('col'),
          refId,
          createdAt: now,
          updatedAt: now,
        };
        set({
          collections: [record, ...state.collections],
          activities: appendActivity(state, {
            entityType: 'collection',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Collection Created',
            description: `Created "${record.name}" with ${record.selectedProductIds.length} SKU(s).`,
          }),
        });
        return record;
      },

      updateCollection: (id, patch) =>
        set((state) => {
          const target = state.collections.find((c) => c.id === id);
          if (!target) return state;
          const updated: CollectionRecord = {
            ...target,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          return {
            collections: state.collections.map((c) => (c.id === id ? updated : c)),
            activities: appendActivity(state, {
              entityType: 'collection',
              entityId: updated.id,
              entityRef: updated.refId,
              action: 'Collection Updated',
              description: `Updated collection "${updated.name}".`,
            }),
          };
        }),

      duplicateCollection: (id) => {
        const state = get();
        const orig = state.collections.find((c) => c.id === id);
        if (!orig) return null;
        const now = new Date().toISOString();
        const refId = generateRefId(
          state.settings.referenceFormats.collectionPrefix,
          state.collections.map((c) => c.refId)
        );
        const clone: CollectionRecord = {
          ...orig,
          id: generateId('col'),
          refId,
          name: `${orig.name} (Copy)`,
          selectedProductIds: [...orig.selectedProductIds],
          status: 'draft',
          createdAt: now,
          updatedAt: now,
        };
        set({
          collections: [clone, ...state.collections],
          activities: appendActivity(state, {
            entityType: 'collection',
            entityId: clone.id,
            entityRef: clone.refId,
            action: 'Collection Duplicated',
            description: `Duplicated from ${orig.refId}.`,
          }),
        });
        return clone;
      },

      archiveCollection: (id) =>
        set((state) => ({
          collections: state.collections.map((c) =>
            c.id === id ? { ...c, status: 'archived', updatedAt: new Date().toISOString() } : c
          ),
        })),

      restoreCollection: (id) =>
        set((state) => ({
          collections: state.collections.map((c) =>
            c.id === id ? { ...c, status: 'draft', updatedAt: new Date().toISOString() } : c
          ),
        })),

      addQualityCheck: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const actor = getActor(state);
        const refId = generateRefId(
          state.settings.referenceFormats.qualityPrefix,
          state.qualityChecks.map((q) => q.refId)
        );
        const record: QualityRecord = {
          ...input,
          id: generateId('qar'),
          refId,
          history: [
            {
              id: generateId('hist'),
              revision: input.revision || 1,
              actorName: actor.name,
              action: 'Created',
              comment: input.notes || input.issue,
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        set({
          qualityChecks: [record, ...state.qualityChecks],
          activities: appendActivity(state, {
            entityType: 'quality',
            entityId: record.id,
            entityRef: record.refId,
            action: 'Quality Issue Logged',
            description: `${record.severity.toUpperCase()}: ${record.issue}`,
          }),
        });
        return record;
      },

      updateQualityStatus: (id, nextStatus, comment) =>
        set((state) => {
          const target = state.qualityChecks.find((q) => q.id === id);
          if (!target) return state;
          const now = new Date().toISOString();
          const actor = getActor(state);
          const nextRevision = target.revision + 1;
          const updated: QualityRecord = {
            ...target,
            status: nextStatus,
            revision: nextRevision,
            notes: comment || target.notes,
            history: [
              ...target.history,
              {
                id: generateId('hist'),
                revision: nextRevision,
                actorName: actor.name,
                action: `Status → ${nextStatus.replace('_', ' ')}`,
                comment: comment || 'Status updated via Quality & Approval queue.',
                timestamp: now,
              },
            ],
            updatedAt: now,
          };

          // Sync product status when approved / rejected / changes requested
          const nextProducts = state.products.map((p) => {
            if (p.id !== target.productId) return p;
            if (nextStatus === 'approved') {
              return {
                ...p,
                status: 'approved' as ProductStatus,
                approvedPriceSnapshot: p.price,
                approvedAt: now,
                updatedAt: now,
              };
            }
            if (nextStatus === 'rejected') {
              return { ...p, status: 'rejected' as ProductStatus, updatedAt: now };
            }
            if (nextStatus === 'changes_requested') {
              return { ...p, status: 'incomplete' as ProductStatus, updatedAt: now };
            }
            return p;
          });

          return {
            qualityChecks: state.qualityChecks.map((q) => (q.id === id ? updated : q)),
            products: nextProducts,
            activities: appendActivity(state, {
              entityType: 'quality',
              entityId: target.id,
              entityRef: target.refId,
              action: `Approval → ${nextStatus.replace('_', ' ')}`,
              description: comment || `Updated ${target.refId} to ${nextStatus.replace('_', ' ')}.`,
            }),
          };
        }),

      archiveQualityCheck: (id) =>
        set((state) => ({
          qualityChecks: state.qualityChecks.map((q) =>
            q.id === id ? { ...q, status: 'archived', updatedAt: new Date().toISOString() } : q
          ),
        })),

      restoreQualityCheck: (id) =>
        set((state) => ({
          qualityChecks: state.qualityChecks.map((q) =>
            q.id === id ? { ...q, status: 'open', updatedAt: new Date().toISOString() } : q
          ),
        })),

      recordExportJob: (input) => {
        const state = get();
        const now = new Date().toISOString();
        const actor = getActor(state);
        const refId = generateRefId(
          state.settings.referenceFormats.exportPrefix,
          state.exports.map((e) => e.refId)
        );
        const record: ExportRecord = {
          ...input,
          id: generateId('exp'),
          refId,
          createdBy: actor.name,
          createdAt: now,
          updatedAt: now,
        };

        const nextCollections =
          input.format === 'publish_demo' && input.status === 'simulated_published'
            ? state.collections.map((c) =>
                c.id === input.collectionId
                  ? { ...c, status: 'published_demo' as const, updatedAt: now }
                  : c
              )
            : state.collections;

        set({
          exports: [record, ...state.exports],
          collections: nextCollections,
          activities: appendActivity(state, {
            entityType: 'export',
            entityId: record.id,
            entityRef: record.refId,
            action:
              record.format === 'publish_demo'
                ? 'Simulated Publish Recorded'
                : `${record.format.toUpperCase()} Export Generated`,
            description: `${record.scopeSummary} — ${record.simulatedChannel}.`,
          }),
        });
        return record;
      },

      archiveExportJob: (id) =>
        set((state) => ({
          exports: state.exports.map((e) =>
            e.id === id ? { ...e, status: 'archived', updatedAt: new Date().toISOString() } : e
          ),
        })),

      restoreExportJob: (id) =>
        set((state) => ({
          exports: state.exports.map((e) =>
            e.id === id ? { ...e, status: 'generated', updatedAt: new Date().toISOString() } : e
          ),
        })),

      markNotificationRead: (id) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        })),

      updateSettings: (patch) =>
        set((state) => ({
          settings: {
            ...state.settings,
            ...patch,
            referenceFormats: patch.referenceFormats
              ? { ...state.settings.referenceFormats, ...patch.referenceFormats }
              : state.settings.referenceFormats,
          },
          activities: appendActivity(state, {
            entityType: 'settings',
            entityId: 'settings',
            entityRef: 'SETTINGS',
            action: 'Settings Saved',
            description: 'Updated local workspace preferences and configuration.',
          }),
        })),

      updateLastBackupAt: () => set({ lastBackupAt: new Date().toISOString() }),

      restoreFromBackup: (data) => {
        if (!data || typeof data !== 'object') {
          return { ok: false, message: 'Invalid JSON file format.' };
        }
        const candidate = data as Partial<CatalogStoreState>;
        if (
          typeof candidate.schemaVersion !== 'number' ||
          !Array.isArray(candidate.products) ||
          !Array.isArray(candidate.attributes) ||
          !Array.isArray(candidate.collections) ||
          !candidate.settings
        ) {
          return {
            ok: false,
            message: 'Backup is missing required LEO CatalogAI keys (schemaVersion, products, attributes, collections, settings).',
          };
        }
        const seed = createInitialSeedState();
        set({
          ...seed,
          ...candidate,
          schemaVersion: SCHEMA_VERSION,
          activities: appendActivity(seed, {
            entityType: 'system',
            entityId: 'backup',
            entityRef: 'RESTORE',
            action: 'Backup Restored',
            description: `Restored ${candidate.products.length} product(s) from local JSON backup.`,
          }),
        });
        return { ok: true, message: `Restored ${candidate.products.length} product(s) successfully.` };
      },

      resetDemoData: () => {
        const fresh = createInitialSeedState();
        set({
          ...fresh,
          activities: [
            {
              id: generateId('act'),
              entityType: 'system',
              entityId: 'reset',
              entityRef: 'DEMO-RESET',
              action: 'Demo Data Reset',
              description: 'Restored initial realistic Tamil Nadu / INR demo dataset.',
              actorName: 'Vetri Selvan',
              actorRole: 'admin',
              timestamp: new Date().toISOString(),
            },
            ...fresh.activities,
          ],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: SCHEMA_VERSION,
      migrate: (persistedState) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return createInitialSeedState();
        }
        return persistedState as CatalogStore;
      },
    }
  )
);
