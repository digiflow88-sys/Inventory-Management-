import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TranslationKey, translations } from '../i18n/translations';
import {
  getActiveBackendMode,
  loadDatabase,
  loadTourProgress,
  resetDemoDatabase,
  saveDatabase,
  saveLanguagePreference,
  saveTourProgress,
} from '../services/dataService';
import {
  applyStockAdjustment,
  savePurchaseWithStock,
  saveSaleWithStock,
} from '../services/inventoryEngine';
import {
  AdjustmentType,
  BusinessSettings,
  Category,
  Customer,
  Expense,
  InventoryDatabase,
  Language,
  Product,
  Purchase,
  Sale,
  ToastMessage,
  Supplier,
} from '../types/inventory';
import { generateId, nowISO } from '../utils/formatters';

interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface InventoryContextValue {
  db: InventoryDatabase | null;
  loading: boolean;
  backendMode: 'localStorage' | 'supabase';
  lang: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;

  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;

  confirmDialog: ConfirmState;
  requestConfirm: (opts: Omit<ConfirmState, 'open'>) => void;
  closeConfirm: () => void;

  // Tour progress
  tourCompleted: string[];
  markTourStep: (stepId: string) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;

  // CRUD operations
  saveProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => { ok: boolean; error?: string };
  deleteProduct: (id: string) => { ok: boolean; error?: string };

  saveCategory: (cat: Omit<Category, 'id' | 'createdAt'> & { id?: string }) => { ok: boolean; error?: string };
  deleteCategory: (id: string) => { ok: boolean; error?: string };
  reassignCategoryProducts: (fromCategoryId: string, toCategoryId: string) => void;

  saveSupplier: (sup: Omit<Supplier, 'id' | 'createdAt'> & { id?: string }) => { ok: boolean; error?: string };
  deleteSupplier: (id: string) => { ok: boolean; error?: string };

  saveCustomer: (cus: Omit<Customer, 'id' | 'createdAt'> & { id?: string }) => { ok: boolean; error?: string };
  deleteCustomer: (id: string) => { ok: boolean; error?: string };

  savePurchase: (
    purchase: Omit<Purchase, 'id' | 'stockApplied' | 'appliedQuantities' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: string;
    }
  ) => { ok: boolean; error?: string; record?: Purchase };

  saveSale: (
    sale: Omit<
      Sale,
      'id' | 'stockDeducted' | 'deductedQuantities' | 'createdAt' | 'updatedAt' | 'balance' | 'paymentStatus'
    > & {
      id?: string;
      createdAt?: string;
    }
  ) => { ok: boolean; error?: string; record?: Sale };

  createStockAdjustment: (params: {
    date: string;
    productId: string;
    adjustmentType: AdjustmentType;
    quantity: number;
    correctionDirection?: 'increase' | 'decrease';
    reason: string;
    notes?: string;
  }) => { ok: boolean; error?: string };

  saveExpense: (exp: Omit<Expense, 'id' | 'createdAt'> & { id?: string }) => { ok: boolean; error?: string };
  deleteExpense: (id: string) => void;

  updateSettings: (settings: BusinessSettings) => void;
  resetDemo: () => Promise<void>;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<InventoryDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [tourCompleted, setTourCompleted] = useState<string[]>(() => loadTourProgress());
  const [tourOpen, setTourOpen] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  useEffect(() => {
    let mounted = true;
    loadDatabase().then((loaded) => {
      if (mounted) {
        setDb(loaded);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const persistDb = useCallback((nextDb: InventoryDatabase) => {
    setDb(nextDb);
    void saveDatabase(nextDb);
  }, []);

  const notify = useCallback((type: ToastMessage['type'], title: string, message?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const markTourStep = useCallback((stepId: string) => {
    setTourCompleted((prev) => {
      if (prev.includes(stepId)) return prev;
      const next = [...prev, stepId];
      saveTourProgress(next);
      return next;
    });
  }, []);

  const lang: Language = db?.settings?.language || 'en';

  const setLanguage = useCallback(
    (nextLang: Language) => {
      saveLanguagePreference(nextLang);
      if (!db) return;
      persistDb({
        ...db,
        settings: {
          ...db.settings,
          language: nextLang,
        },
      });
    },
    [db, persistDb]
  );

  const t = useCallback(
    (key: TranslationKey): string => {
      return translations[lang]?.[key] || translations.en[key] || key;
    },
    [lang]
  );

  const requestConfirm = useCallback((opts: Omit<ConfirmState, 'open'>) => {
    setConfirmDialog({ ...opts, open: true });
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog((prev) => ({ ...prev, open: false }));
  }, []);

  const saveProduct = useCallback(
    (input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const normalizedSku = input.sku.trim().toUpperCase();
      if (!normalizedSku || !input.name.trim()) {
        return { ok: false, error: t('requiredField') };
      }
      if (input.currentStock < 0 || input.minStockLevel < 0 || input.purchasePrice < 0 || input.sellingPrice < 0) {
        return { ok: false, error: t('negativeStockError') };
      }
      const duplicate = db.products.find(
        (p) => p.sku.trim().toUpperCase() === normalizedSku && p.id !== input.id
      );
      if (duplicate) {
        return { ok: false, error: t('duplicateSkuError') };
      }

      const now = nowISO();
      const existing = input.id ? db.products.find((p) => p.id === input.id) : undefined;
      const saved: Product = {
        ...input,
        id: existing?.id || generateId('PRD'),
        sku: normalizedSku,
        name: input.name.trim(),
        tamilName: input.tamilName?.trim() || '',
        brand: input.brand.trim() || 'Generic',
        description: input.description.trim(),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const nextMovements = [...db.movements];
      if (!existing && saved.currentStock > 0) {
        nextMovements.unshift({
          id: generateId('MOV'),
          date: now,
          productId: saved.id,
          productName: saved.name,
          sku: saved.sku,
          movementType: 'Opening Stock',
          referenceId: saved.id,
          referenceLabel: saved.sku,
          quantityChange: saved.currentStock,
          previousStock: 0,
          newStock: saved.currentStock,
          unitCost: saved.purchasePrice,
          notes: 'Initial product opening stock',
        });
      }

      const nextProducts = existing
        ? db.products.map((p) => (p.id === saved.id ? saved : p))
        : [saved, ...db.products];

      persistDb({ ...db, products: nextProducts, movements: nextMovements });
      if (!existing) markTourStep('add_product');
      return { ok: true };
    },
    [db, persistDb, t, markTourStep]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const usedInPurchases = db.purchases.some((p) => p.items.some((it) => it.productId === id));
      const usedInSales = db.sales.some((s) => s.items.some((it) => it.productId === id));
      if (usedInPurchases || usedInSales) {
        return {
          ok: false,
          error:
            lang === 'ta'
              ? 'கொள்முதல் அல்லது விற்பனை பதிவுகளில் உள்ள பொருளை நீக்க முடியாது. நிலையை செயலற்றதாக மாற்றவும்.'
              : 'Cannot delete a product linked to purchase or sales records. Set status to Inactive instead.',
        };
      }
      persistDb({
        ...db,
        products: db.products.filter((p) => p.id !== id),
      });
      return { ok: true };
    },
    [db, persistDb, lang]
  );

  const saveCategory = useCallback(
    (input: Omit<Category, 'id' | 'createdAt'> & { id?: string }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      if (!input.name.trim()) return { ok: false, error: t('requiredField') };
      const existing = input.id ? db.categories.find((c) => c.id === input.id) : undefined;
      const saved: Category = {
        ...input,
        id: existing?.id || generateId('CAT'),
        name: input.name.trim(),
        tamilName: input.tamilName.trim() || input.name.trim(),
        description: input.description.trim(),
        createdAt: existing?.createdAt || nowISO(),
      };
      const nextCategories = existing
        ? db.categories.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...db.categories];
      persistDb({ ...db, categories: nextCategories });
      return { ok: true };
    },
    [db, persistDb, t]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const count = db.products.filter((p) => p.categoryId === id).length;
      if (count > 0) {
        return { ok: false, error: `${t('categoryDeleteBlocked')} (${count})` };
      }
      persistDb({
        ...db,
        categories: db.categories.filter((c) => c.id !== id),
      });
      return { ok: true };
    },
    [db, persistDb, t]
  );

  const reassignCategoryProducts = useCallback(
    (fromCategoryId: string, toCategoryId: string) => {
      if (!db || fromCategoryId === toCategoryId) return;
      persistDb({
        ...db,
        products: db.products.map((p) =>
          p.categoryId === fromCategoryId ? { ...p, categoryId: toCategoryId, updatedAt: nowISO() } : p
        ),
      });
    },
    [db, persistDb]
  );

  const saveSupplier = useCallback(
    (input: Omit<Supplier, 'id' | 'createdAt'> & { id?: string }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      if (!input.name.trim() || !input.phone.trim()) return { ok: false, error: t('requiredField') };
      const existing = input.id ? db.suppliers.find((s) => s.id === input.id) : undefined;
      const saved: Supplier = {
        ...input,
        id: existing?.id || generateId('SUP'),
        name: input.name.trim(),
        contactPerson: input.contactPerson.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        createdAt: existing?.createdAt || nowISO(),
      };
      const nextSuppliers = existing
        ? db.suppliers.map((s) => (s.id === saved.id ? saved : s))
        : [saved, ...db.suppliers];
      persistDb({ ...db, suppliers: nextSuppliers });
      if (!existing) markTourStep('register_supplier');
      return { ok: true };
    },
    [db, persistDb, t, markTourStep]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const hasProducts = db.products.some((p) => p.supplierId === id);
      const hasPurchases = db.purchases.some((p) => p.supplierId === id);
      if (hasProducts || hasPurchases) {
        return { ok: false, error: t('supplierDeleteBlocked') };
      }
      persistDb({
        ...db,
        suppliers: db.suppliers.filter((s) => s.id !== id),
      });
      return { ok: true };
    },
    [db, persistDb, t]
  );

  const saveCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt'> & { id?: string }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      if (!input.name.trim() || !input.phone.trim()) return { ok: false, error: t('requiredField') };
      const existing = input.id ? db.customers.find((c) => c.id === input.id) : undefined;
      const saved: Customer = {
        ...input,
        id: existing?.id || generateId('CUS'),
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        createdAt: existing?.createdAt || nowISO(),
      };
      const nextCustomers = existing
        ? db.customers.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...db.customers];
      persistDb({ ...db, customers: nextCustomers });
      return { ok: true };
    },
    [db, persistDb, t]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const hasSales = db.sales.some((s) => s.customerId === id);
      if (hasSales) {
        return {
          ok: false,
          error:
            lang === 'ta'
              ? 'விற்பனை வரலாறு உள்ள வாடிக்கையாளரை நீக்க முடியாது.'
              : 'Cannot delete a customer with existing sales invoices.',
        };
      }
      persistDb({
        ...db,
        customers: db.customers.filter((c) => c.id !== id),
      });
      return { ok: true };
    },
    [db, persistDb, lang]
  );

  const savePurchase = useCallback(
    (
      input: Omit<Purchase, 'id' | 'stockApplied' | 'appliedQuantities' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: string;
      }
    ) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const res = savePurchaseWithStock(db, input);
      if (!res.ok || !res.db) {
        return { ok: false, error: res.error || 'Failed to save purchase' };
      }
      persistDb(res.db);
      markTourStep('create_purchase');
      if (res.record?.stockApplied) {
        markTourStep('receive_stock');
      }
      return { ok: true, record: res.record };
    },
    [db, persistDb, markTourStep]
  );

  const saveSale = useCallback(
    (
      input: Omit<
        Sale,
        'id' | 'stockDeducted' | 'deductedQuantities' | 'createdAt' | 'updatedAt' | 'balance' | 'paymentStatus'
      > & {
        id?: string;
        createdAt?: string;
      }
    ) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const res = saveSaleWithStock(db, input);
      if (!res.ok || !res.db) {
        return { ok: false, error: res.error || 'Failed to save sale' };
      }
      persistDb(res.db);
      if (res.record?.workflowStatus === 'Finalized') {
        markTourStep('create_sale');
      }
      return { ok: true, record: res.record };
    },
    [db, persistDb, markTourStep]
  );

  const createStockAdjustment = useCallback(
    (params: {
      date: string;
      productId: string;
      adjustmentType: AdjustmentType;
      quantity: number;
      correctionDirection?: 'increase' | 'decrease';
      reason: string;
      notes?: string;
    }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      const res = applyStockAdjustment(db, params);
      if (!res.ok || !res.db) {
        return { ok: false, error: res.error || 'Failed to adjust stock' };
      }
      persistDb(res.db);
      return { ok: true };
    },
    [db, persistDb]
  );

  const saveExpense = useCallback(
    (input: Omit<Expense, 'id' | 'createdAt'> & { id?: string }) => {
      if (!db) return { ok: false, error: 'Database not ready' };
      if (!input.description.trim() || input.amount <= 0) {
        return { ok: false, error: t('requiredField') };
      }
      const existing = input.id ? db.expenses.find((e) => e.id === input.id) : undefined;
      const saved: Expense = {
        ...input,
        id: existing?.id || generateId('EXP'),
        description: input.description.trim(),
        createdAt: existing?.createdAt || nowISO(),
      };
      const nextExpenses = existing
        ? db.expenses.map((e) => (e.id === saved.id ? saved : e))
        : [saved, ...db.expenses];
      persistDb({ ...db, expenses: nextExpenses });
      return { ok: true };
    },
    [db, persistDb, t]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      if (!db) return;
      persistDb({
        ...db,
        expenses: db.expenses.filter((e) => e.id !== id),
      });
    },
    [db, persistDb]
  );

  const updateSettings = useCallback(
    (settings: BusinessSettings) => {
      if (!db) return;
      saveLanguagePreference(settings.language);
      persistDb({ ...db, settings });
    },
    [db, persistDb]
  );

  const resetDemo = useCallback(async () => {
    const fresh = await resetDemoDatabase();
    setDb(fresh);
    setTourCompleted([]);
    notify('info', lang === 'ta' ? 'டெமோ தரவு மீட்டமைக்கப்பட்டது' : 'Demo data reset to factory sample dataset');
  }, [lang, notify]);

  return (
    <InventoryContext.Provider
      value={{
        db,
        loading,
        backendMode: getActiveBackendMode(),
        lang,
        setLanguage,
        t,
        toasts,
        notify,
        dismissToast,
        confirmDialog,
        requestConfirm,
        closeConfirm,
        tourCompleted,
        markTourStep,
        tourOpen,
        setTourOpen,
        saveProduct,
        deleteProduct,
        saveCategory,
        deleteCategory,
        reassignCategoryProducts,
        saveSupplier,
        deleteSupplier,
        saveCustomer,
        deleteCustomer,
        savePurchase,
        saveSale,
        createStockAdjustment,
        saveExpense,
        deleteExpense,
        updateSettings,
        resetDemo,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used within InventoryProvider');
  return ctx;
}
