import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CreditCard,
  Edit2,
  Eye,
  FileText,
  MoreVertical,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { deriveSalePaymentStatus } from '../services/inventoryEngine';
import { PaymentMethod, Sale, SaleItem, SaleWorkflowStatus } from '../types/inventory';
import { formatCurrency, formatDateDisplay, generateSequentialCode, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';
import { PrintableInvoice } from '../components/invoices/PrintableInvoice';

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'Credit'];
const PAGE_SIZE = 10;

type SaleSortOption = 'dateDesc' | 'dateAsc' | 'amountDesc' | 'amountAsc' | 'balanceDesc' | 'customerAsc';

export function SalesPage() {
  const { db, lang, t, saveSale, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Partially Paid' | 'Unpaid' | 'Draft' | 'Cancelled'>('ALL');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'ALL' | PaymentMethod>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SaleSortOption>('dateDesc');
  const [page, setPage] = useState(1);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const [paymentSale, setPaymentSale] = useState<Sale | null>(null);
  const [additionalPayInput, setAdditionalPayInput] = useState('0');
  const [additionalPayMethod, setAdditionalPayMethod] = useState<PaymentMethod>('Cash');
  const [paymentError, setPaymentError] = useState('');
  const [formError, setFormError] = useState('');

  // Form states
  const [salesDate, setSalesDate] = useState(todayISO());
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [items, setItems] = useState<SaleItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!openMenuId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openMenuId]);

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'ALL' ||
    paymentMethodFilter !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    sortBy !== 'dateDesc';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setPaymentMethodFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSortBy('dateDesc');
    setPage(1);
  };

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    const list = db.sales.filter((s) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Draft' && s.workflowStatus !== 'Draft') return false;
        else if (statusFilter === 'Cancelled' && s.workflowStatus !== 'Cancelled') return false;
        else if (
          statusFilter !== 'Draft' &&
          statusFilter !== 'Cancelled' &&
          (s.workflowStatus !== 'Finalized' || s.paymentStatus !== statusFilter)
        ) {
          return false;
        }
      }
      if (paymentMethodFilter !== 'ALL' && s.paymentMethod !== paymentMethodFilter) return false;
      if (dateFrom && s.salesDate < dateFrom) return false;
      if (dateTo && s.salesDate > dateTo) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'dateAsc') return a.salesDate.localeCompare(b.salesDate);
      if (sortBy === 'amountDesc') return b.totalAmount - a.totalAmount;
      if (sortBy === 'amountAsc') return a.totalAmount - b.totalAmount;
      if (sortBy === 'balanceDesc') return b.balance - a.balance;
      if (sortBy === 'customerAsc') return a.customerName.localeCompare(b.customerName);
      return b.salesDate.localeCompare(a.salesDate);
    });

    return list;
  }, [db, search, statusFilter, paymentMethodFilter, dateFrom, dateTo, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!db) return null;

  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
  const discNum = Math.max(0, parseFloat(discount) || 0);
  const taxNum = Math.max(0, parseFloat(tax) || 0);
  const totalAmount = Math.max(0, subtotal - discNum + taxNum);
  const paidNum = Math.max(0, Math.min(parseFloat(amountPaid) || 0, totalAmount));
  const balance = Math.max(0, Math.round((totalAmount - paidNum) * 100) / 100);
  const previewPayStatus = deriveSalePaymentStatus(totalAmount, paidNum);

  const searchableProducts = db.products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.tamilName || '').toLowerCase().includes(q)
    );
  });

  const openNewSale = () => {
    setOpenMenuId(null);
    setEditingSale(null);
    setFormError('');
    setSalesDate(todayISO());
    setInvoiceNumber(
      generateSequentialCode(
        db.settings.invoicePrefix,
        db.sales.map((s) => s.invoiceNumber),
        7
      )
    );
    setIsWalkIn(false);
    setCustomerId(db.customers[0]?.id || '');
    setProductSearch('');
    const inStockProd = db.products.find((p) => p.currentStock > 0) || db.products[0];
    const initialItems: SaleItem[] = inStockProd
      ? [
          {
            productId: inStockProd.id,
            productName: inStockProd.name,
            sku: inStockProd.sku,
            quantity: 1,
            unitPrice: inStockProd.sellingPrice,
            costPrice: inStockProd.purchasePrice,
            discount: 0,
            lineTotal: inStockProd.sellingPrice,
          },
        ]
      : [];
    setItems(initialItems);
    setDiscount('0');
    setTax('0');
    setAmountPaid(String(inStockProd?.sellingPrice || 0));
    setPaymentMethod('Cash');
    setNotes('');
    setFormOpen(true);
  };

  const openEditSale = (s: Sale) => {
    setOpenMenuId(null);
    if (s.workflowStatus === 'Cancelled') return;
    setEditingSale(s);
    setFormError('');
    setSalesDate(s.salesDate);
    setInvoiceNumber(s.invoiceNumber);
    setIsWalkIn(s.isWalkIn);
    setCustomerId(s.customerId || db.customers[0]?.id || '');
    setProductSearch('');
    setItems(s.items.map((it) => ({ ...it })));
    setDiscount(String(s.discount));
    setTax(String(s.tax));
    setAmountPaid(String(s.amountPaid));
    setPaymentMethod(s.paymentMethod);
    setNotes(s.notes || '');
    setFormOpen(true);
  };

  const openRecordPayment = (s: Sale) => {
    setOpenMenuId(null);
    if (s.workflowStatus !== 'Finalized' || s.balance <= 0) return;
    setPaymentSale(s);
    setAdditionalPayInput(String(s.balance));
    setAdditionalPayMethod(s.paymentMethod === 'Credit' ? 'Cash' : s.paymentMethod);
    setPaymentError('');
  };

  const addProductRow = (prodId?: string) => {
    const prod = prodId
      ? db.products.find((p) => p.id === prodId)
      : db.products.find((p) => p.currentStock > 0) || db.products[0];
    if (!prod) return;

    const existingIdx = items.findIndex((it) => it.productId === prod.id);
    if (existingIdx !== -1) {
      updateItem(existingIdx, { quantity: items[existingIdx].quantity + 1 });
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        quantity: 1,
        unitPrice: prod.sellingPrice,
        costPrice: prod.purchasePrice,
        discount: 0,
        lineTotal: prod.sellingPrice,
      },
    ]);
  };

  const updateItem = (idx: number, patch: Partial<SaleItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const merged = { ...it, ...patch };
        if (patch.productId) {
          const prod = db.products.find((p) => p.id === patch.productId);
          if (prod) {
            merged.productName = prod.name;
            merged.sku = prod.sku;
            merged.unitPrice = prod.sellingPrice;
            merged.costPrice = prod.purchasePrice;
          }
        }
        const qty = Math.max(0, Number(merged.quantity) || 0);
        const price = Math.max(0, Number(merged.unitPrice) || 0);
        const itemDisc = Math.max(0, Number(merged.discount) || 0);
        merged.lineTotal = Math.max(0, qty * price - itemDisc);
        return merged;
      })
    );
  };

  const submitSale = (workflowStatus: SaleWorkflowStatus) => {
    setFormError('');
    if (!items.length) {
      setFormError(lang === 'ta' ? 'குறைந்தபட்சம் ஒரு பொருளைச் சேர்க்கவும்.' : 'Please add at least one product.');
      return;
    }

    const customer = !isWalkIn ? db.customers.find((c) => c.id === customerId) : undefined;
    const customerName = isWalkIn ? t('walkInCustomer') : customer?.name || t('walkInCustomer');

    const res = saveSale({
      id: editingSale?.id,
      invoiceNumber: invoiceNumber.trim() || `${db.settings.invoicePrefix}${Date.now().toString().slice(-6)}`,
      salesDate,
      customerId: isWalkIn ? null : customer?.id || null,
      customerName,
      isWalkIn: isWalkIn || !customer,
      items,
      subtotal,
      discount: discNum,
      tax: taxNum,
      totalAmount,
      amountPaid: paidNum,
      paymentMethod,
      workflowStatus,
      notes: notes.trim(),
    });

    if (!res.ok) {
      setFormError(res.error || 'Unable to save sale');
      return;
    }

    notify(
      'success',
      workflowStatus === 'Draft' ? t('saveAsDraft') : t('finalizeSale'),
      `${res.record?.invoiceNumber} · ${formatCurrency(totalAmount, db.settings.currency)}`
    );
    setFormOpen(false);
  };

  const handleAdditionalPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentSale) return;
    setPaymentError('');
    const addAmt = parseFloat(additionalPayInput);
    if (!Number.isFinite(addAmt) || addAmt <= 0) {
      setPaymentError(
        lang === 'ta' ? 'சரியான கட்டணத் தொகையை உள்ளிடவும்.' : 'Please enter a valid payment amount greater than 0.'
      );
      return;
    }

    const nextPaid = Math.min(paymentSale.totalAmount, paymentSale.amountPaid + addAmt);
    const res = saveSale({
      ...paymentSale,
      amountPaid: nextPaid,
      paymentMethod: additionalPayMethod,
    });

    if (!res.ok) {
      setPaymentError(res.error || 'Error recording payment');
      return;
    }

    notify(
      'success',
      t('paymentRecordedSuccess'),
      `${paymentSale.invoiceNumber} · ${formatCurrency(addAmt, db.settings.currency)}`
    );
    if (viewSale?.id === paymentSale.id && res.record) {
      setViewSale(res.record);
    }
    setPaymentSale(null);
  };

  const handleCancelSale = (s: Sale) => {
    setOpenMenuId(null);
    if (s.workflowStatus === 'Cancelled') return;
    requestConfirm({
      title: t('cancelSale'),
      message:
        lang === 'ta'
          ? `${s.invoiceNumber} விற்பனையை ரத்து செய்து கையிருப்பைத் திரும்பச் சேர்க்கவா?`
          : `Cancel invoice ${s.invoiceNumber} and reverse deducted stock back into inventory?`,
      destructive: true,
      confirmLabel: t('confirm'),
      onConfirm: () => {
        const res = saveSale({
          ...s,
          workflowStatus: 'Cancelled',
        });
        if (!res.ok) notify('error', res.error || 'Error');
        else {
          notify('info', t('cancelled'), s.invoiceNumber);
          if (viewSale?.id === s.id && res.record) {
            setViewSale(res.record);
          }
        }
      },
    });
  };

  const viewedCustomer = viewSale?.customerId
    ? db.customers.find((c) => c.id === viewSale.customerId)
    : undefined;

  const getSalePrimaryBadge = (s: Sale): string =>
    s.workflowStatus === 'Cancelled' ? 'Cancelled' : s.workflowStatus === 'Draft' ? 'Draft' : s.paymentStatus;

  const additionalPayNum = Math.max(0, parseFloat(additionalPayInput) || 0);
  const paymentPreviewTotalPaid = paymentSale
    ? Math.min(paymentSale.totalAmount, paymentSale.amountPaid + additionalPayNum)
    : 0;
  const paymentPreviewBalance = paymentSale
    ? Math.max(0, Math.round((paymentSale.totalAmount - paymentPreviewTotalPaid) * 100) / 100)
    : 0;

  return (
    <div className="space-y-4 sm:space-y-5 overflow-x-hidden">
      <PageHeader
        title={t('salesTitle')}
        subtitle={t('salesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openNewSale}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createSale')}</span>
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <div className="col-span-2 lg:col-span-2">
            <label htmlFor="sales-search" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('search')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="sales-search"
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('searchSalePlaceholder')}
                className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="sales-status-filter" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('paymentStatus')}
            </label>
            <select
              id="sales-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as typeof statusFilter);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="ALL">{t('all')}</option>
              <option value="Paid">{t('paid')}</option>
              <option value="Partially Paid">{t('partiallyPaid')}</option>
              <option value="Unpaid">{t('unpaid')}</option>
              <option value="Draft">{t('draft')}</option>
              <option value="Cancelled">{t('cancelled')}</option>
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="sales-method-filter" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('paymentMethod')}
            </label>
            <select
              id="sales-method-filter"
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value as 'ALL' | PaymentMethod);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="ALL">{t('all')}</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {translateStatus(pm, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1 lg:col-span-2">
            <label htmlFor="sales-sort" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('sortBy')}
            </label>
            <select
              id="sales-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SaleSortOption);
                setPage(1);
              }}
              className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
            >
              <option value="dateDesc">{t('sortNewest')}</option>
              <option value="dateAsc">{t('sortOldest')}</option>
              <option value="amountDesc">{t('sortAmountDesc')}</option>
              <option value="amountAsc">{t('sortAmountAsc')}</option>
              <option value="balanceDesc">{t('sortBalanceDesc')}</option>
              <option value="customerAsc">{t('sortCustomerAsc')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-end gap-2.5 sm:gap-3 pt-1">
          <div className="min-w-0 sm:w-44">
            <label htmlFor="sales-date-from" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('dateFrom')}
            </label>
            <input
              id="sales-date-from"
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
            <label htmlFor="sales-date-to" className="block text-[11px] font-medium text-slate-600 mb-1">
              {t('dateTo')}
            </label>
            <input
              id="sales-date-to"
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

      {/* Sales List / Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="w-5 h-5" />}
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
                onClick={openNewSale}
                className="px-4 py-2 rounded-md bg-teal-600 text-white text-sm font-medium hover:bg-teal-700"
              >
                {t('createSale')}
              </button>
            )
          }
        />
      ) : (
        <>
          {/* Click-away backdrop for mobile action menu */}
          {openMenuId && (
            <div
              className="fixed inset-0 z-10 md:hidden"
              onClick={() => setOpenMenuId(null)}
              aria-hidden="true"
            />
          )}

          {/* Mobile Sales Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {paged.map((s) => {
              const primaryStatus = getSalePrimaryBadge(s);
              const menuOpen = openMenuId === s.id;
              const payColor =
                s.paymentStatus === 'Paid'
                  ? 'text-emerald-700'
                  : s.paymentStatus === 'Partially Paid'
                    ? 'text-amber-700'
                    : 'text-rose-700';

              return (
                <article
                  key={s.id}
                  className="relative bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-semibold text-[#0F2544]">{s.invoiceNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums truncate">{formatDateDisplay(s.salesDate)}</span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                        {s.customerName}
                      </h3>
                    </div>
                    <div className="shrink-0">
                      <StatusTag status={primaryStatus} />
                    </div>
                  </div>

                  {/* Card 2-Column Info Grid */}
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('itemsCount')}</div>
                      <div className="font-mono tabular-nums font-medium text-slate-800">
                        {s.items.length} {lang === 'ta' ? 'பொருட்கள்' : 'items'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('total')}</div>
                      <div className="font-mono tabular-nums font-bold text-[#0F2544] truncate">
                        {formatCurrency(s.totalAmount, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('amountPaid')}</div>
                      <div className="font-mono tabular-nums font-medium text-emerald-700 truncate">
                        {formatCurrency(s.amountPaid, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('outstandingBalance')}</div>
                      <div
                        className={`font-mono tabular-nums font-semibold truncate ${
                          s.balance > 0 && s.workflowStatus !== 'Cancelled' ? 'text-rose-700' : 'text-slate-700'
                        }`}
                      >
                        {formatCurrency(s.balance, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('paymentMethod')}</div>
                      <div className="font-medium text-slate-800 truncate">
                        {translateStatus(s.paymentMethod, lang)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('paymentStatus')}</div>
                      <div className={`font-semibold truncate ${payColor}`}>
                        {translateStatus(s.paymentStatus, lang)}
                      </div>
                    </div>
                  </div>

                  {/* Touch-friendly Card Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setViewSale(s);
                      }}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('viewDetails')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setPrintSale(s);
                      }}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-white text-[#0F2544] hover:bg-slate-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('viewInvoice')}</span>
                    </button>

                    {s.workflowStatus !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => openEditSale(s)}
                        aria-label={t('editSale')}
                        className="min-h-[40px] px-3 py-2 rounded-md border border-slate-200 bg-white text-teal-700 hover:bg-teal-50 text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('edit')}</span>
                      </button>
                    )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(menuOpen ? null : s.id)}
                        aria-label={t('moreActions')}
                        aria-expanded={menuOpen}
                        className="min-h-[40px] min-w-[40px] p-2 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {menuOpen && (
                        <div className="absolute right-0 bottom-11 z-20 w-52 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setPrintSale(s);
                            }}
                            className="w-full min-h-[40px] px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <Printer className="w-3.5 h-3.5 text-slate-500" />
                            <span>{t('printSalesInvoice')}</span>
                          </button>
                          {s.workflowStatus === 'Finalized' && s.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => openRecordPayment(s)}
                              className="w-full min-h-[40px] px-3 py-2 text-left text-teal-700 font-medium hover:bg-teal-50 flex items-center gap-2"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{t('recordPayment')}</span>
                            </button>
                          )}
                          {s.workflowStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => openEditSale(s)}
                              className="w-full min-h-[40px] px-3 py-2 text-left text-slate-800 hover:bg-slate-50 flex items-center gap-2"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                              <span>{t('editSale')}</span>
                            </button>
                          )}
                          {s.workflowStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleCancelSale(s)}
                              className="w-full min-h-[40px] px-3 py-2 text-left text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{t('cancelSale')}</span>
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

          {/* Desktop & Tablet Sales Table (>= 768px) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold">{t('date')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('invoiceNumber')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('customerName')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('total')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('balance')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('status')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatDateDisplay(s.salesDate)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-900">{s.invoiceNumber}</div>
                        <div className="font-mono text-[11px] text-slate-400">{s.id}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.customerName}</div>
                        <div className="text-xs text-slate-500">
                          {s.items.length} {lang === 'ta' ? 'பொருட்கள்' : 'items'} · {translateStatus(s.paymentMethod, lang)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        <div>{formatCurrency(s.totalAmount, db.settings.currency)}</div>
                        {s.amountPaid > 0 && s.balance > 0 && (
                          <div className="text-[11px] font-normal text-emerald-700">
                            {t('amountPaid')}: {formatCurrency(s.amountPaid, db.settings.currency)}
                          </div>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          s.balance > 0 && s.workflowStatus === 'Finalized' ? 'text-rose-700 font-semibold' : 'text-slate-500'
                        }`}
                      >
                        {formatCurrency(s.balance, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag status={getSalePrimaryBadge(s)} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {s.workflowStatus === 'Finalized' && s.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => openRecordPayment(s)}
                              className="px-2 py-1 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-medium hover:bg-teal-100 inline-flex items-center gap-1 mr-1"
                              title={t('recordPayment')}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{t('recordPayment')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewSale(s)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                            title={t('view')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {s.workflowStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => openEditSale(s)}
                              className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-slate-100"
                              title={t('edit')}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPrintSale(s)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                            title={t('printSalesInvoice')}
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {s.workflowStatus !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleCancelSale(s)}
                              className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                              title={t('cancelSale')}
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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

      {/* Create / Edit Sale Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingSale ? t('editSale') : t('createSale')}
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('salesDate')}</label>
              <input
                type="date"
                value={salesDate}
                onChange={(e) => setSalesDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('invoiceNumber')}</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">{t('customerName')}</label>
                <label className="inline-flex items-center gap-1.5 text-xs text-teal-700 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={isWalkIn}
                    onChange={(e) => setIsWalkIn(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600"
                  />
                  <span>{t('walkInCustomer')}</span>
                </label>
              </div>
              {isWalkIn ? (
                <input
                  type="text"
                  disabled
                  value={t('walkInCustomer')}
                  className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-100 text-slate-600"
                />
              ) : (
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {db.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({translateStatus(c.customerType, lang)})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Quick SKU / Name Product Search Picker */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={`${t('search')} SKU / ${t('productName')}...`}
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => addProductRow()}
                className="inline-flex items-center justify-center gap-1 min-h-[38px] px-3 py-1.5 rounded bg-[#0F2544] text-white text-xs font-medium hover:bg-[#193A68] shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addLineItem')}</span>
              </button>
            </div>
            {productSearch.trim() && (
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-200 bg-white border border-slate-200 rounded">
                {searchableProducts.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      addProductRow(p.id);
                      setProductSearch('');
                    }}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-teal-50 flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0 truncate">
                      <span className="font-mono text-slate-500 mr-2">{p.sku}</span>
                      <span className="font-medium text-slate-900">{p.name}</span>
                    </span>
                    <span className="font-mono text-slate-600 shrink-0">
                      {p.currentStock} · {formatCurrency(p.sellingPrice, db.settings.currency)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
            {items.map((item, idx) => {
              const prod = db.products.find((p) => p.id === item.productId);
              const prevDeducted = editingSale?.stockDeducted
                ? editingSale.deductedQuantities[item.productId] || 0
                : 0;
              const maxAllowed = (prod?.currentStock || 0) + prevDeducted;
              const overStock = item.quantity > maxAllowed;

              return (
                <div key={idx} className="p-3 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                  <div className="col-span-2 sm:col-span-4">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {t('productName')} (Avail: <span className="font-mono">{maxAllowed}</span>)
                    </label>
                    <select
                      value={item.productId}
                      onChange={(e) => updateItem(idx, { productId: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                    >
                      {db.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name} ({p.currentStock})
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
                      onChange={(e) => updateItem(idx, { quantity: parseInt(e.target.value, 10) || 0 })}
                      className={`w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono border rounded ${
                        overStock ? 'border-rose-500 bg-rose-50 text-rose-800' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('unitPrice')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('discount')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.discount}
                      onChange={(e) => updateItem(idx, { discount: parseFloat(e.target.value) || 0 })}
                      className="w-full min-h-[38px] px-2 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2 sm:text-right">
                    <div className="text-[11px] text-slate-500 mb-1">{t('total')}</div>
                    <div className="py-1.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {formatCurrency(item.lineTotal, db.settings.currency)}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      disabled={items.length <= 1}
                      aria-label={t('delete')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Discounts, Tax, Payments */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('discount')} (Invoice)</label>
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
            <div className="min-w-0">
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('paymentMethod')}</label>
              <select
                value={paymentMethod}
                onChange={(e) => {
                  const nextPm = e.target.value as PaymentMethod;
                  setPaymentMethod(nextPm);
                  if (nextPm === 'Credit' && !editingSale) {
                    setAmountPaid('0');
                  }
                }}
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
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="text-xs font-medium text-slate-700 truncate">{t('amountPaid')}</label>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAmountPaid(String(totalAmount))}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    {t('fullPayment')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountPaid('0')}
                    className="text-[11px] font-medium text-slate-500 hover:underline"
                  >
                    0
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-sm">
            <div>
              <div className="text-[11px] text-slate-500">{t('subtotal')}</div>
              <div className="font-mono tabular-nums font-medium">{formatCurrency(subtotal, db.settings.currency)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">{t('grandTotal')}</div>
              <div className="font-mono tabular-nums font-bold text-[#0F2544]">
                {formatCurrency(totalAmount, db.settings.currency)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">{t('outstandingBalance')}</div>
              <div className={`font-mono tabular-nums font-semibold ${balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {formatCurrency(balance, db.settings.currency)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 mb-0.5">{t('paymentStatus')}</div>
              <StatusTag status={previewPayStatus} />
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

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[40px] px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={() => submitSale('Draft')}
              className="min-h-[40px] px-4 py-2 text-sm rounded-md border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
            >
              {t('saveAsDraft')}
            </button>
            <button
              type="button"
              onClick={() => submitSale('Finalized')}
              className="min-h-[40px] px-4 py-2 text-sm rounded-md bg-teal-600 text-white hover:bg-teal-700 font-medium"
            >
              {t('finalizeSale')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Complete Sales Details Modal */}
      <Modal
        open={!!viewSale}
        onClose={() => setViewSale(null)}
        title={viewSale ? `${t('salesDetails')} — ${viewSale.invoiceNumber}` : ''}
        maxWidth="max-w-3xl"
        footer={
          viewSale && (
            <>
              {viewSale.workflowStatus === 'Finalized' && viewSale.balance > 0 && (
                <button
                  type="button"
                  onClick={() => openRecordPayment(viewSale)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{t('recordPayment')}</span>
                </button>
              )}
              {viewSale.workflowStatus !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewSale;
                    setViewSale(null);
                    openEditSale(target);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>{t('edit')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPrintSale(viewSale);
                  setViewSale(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-sm font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                <Printer className="w-4 h-4" />
                <span>{t('printSalesInvoice')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewSale(null)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium rounded-md bg-[#0F2544] text-white"
              >
                {t('close')}
              </button>
            </>
          )
        }
      >
        {viewSale && (
          <div className="space-y-4 text-sm">
            {/* Invoice Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-md border border-slate-200 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">{t('invoiceNumber')}</div>
                <div className="font-mono font-bold text-[#0F2544] mt-0.5">{viewSale.invoiceNumber}</div>
                <div className="font-mono text-[11px] text-slate-400">{viewSale.id}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('salesDate')}</div>
                <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatDateDisplay(viewSale.salesDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('workflowStatus')}</div>
                <div className="mt-1">
                  <StatusTag status={viewSale.workflowStatus} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('paymentMethod')}</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {translateStatus(viewSale.paymentMethod, lang)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('paymentStatus')}</div>
                <div className="mt-1">
                  <StatusTag status={viewSale.paymentStatus} />
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('stockDeducted')}</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {viewSale.stockDeducted ? t('yes') : t('no')}
                </div>
              </div>
            </div>

            {/* Customer Details */}
            <div className="p-3.5 rounded-md border border-slate-200 bg-white text-xs space-y-1">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                {t('customerName')}
              </div>
              <div className="text-sm font-bold text-[#0F2544]">{viewSale.customerName}</div>
              {viewedCustomer ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-slate-600">
                  <div>
                    <span className="text-slate-500">{t('customerType')}: </span>
                    <span className="text-slate-800">{translateStatus(viewedCustomer.customerType, lang)}</span>
                  </div>
                  {viewedCustomer.phone && (
                    <div>
                      <span className="text-slate-500">{t('phone')}: </span>
                      <span className="font-mono text-slate-800">{viewedCustomer.phone}</span>
                    </div>
                  )}
                  {viewedCustomer.email && (
                    <div className="truncate">
                      <span className="text-slate-500">{t('email')}: </span>
                      <span className="text-slate-800">{viewedCustomer.email}</span>
                    </div>
                  )}
                  {viewedCustomer.address && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">{t('address')}: </span>
                      <span className="text-slate-800">{viewedCustomer.address}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-500">{t('walkInCustomer')}</div>
              )}
            </div>

            {/* Mobile Product List (< 640px) */}
            <div className="sm:hidden border border-slate-200 rounded-md divide-y divide-slate-100">
              {viewSale.items.map((it, idx) => (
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
                      {it.quantity} × {formatCurrency(it.unitPrice, db.settings.currency)}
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
                    <th className="py-2.5 px-3 text-right font-semibold">{t('unitPrice')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('discount')}</th>
                    <th className="py-2.5 px-3 text-right font-semibold">{t('total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewSale.items.map((it, idx) => (
                    <tr key={`${it.productId}-${idx}`}>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{it.productName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{it.sku}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{it.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(it.unitPrice, db.settings.currency)}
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
                {viewSale.notes && (
                  <div>
                    <span className="font-semibold text-slate-700">{t('notes')}: </span>
                    <span>{viewSale.notes}</span>
                  </div>
                )}
              </div>

              <div className="w-full sm:w-72 space-y-1.5 text-xs">
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('subtotal')}</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(viewSale.subtotal, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('discount')}</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    − {formatCurrency(viewSale.discount, db.settings.currency)}
                  </span>
                </div>
                {viewSale.tax > 0 && (
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">{t('tax')}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatCurrency(viewSale.tax, db.settings.currency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-y border-slate-200 text-sm font-bold text-[#0F2544]">
                  <span>{t('grandTotal')}</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(viewSale.totalAmount, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-slate-600">{t('amountPaid')}</span>
                  <span className="font-mono tabular-nums font-medium text-emerald-700">
                    {formatCurrency(viewSale.amountPaid, db.settings.currency)}
                  </span>
                </div>
                <div className="flex justify-between py-0.5 font-semibold">
                  <span className="text-slate-700">{t('outstandingBalance')}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      viewSale.balance > 0 && viewSale.workflowStatus !== 'Cancelled'
                        ? 'text-rose-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {formatCurrency(viewSale.balance, db.settings.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Record Additional Payment Modal */}
      <Modal
        open={!!paymentSale}
        onClose={() => setPaymentSale(null)}
        title={paymentSale ? `${t('recordPayment')} — ${paymentSale.invoiceNumber}` : ''}
        maxWidth="max-w-md"
      >
        {paymentSale && (
          <form onSubmit={handleAdditionalPaymentSubmit} className="space-y-4 text-sm">
            {paymentError && (
              <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-xs">{paymentError}</div>
            )}

            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
              <div>
                <div className="text-[11px] text-slate-500">{t('grandTotal')}</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {formatCurrency(paymentSale.totalAmount, db.settings.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('alreadyPaid')}</div>
                <div className="font-mono tabular-nums font-medium text-emerald-700 mt-0.5">
                  {formatCurrency(paymentSale.amountPaid, db.settings.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">{t('outstandingBalance')}</div>
                <div className="font-mono tabular-nums font-bold text-rose-700 mt-0.5">
                  {formatCurrency(paymentSale.balance, db.settings.currency)}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">{t('additionalPayment')} *</label>
                <button
                  type="button"
                  onClick={() => setAdditionalPayInput(String(paymentSale.balance))}
                  className="text-xs font-medium text-teal-700 hover:underline"
                >
                  {t('fullPayment')}
                </button>
              </div>
              <input
                type="number"
                min="0.01"
                max={paymentSale.balance}
                step="0.01"
                required
                value={additionalPayInput}
                onChange={(e) => setAdditionalPayInput(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('paymentMethod')}</label>
              <select
                value={additionalPayMethod}
                onChange={(e) => setAdditionalPayMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PAYMENT_METHODS.filter((pm) => pm !== 'Credit').map((pm) => (
                  <option key={pm} value={pm}>
                    {translateStatus(pm, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-md border border-slate-200 bg-white text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{t('amountPaid')}</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {formatCurrency(paymentPreviewTotalPaid, db.settings.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{t('outstandingBalance')}</span>
                <span className="font-mono tabular-nums font-semibold text-rose-700">
                  {formatCurrency(paymentPreviewBalance, db.settings.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-600">{t('paymentStatus')}</span>
                <StatusTag status={deriveSalePaymentStatus(paymentSale.totalAmount, paymentPreviewTotalPaid)} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPaymentSale(null)}
                className="min-h-[40px] px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 text-sm rounded-md bg-teal-600 hover:bg-teal-700 text-white font-medium"
              >
                {t('save')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {printSale && <PrintableInvoice mode="sale" sale={printSale} onClose={() => setPrintSale(null)} />}
    </div>
  );
}
