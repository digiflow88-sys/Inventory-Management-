import React, { useMemo, useState } from 'react';
import { Ban, Edit2, Eye, Plus, Printer, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { PaymentMethod, Sale, SaleItem, SaleWorkflowStatus } from '../types/inventory';
import { formatCurrency, formatDateDisplay, generateSequentialCode, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';
import { PrintableInvoice } from '../components/invoices/PrintableInvoice';

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'Credit'];
const PAGE_SIZE = 10;

export function SalesPage() {
  const { db, lang, t, saveSale, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Partially Paid' | 'Unpaid' | 'Draft' | 'Cancelled'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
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

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.sales.filter((s) => {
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
      if (dateFrom && s.salesDate < dateFrom) return false;
      if (dateTo && s.salesDate > dateTo) return false;
      if (!q) return true;
      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
      );
    });
  }, [db, search, statusFilter, dateFrom, dateTo]);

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

  const handleCancelSale = (s: Sale) => {
    requestConfirm({
      title: t('cancel'),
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
        else notify('info', t('cancelled'), s.invoiceNumber);
      },
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('salesTitle')}
        subtitle={t('salesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openNewSale}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createSale')}</span>
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={`${t('search')} (${t('invoiceNumber')} / ${t('customerName')})`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as typeof statusFilter);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="ALL">{t('all')} — {t('status')}</option>
          <option value="Paid">{t('paid')}</option>
          <option value="Partially Paid">{t('partiallyPaid')}</option>
          <option value="Unpaid">{t('unpaid')}</option>
          <option value="Draft">{t('draft')}</option>
          <option value="Cancelled">{t('cancelled')}</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
      </div>

      {/* Sales Table */}
      {filtered.length === 0 ? (
        <EmptyState icon={<ShoppingCart className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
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
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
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
                      {formatCurrency(s.totalAmount, db.settings.currency)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                        s.balance > 0 && s.workflowStatus === 'Finalized' ? 'text-rose-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(s.balance, db.settings.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag
                        status={
                          s.workflowStatus === 'Cancelled'
                            ? 'Cancelled'
                            : s.workflowStatus === 'Draft'
                              ? 'Draft'
                              : s.paymentStatus
                        }
                      />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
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
                            title={t('cancel')}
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('salesDate')}</label>
              <input
                type="date"
                value={salesDate}
                onChange={(e) => setSalesDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('invoiceNumber')}</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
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
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-100 text-slate-600"
                />
              ) : (
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => addProductRow()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0F2544] text-white text-xs font-medium hover:bg-[#193A68] shrink-0"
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
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-teal-50 flex items-center justify-between"
                  >
                    <span>
                      <span className="font-mono text-slate-500 mr-2">{p.sku}</span>
                      <span className="font-medium text-slate-900">{p.name}</span>
                    </span>
                    <span className="font-mono text-slate-600">
                      Stock: {p.currentStock} · {formatCurrency(p.sellingPrice, db.settings.currency)}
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
                <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {t('productName')} (Avail: <span className="font-mono">{maxAllowed}</span>)
                    </label>
                    <select
                      value={item.productId}
                      onChange={(e) => updateItem(idx, { productId: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                    >
                      {db.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name} ({p.currentStock})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('quantity')}</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, { quantity: parseInt(e.target.value, 10) || 0 })}
                      className={`w-full px-2.5 py-1.5 text-sm font-mono border rounded ${
                        overStock ? 'border-rose-500 bg-rose-50 text-rose-800' : 'border-slate-300'
                      }`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('unitPrice')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('discount')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.discount}
                      onChange={(e) => updateItem(idx, { discount: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="sm:col-span-2 text-right">
                    <div className="text-[11px] text-slate-500 mb-1">{t('total')}</div>
                    <div className="py-1.5 font-mono text-sm font-semibold text-slate-900">
                      {formatCurrency(item.lineTotal, db.settings.currency)}
                    </div>
                  </div>
                  <div className="sm:col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      disabled={items.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Discounts, Tax, Payments */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('discount')} (Invoice)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('tax')}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('paymentMethod')}</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {translateStatus(pm, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">{t('amountPaid')}</label>
                <button
                  type="button"
                  onClick={() => setAmountPaid(String(totalAmount))}
                  className="text-[11px] font-medium text-teal-700 hover:underline"
                >
                  Full
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-sm">
            <div>
              <span className="text-xs text-slate-500">{t('subtotal')}: </span>
              <span className="font-mono font-medium">{formatCurrency(subtotal, db.settings.currency)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500">{t('total')}: </span>
              <span className="font-mono font-bold text-[#0F2544]">
                {formatCurrency(totalAmount, db.settings.currency)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500">{t('balance')}: </span>
              <span className={`font-mono font-semibold ${balance > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                {formatCurrency(balance, db.settings.currency)}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('notes')}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={() => submitSale('Draft')}
              className="px-4 py-2 text-sm rounded-md border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200"
            >
              {t('saveAsDraft')}
            </button>
            <button
              type="button"
              onClick={() => submitSale('Finalized')}
              className="px-4 py-2 text-sm rounded-md bg-teal-600 text-white hover:bg-teal-700 font-medium"
            >
              {t('finalizeSale')}
            </button>
          </div>
        </div>
      </Modal>

      {/* View Sale Modal */}
      <Modal
        open={!!viewSale}
        onClose={() => setViewSale(null)}
        title={viewSale ? `${t('salesInvoice')} — ${viewSale.invoiceNumber}` : ''}
        maxWidth="max-w-2xl"
        footer={
          viewSale && (
            <>
              <button
                type="button"
                onClick={() => {
                  setPrintSale(viewSale);
                  setViewSale(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                <Printer className="w-4 h-4" />
                <span>{t('printSalesInvoice')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewSale(null)}
                className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
              >
                {t('close')}
              </button>
            </>
          )
        }
      >
        {viewSale && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">{t('customerName')}: </span>
                <span className="font-semibold text-slate-900">{viewSale.customerName}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('date')}: </span>
                <span>{formatDateDisplay(viewSale.salesDate)}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('paymentMethod')}: </span>
                <span>{translateStatus(viewSale.paymentMethod, lang)}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('status')}: </span>
                <StatusTag
                  status={
                    viewSale.workflowStatus === 'Cancelled'
                      ? 'Cancelled'
                      : viewSale.workflowStatus === 'Draft'
                        ? 'Draft'
                        : viewSale.paymentStatus
                  }
                />
              </div>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 text-left">{t('productName')}</th>
                  <th className="py-2 px-3 text-right">{t('quantity')}</th>
                  <th className="py-2 px-3 text-right">{t('unitPrice')}</th>
                  <th className="py-2 px-3 text-right">{t('total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewSale.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900">{it.productName}</div>
                      <div className="font-mono text-slate-400">{it.sku}</div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{it.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatCurrency(it.unitPrice, db.settings.currency)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">
                      {formatCurrency(it.lineTotal, db.settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-col items-end gap-1 pt-2 border-t border-slate-200 text-xs">
              <div>
                {t('total')}:{' '}
                <span className="font-mono font-bold text-sm text-[#0F2544]">
                  {formatCurrency(viewSale.totalAmount, db.settings.currency)}
                </span>
              </div>
              <div>
                {t('amountPaid')}:{' '}
                <span className="font-mono text-emerald-700">
                  {formatCurrency(viewSale.amountPaid, db.settings.currency)}
                </span>
              </div>
              <div>
                {t('balance')}:{' '}
                <span className="font-mono text-rose-700">
                  {formatCurrency(viewSale.balance, db.settings.currency)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {printSale && <PrintableInvoice mode="sale" sale={printSale} onClose={() => setPrintSale(null)} />}
    </div>
  );
}
