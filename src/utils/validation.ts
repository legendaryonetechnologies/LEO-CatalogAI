import type {
  AttributeRecord,
  CollectionRecord,
  CopyDraftRecord,
  ProductRecord,
  QualityRecord,
} from '@/types/models';

export type ValidationErrors = Record<string, string>;

export function validateProduct(
  input: Partial<ProductRecord>,
  existingProducts: ProductRecord[],
  editingId?: string
): ValidationErrors {
  const errors: ValidationErrors = {};
  const sku = (input.sku ?? '').trim();
  const name = (input.name ?? '').trim();

  if (!sku) {
    errors.sku = 'SKU is required.';
  } else if (sku.length < 3) {
    errors.sku = 'SKU must be at least 3 characters.';
  } else {
    const duplicate = existingProducts.find(
      (p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== editingId
    );
    if (duplicate) {
      errors.sku = `SKU "${sku}" is already used by ${duplicate.refId}.`;
    }
  }

  if (!name) {
    errors.name = 'Product name is required.';
  } else if (name.length < 2) {
    errors.name = 'Product name must be at least 2 characters.';
  }

  if (!input.categoryId) {
    errors.categoryId = 'Select a category.';
  }

  if (input.price === undefined || !Number.isFinite(input.price) || input.price < 0) {
    errors.price = 'Price must be a nonnegative number.';
  }

  if (input.mrp !== undefined && input.mrp > 0 && input.price !== undefined && input.mrp < input.price) {
    errors.mrp = 'MRP cannot be lower than selling price.';
  }

  if (input.gstRate !== undefined && (input.gstRate < 0 || input.gstRate > 28)) {
    errors.gstRate = 'GST rate must be between 0% and 28%.';
  }

  if (input.stockQty !== undefined && input.stockQty < 0) {
    errors.stockQty = 'Stock quantity cannot be negative.';
  }

  return errors;
}

export function validateAttribute(
  input: Partial<AttributeRecord>,
  existingAttributes: AttributeRecord[],
  editingId?: string
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.categoryId) {
    errors.categoryId = 'Select a category for this attribute schema.';
  }
  const attrName = (input.attributeName ?? '').trim();
  if (!attrName) {
    errors.attributeName = 'Attribute name is required.';
  } else {
    const dup = existingAttributes.find(
      (a) =>
        a.categoryId === input.categoryId &&
        a.attributeName.toLowerCase() === attrName.toLowerCase() &&
        a.id !== editingId
    );
    if (dup) {
      errors.attributeName = `Attribute "${attrName}" already exists in this category (${dup.refId}).`;
    }
  }

  if (!input.type) {
    errors.type = 'Choose an attribute type.';
  }

  if (input.type === 'select' && !(input.allowedValues ?? '').trim()) {
    errors.allowedValues = 'Provide comma-separated allowed options for a select attribute.';
  }

  if (
    (input.type === 'number' || input.type === 'currency') &&
    input.minNumeric !== undefined &&
    input.maxNumeric !== undefined &&
    input.minNumeric > input.maxNumeric
  ) {
    errors.minNumeric = 'Minimum value cannot exceed maximum value.';
  }

  return errors;
}

export function validateCopyDraft(input: Partial<CopyDraftRecord>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.productId) {
    errors.productId = 'Select a product record.';
  }
  if (!(input.titleDraft ?? '').trim()) {
    errors.titleDraft = 'Title draft is required.';
  }
  if (!(input.descriptionTemplate ?? '').trim()) {
    errors.descriptionTemplate = 'Description copy is required.';
  }
  return errors;
}

export function validateCollection(input: Partial<CollectionRecord>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!(input.name ?? '').trim()) {
    errors.name = 'Collection name is required.';
  }
  if (!(input.audience ?? '').trim()) {
    errors.audience = 'Target audience is required.';
  }
  if (!input.selectedProductIds || input.selectedProductIds.length === 0) {
    errors.selectedProductIds = 'Select at least one SKU for this catalogue collection.';
  }
  return errors;
}

export function validateQualityCheck(input: Partial<QualityRecord>): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.productId) {
    errors.productId = 'Select a product record.';
  }
  if (!(input.issue ?? '').trim()) {
    errors.issue = 'Describe the quality issue or approval note.';
  }
  if (!input.reviewerId) {
    errors.reviewerId = 'Assign a reviewer.';
  }
  return errors;
}
