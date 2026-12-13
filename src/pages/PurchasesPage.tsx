import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit2,
  Eye,
  MoreVertical,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { isPurchaseReceivedStatus } from '../services/inventoryEngine';
import { PaymentMethod, Purchase, PurchaseItem, PurchaseStatus } from '../types/inventory';
import { formatCurrency, formatDateDisplay, generateSequentialCode, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';
import { PrintableInvoice } from '../components/invoices/PrintableInvoice';

const PURCHASE_STATUSES: PurchaseStatus[] = ['Draft', 'Received', 'Partially Paid', 'Paid', 'Cancelled'];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'Credit'];
const PAGE_SIZE = 10;

type DerivedPaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid' | 'Cancelled';
type PurchaseSortOption = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc' | 'supplierAsc';

function getPurchasePaymentStatus(p: Purchase): DerivedPaymentStatus {
  if (p.status === 'Cancelled') return 'Cancelled';
  if (p.status === 'Paid' || (p.totalAmount > 0 && p.amountPaid + 0.001 >= p.totalAmount)) return 'Paid';
  if (p.status === 'Partially Paid' || p.amountPaid > 0) return 'Partially Paid';
  return 'Unpaid';
}

function getPurchaseReceivingStatus(p: Purchase): 'Received' | 'Draft' | 'Cancelled' {
  if (p.status === 'Cancelled') return 'Cancelled';
  return isPurchaseReceivedStatus(p.status) ? 'Received' : 'Draft';
}

function getPurchaseBalance(p: Purchase): number {
  if (p.status === 'Cancelled') return 0;
  return Math.max(0, Math.round((p.totalAmount - p.amountPaid) * 100) / 100);
}

export function PurchasesPage() {
  const { db, lang, t, savePurchase, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'ALL' | 'Paid' | 'Partially Paid' | 'Unpaid'>('ALL');
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState<'ALL' | PurchaseStatus>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<PurchaseSortOption>('dateDesc');
  const [page, setPage] = useState(1);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [viewPurchase, setViewPurchase] = useState<Purchase | null>(null);
  const [printPurchase, setPrintPurchase] = useState<Purchase | null>(null);
  const [formError, setFormError] = useState('');

  // Form states
  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [supplierId, setSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');
  const [status, setStatus] = useState<PurchaseStatus>('Received');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!openMenuId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openMenuId]);

  const hasActiveFilters =
    search.trim() !== '' ||
    supplierFilter !== 'ALL' ||
    paymentStatusFilter !== 'ALL' ||
    purchaseStatusFilter !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    sortBy !== 'dateDesc';

  const resetFilters = () => {
    setSearch('');
    setSupplierFilter('ALL');
    setPaymentStatusFilter('ALL');
    setPurchaseStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSortBy('dateDesc');
    setPage(1);
  };

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    const list = db.purchases.filter((p) => {
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      if (purchaseStatusFilter !== 'ALL' && p.status !== purchaseStatusFilter) return false;
      if (paymentStatusFilter !== 'ALL' && getPurchasePaymentStatus(p) !== paymentStatusFilter) return false;
      if (dateFrom && p.purchaseDate < dateFrom) return false;
      if (dateTo && p.purchaseDate > dateTo) return false;
      if (!q) return true;
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'dateAsc') return a.purchaseDate.localeCompare(b.purchaseDate);
      if (sortBy === 'amountDesc') return b.totalAmount - a.totalAmount;
      if (sortBy === 'amountAsc') return a.totalAmount - b.totalAmount;
      if (sortBy === 'supplierAsc') return a.supplierName.localeCompare(b.supplierName);
      return b.purchaseDate.localeCompare(a.purchaseDate);
    });

    return list;
  }, [db, search, supplierFilter, paymentStatusFilter, purchaseStatusFilter, dateFrom, dateTo, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!db) return null;

  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
  const discNum = Math.max(0, parseFloat(discount) || 0);
  const taxNum = Math.max(0, parseFloat(tax) || 0);
  const totalAmount = Math.max(0, subtotal - discNum + taxNum);

  const openNew = () => {
    setOpenMenuId(null);
    setEditingPurchase(null);
    setFormError('');
    setPurchaseDate(todayISO());
    setSupplierId(db.suppliers[0]?.id || '');
    setInvoiceNumber(
      generateSequentialCode(
        'PINV-',
        db.purchases.map((p) => p.invoiceNumber),
        4
      )
    );
    const firstProd = db.products[0];
    setItems(
      firstProd
        ? [
            {
              productId: firstProd.id,
              productName: firstProd.name,
              sku: firstProd.sku,
              quantity: 10,
              purchasePrice: firstProd.purchasePrice,
              discount: 0,
              lineTotal: 10 * firstProd.purchasePrice,
            },
          ]
        : []
    );
    setDiscount('0');
    setTax(
      db.settings.taxEnabled
        ? String(Math.round(((firstProd?.purchasePrice || 0) * 10 * db.settings.defaultTaxRate) / 100))
        : '0'
    );
    setAmountPaid('0');
    setStatus('Received');
    setPaymentMethod('Bank Transfer');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (p: Purchase) => {
    setOpenMenuId(null);
    setEditingPurchase(p);
    setFormError('');
    setPurchaseDate(p.purchaseDate);
    setSupplierId(p.supplierId);
    setInvoiceNumber(p.invoiceNumber);
    setItems(p.items.map((it) => ({ ...it })));
    setDiscount(String(p.discount));
    setTax(String(p.tax));
    setAmountPaid(String(p.amountPaid));
    setStatus(p.status);
    setPaymentMethod(p.paymentMethod);
    setNotes(p.notes || '');
    setFormOpen(true);
  };

  const addLineItem = () => {
    const prod = db.products[0];
    if (!prod) return;
    setItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        quantity: 1,
        purchasePrice: prod.purchasePrice,
        discount: 0,
        lineTotal: prod.purchasePrice,
      },
    ]);
  };

  const updateLineItem = (idx: number, patch: Partial<PurchaseItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const merged = { ...it, ...patch };
        if (patch.productId) {
          const prod = db.products.find((p) => p.id === patch.productId);
          if (prod) {
            merged.productName = prod.name;
            merged.sku = prod.sku;
            if (patch.purchasePrice === undefined) merged.purchasePrice = prod.purchasePrice;
          }
        }
        const qty = Math.max(0, Number(merged.quantity) || 0);
        const price = Math.max(0, Number(merged.purchasePrice) || 0);
        const lineDisc = Math.max(0, Number(merged.discount) || 0);
        merged.lineTotal = Math.max(0, qty * price - lineDisc);
        return merged;
      })
    );
  };

  const removeLineItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const supplier = db.suppliers.find((s) => s.id === supplierId);
    if (!supplier) {
      setFormError(t('requiredField'));
      return;
    }
    if (!items.length) {
      setFormError(lang === 'ta' ? 'குறைந்தபட்சம் ஒரு பொருளைச் சேர்க்கவும்.' : 'Add at least one product line.');
      return;
    }

    const paidVal = status === 'Paid' ? totalAmount : Math.max(0, parseFloat(amountPaid) || 0);

    const res = savePurchase({
      id: editingPurchase?.id,
      purchaseDate,
      supplierId: supplier.id,
      supplierName: supplier.name,
      invoiceNumber: invoiceNumber.trim() || `PINV-${Date.now().toString().slice(-5)}`,
      items,
      subtotal,
      discount: discNum,
      tax: taxNum,
      totalAmount,
      amountPaid: paidVal,
      status,
      paymentMethod,
      notes: notes.trim(),
    });

    if (!res.ok) {
      setFormError(res.error || 'Error saving purchase');
      return;
    }

    notify(
      'success',
      editingPurchase ? t('editPurchase') : t('createPurchase'),
      `${res.record?.invoiceNumber} · ${translateStatus(status, lang)}`
    );
    setFormOpen(false);
  };

  const handleQuickReceive = (p: Purchase) => {
    setOpenMenuId(null);
    if (p.status !== 'Draft' || p.stockApplied) return;
    requestConfirm({
      title: t('receiveStock'),
      message:
        lang === 'ta'
          ? `${p.invoiceNumber} கொள்முதலுக்கான சரக்கை கையிருப்பில் சேர்க்கவா?`
          : `Mark ${p.invoiceNumber} as Received and add item quantities to inventory stock?`,
      confirmLabel: t('receiveStock'),
      onConfirm: () => {
        const res = savePurchase({
          ...p,
          status: 'Received',
        });
        if (!res.ok) notify('error', res.error || 'Error');
        else {
          notify('success', t('receiveStock'), p.invoiceNumber);
          if (viewPurchase?.id === p.id && res.record) {
            setViewPurchase(res.record);
          }
        }
      },
    });
  };

  const handleCancelPurchase = (p: Purchase) => {
    setOpenMenuId(null);
    if (p.status === 'Cancelled') return;
    requestConfirm({
      title: t('cancelPurchase'),
      message: p.stockApplied ? t('cancelPurchaseConfirm') : t('cancelDraftConfirm'),
      destructive: true,
      confirmLabel: t('cancelPurchase'),
      onConfirm: () => {
        const res = savePurchase({
          ...p,
          status: 'Cancelled',
        });
        if (!res.ok) notify('error', res.error || 'Error');
        else {
          notify('success', t('purchaseCancelledSuccess'), p.invoiceNumber);
          if (viewPurchase?.id === p.id && res.record) {
            setViewPurchase(res.record);
          }
        }
      },
    });
  };

  const viewedSupplier = viewPurchase
    ? db.suppliers.find((s) => s.id === viewPurchase.supplierId)
    : undefined;

  return (
    <div className="space-y-4 sm:space-y-5 overflow-x-hidden">
      <PageHeader
        title={t('purchasesTitle')}
        subtitle={t('purchasesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createPurchase')}</span>
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <div className="col-span-2 lg:col-span-2">
            <label htmlFor="purchase-search" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('search')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="purchase-search"
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('searchPurchasePlaceholder')}
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-supplier-filter" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('supplier')}
            </label>
            <select
              id="purchase-supplier-filter"
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="ALL">{t('all')}</option>
              {db.suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-status-filter" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('purchaseStatus')}
            </label>
            <select
              id="purchase-status-filter"
              value={purchaseStatusFilter}
              onChange={(e) => {
                setPurchaseStatusFilter(e.target.value as 'ALL' | PurchaseStatus);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="ALL">{t('all')}</option>
              {PURCHASE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {translateStatus(st, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-payment-filter" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('paymentStatus')}
            </label>
            <select
              id="purchase-payment-filter"
              value={paymentStatusFilter}
              onChange={(e) => {
                setPaymentStatusFilter(e.target.value as 'ALL' | 'Paid' | 'Partially Paid' | 'Unpaid');
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="ALL">{t('all')}</option>
              <option value="Paid">{t('paid')}</option>
              <option value="Partially Paid">{t('partiallyPaid')}</option>
              <option value="Unpaid">{t('unpaid')}</option>
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="purchase-sort" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('sortBy')}
            </label>
            <select
              id="purchase-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as PurchaseSortOption);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="dateDesc">{t('sortNewest')}</option>
              <option value="dateAsc">{t('sortOldest')}</option>
              <option value="amountDesc">{t('sortAmountDesc')}</option>
              <option value="amountAsc">{t('sortAmountAsc')}</option>
              <option value="supplierAsc">{t('sortSupplierAsc')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-end gap-2.5 sm:gap-3 pt-1">
          <div className="min-w-0 sm:w-44">
            <label htmlFor="purchase-date-from" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('dateFrom')}
            </label>
            <input
              id="purchase-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="min-w-0 sm:w-44">
            <label htmlFor="purchase-date-to" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('dateTo')}
            </label>
            <input
              id="purchase-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            />
          </div>
          {hasActiveFilters && (
            <div className="col-span-2 sm:col-span-1 sm:ml-auto">
              <button
                type="button"
                onClick={resetFilters}
                className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('reset')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Purchases List / Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="w-5 h-5" />}
          title={t('noRecords')}
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
              >
                {t('reset')}
              </button>
            ) : (
              <button
                type="button"
                onClick={openNew}
                className="px-4 py-2 rounded-md bg-teal-600 text-white text-sm font-medium hover:bg-teal-700"
              >
                {t('createPurchase')}
              </button>
            )
          }
        />
      ) : (
        <>
          {/* Transparent click-away backdrop when mobile action menu is open */}
          {openMenuId && (
            <div
              className="fixed inset-0 z-10 md:hidden"
              onClick={() => setOpenMenuId(null)}
              aria-hidden="true"
            />
          )}

          {/* Mobile Purchase Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {paged.map((p) => {
              const payStatus = getPurchasePaymentStatus(p);
              const recStatus = getPurchaseReceivingStatus(p);
              const menuOpen = openMenuId === p.id;
              const payColor =
                payStatus === 'Paid'
                  ? 'text-emerald-700'
                  : payStatus === 'Partially Paid'
                    ? 'text-amber-700'
                    : payStatus === 'Cancelled'
                      ? 'text-slate-500'
                      : 'text-rose-700';

              return (
                <article
                  key={p.id}
                  className="relative bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5"
                >
                  {/* Card Top: Invoice # + Date + Supplier + Status */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-[#0F2544]">{p.invoiceNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums truncate">{formatDateDisplay(p.purchaseDate)}</span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                        {p.supplierName}
                      </h3>
                    </div>
                    <div className="shrink-0">
                      <StatusTag status={p.status} />
                    </div>
                  </div>

                  {/* Card 2-Column Info Grid */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('itemsCount')}</div>
                      <div className="font-mono tabular-nums font-medium text-slate-800">
                        {p.items.length} {lang === 'ta' ? 'பொருட்கள்' : 'items'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('total')}</div>
                      <div className="font-mono tabular-nums font-bold text-[#0F2544] truncate">
                        {formatCurrency(p.totalAmount, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('paymentMethod')}</div>
                      <div className="font-medium text-slate-800 truncate">
                        {translateStatus(p.paymentMethod, lang)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('paymentStatus')}</div>
                      <div className={`font-semibold truncate ${payColor}`}>
                        {translateStatus(payStatus, lang)}
                      </div>
                    </div>
                    <div className="col-span-2 flex items-center justify-between pt-1 border-t border-slate-50">
                      <span className="text-[11px] text-slate-500">{t('receivingStatus')}</span>
                      <span
                        className={`text-xs font-semibold ${
                          recStatus === 'Received'
                            ? 'text-emerald-700'
                            : recStatus === 'Cancelled'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {translateStatus(recStatus, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Touch-friendly Card Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setViewPurchase(p);
                      }}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('viewDetails')}</span>
                    </button>

                    {p.status === 'Draft' ? (
                      <button
                        type="button"
                        onClick={() => handleQuickReceive(p)}
                        className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('receiveStock')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-white text-[#0F2544] hover:bg-slate-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('edit')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setPrintPurchase(p);
                      }}
                      aria-label={t('printPurchaseInvoice')}
                      className="min-h-[40px] px-3 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('print')}</span>
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(menuOpen ? null : p.id)}
                        aria-label={t('moreActions')}
                        aria-expanded={menuOpen}
                        className="min-h-[40px] min-w-[40px] p-2 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {menuOpen && (
                        <div className="absolute right-0 bottom-11 z-20 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="w-full min-h-[40px] px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                            <span>{t('editPurchase')}</span>
                          </button>
                          {p.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => handleQuickReceive(p)}
                              className="w-full min-h-[40px] px-3 py-2 text-left text-teal-700 font-medium hover:bg-teal-50 flex items-center gap-2"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('receiveStock')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setPrintPurchase(p);
                            }}
                            className="w-full min-h-[40px] px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Printer className="w-3.5 h-3.5 text-slate-500" />
                            <span>{t('printPurchaseInvoice')}</span>
                          </button>
                          {p.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleCancelPurchase(p)}
                              className="w-full min-h-[40px] px-3 py-2 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{t('cancelPurchase')}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            <div className="bg-white border border-slate-200 rounded-lg px-3.5 pb-3.5">
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          </div>

          {/* Desktop & Tablet Purchases Table (>= 768px) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold">{t('date')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('invoiceNumber')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('supplierName')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('total')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('status')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((p) => {
                    const balance = getPurchaseBalance(p);
                    const payStatus = getPurchasePaymentStatus(p);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDateDisplay(p.purchaseDate)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs font-semibold text-slate-900">{p.invoiceNumber}</div>
                          <div className="font-mono text-[11px] text-slate-400">{p.id}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{p.supplierName}</div>
                          <div className="text-xs text-slate-500">
                            {p.items.length} {lang === 'ta' ? 'பொருட்கள்' : 'items'} · {translateStatus(p.paymentMethod, lang)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums font-semibold text-slate-900">
                            {formatCurrency(p.totalAmount, db.settings.currency)}
                          </div>
                          {balance > 0 && (
                            <div className="font-mono tabular-nums text-[11px] text-rose-600">
                              {t('balance')}: {formatCurrency(balance, db.settings.currency)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <StatusTag status={p.status} />
                            <span className="text-[11px] text-slate-500">
                              {t('paymentStatus')}: {translateStatus(payStatus, lang)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {p.status === 'Draft' && (
                              <button
                                type="button"
                                onClick={() => handleQuickReceive(p)}
                                className="px-2 py-1 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-medium hover:bg-teal-100 inline-flex items-center gap-1 mr-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{t('receiveStock')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setViewPurchase(p)}
                              className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                              title={t('view')}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-slate-100"
                              title={t('edit')}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintPurchase(p)}
                              className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                              title={t('printPurchaseInvoice')}
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {p.status !== 'Cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleCancelPurchase(p)}
                                className="p-1.5 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                                title={t('cancelPurchase')}
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          </div>
        </>
      )}

      {/* Create / Edit Purchase Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPurchase ? t('editPurchase') : t('createPurchase')}
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('supplier')} *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('purchaseDate')} *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('invoiceNumber')} *</label>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">{t('nav_products')}</span>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded bg-[#0F2544] text-white text-xs font-medium hover:bg-[#193A68] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addLineItem')}</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <div key={idx} className="p-3 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                  <div className="col-span-2 sm:col-span-5">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('productName')}</label>
                    <select
                      value={item.productId}
                      onChange={(e) => updateLineItem(idx, { productId: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                    >
                      {db.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('quantity')}</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity}
                      onChange={(e) => updateLineItem(idx, { quantity: parseInt(e.target.value, 10) || 0 })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('purchasePrice')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.purchasePrice}
                      onChange={(e) => updateLineItem(idx, { purchasePrice: parseFloat(e.target.value) || 0 })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2 sm:text-right">
                    <div className="text-[11px] text-slate-500 mb-1">{t('total')}</div>
                    <div className="py-1.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {formatCurrency(item.lineTotal, db.settings.currency)}
                    </div>
                  </div>
                  <div className="col-span-1 sm:col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      disabled={items.length <= 1}
                      aria-label={t('delete')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals & Status */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                className="w-full min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PURCHASE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {translateStatus(st, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('paymentMethod')}</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {translateStatus(pm, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('discount')}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('tax')}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('amountPaid')}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={status === 'Paid' ? totalAmount : amountPaid}
                disabled={status === 'Paid'}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-100"
              />
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">{t('grandTotal')}</span>
              <span className="text-lg font-mono tabular-nums font-bold text-[#0F2544]">
                {formatCurrency(totalAmount, db.settings.currency)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('notes')}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[40px] px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button type="submit" className="min-h-[40px] px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white">
              {t('save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete View Purchase Details Modal */}
      <Modal
        open={!!viewPurchase}
        onClose={() => setViewPurchase(null)}
        title={viewPurchase ? `${t('purchaseDetails')} — ${viewPurchase.invoiceNumber}` : ''}
        maxWidth="max-w-3xl"
        footer={
          viewPurchase && (
            <>
              {viewPurchase.status === 'Draft' && (
                <button
                  type="button"
                  onClick={() => handleQuickReceive(viewPurchase)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('receiveStock')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = viewPurchase;
                  setViewPurchase(null);
                  openEdit(target);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                <Edit2 className="w-4 h-4" />
                <span>{t('edit')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintPurchase(viewPurchase);
                  setViewPurchase(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                <Printer className="w-4 h-4" />
                <span>{t('printPurchaseInvoice')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewPurchase(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium rounded-md bg-[#0F2544] text-white"
              >
                {t('close')}
              </button>
            </>
          )
        }
      >
        {viewPurchase && (
          <div className="space-y-4 text-sm">
            {/* Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-md border border-slate-200 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">{t('invoiceNumber')}</div>
                <div className="font-mono font-bold text-[#0F2544] mt-0.5">{viewPurchase.invoiceNumber}</div>
                <div className="font-mono text-[11px] text-slate-400">{viewPurchase.id}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('purchaseDate')}</div>
                <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatDateDisplay(viewPurchase.purchaseDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('purchaseStatus')}</div>
                <div className="mt-1">
                  <StatusTag status={viewPurchase.status} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('paymentMethod')}</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {translateStatus(viewPurchase.paymentMethod, lang)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('paymentStatus')}</div>
                <div className="mt-1">
                  <StatusTag status={getPurchasePaymentStatus(viewPurchase)} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('stockApplied')}</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {viewPurchase.stockApplied ? t('yes') : t('no')}
                </div>
              </div>
            </div>

            {/* Supplier Details */}
            <div className="p-3.5 rounded-md border border-slate-200 bg-white text-xs space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {t('supplier')}
              </div>
              <div className="text-sm font-bold text-[#0F2544]">{viewPurchase.supplierName}</div>
              {viewedSupplier && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-slate-600">
                  {viewedSupplier.contactPerson && (
                    <div>
                      <span className="text-slate-500">{t('contactPerson')}: </span>
                      <span className="text-slate-800">{viewedSupplier.contactPerson}</span>
                    </div>
                  )}
                  {viewedSupplier.phone && (
                    <div>
                      <span className="text-slate-500">{t('phone')}: </span>
                      <span className="font-mono text-slate-800">{viewedSupplier.phone}</span>
                    </div>
                  )}
                  {viewedSupplier.email && (
                    <div className="truncate">
                      <span className="text-slate-500">{t('email')}: </span>
                      <span className="text-slate-800">{viewedSupplier.email}</span>
                    </div>
                  )}
                  {viewedSupplier.businessRegNo && (
                    <div>
                      <span className="text-slate-500">{t('businessRegNo')}: </span>
                      <span className="font-mono text-slate-800">{viewedSupplier.businessRegNo}</span>
                    </div>
                  )}
                  {viewedSupplier.address && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">{t('address')}: </span>
                      <span className="text-slate-800">{viewedSupplier.address}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Product List (< 640px) */}
            <div className="sm:hidden border border-slate-200 rounded-md divide-y divide-slate-100">
              {viewPurchase.items.map((it, idx) => (
                <div key={`${it.productId}-${idx}`} className="p-3 space-y-1 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">{it.productName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{it.sku}</div>
                    </div>
                    <div className="font-mono tabular-nums font-bold text-[#0F2544] shrink-0">
                      {formatCurrency(it.lineTotal, db.settings.currency)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1">
                    <span className="font-mono tabular-nums">
                      {it.quantity} × {formatCurrency(it.purchasePrice, db.settings.currency)}
                    </span>
                    {it.discount > 0 && (
                      <span className="font-mono tabular-nums text-slate-500">
                        {t('discount')}: −{formatCurrency(it.discount, db.settings.currency)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop/Tablet Product Table (>= 640px) */}
            <div className="hidden sm:block border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">{t('productName')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('quantity')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('purchasePriceShort')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('discount')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewPurchase.items.map((it, idx) => (
                    <tr key={`${it.productId}-${idx}`}>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{it.productName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{it.sku}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{it.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(it.purchasePrice, db.settings.currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(it.discount, db.settings.currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(it.lineTotal, db.settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Payment Breakdown */}
            <div className="flex flex-col sm:flex-row justify-between gap-4 pt-3 border-t border-slate-200">
              <div className="text-xs text-slate-600">
                {viewPurchase.notes && (
                  <div>
                    <span className="font-semibold text-slate-700">{t('notes')}: </span>
                    <span>{viewPurchase.notes}</span>
                  </div>
                )}
              </div>

              <div className="w-full sm:w-72 space-y-1.5 text-xs">
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('subtotal')}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(viewPurchase.subtotal, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('discount')}</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    − {formatCurrency(viewPurchase.discount, db.settings.currency)}
                  </span>
                </div>
                {viewPurchase.tax > 0 && (
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">{t('tax')}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatCurrency(viewPurchase.tax, db.settings.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-y border-slate-200 text-sm font-bold text-[#0F2544]">
                  <span>{t('grandTotal')}</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(viewPurchase.totalAmount, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('amountPaid')}</span>
                  <span className="font-mono tabular-nums font-medium text-emerald-700">
                    {formatCurrency(viewPurchase.amountPaid, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5 font-semibold">
                  <span className="text-slate-700">{t('outstandingBalance')}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      getPurchaseBalance(viewPurchase) > 0 ? 'text-rose-700' : 'text-slate-700'
                    }`}
                  >
                    {formatCurrency(getPurchaseBalance(viewPurchase), db.settings.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {printPurchase && (
        <PrintableInvoice mode="purchase" purchase={printPurchase} onClose={() => setPrintPurchase(null)} />
      )}
    </div>
  );
}
