import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit2, Eye, Plus, Printer, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { PaymentMethod, Purchase, PurchaseItem, PurchaseStatus } from '../types/inventory';
import { formatCurrency, formatDateDisplay, generateSequentialCode, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';
import { PrintableInvoice } from '../components/invoices/PrintableInvoice';

const PURCHASE_STATUSES: PurchaseStatus[] = ['Draft', 'Received', 'Partially Paid', 'Paid', 'Cancelled'];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'Credit'];
const PAGE_SIZE = 10;

export function PurchasesPage() {
  const { db, lang, t, savePurchase, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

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

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.purchases.filter((p) => {
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      if (dateFrom && p.purchaseDate < dateFrom) return false;
      if (dateTo && p.purchaseDate > dateTo) return false;
      if (!q) return true;
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q)
      );
    });
  }, [db, search, supplierFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!db) return null;

  const subtotal = items.reduce((s, it) => s + it.lineTotal, 0);
  const discNum = Math.max(0, parseFloat(discount) || 0);
  const taxNum = Math.max(0, parseFloat(tax) || 0);
  const totalAmount = Math.max(0, subtotal - discNum + taxNum);

  const openNew = () => {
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
        else notify('success', t('receiveStock'), p.invoiceNumber);
      },
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('purchasesTitle')}
        subtitle={t('purchasesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('createPurchase')}</span>
          </button>
        }
      />

      {/* Filters */}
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
            placeholder={`${t('search')} (${t('invoiceNumber')} / ${t('supplier')})`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={supplierFilter}
          onChange={(e) => {
            setSupplierFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="ALL">{t('all')} — {t('supplier')}</option>
          {db.suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          aria-label={t('dateFrom')}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          aria-label={t('dateTo')}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
      </div>

      {/* Purchases Table */}
      {filtered.length === 0 ? (
        <EmptyState icon={<ShoppingBag className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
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
                {paged.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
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
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(p.totalAmount, db.settings.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={p.status} />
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('supplier')} *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('invoiceNumber')} *</label>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">{t('nav_products')}</span>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F2544] text-white text-xs font-medium hover:bg-[#193A68]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addLineItem')}</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('productName')}</label>
                    <select
                      value={item.productId}
                      onChange={(e) => updateLineItem(idx, { productId: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                    >
                      {db.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.sku} — {p.name}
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
                      onChange={(e) => updateLineItem(idx, { quantity: parseInt(e.target.value, 10) || 0 })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-1">{t('purchasePrice')}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.purchasePrice}
                      onChange={(e) => updateLineItem(idx, { purchasePrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded"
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
                      onClick={() => removeLineItem(idx)}
                      disabled={items.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PURCHASE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {translateStatus(st, lang)}
                  </option>
                ))}
              </select>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('discount')}</label>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('amountPaid')}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={status === 'Paid' ? totalAmount : amountPaid}
                disabled={status === 'Paid'}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-100"
              />
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">{t('total')}</span>
              <span className="text-lg font-mono font-bold text-[#0F2544]">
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
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white">
              {t('save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Purchase Details Modal */}
      <Modal
        open={!!viewPurchase}
        onClose={() => setViewPurchase(null)}
        title={viewPurchase ? `${t('purchaseInvoice')} — ${viewPurchase.invoiceNumber}` : ''}
        maxWidth="max-w-2xl"
        footer={
          viewPurchase && (
            <>
              <button
                type="button"
                onClick={() => {
                  setPrintPurchase(viewPurchase);
                  setViewPurchase(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                <Printer className="w-4 h-4" />
                <span>{t('printPurchaseInvoice')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewPurchase(null)}
                className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
              >
                {t('close')}
              </button>
            </>
          )
        }
      >
        {viewPurchase && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">{t('supplierName')}: </span>
                <span className="font-semibold text-slate-900">{viewPurchase.supplierName}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('date')}: </span>
                <span>{formatDateDisplay(viewPurchase.purchaseDate)}</span>
              </div>
              <div>
                <span className="text-slate-500">{t('status')}: </span>
                <StatusTag status={viewPurchase.status} />
              </div>
              <div>
                <span className="text-slate-500">Stock Applied: </span>
                <span className="font-medium">{viewPurchase.stockApplied ? 'Yes' : 'No'}</span>
              </div>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 text-left">{t('productName')}</th>
                  <th className="py-2 px-3 text-right">{t('quantity')}</th>
                  <th className="py-2 px-3 text-right">{t('purchasePrice')}</th>
                  <th className="py-2 px-3 text-right">{t('total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewPurchase.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900">{it.productName}</div>
                      <div className="font-mono text-slate-400">{it.sku}</div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{it.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      {formatCurrency(it.purchasePrice, db.settings.currency)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold">
                      {formatCurrency(it.lineTotal, db.settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end text-sm font-bold text-[#0F2544] pt-2 border-t border-slate-200">
              {t('total')}: {formatCurrency(viewPurchase.totalAmount, db.settings.currency)}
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
