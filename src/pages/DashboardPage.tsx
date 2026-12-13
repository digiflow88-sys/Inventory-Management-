import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, subMonths } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Package,
  PackageX,
  Plus,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { getStockStatus } from '../services/inventoryEngine';
import { Product } from '../types/inventory';
import { formatCurrency, formatDateDisplay, formatNumber, todayISO } from '../utils/formatters';
import { Modal, PageHeader, StatusTag } from '../components/ui/CommonUI';

const CHART_COLORS = ['#0F2544', '#0D9488', '#2563EB', '#475569', '#0284C7', '#059669', '#64748B', '#14B8A6'];

export function DashboardPage() {
  const { db, lang, t, markTourStep } = useInventory();
  const navigate = useNavigate();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const metrics = useMemo(() => {
    if (!db) return null;
    const today = todayISO();
    const currentMonthPrefix = today.slice(0, 7);

    const totalProducts = db.products.length;
    const totalStockValue = db.products.reduce((s, p) => s + p.currentStock * p.purchasePrice, 0);

    const lowStockItems = db.products.filter((p) => getStockStatus(p) === 'Low Stock');
    const outOfStockItems = db.products.filter((p) => getStockStatus(p) === 'Out of Stock');

    const finalizedSales = db.sales.filter((s) => s.workflowStatus === 'Finalized');
    const todaysSales = finalizedSales
      .filter((s) => s.salesDate === today)
      .reduce((sum, s) => sum + s.totalAmount, 0);
    const monthlySales = finalizedSales
      .filter((s) => s.salesDate.startsWith(currentMonthPrefix))
      .reduce((sum, s) => sum + s.totalAmount, 0);

    const activePurchases = db.purchases.filter((p) => p.status !== 'Cancelled' && p.status !== 'Draft');

    // Last 6 months Sales vs Purchases comparison
    const monthlySeries = Array.from({ length: 6 }, (_, i) => {
      const refDate = subMonths(new Date(), 5 - i);
      const monthKey = format(refDate, 'yyyy-MM');
      const monthLabel = format(refDate, 'MMM');
      const salesSum = finalizedSales
        .filter((s) => s.salesDate.startsWith(monthKey))
        .reduce((sum, s) => sum + s.totalAmount, 0);
      const purchaseSum = activePurchases
        .filter((p) => p.purchaseDate.startsWith(monthKey))
        .reduce((sum, p) => sum + p.totalAmount, 0);
      return {
        month: monthLabel,
        sales: Math.round(salesSum),
        purchases: Math.round(purchaseSum),
      };
    });

    // Stock Value by Category (top 6 categories for compact mobile/desktop readability)
    const stockByCategory = db.categories
      .map((cat) => {
        const label = lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name;
        const value = db.products
          .filter((p) => p.categoryId === cat.id)
          .reduce((sum, p) => sum + p.currentStock * p.purchasePrice, 0);
        return {
          name: label,
          shortName: label.length > 15 ? label.slice(0, 14) + '…' : label,
          value: Math.round(value),
        };
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    return {
      totalProducts,
      totalStockValue,
      lowStockItems,
      outOfStockItems,
      todaysSales,
      monthlySales,
      monthlySeries,
      stockByCategory,
      recentSales: db.sales.slice(0, 5),
      recentPurchases: db.purchases.slice(0, 5),
      recentMovements: db.movements.slice(0, 5),
    };
  }, [db, lang]);

  if (!db || !metrics) return null;
  const currency = db.settings.currency;

  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    tone: string;
    to?: string;
  }> = [
    {
      label: t('kpi_totalProducts'),
      value: formatNumber(metrics.totalProducts),
      sub: t('active'),
      tone: 'text-[#0F2544]',
      to: '/products',
    },
    {
      label: t('kpi_totalStockValue'),
      value: formatCurrency(metrics.totalStockValue, currency),
      sub: 'WAC',
      tone: 'text-teal-700',
      to: '/stock',
    },
    {
      label: t('kpi_lowStockItems'),
      value: formatNumber(metrics.lowStockItems.length),
      sub: t('lowStock'),
      tone: metrics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700',
      to: '/products?stock=Low+Stock',
    },
    {
      label: t('kpi_outOfStockItems'),
      value: formatNumber(metrics.outOfStockItems.length),
      sub: t('outOfStock'),
      tone: metrics.outOfStockItems.length > 0 ? 'text-rose-700' : 'text-emerald-700',
      to: '/products?stock=Out+of+Stock',
    },
    {
      label: t('kpi_todaysSales'),
      value: formatCurrency(metrics.todaysSales, currency),
      sub: formatDateDisplay(todayISO()),
      tone: 'text-teal-700',
      to: '/sales',
    },
    {
      label: t('kpi_monthlySales'),
      value: formatCurrency(metrics.monthlySales, currency),
      sub: format(new Date(), 'MMM yyyy'),
      tone: 'text-[#0F2544]',
      to: '/reports',
    },
  ];

  const handleAlertProductClick = (product: Product) => {
    markTourStep('check_low_stock');
    setSelectedProduct(product);
  };

  return (
    <div className="space-y-4 sm:space-y-5 overflow-x-hidden">
      <PageHeader
        title={t('dashboardTitle')}
        subtitle={t('dashboardSubtitle')}
        actions={
          <>
            <Link
              to="/purchases"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t('createPurchase')}</span>
            </Link>
            <Link
              to="/sales"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('createSale')}</span>
            </Link>
          </>
        }
      />

      {/* 6 Core KPI Cards: 2-col compact on mobile, 3-col on tablet, single 6-col row on xl desktop */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            to={card.to || '/'}
            className="bg-white border border-slate-200 hover:border-teal-600/40 rounded-lg p-3 sm:p-3.5 flex flex-col justify-between transition-colors min-w-0"
          >
            <div className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{card.label}</div>
            <div
              className={`mt-1.5 text-base sm:text-lg font-bold tabular-nums tracking-tight truncate ${card.tone}`}
            >
              {card.value}
            </div>
            <div className="mt-1 text-[11px] text-slate-400 truncate">{card.sub}</div>
          </Link>
        ))}
      </section>

      {/* Two Primary Charts Side by Side (Compact Height) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
              {t('chart_salesVsPurchases')}
            </h2>
            <Link
              to="/reports"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1"
            >
              <span>{t('nav_reports')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="h-48 sm:h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlySeries} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  width={44}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="sales" name={t('nav_sales')} fill="#0D9488" radius={[3, 3, 0, 0]} />
                <Bar dataKey="purchases" name={t('nav_purchases')} fill="#0F2544" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
              {t('chart_stockByCategory')}
            </h2>
            <Link
              to="/stock"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1"
            >
              <span>{t('nav_stock')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="h-48 sm:h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.stockByCategory}
                layout="vertical"
                margin={{ top: 2, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={106}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="value" name={t('stockValue')} radius={[0, 3, 3, 0]}>
                  {metrics.stockByCategory.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Prominent Stock Alerts (Clickable to open Product Record) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
                {t('section_lowStockAlerts')}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">({metrics.lowStockItems.length})</span>
            </div>
            <Link
              to="/products?stock=Low+Stock"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 px-1"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {metrics.lowStockItems.length === 0 ? (
            <p className="p-4 text-xs sm:text-sm text-slate-500">{t('noRecords')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.lowStockItems.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleAlertProductClick(p)}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-medium text-slate-900 truncate">
                      {lang === 'ta' && p.tamilName ? p.tamilName : p.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {p.sku} · Min: {p.minStockLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-amber-700">
                      {p.currentStock}
                    </span>
                    <StatusTag status="Low Stock" />
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <PackageX className="w-4 h-4 text-rose-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
                {t('section_outOfStockAlerts')}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">({metrics.outOfStockItems.length})</span>
            </div>
            <Link
              to="/products?stock=Out+of+Stock"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 px-1"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {metrics.outOfStockItems.length === 0 ? (
            <p className="p-4 text-xs sm:text-sm text-slate-500">{t('noRecords')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.outOfStockItems.slice(0, 5).map((p) => {
                const sup = db.suppliers.find((s) => s.id === p.supplierId);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleAlertProductClick(p)}
                    className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-medium text-slate-900 truncate">
                        {lang === 'ta' && p.tamilName ? p.tamilName : p.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        <span className="font-mono">{p.sku}</span>
                        {sup && <span> · {sup.name}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusTag status="Out of Stock" />
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Activities: Latest 5 Sales, Latest 5 Purchases, Latest 5 Stock Movements */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Latest 5 Sales */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingCart className="w-4 h-4 text-teal-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
                {t('section_recentSales')}
              </h2>
            </div>
            <Link
              to="/sales"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 px-1"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.recentSales.map((s) => (
              <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-medium text-slate-900 truncate">{s.customerName}</div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {s.invoiceNumber} · {formatDateDisplay(s.salesDate)}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <div className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900">
                    {formatCurrency(s.totalAmount, currency)}
                  </div>
                  <div>
                    <StatusTag
                      status={
                        s.workflowStatus === 'Cancelled'
                          ? 'Cancelled'
                          : s.workflowStatus === 'Draft'
                            ? 'Draft'
                            : s.paymentStatus
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest 5 Purchases */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#0F2544] shrink-0" />
              <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
                {t('section_recentPurchases')}
              </h2>
            </div>
            <Link
              to="/purchases"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 px-1"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.recentPurchases.map((p) => (
              <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-medium text-slate-900 truncate">{p.supplierName}</div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {p.invoiceNumber} · {formatDateDisplay(p.purchaseDate)}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <div className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900">
                    {formatCurrency(p.totalAmount, currency)}
                  </div>
                  <div>
                    <StatusTag status={p.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest 5 Stock Movements */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden min-w-0">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ArrowLeftRight className="w-4 h-4 text-teal-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-semibold text-[#0F2544] truncate">
                {t('section_recentMovements')}
              </h2>
            </div>
            <Link
              to="/stock"
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 px-1"
            >
              <span>{t('viewAll')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.recentMovements.map((m) => (
              <div key={m.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-medium text-slate-900 truncate">{m.productName}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {m.movementType} · <span className="font-mono">{m.referenceLabel}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`font-mono tabular-nums text-xs sm:text-sm font-bold ${
                      m.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400">
                    {t('newQty')}: {m.newStock}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Record Quick-View Modal for Alert Items */}
      <Modal
        open={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        title={t('productDetails')}
        maxWidth="max-w-lg"
        footer={
          selectedProduct && (
            <>
              <button
                type="button"
                onClick={() => {
                  const id = selectedProduct.id;
                  setSelectedProduct(null);
                  navigate(`/products?productId=${encodeURIComponent(id)}`);
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('openProduct')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedProduct(null);
                  navigate('/purchases');
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm font-medium rounded-md bg-teal-600 text-white hover:bg-teal-700"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t('createPurchase')}</span>
              </button>
            </>
          )
        }
      >
        {selectedProduct && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0F2544] truncate">{selectedProduct.name}</h3>
                  <StatusTag status={getStockStatus(selectedProduct)} />
                </div>
                {selectedProduct.tamilName && <p className="text-xs text-slate-600 mt-0.5">{selectedProduct.tamilName}</p>}
                <div className="mt-1 text-xs font-mono text-slate-500">
                  {selectedProduct.id} · {selectedProduct.sku}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs sm:text-sm">
              <div>
                <div className="text-xs text-slate-500">{t('category')}</div>
                <div className="font-medium text-slate-900">
                  {db.categories.find((c) => c.id === selectedProduct.categoryId)?.name || '-'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('supplier')}</div>
                <div className="font-medium text-slate-900">
                  {db.suppliers.find((s) => s.id === selectedProduct.supplierId)?.name || '-'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('currentStock')}</div>
                <div className="font-mono font-bold text-slate-900">
                  {selectedProduct.currentStock} {translateStatus(selectedProduct.unit, lang)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('minStockLevel')}</div>
                <div className="font-mono font-medium text-slate-700">{selectedProduct.minStockLevel}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('purchasePrice')}</div>
                <div className="font-mono font-semibold text-slate-900">
                  {formatCurrency(selectedProduct.purchasePrice, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">{t('sellingPrice')}</div>
                <div className="font-mono font-semibold text-teal-700">
                  {formatCurrency(selectedProduct.sellingPrice, currency)}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
