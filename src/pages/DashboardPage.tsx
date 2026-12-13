import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { format, parseISO, subMonths, startOfMonth, endOfMonth } from 'date-fns';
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
import { AlertTriangle, ArrowRight, PackageX, Plus, ShoppingBag, ShoppingCart } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { getStockStatus } from '../services/inventoryEngine';
import { formatCurrency, formatDateDisplay, formatNumber, todayISO } from '../utils/formatters';
import { PageHeader, StatusTag } from '../components/ui/CommonUI';

const CHART_COLORS = ['#0F2544', '#0D9488', '#2563EB', '#475569', '#0284C7', '#059669', '#64748B', '#14B8A6'];

export function DashboardPage() {
  const { db, lang, t, markTourStep } = useInventory();

  const metrics = useMemo(() => {
    if (!db) return null;
    const today = todayISO();
    const currentMonthPrefix = today.slice(0, 7); // YYYY-MM

    const totalProducts = db.products.length;
    const totalCategories = db.categories.length;
    const totalStockQty = db.products.reduce((s, p) => s + p.currentStock, 0);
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
    const monthlyPurchases = activePurchases
      .filter((p) => p.purchaseDate.startsWith(currentMonthPrefix))
      .reduce((sum, p) => sum + p.totalAmount, 0);

    // Last 6 months series
    const monthlySeries = Array.from({ length: 6 }, (_, i) => {
      const refDate = subMonths(new Date(), 5 - i);
      const monthKey = format(refDate, 'yyyy-MM');
      const monthLabel = format(refDate, 'MMM yy');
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

    // Stock Value by Category
    const stockByCategory = db.categories
      .map((cat) => {
        const value = db.products
          .filter((p) => p.categoryId === cat.id)
          .reduce((sum, p) => sum + p.currentStock * p.purchasePrice, 0);
        return {
          name: lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name,
          shortName: (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name).slice(0, 18),
          value: Math.round(value),
        };
      })
      .sort((a, b) => b.value - a.value);

    // Top Selling Products (by revenue)
    const productSalesMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const sale of finalizedSales) {
      for (const item of sale.items) {
        const prev = productSalesMap.get(item.productId) || {
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        prev.qty += item.quantity;
        prev.revenue += item.lineTotal;
        productSalesMap.set(item.productId, prev);
      }
    }
    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
      .map((p) => ({
        name: p.name.length > 22 ? p.name.slice(0, 22) + '…' : p.name,
        revenue: Math.round(p.revenue),
        qty: p.qty,
      }));

    return {
      totalProducts,
      totalCategories,
      totalStockQty,
      totalStockValue,
      lowStockItems,
      outOfStockItems,
      todaysSales,
      monthlySales,
      monthlyPurchases,
      monthlySeries,
      stockByCategory,
      topProducts,
      recentSales: db.sales.slice(0, 6),
      recentPurchases: db.purchases.slice(0, 6),
      recentMovements: db.movements.slice(0, 8),
    };
  }, [db, lang]);

  if (!db || !metrics) return null;
  const currency = db.settings.currency;

  const kpiCards = [
    { label: t('kpi_totalProducts'), value: formatNumber(metrics.totalProducts), sub: `${metrics.totalCategories} ${t('kpi_totalCategories')}`, tone: 'text-[#0F2544]' },
    { label: t('kpi_totalCategories'), value: formatNumber(metrics.totalCategories), sub: t('active'), tone: 'text-[#0F2544]' },
    { label: t('kpi_totalStockQty'), value: formatNumber(metrics.totalStockQty), sub: t('wacMethodNote').split(':')[0], tone: 'text-[#0F2544]' },
    { label: t('kpi_totalStockValue'), value: formatCurrency(metrics.totalStockValue, currency), sub: 'WAC Valuation', tone: 'text-teal-700' },
    { label: t('kpi_lowStockItems'), value: formatNumber(metrics.lowStockItems.length), sub: t('lowStock'), tone: metrics.lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700' },
    { label: t('kpi_outOfStockItems'), value: formatNumber(metrics.outOfStockItems.length), sub: t('outOfStock'), tone: metrics.outOfStockItems.length > 0 ? 'text-rose-700' : 'text-emerald-700' },
    { label: t('kpi_todaysSales'), value: formatCurrency(metrics.todaysSales, currency), sub: formatDateDisplay(todayISO()), tone: 'text-teal-700' },
    { label: t('kpi_monthlySales'), value: formatCurrency(metrics.monthlySales, currency), sub: format(new Date(), 'MMMM yyyy'), tone: 'text-[#0F2544]' },
    { label: t('kpi_monthlyPurchases'), value: formatCurrency(metrics.monthlyPurchases, currency), sub: format(new Date(), 'MMMM yyyy'), tone: 'text-[#0F2544]' },
  ];

  // suppress unused imports if not needed
  void parseISO;
  void startOfMonth;
  void endOfMonth;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dashboardTitle')}
        subtitle={t('dashboardSubtitle')}
        actions={
          <>
            <Link
              to="/purchases"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t('createPurchase')}</span>
            </Link>
            <Link
              to="/sales"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('createSale')}</span>
            </Link>
          </>
        }
      />

      {/* 9 KPI Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
          >
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className={`mt-2 text-xl sm:text-2xl font-bold tabular-nums tracking-tight ${card.tone}`}>
              {card.value}
            </div>
            <div className="mt-1.5 text-xs text-slate-400 truncate">{card.sub}</div>
          </div>
        ))}
      </section>

      {/* Primary Charts Row: Sales vs Purchases + Monthly Sales & Purchases */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Sales & Purchase Comparison */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#0F2544] mb-4">{t('chart_salesVsPurchases')}</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="sales" name={t('nav_sales')} fill="#0D9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="purchases" name={t('nav_purchases')} fill="#0F2544" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stock Value by Category */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#0F2544] mb-4">{t('chart_stockByCategory')}</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.stockByCategory}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="shortName" width={130} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="value" name={t('stockValue')} radius={[0, 4, 4, 0]}>
                  {metrics.stockByCategory.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Secondary Charts Row: Monthly Sales, Monthly Purchases, Top Selling Products */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#0F2544] mb-4">{t('chart_monthlySales')}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Bar dataKey="sales" name={t('nav_sales')} fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#0F2544] mb-4">{t('chart_monthlyPurchases')}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Bar dataKey="purchases" name={t('nav_purchases')} fill="#0F2544" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-[#0F2544] mb-4">{t('chart_topProducts')}</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.topProducts} layout="vertical" margin={{ left: 4, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Bar dataKey="revenue" name={t('salesRevenue')} fill="#2563EB" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Low Stock & Out of Stock Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div
          className="bg-white border border-slate-200 rounded-lg overflow-hidden"
          onClick={() => markTourStep('check_low_stock')}
        >
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-[#0F2544]">{t('section_lowStockAlerts')}</h2>
              <span className="text-xs text-slate-500 tabular-nums">({metrics.lowStockItems.length})</span>
            </div>
            <Link to="/stock" className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
              <span>{t('nav_stock')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {metrics.lowStockItems.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">{t('noRecords')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-medium">{t('productName')}</th>
                    <th className="text-right py-2.5 px-4 font-medium">{t('currentStock')}</th>
                    <th className="text-right py-2.5 px-4 font-medium">{t('minStockLevel')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.lowStockItems.slice(0, 6).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{lang === 'ta' && p.tamilName ? p.tamilName : p.name}</div>
                        <div className="text-xs font-mono text-slate-500">{p.sku}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700 font-semibold">
                        {p.currentStock}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {p.minStockLevel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PackageX className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-semibold text-[#0F2544]">{t('section_outOfStockAlerts')}</h2>
              <span className="text-xs text-slate-500 tabular-nums">({metrics.outOfStockItems.length})</span>
            </div>
            <Link to="/purchases" className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
              <span>{t('createPurchase')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {metrics.outOfStockItems.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">{t('noRecords')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2.5 px-4 font-medium">{t('productName')}</th>
                    <th className="text-left py-2.5 px-4 font-medium">{t('supplier')}</th>
                    <th className="text-right py-2.5 px-4 font-medium">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.outOfStockItems.slice(0, 6).map((p) => {
                    const sup = db.suppliers.find((s) => s.id === p.supplierId);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{lang === 'ta' && p.tamilName ? p.tamilName : p.name}</div>
                          <div className="text-xs font-mono text-slate-500">{p.sku}</div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 text-xs">{sup?.name || '-'}</td>
                        <td className="py-2.5 px-4 text-right">
                          <StatusTag status="Out of Stock" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Recent Sales & Recent Purchases */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-semibold text-[#0F2544]">{t('section_recentSales')}</h2>
            </div>
            <Link to="/sales" className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
              <span>{t('view')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">{t('invoiceNumber')}</th>
                  <th className="text-left py-2.5 px-4 font-medium">{t('customerName')}</th>
                  <th className="text-right py-2.5 px-4 font-medium">{t('total')}</th>
                  <th className="text-right py-2.5 px-4 font-medium">{t('status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.recentSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-800">
                      <div>{s.invoiceNumber}</div>
                      <div className="text-slate-400">{formatDateDisplay(s.salesDate)}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{s.customerName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(s.totalAmount, currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusTag status={s.workflowStatus === 'Draft' ? 'Draft' : s.paymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#0F2544]" />
              <h2 className="text-sm font-semibold text-[#0F2544]">{t('section_recentPurchases')}</h2>
            </div>
            <Link to="/purchases" className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
              <span>{t('view')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left py-2.5 px-4 font-medium">{t('invoiceNumber')}</th>
                  <th className="text-left py-2.5 px-4 font-medium">{t('supplierName')}</th>
                  <th className="text-right py-2.5 px-4 font-medium">{t('total')}</th>
                  <th className="text-right py-2.5 px-4 font-medium">{t('status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.recentPurchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-800">
                      <div>{p.invoiceNumber}</div>
                      <div className="text-slate-400">{formatDateDisplay(p.purchaseDate)}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 truncate max-w-[180px]">{p.supplierName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(p.totalAmount, currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusTag status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Stock Movements */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F2544]">{t('section_recentMovements')}</h2>
          <Link to="/stock" className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1">
            <span>{t('movementHistory')}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-medium">{t('date')}</th>
                <th className="text-left py-2.5 px-4 font-medium">{t('productName')}</th>
                <th className="text-left py-2.5 px-4 font-medium">Type</th>
                <th className="text-left py-2.5 px-4 font-medium">Ref</th>
                <th className="text-right py-2.5 px-4 font-medium">Delta</th>
                <th className="text-right py-2.5 px-4 font-medium">{t('newQty')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.recentMovements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">{formatDateDisplay(m.date)}</td>
                  <td className="py-2.5 px-4">
                    <span className="font-medium text-slate-900">{m.productName}</span>
                    <span className="ml-2 text-xs font-mono text-slate-400">{m.sku}</span>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-700">{m.movementType}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{m.referenceLabel}</td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                      m.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">{m.newStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
