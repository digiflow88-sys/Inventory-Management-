import {
  AdjustmentType,
  InventoryDatabase,
  Product,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
  Sale,
  SaleItem,
  SalePaymentStatus,
  SaleWorkflowStatus,
  StockAdjustment,
  StockMovement,
  StockStatus,
} from '../types/inventory';
import { generateId, nowISO } from '../utils/formatters';

export function getStockStatus(product: Pick<Product, 'currentStock' | 'minStockLevel'>): StockStatus {
  if (product.currentStock <= 0) return 'Out of Stock';
  if (product.currentStock <= product.minStockLevel) return 'Low Stock';
  return 'In Stock';
}

export function isPurchaseReceivedStatus(status: PurchaseStatus): boolean {
  return status === 'Received' || status === 'Partially Paid' || status === 'Paid';
}

export function computeWeightedAverageCost(
  currentStock: number,
  currentUnitCost: number,
  addedQty: number,
  incomingUnitCost: number
): number {
  if (addedQty <= 0) return currentUnitCost;
  const safeCurrentStock = Math.max(0, currentStock);
  const totalQty = safeCurrentStock + addedQty;
  if (totalQty <= 0) return incomingUnitCost;
  const newCost = (safeCurrentStock * currentUnitCost + addedQty * incomingUnitCost) / totalQty;
  return Math.round(newCost * 100) / 100;
}

export interface EngineResult<T> {
  ok: boolean;
  error?: string;
  db?: InventoryDatabase;
  record?: T;
}

function aggregateQtyByProduct(items: Array<{ productId: string; quantity: number }>): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of items) {
    if (!item.productId || item.quantity <= 0) continue;
    map[item.productId] = (map[item.productId] || 0) + item.quantity;
  }
  return map;
}

export function savePurchaseWithStock(
  db: InventoryDatabase,
  input: Omit<Purchase, 'id' | 'stockApplied' | 'appliedQuantities' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    createdAt?: string;
  }
): EngineResult<Purchase> {
  if (!input.supplierId) {
    return { ok: false, error: 'VALIDATION_SUPPLIER_REQUIRED' };
  }
  if (!input.items.length) {
    return { ok: false, error: 'VALIDATION_ITEMS_REQUIRED' };
  }
  for (const item of input.items) {
    if (item.quantity <= 0 || item.purchasePrice < 0) {
      return { ok: false, error: 'VALIDATION_INVALID_ITEM_QTY_PRICE' };
    }
  }

  const existing = input.id ? db.purchases.find((p) => p.id === input.id) : undefined;
  const oldApplied: Record<string, number> = existing?.stockApplied ? { ...existing.appliedQuantities } : {};
  const shouldApplyStock = isPurchaseReceivedStatus(input.status);
  const newTargetApplied: Record<string, number> = shouldApplyStock
    ? aggregateQtyByProduct(input.items)
    : {};

  // Clone products for atomic validation + update
  const nextProducts = db.products.map((p) => ({ ...p }));
  const newMovements: StockMovement[] = [];
  const productIds = new Set([...Object.keys(oldApplied), ...Object.keys(newTargetApplied)]);

  for (const productId of productIds) {
    const oldQty = oldApplied[productId] || 0;
    const newQty = newTargetApplied[productId] || 0;
    const delta = newQty - oldQty;
    if (delta === 0) continue;

    const prodIdx = nextProducts.findIndex((p) => p.id === productId);
    if (prodIdx === -1) {
      return { ok: false, error: `Product not found: ${productId}` };
    }
    const prod = nextProducts[prodIdx];
    const nextStock = prod.currentStock + delta;
    if (nextStock < 0) {
      return {
        ok: false,
        error: `Cannot reduce or cancel purchase: ${prod.name} only has ${prod.currentStock} in stock (reversal requires ${Math.abs(delta)}).`,
      };
    }

    // Calculate incoming unit cost for positive receipts
    const matchingItems = input.items.filter((it) => it.productId === productId);
    const totalItemQty = matchingItems.reduce((s, it) => s + it.quantity, 0);
    const totalItemValue = matchingItems.reduce((s, it) => s + it.lineTotal, 0);
    const incomingUnitCost = totalItemQty > 0 ? totalItemValue / totalItemQty : prod.purchasePrice;

    const prevStock = prod.currentStock;
    if (delta > 0) {
      prod.purchasePrice = computeWeightedAverageCost(prevStock, prod.purchasePrice, delta, incomingUnitCost);
    }
    prod.currentStock = nextStock;
    prod.updatedAt = nowISO();

    const movementType =
      input.status === 'Cancelled' || (!shouldApplyStock && oldQty > 0)
        ? 'Purchase Reversal'
        : oldQty > 0
          ? 'Purchase Adjustment'
          : 'Purchase Receipt';

    newMovements.push({
      id: generateId('MOV'),
      date: nowISO(),
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      movementType,
      referenceId: input.id || '',
      referenceLabel: input.invoiceNumber || input.id || 'Purchase',
      quantityChange: delta,
      previousStock: prevStock,
      newStock: nextStock,
      unitCost: delta > 0 ? incomingUnitCost : prod.purchasePrice,
      notes: `${movementType} (${input.supplierName})`,
    });
  }

  const now = nowISO();
  const finalId = existing?.id || input.id || generateId('PUR');
  for (const m of newMovements) {
    m.referenceId = finalId;
    if (!m.referenceLabel) m.referenceLabel = finalId;
  }

  const savedPurchase: Purchase = {
    ...input,
    id: finalId,
    stockApplied: shouldApplyStock,
    appliedQuantities: newTargetApplied,
    createdAt: existing?.createdAt || input.createdAt || now,
    updatedAt: now,
  };

  const nextPurchases = existing
    ? db.purchases.map((p) => (p.id === finalId ? savedPurchase : p))
    : [savedPurchase, ...db.purchases];

  return {
    ok: true,
    record: savedPurchase,
    db: {
      ...db,
      products: nextProducts,
      purchases: nextPurchases,
      movements: [...newMovements, ...db.movements],
    },
  };
}

export function deriveSalePaymentStatus(totalAmount: number, amountPaid: number): SalePaymentStatus {
  if (amountPaid <= 0) return 'Unpaid';
  if (amountPaid + 0.001 >= totalAmount) return 'Paid';
  return 'Partially Paid';
}

export function saveSaleWithStock(
  db: InventoryDatabase,
  input: Omit<
    Sale,
    'id' | 'stockDeducted' | 'deductedQuantities' | 'createdAt' | 'updatedAt' | 'balance' | 'paymentStatus'
  > & {
    id?: string;
    createdAt?: string;
    paymentStatus?: SalePaymentStatus;
  }
): EngineResult<Sale> {
  if (!input.items.length) {
    return { ok: false, error: 'VALIDATION_ITEMS_REQUIRED' };
  }
  for (const item of input.items) {
    if (item.quantity <= 0 || item.unitPrice < 0) {
      return { ok: false, error: 'VALIDATION_INVALID_ITEM_QTY_PRICE' };
    }
  }

  const existing = input.id ? db.sales.find((s) => s.id === input.id) : undefined;
  const oldDeducted: Record<string, number> = existing?.stockDeducted ? { ...existing.deductedQuantities } : {};
  const shouldDeductStock = input.workflowStatus === 'Finalized';
  const newTargetDeducted: Record<string, number> = shouldDeductStock
    ? aggregateQtyByProduct(input.items)
    : {};

  const nextProducts = db.products.map((p) => ({ ...p }));
  const newMovements: StockMovement[] = [];
  const productIds = new Set([...Object.keys(oldDeducted), ...Object.keys(newTargetDeducted)]);

  for (const productId of productIds) {
    const oldQty = oldDeducted[productId] || 0;
    const newQty = newTargetDeducted[productId] || 0;
    const deltaDeduct = newQty - oldQty; // positive means more stock leaves inventory
    if (deltaDeduct === 0) continue;

    const prodIdx = nextProducts.findIndex((p) => p.id === productId);
    if (prodIdx === -1) {
      return { ok: false, error: `Product not found: ${productId}` };
    }
    const prod = nextProducts[prodIdx];
    const nextStock = prod.currentStock - deltaDeduct;
    if (nextStock < 0) {
      return {
        ok: false,
        error: `Insufficient stock for ${prod.name} (${prod.sku}). Available: ${prod.currentStock}, requested additional: ${deltaDeduct}.`,
      };
    }

    const prevStock = prod.currentStock;
    prod.currentStock = nextStock;
    prod.updatedAt = nowISO();

    const movementType =
      input.workflowStatus === 'Cancelled' || (!shouldDeductStock && oldQty > 0)
        ? 'Sale Reversal'
        : oldQty > 0
          ? 'Sale Adjustment'
          : 'Sale Issue';

    newMovements.push({
      id: generateId('MOV'),
      date: nowISO(),
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      movementType,
      referenceId: input.id || '',
      referenceLabel: input.invoiceNumber || input.id || 'Sale',
      quantityChange: -deltaDeduct,
      previousStock: prevStock,
      newStock: nextStock,
      unitCost: prod.purchasePrice,
      notes: `${movementType} (${input.customerName})`,
    });
  }

  // Stamp current WAC costPrice onto SaleItems when finalizing (or preserve existing costPrice if unchanged)
  const stampedItems: SaleItem[] = input.items.map((item) => {
    const prod = db.products.find((p) => p.id === item.productId);
    const existingItem = existing?.items.find((ei) => ei.productId === item.productId);
    const costPrice =
      item.costPrice > 0
        ? item.costPrice
        : existingItem && existing?.stockDeducted
          ? existingItem.costPrice
          : prod?.purchasePrice ?? 0;
    return {
      ...item,
      costPrice,
    };
  });

  const safePaid = Math.max(0, Math.min(input.amountPaid, input.totalAmount));
  const balance = Math.max(0, Math.round((input.totalAmount - safePaid) * 100) / 100);
  const paymentStatus = deriveSalePaymentStatus(input.totalAmount, safePaid);

  const now = nowISO();
  const finalId = existing?.id || input.id || generateId('SAL');
  for (const m of newMovements) {
    m.referenceId = finalId;
    if (!m.referenceLabel) m.referenceLabel = finalId;
  }

  const savedSale: Sale = {
    ...input,
    id: finalId,
    items: stampedItems,
    amountPaid: safePaid,
    balance,
    paymentStatus,
    stockDeducted: shouldDeductStock,
    deductedQuantities: newTargetDeducted,
    createdAt: existing?.createdAt || input.createdAt || now,
    updatedAt: now,
  };

  const nextSales = existing
    ? db.sales.map((s) => (s.id === finalId ? savedSale : s))
    : [savedSale, ...db.sales];

  return {
    ok: true,
    record: savedSale,
    db: {
      ...db,
      products: nextProducts,
      sales: nextSales,
      movements: [...newMovements, ...db.movements],
    },
  };
}

export function applyStockAdjustment(
  db: InventoryDatabase,
  params: {
    date: string;
    productId: string;
    adjustmentType: AdjustmentType;
    quantity: number;
    correctionDirection?: 'increase' | 'decrease';
    reason: string;
    notes?: string;
  }
): EngineResult<StockAdjustment> {
  if (!params.productId) {
    return { ok: false, error: 'Please select a product.' };
  }
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    return { ok: false, error: 'Adjustment quantity must be greater than zero.' };
  }
  if (!params.reason.trim()) {
    return { ok: false, error: 'Please enter a reason for this stock adjustment.' };
  }

  const prodIdx = db.products.findIndex((p) => p.id === params.productId);
  if (prodIdx === -1) {
    return { ok: false, error: 'Selected product was not found.' };
  }

  const product = db.products[prodIdx];
  const isIncrease =
    params.adjustmentType === 'Stock Increase' ||
    params.adjustmentType === 'Opening Stock' ||
    (params.adjustmentType === 'Correction' && params.correctionDirection === 'increase');

  const signedDelta = isIncrease ? params.quantity : -params.quantity;
  const previousQuantity = product.currentStock;
  const newQuantity = previousQuantity + signedDelta;

  if (newQuantity < 0) {
    return {
      ok: false,
      error: `Adjustment rejected: ${product.name} has ${previousQuantity} units in stock, cannot reduce by ${params.quantity}.`,
    };
  }

  const now = nowISO();
  const adjId = generateId('ADJ');
  const adjustment: StockAdjustment = {
    id: adjId,
    date: params.date,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    previousQuantity,
    adjustmentType: params.adjustmentType,
    adjustmentQuantity: params.quantity,
    signedDelta,
    newQuantity,
    reason: params.reason.trim(),
    notes: params.notes?.trim() || '',
    createdAt: now,
  };

  const movement: StockMovement = {
    id: generateId('MOV'),
    date: now,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    movementType: params.adjustmentType === 'Opening Stock' ? 'Opening Stock' : 'Stock Adjustment',
    referenceId: adjId,
    referenceLabel: `${adjId} (${params.adjustmentType})`,
    quantityChange: signedDelta,
    previousStock: previousQuantity,
    newStock: newQuantity,
    unitCost: product.purchasePrice,
    notes: params.reason.trim(),
  };

  const nextProducts = db.products.map((p, idx) =>
    idx === prodIdx ? { ...p, currentStock: newQuantity, updatedAt: now } : p
  );

  return {
    ok: true,
    record: adjustment,
    db: {
      ...db,
      products: nextProducts,
      adjustments: [adjustment, ...db.adjustments],
      movements: [movement, ...db.movements],
    },
  };
}
