import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Edit2, Eye, Package, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { getStockStatus } from '../services/inventoryEngine';
import { ActiveStatus, Product, ProductUnit, StockStatus } from '../types/inventory';
import { formatCurrency, generateSequentialCode } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';

const UNITS: ProductUnit[] = ['Piece', 'Box', 'Packet', 'Kg', 'Gram', 'Litre', 'Bottle', 'Meter', 'Dozen', 'Other'];
const PAGE_SIZE = 12;

export function ProductsPage() {
  const { db, lang, t, saveProduct, deleteProduct, notify, requestConfirm, markTourStep } = useInventory();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | StockStatus>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'priceAsc' | 'priceDesc' | 'stockAsc' | 'stockDesc'>('name');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewProduct, setViewProduct] = useState<Product | null>(null);
  const [formError, setFormError] = useState('');

  // Form fields
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [unit, setUnit] = useState<ProductUnit>('Piece');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [currentStock, setCurrentStock] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState('15');
  const [maxStockLevel, setMaxStockLevel] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<ActiveStatus>('Active');

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    markTourStep('browse_products');
  }, [markTourStep]);

  useEffect(() => {
    if (!db) return;
    const pid = searchParams.get('productId');
    const stockParam = searchParams.get('stock');
    if (stockParam === 'Low Stock' || stockParam === 'Out of Stock' || stockParam === 'In Stock') {
      setStockFilter(stockParam);
    }
    if (pid) {
      const target = db.products.find((p) => p.id === pid);
      if (target) {
        setViewProduct(target);
        const next = new URLSearchParams(searchParams);
        next.delete('productId');
        setSearchParams(next, { replace: true });
      }
    }
  }, [db, searchParams, setSearchParams]);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    const list = db.products.filter((p) => {
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          (p.tamilName || '').toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      if (stockFilter !== 'ALL' && getStockStatus(p) !== stockFilter) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'priceAsc') return a.sellingPrice - b.sellingPrice;
      if (sortBy === 'priceDesc') return b.sellingPrice - a.sellingPrice;
      if (sortBy === 'stockAsc') return a.currentStock - b.currentStock;
      if (sortBy === 'stockDesc') return b.currentStock - a.currentStock;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [db, search, categoryFilter, supplierFilter, stockFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!db) return null;

  const openNewModal = () => {
    setEditingId(null);
    setFormError('');
    const autoCode = generateSequentialCode(
      db.settings.productCodePrefix,
      db.products.map((p) => p.sku)
    );
    setSku(autoCode);
    setBarcode('');
    setName('');
    setTamilName('');
    setCategoryId(db.categories[0]?.id || '');
    setBrand('');
    setUnit('Piece');
    setPurchasePrice('0');
    setSellingPrice('0');
    setCurrentStock('0');
    setMinStockLevel(String(db.settings.defaultMinStockLevel || 15));
    setMaxStockLevel('');
    setSupplierId(db.suppliers[0]?.id || '');
    setDescription('');
    setImageUrl('');
    setStatus('Active');
    setFormOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setFormError('');
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setName(p.name);
    setTamilName(p.tamilName || '');
    setCategoryId(p.categoryId);
    setBrand(p.brand);
    setUnit(p.unit);
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setCurrentStock(String(p.currentStock));
    setMinStockLevel(String(p.minStockLevel));
    setMaxStockLevel(p.maxStockLevel !== undefined ? String(p.maxStockLevel) : '');
    setSupplierId(p.supplierId);
    setDescription(p.description);
    setImageUrl(p.imageUrl || '');
    setStatus(p.status);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const pPrice = parseFloat(purchasePrice);
    const sPrice = parseFloat(sellingPrice);
    const stockNum = parseInt(currentStock, 10);
    const minNum = parseInt(minStockLevel, 10);
    const maxNum = maxStockLevel.trim() ? parseInt(maxStockLevel, 10) : undefined;

    if (!sku.trim() || !name.trim() || !categoryId || !supplierId) {
      setFormError(t('requiredField'));
      return;
    }
    if (isNaN(pPrice) || pPrice < 0 || isNaN(sPrice) || sPrice < 0 || isNaN(stockNum) || stockNum < 0 || isNaN(minNum) || minNum < 0) {
      setFormError(t('negativeStockError'));
      return;
    }

    const res = saveProduct({
      id: editingId || undefined,
      sku: sku.trim(),
      barcode: barcode.trim(),
      name: name.trim(),
      tamilName: tamilName.trim(),
      categoryId,
      brand: brand.trim() || 'Standard',
      unit,
      purchasePrice: pPrice,
      sellingPrice: sPrice,
      currentStock: stockNum,
      minStockLevel: minNum,
      maxStockLevel: maxNum,
      supplierId,
      description: description.trim(),
      imageUrl: imageUrl.trim(),
      status,
    });

    if (!res.ok) {
      setFormError(res.error || 'Error saving product');
      return;
    }

    notify('success', editingId ? t('editProduct') : t('addProduct'), `${name.trim()} (${sku.trim().toUpperCase()})`);
    setFormOpen(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 sm:space-y-5 overflow-x-hidden">
      <PageHeader
        title={t('productsTitle')}
        subtitle={t('productsSubtitle')}
        actions={
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addProduct')}</span>
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={`${t('search')} (${t('productName')} / SKU)`}
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          aria-label={t('category')}
          className="w-full min-w-0 min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
        >
          <option value="ALL">{t('all')} — {t('category')}</option>
          {db.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {lang === 'ta' && c.tamilName ? c.tamilName : c.name}
            </option>
          ))}
        </select>

        <select
          value={supplierFilter}
          onChange={(e) => {
            setSupplierFilter(e.target.value);
            setPage(1);
          }}
          aria-label={t('supplier')}
          className="w-full min-w-0 min-h-[40px] px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
        >
          <option value="ALL">{t('all')} — {t('supplier')}</option>
          {db.suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value as 'ALL' | StockStatus);
              setPage(1);
            }}
            aria-label={t('status')}
            className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
          >
            <option value="ALL">{t('all')}</option>
            <option value="In Stock">{t('inStock')}</option>
            <option value="Low Stock">{t('lowStock')}</option>
            <option value="Out of Stock">{t('outOfStock')}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort"
            className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
          >
            <option value="name">A–Z</option>
            <option value="priceAsc">{t('sellingPrice')} ↑</option>
            <option value="priceDesc">{t('sellingPrice')} ↓</option>
            <option value="stockAsc">{t('currentStock')} ↑</option>
            <option value="stockDesc">{t('currentStock')} ↓</option>
          </select>
        </div>
      </div>

      {/* Product Table / Mobile Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="w-5 h-5" />}
          title={t('noRecords')}
          action={
            <button
              type="button"
              onClick={openNewModal}
              className="px-4 py-2 rounded-md bg-teal-600 text-white text-sm font-medium hover:bg-teal-700"
            >
              {t('addProduct')}
            </button>
          }
        />
      ) : (
        <>
          {/* Mobile Product Cards (< 768px) */}
          <div className="md:hidden space-y-2.5">
            {paged.map((p) => {
              const cat = db.categories.find((c) => c.id === p.categoryId);
              const sup = db.suppliers.find((s) => s.id === p.supplierId);
              const stockStat = getStockStatus(p);
              const displayName = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
              const catName = cat ? (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name) : '-';

              return (
                <article
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono font-medium text-slate-700">{p.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{translateStatus(p.unit, lang)}</span>
                      </div>
                      <h3 className="mt-0.5 text-sm font-semibold text-[#0F2544] leading-snug line-clamp-2">
                        {displayName}
                      </h3>
                    </div>
                    <div className="shrink-0">
                      <StatusTag status={stockStat} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('category')}</div>
                      <div className="font-medium text-slate-800 truncate">{catName}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('supplier')}</div>
                      <div className="font-medium text-slate-800 truncate">{sup?.name || '-'}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('purchasePriceShort')}</div>
                      <div className="font-mono tabular-nums font-medium text-slate-800 truncate">
                        {formatCurrency(p.purchasePrice, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('sellingPrice')}</div>
                      <div className="font-mono tabular-nums font-semibold text-teal-700 truncate">
                        {formatCurrency(p.sellingPrice, db.settings.currency)}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('currentStock')}</div>
                      <div className="font-mono tabular-nums font-bold text-[#0F2544]">
                        {p.currentStock}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">{t('minStockShort')}</div>
                      <div className="font-mono tabular-nums font-medium text-slate-700">
                        {p.minStockLevel}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewProduct(p)}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('viewDetails')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="flex-1 min-h-[40px] px-2.5 py-2 rounded-md border border-slate-200 bg-white text-[#0F2544] hover:bg-slate-50 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('edit')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: t('delete'),
                          message: t('deleteProductConfirm'),
                          destructive: true,
                          confirmLabel: t('delete'),
                          onConfirm: () => {
                            const res = deleteProduct(p.id);
                            if (!res.ok) notify('error', res.error || 'Error');
                            else notify('success', t('delete'), p.name);
                          },
                        })
                      }
                      aria-label={t('delete')}
                      className="min-h-[40px] px-3 py-2 rounded-md border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('delete')}</span>
                    </button>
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

          {/* Desktop & Tablet Product Table (>= 768px) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold">SKU</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('productName')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('category')}</th>
                    <th className="text-left py-3 px-4 font-semibold hidden xl:table-cell">{t('supplier')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('purchasePrice')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('sellingPrice')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('currentStock')}</th>
                    <th className="text-left py-3 px-4 font-semibold">{t('status')}</th>
                    <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((p) => {
                    const cat = db.categories.find((c) => c.id === p.categoryId);
                    const sup = db.suppliers.find((s) => s.id === p.supplierId);
                    const stockStat = getStockStatus(p);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">{p.sku}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {lang === 'ta' && p.tamilName ? p.tamilName : p.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.brand} · {translateStatus(p.unit, lang)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {cat ? (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name) : '-'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 hidden xl:table-cell">
                          {sup?.name || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCurrency(p.purchasePrice, db.settings.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatCurrency(p.sellingPrice, db.settings.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {p.currentStock}
                        </td>
                        <td className="py-3 px-4">
                          <StatusTag status={stockStat} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewProduct(p)}
                              title={t('view')}
                              className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              title={t('edit')}
                              className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-slate-100"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: t('delete'),
                                  message: t('deleteProductConfirm'),
                                  destructive: true,
                                  confirmLabel: t('delete'),
                                  onConfirm: () => {
                                    const res = deleteProduct(p.id);
                                    if (!res.ok) notify('error', res.error || 'Error');
                                    else notify('success', t('delete'), p.name);
                                  },
                                })
                              }
                              title={t('delete')}
                              className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('editProduct') : t('addProduct')}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('sku')} *</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSku(
                      generateSequentialCode(
                        db.settings.productCodePrefix,
                        db.products.map((p) => p.sku)
                      )
                    )
                  }
                  className="px-2.5 py-2 text-xs font-medium border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{t('autoGenerateSku')}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('barcode')}</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('productName')} *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('tamilProductName')}</label>
              <input
                type="text"
                value={tamilName}
                onChange={(e) => setTamilName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('category')} *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
              >
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('supplier')} *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
              >
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('brand')}</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('unit')} *</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {translateStatus(u, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('purchasePrice')} *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('sellingPrice')} *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('currentStock')} *</label>
              <input
                type="number"
                min="0"
                step="1"
                required
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('minStockLevel')} *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={minStockLevel}
                  onChange={(e) => setMinStockLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('maxStockLevel')}</label>
                <input
                  type="number"
                  min="0"
                  value={maxStockLevel}
                  onChange={(e) => setMaxStockLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ActiveStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="Active">{t('active')}</option>
                <option value="Inactive">{t('inactive')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Product Image (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-medium file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('description')}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-[#0F2544] text-white hover:bg-[#193A68]"
            >
              {t('save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Product Details Modal */}
      <Modal
        open={!!viewProduct}
        onClose={() => setViewProduct(null)}
        title={t('productDetails')}
        maxWidth="max-w-xl"
        footer={
          <button
            type="button"
            onClick={() => setViewProduct(null)}
            className="px-4 py-2 text-sm font-medium rounded-md bg-[#0F2544] text-white"
          >
            {t('close')}
          </button>
        }
      >
        {viewProduct && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-4">
              {viewProduct.imageUrl ? (
                <img
                  src={viewProduct.imageUrl}
                  alt={viewProduct.name}
                  className="w-20 h-20 object-cover rounded-md border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Package className="w-7 h-7" />
                </div>
              )}
              <div>
                <h3 className="text-base font-bold text-[#0F2544]">{viewProduct.name}</h3>
                {viewProduct.tamilName && <p className="text-sm text-slate-600">{viewProduct.tamilName}</p>}
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 font-mono">
                  <span>{viewProduct.id}</span>
                  <span>·</span>
                  <span>{viewProduct.sku}</span>
                  {viewProduct.barcode && (
                    <>
                      <span>·</span>
                      <span>{viewProduct.barcode}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
              <div>
                <div className="text-xs text-slate-500">{t('category')}</div>
                <div className="font-medium text-slate-900">
                  {db.categories.find((c) => c.id === viewProduct.categoryId)?.name || '-'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('supplier')}</div>
                <div className="font-medium text-slate-900">
                  {db.suppliers.find((s) => s.id === viewProduct.supplierId)?.name || '-'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('purchasePrice')}</div>
                <div className="font-mono font-semibold text-slate-900">
                  {formatCurrency(viewProduct.purchasePrice, db.settings.currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('sellingPrice')}</div>
                <div className="font-mono font-semibold text-teal-700">
                  {formatCurrency(viewProduct.sellingPrice, db.settings.currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('currentStock')}</div>
                <div className="font-mono font-semibold text-slate-900">
                  {viewProduct.currentStock} {translateStatus(viewProduct.unit, lang)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('stockValue')}</div>
                <div className="font-mono font-semibold text-slate-900">
                  {formatCurrency(viewProduct.currentStock * viewProduct.purchasePrice, db.settings.currency)}
                </div>
              </div>
            </div>

            {viewProduct.description && (
              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500 mb-1">{t('description')}</div>
                <p className="text-slate-700">{viewProduct.description}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
