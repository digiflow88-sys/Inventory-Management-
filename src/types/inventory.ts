export type Language = 'en' | 'ta';

export type ProductUnit =
  | 'Piece'
  | 'Box'
  | 'Packet'
  | 'Kg'
  | 'Gram'
  | 'Litre'
  | 'Bottle'
  | 'Meter'
  | 'Dozen'
  | 'Other';

export type ActiveStatus = 'Active' | 'Inactive';

export type CustomerType = 'Retail' | 'Wholesale' | 'Regular Customer';

export type PurchaseStatus = 'Draft' | 'Received' | 'Partially Paid' | 'Paid' | 'Cancelled';

export type SalePaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';
export type SaleWorkflowStatus = 'Draft' | 'Finalized' | 'Cancelled';

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Card' | 'Cheque' | 'Credit';

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export type AdjustmentType =
  | 'Stock Increase'
  | 'Stock Decrease'
  | 'Damaged Goods'
  | 'Expired Goods'
  | 'Opening Stock'
  | 'Correction';

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Water'
  | 'Salaries'
  | 'Transport'
  | 'Maintenance'
  | 'Packaging'
  | 'Other';

export type MovementType =
  | 'Opening Stock'
  | 'Purchase Receipt'
  | 'Purchase Adjustment'
  | 'Purchase Reversal'
  | 'Sale Issue'
  | 'Sale Adjustment'
  | 'Sale Reversal'
  | 'Stock Adjustment';

export interface Category {
  id: string;
  name: string;
  tamilName: string;
  description: string;
  status: ActiveStatus;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  businessRegNo?: string;
  notes?: string;
  status: ActiveStatus;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  customerType: CustomerType;
  notes?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  tamilName?: string;
  categoryId: string;
  brand: string;
  unit: ProductUnit;
  purchasePrice: number; // Weighted average cost in currency
  sellingPrice: number;
  currentStock: number;
  minStockLevel: number;
  maxStockLevel?: number;
  supplierId: string;
  description: string;
  imageUrl?: string;
  status: ActiveStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  purchasePrice: number;
  discount: number;
  lineTotal: number;
}

export interface Purchase {
  id: string;
  purchaseDate: string; // YYYY-MM-DD
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  amountPaid: number;
  status: PurchaseStatus;
  paymentMethod: PaymentMethod;
  notes?: string;
  stockApplied: boolean;
  appliedQuantities: Record<string, number>; // productId -> qty currently applied to stock
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  costPrice: number; // Recorded WAC at sale time for accurate COGS
  discount: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  salesDate: string; // YYYY-MM-DD
  customerId: string | null; // null = Walk-in customer
  customerName: string;
  isWalkIn: boolean;
  items: SaleItem[];
  subtotal: number;
  discount: number; // Invoice-level discount
  tax: number;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  paymentMethod: PaymentMethod;
  paymentStatus: SalePaymentStatus;
  workflowStatus: SaleWorkflowStatus;
  notes?: string;
  stockDeducted: boolean;
  deductedQuantities: Record<string, number>; // productId -> qty currently deducted from stock
  createdAt: string;
  updatedAt: string;
}

export interface StockAdjustment {
  id: string;
  date: string; // YYYY-MM-DD
  productId: string;
  productName: string;
  sku: string;
  previousQuantity: number;
  adjustmentType: AdjustmentType;
  adjustmentQuantity: number; // positive magnitude entered by user
  signedDelta: number; // + or -
  newQuantity: number;
  reason: string;
  notes?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  date: string; // ISO or YYYY-MM-DD HH:mm
  productId: string;
  productName: string;
  sku: string;
  movementType: MovementType;
  referenceId: string;
  referenceLabel: string;
  quantityChange: number; // positive or negative
  previousStock: number;
  newStock: number;
  unitCost: number;
  notes?: string;
}

export interface Expense {
  id: string;
  expenseDate: string; // YYYY-MM-DD
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  createdAt: string;
}

export interface BusinessSettings {
  businessName: string;
  businessAddress: string;
  phone: string;
  email: string;
  currency: string;
  taxEnabled: boolean;
  defaultTaxRate: number; // percentage e.g. 0 or 8 or 18
  invoicePrefix: string;
  productCodePrefix: string;
  businessLogo: string; // data URL or inline SVG identifier
  language: Language;
  defaultMinStockLevel: number;
}

export interface InventoryDatabase {
  categories: Category[];
  suppliers: Supplier[];
  customers: Customer[];
  products: Product[];
  purchases: Purchase[];
  sales: Sale[];
  adjustments: StockAdjustment[];
  movements: StockMovement[];
  expenses: Expense[];
  settings: BusinessSettings;
  seededAt: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}
