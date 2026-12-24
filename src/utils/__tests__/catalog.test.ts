import { describe, it, expect } from 'vitest';
import { createInitialSeedState } from '@/data/seed';
import { computeProductCompleteness, generateRuleBasedCopy, computeDashboardMetrics } from '@/utils/calculations';
import { validateProduct, validateAttribute } from '@/utils/validation';
import { calculateGstBreakdown, generateRefId } from '@/utils/formatters';

describe('LEO CatalogAI core calculations & integrity', () => {
  const seed = createInitialSeedState();

  it('seeds realistic interconnected records for every major module', () => {
    expect(seed.products.length).toBeGreaterThanOrEqual(12);
    expect(seed.attributes.length).toBeGreaterThanOrEqual(10);
    expect(seed.copyDrafts.length).toBeGreaterThanOrEqual(8);
    expect(seed.collections.length).toBeGreaterThanOrEqual(6);
    expect(seed.qualityChecks.length).toBeGreaterThanOrEqual(8);
    expect(seed.exports.length).toBeGreaterThanOrEqual(6);
  });

  it('computes 100% completeness for approved Kanchipuram silk saree', () => {
    const saree = seed.products.find((p) => p.sku === 'KCH-SLK-101')!;
    const comp = computeProductCompleteness(saree, seed.attributes, seed.copyDrafts);
    expect(comp.isReadyForApproval).toBe(true);
    expect(comp.score).toBe(100);
    expect(comp.missingCoreFields).toHaveLength(0);
    expect(comp.missingRequiredAttributes).toHaveLength(0);
  });

  it('flags missing local image and required attribute on Pollachi coconut oil', () => {
    const oil = seed.products.find((p) => p.sku === 'PLQ-OIL-403')!;
    const comp = computeProductCompleteness(oil, seed.attributes);
    expect(comp.isReadyForApproval).toBe(false);
    expect(comp.missingCoreFields).toContain('Local Image Preview');
    expect(comp.missingRequiredAttributes.map((a) => a.attributeName)).toContain('Origin Region');
    expect(comp.score).toBeLessThan(100);
  });

  it('generates deterministic rule-based copy with transparent matchScore trace', () => {
    const lamp = seed.products.find((p) => p.sku === 'KMB-LMP-201')!;
    const cat = seed.categories.find((c) => c.id === lamp.categoryId);
    const catAttrs = seed.attributes.filter((a) => a.categoryId === lamp.categoryId);
    const copy = generateRuleBasedCopy(lamp, cat, catAttrs, 'tpl-editorial');

    expect(copy.titleDraft).toContain(lamp.name);
    expect(copy.descriptionTemplate).toContain('Antique Brass');
    expect(copy.descriptionTemplate).toContain('₹3,250');
    const summedTrace = copy.ruleTrace.reduce((acc, r) => acc + r.contribution, 0);
    expect(copy.matchScore).toBe(Math.min(100, summedTrace));
  });

  it('validates duplicate SKUs, negative prices, and MRP < selling price', () => {
    const errors = validateProduct(
      {
        sku: 'KCH-SLK-101',
        name: 'Dup Test',
        categoryId: 'cat-sarees',
        price: 500,
        mrp: 300,
        gstRate: 5,
        stockQty: -2,
      },
      seed.products
    );
    expect(errors.sku).toBeDefined();
    expect(errors.mrp).toBeDefined();
    expect(errors.stockQty).toBeDefined();
  });

  it('validates required allowedValues for select attribute type', () => {
    const errors = validateAttribute(
      {
        categoryId: 'cat-sarees',
        attributeName: 'Occasion',
        type: 'select',
        allowedValues: '',
      },
      seed.attributes
    );
    expect(errors.allowedValues).toBeDefined();
  });

  it('calculates currency-safe GST breakdown accurately (worked test case)', () => {
    // 10 units × ₹1,250 = ₹12,500 subtotal; 10% discount = ₹1,250; taxable = ₹11,250; 12% GST = ₹1,350; total = ₹12,600
    const res = calculateGstBreakdown(1250, 10, 12, 10);
    expect(res.lineSubtotal).toBe(12500);
    expect(res.discountAmount).toBe(1250);
    expect(res.taxableAmount).toBe(11250);
    expect(res.taxAmount).toBe(1350);
    expect(res.grandTotal).toBe(12600);
  });

  it('generates sequential reference IDs without collisions', () => {
    const nextRef = generateRefId('PRD', ['PRD-2026-001', 'PRD-2026-014'], 2026);
    expect(nextRef).toBe('PRD-2026-015');
  });

  it('computes live dashboard metrics matching stored records', () => {
    const metrics = computeDashboardMetrics({
      products: seed.products,
      attributes: seed.attributes,
      copyDrafts: seed.copyDrafts,
      collections: seed.collections,
      qualityChecks: seed.qualityChecks,
      exports: seed.exports,
      categories: seed.categories,
    });
    expect(metrics.totalActiveProducts).toBe(seed.products.filter((p) => p.status !== 'archived').length);
    expect(metrics.approvedListingsCount).toBe(seed.products.filter((p) => p.status === 'approved').length);
    expect(metrics.totalExports).toBe(seed.exports.filter((e) => e.status !== 'archived').length);
  });
});
