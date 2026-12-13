import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus, Printer, Search } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { AdjustmentType } from '../types/inventory';
import { formatDateDisplay, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, StatusTag } from '../components/ui/CommonUI';

const ADJUSTMENT_TYPES: AdjustmentType[] = [
  'Stock Increase',
  'Stock Decrease',
  'Damaged Goods',
  'Expired Goods',
  'Opening Stock',
  'Correction',
];

export function StockAdjustmentsPage() {
  const { db, lang, t, createStockAdjustment, notify } = useInventory();

  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [productId, setProductId] = useState('');
  const [adjustmentType, setAdjustmentType] = useState<AdjustmentType>('Stock Increase');
  const [correctionDirection, setCorrectionDirection] = useState<'increase' | 'decrease'>('increase');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.adjustments.filter((a) => {
      if (productFilter !== 'ALL' && a.productId !== productFilter) return false;
      if (dateFrom && a.date < dateFrom) return false;
      if (dateTo && a.date > dateTo) return false;
      if (!q) return true;
      return (
        a.id.toLowerCase().includes(q) ||
        a.productName.toLowerCase().includes(q) ||
        a.sku.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    });
  }, [db, search, productFilter, dateFrom, dateTo]);

  if (!db) return null;

  const selectedProd = db.products.find((p) => p.id === productId);
  const qtyNum = Math.max(0, parseInt(quantity, 10) || 0);
  const isIncrease =
    adjustmentType === 'Stock Increase' ||
    adjustmentType === 'Opening Stock' ||
    (adjustmentType === 'Correction' && correctionDirection === 'increase');
  const previewNewQty = selectedProd
    ? selectedProd.currentStock + (isIncrease ? qtyNum : -qtyNum)
    : 0;

  const openModal = () => {
    setDate(todayISO());
    setProductId(db.products[0]?.id || '');
    setAdjustmentType('Stock Increase');
    setCorrectionDirection('increase');
    setQuantity('1');
    setReason('');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createStockAdjustment({
      date,
      productId,
      adjustmentType,
      quantity: qtyNum,
      correctionDirection,
      reason,
      notes,
    });
    if (!res.ok) {
      setFormError(res.error || 'Error');
      return;
    }
    notify('success', t('createAdjustment'), `${selectedProd?.name} (${isIncrease ? '+' : '-'}${qtyNum})`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('adjustmentsTitle')}
        subtitle={t('adjustmentsSubtitle')}
        actions={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              <span>{t('printAdjustmentReport')}</span>
            </button>
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>{t('createAdjustment')}</span>
            </button>
          </div>
        }
      />

      {/* Print Header */}
      <div className="hidden print:block pb-4 border-b border-slate-300">
        <div className="text-lg font-bold text-[#0F2544]">{db.settings.businessName}</div>
        <div className="text-sm font-semibold">{t('adjustmentsTitle')}</div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t('search')}...`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="ALL">{t('all')} — {t('productName')}</option>
          {db.products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.sku} — {p.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
      </div>

      {/* Adjustments Table */}
      {filtered.length === 0 ? (
        <EmptyState icon={<ArrowLeftRight className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">ID</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('date')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('productName')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('adjustmentType')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('previousQty')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('adjustedQty')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('newQty')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('reason')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{a.id}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateDisplay(a.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{a.productName}</div>
                      <div className="font-mono text-xs text-slate-400">{a.sku}</div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusTag status={a.adjustmentType} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {a.previousQuantity}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        a.signedDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {a.signedDelta >= 0 ? `+${a.signedDelta}` : a.signedDelta}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {a.newQuantity}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      <div>{a.reason}</div>
                      {a.notes && <div className="text-slate-400">{a.notes}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Adjustment Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('createAdjustment')} maxWidth="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('date')} *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('adjustmentType')} *</label>
              <select
                value={adjustmentType}
                onChange={(e) => setAdjustmentType(e.target.value as AdjustmentType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {ADJUSTMENT_TYPES.map((at) => (
                  <option key={at} value={at}>
                    {translateStatus(at, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {adjustmentType === 'Correction' && (
            <div className="flex items-center gap-4 text-sm">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="corrDir"
                  checked={correctionDirection === 'increase'}
                  onChange={() => setCorrectionDirection('increase')}
                />
                <span>{t('adj_StockIncrease')} (+)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="corrDir"
                  checked={correctionDirection === 'decrease'}
                  onChange={() => setCorrectionDirection('decrease')}
                />
                <span>{t('adj_StockDecrease')} (−)</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('productName')} *</label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {db.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} ({t('currentStock')}: {p.currentStock})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md items-center">
            <div>
              <div className="text-[11px] text-slate-500">{t('previousQty')}</div>
              <div className="font-mono font-semibold text-slate-900">{selectedProd?.currentStock ?? 0}</div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">{t('adjustedQty')} *</label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
              />
            </div>
            <div>
              <div className="text-[11px] text-slate-500">{t('newQty')}</div>
              <div
                className={`font-mono font-bold ${
                  previewNewQty < 0 ? 'text-rose-700' : 'text-teal-700'
                }`}
              >
                {previewNewQty}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('reason')} *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Physical cycle count difference, damaged carton..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('notes')}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
    </div>
  );
}
