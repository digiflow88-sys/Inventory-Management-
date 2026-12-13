import React, { useEffect, useMemo, useState } from 'react';
import { Boxes, Eye, History, Search } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { getStockStatus } from '../services/inventoryEngine';
import { Product, StockStatus } from '../types/inventory';
import { formatCurrency, formatDateTimeDisplay, formatNumber } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';

const PAGE_SIZE = 12;

export function StockManagementPage() {
  const { db, lang, t, markTourStep } = useInventory();

  const [tab, setTab] = useState<'overview' | 'movements'>('overview');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StockStatus>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'valueDesc' | 'qtyAsc' | 'qtyDesc'>('name');
  const [page, setPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    markTourStep('view_stock');
  }, [markTourStep]);

  const filteredProducts = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    const list = db.products.filter((p) => {
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && getStockStatus(p) !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.tamilName || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'valueDesc') return b.currentStock * b.purchasePrice - a.currentStock * a.purchasePrice;
      if (sortBy === 'qtyAsc') return a.currentStock - b.currentStock;
      if (sortBy === 'qtyDesc') return b.currentStock - a.currentStock;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [db, search, categoryFilter, statusFilter, sortBy]);

  const filteredMovements = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.movements.filter(
      (m) =>
        !q ||
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.referenceLabel.toLowerCase().includes(q) ||
        m.movementType.toLowerCase().includes(q)
    );
  }, [db, search]);

  if (!db) return null;

  const totalInventoryQty = db.products.reduce((s, p) => s + p.currentStock, 0);
  const totalInventoryValue = db.products.reduce((s, p) => s + p.currentStock * p.purchasePrice, 0);

  const activeTotal = tab === 'overview' ? filteredProducts.length : filteredMovements.length;
  const totalPages = Math.max(1, Math.ceil(activeTotal / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const pagedMovements = filteredMovements.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('stockTitle')}
        subtitle={t('stockSubtitle')}
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-md">
            <button
              type="button"
              onClick={() => {
                setTab('overview');
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                tab === 'overview' ? 'bg-white text-[#0F2544] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('nav_stock')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('movements');
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors inline-flex items-center gap-1.5 ${
                tab === 'movements' ? 'bg-white text-[#0F2544] shadow-xs' : 'text-slate-600'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>{t('movementHistory')}</span>
            </button>
          </div>
        }
      />

      {/* Valuation Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">{t('kpi_totalStockQty')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F2544]">
            {formatNumber(totalInventoryQty)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">{t('kpi_totalStockValue')}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-teal-700">
            {formatCurrency(totalInventoryValue, db.settings.currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">{t('wacMethodNote')}</div>
          <div className="mt-1 text-xs text-slate-600 leading-relaxed">
            {lang === 'ta'
              ? 'ஒவ்வொரு கொள்முதல் பெறுதலிலும் சராசரி அடக்க விலை தானாகப் புதுப்பிக்கப்படும்.'
              : 'Unit cost updates automatically on each received purchase using Weighted Average Cost.'}
          </div>
        </div>
      </div>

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
            placeholder={`${t('search')} (${t('productName')} / SKU)`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        {tab === 'overview' && (
          <>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">{t('all')} — {t('category')}</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ta' && c.tamilName ? c.tamilName : c.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | StockStatus);
                setPage(1);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">{t('all')} — {t('status')}</option>
              <option value="In Stock">{t('inStock')}</option>
              <option value="Low Stock">{t('lowStock')}</option>
              <option value="Out of Stock">{t('outOfStock')}</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="name">A–Z</option>
              <option value="valueDesc">{t('stockValue')} ↓</option>
              <option value="qtyAsc">{t('currentStock')} ↑</option>
              <option value="qtyDesc">{t('currentStock')} ↓</option>
            </select>
          </>
        )}
      </div>

      {/* Table */}
      {activeTotal === 0 ? (
        <EmptyState icon={<Boxes className="w-5 h-5" />} title={t('noRecords')} />
      ) : tab === 'overview' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">{t('productName')}</th>
                  <th className="text-left py-3 px-4 font-semibold">SKU</th>
                  <th className="text-left py-3 px-4 font-semibold hidden md:table-cell">{t('category')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('currentStock')}</th>
                  <th className="text-right py-3 px-4 font-semibold hidden sm:table-cell">{t('minStockLevel')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('purchasePrice')}</th>
                  <th className="text-right py-3 px-4 font-semibold hidden lg:table-cell">{t('sellingPrice')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('stockValue')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('status')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedProducts.map((p) => {
                  const cat = db.categories.find((c) => c.id === p.categoryId);
                  const val = p.currentStock * p.purchasePrice;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {lang === 'ta' && p.tamilName ? p.tamilName : p.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.sku}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 hidden md:table-cell">{cat?.name || '-'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                        {p.currentStock}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 hidden sm:table-cell">
                        {p.minStockLevel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(p.purchasePrice, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 hidden lg:table-cell whitespace-nowrap">
                        {formatCurrency(p.sellingPrice, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F2544] whitespace-nowrap">
                        {formatCurrency(val, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag status={getStockStatus(p)} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(p)}
                          className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                          title={t('movementHistory')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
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
              totalItems={activeTotal}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">{t('date')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('productName')}</th>
                  <th className="text-left py-3 px-4 font-semibold">Type</th>
                  <th className="text-left py-3 px-4 font-semibold">Ref</th>
                  <th className="text-right py-3 px-4 font-semibold">Delta</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('newQty')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('notes')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTimeDisplay(m.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{m.productName}</div>
                      <div className="font-mono text-xs text-slate-400">{m.sku}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{m.movementType}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{m.referenceLabel}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        m.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{m.newStock}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{m.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={activeTotal}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </div>
        </div>
      )}

      {/* Product Stock Movement Detail Modal */}
      <Modal
        open={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        title={selectedProduct ? `${selectedProduct.name} (${selectedProduct.sku}) — ${t('movementHistory')}` : ''}
        maxWidth="max-w-3xl"
        footer={
          <button
            type="button"
            onClick={() => setSelectedProduct(null)}
            className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
          >
            {t('close')}
          </button>
        }
      >
        {selectedProduct && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 rounded border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">{t('currentStock')}</div>
                <div className="font-mono font-bold text-base text-[#0F2544]">{selectedProduct.currentStock}</div>
              </div>
              <div>
                <div className="text-slate-500">{t('purchasePrice')} (WAC)</div>
                <div className="font-mono font-semibold text-base">
                  {formatCurrency(selectedProduct.purchasePrice, db.settings.currency)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t('stockValue')}</div>
                <div className="font-mono font-semibold text-base text-teal-700">
                  {formatCurrency(selectedProduct.currentStock * selectedProduct.purchasePrice, db.settings.currency)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">{t('date')}</th>
                    <th className="py-2 px-3 text-left">Type</th>
                    <th className="py-2 px-3 text-left">Ref</th>
                    <th className="py-2 px-3 text-right">Delta</th>
                    <th className="py-2 px-3 text-right">{t('newQty')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.movements
                    .filter((m) => m.productId === selectedProduct.id)
                    .map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-3 whitespace-nowrap">{formatDateTimeDisplay(m.date)}</td>
                        <td className="py-2 px-3">{m.movementType}</td>
                        <td className="py-2 px-3 font-mono">{m.referenceLabel}</td>
                        <td
                          className={`py-2 px-3 text-right font-mono font-semibold ${
                            m.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">{m.newStock}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
