import React, { useEffect, useMemo, useState } from 'react';
import { format, subMonths } from 'date-fns';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, ChevronDown, ChevronUp, Download, Printer } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { getStockStatus } from '../services/inventoryEngine';
import { exportToCsv } from '../utils/csvExport';
import { formatCurrency, formatDateDisplay, formatDateTimeDisplay, formatNumber } from '../utils/formatters';
import { PageHeader, StatusTag } from '../components/ui/CommonUI';

type ReportKey =
  | 'daily_sales'
  | 'monthly_sales'
  | 'purchase_report'
  | 'stock_summary'
  | 'stock_valuation'
  | 'low_stock'
  | 'out_of_stock'
  | 'product_sales'
  | 'category_sales'
  | 'supplier_purchase'
  | 'stock_movement'
  | 'expense_report'
  | 'business_performance';

const REPORT_DEFS: Array<{ key: ReportKey; en: string; ta: string }> = [
  { key: 'business_performance', en: '13. Business Performance Summary', ta: '13. வணிக செயல்திறன் சுருக்கம்' },
  { key: 'daily_sales', en: '1. Daily Sales Report', ta: '1. தினசரி விற்பனை அறிக்கை' },
  { key: 'monthly_sales', en: '2. Monthly Sales Report', ta: '2. மாதாந்திர விற்பனை அறிக்கை' },
  { key: 'purchase_report', en: '3. Purchase Report', ta: '3. கொள்முதல் அறிக்கை' },
  { key: 'stock_summary', en: '4. Stock Summary Report', ta: '4. சரக்கு சுருக்க அறிக்கை' },
  { key: 'stock_valuation', en: '5. Stock Valuation Report', ta: '5. சரக்கு மதிப்பீட்டு அறிக்கை' },
  { key: 'low_stock', en: '6. Low Stock Report', ta: '6. குறைந்த சரக்கு அறிக்கை' },
  { key: 'out_of_stock', en: '7. Out of Stock Report', ta: '7. கையிருப்பு இல்லா அறிக்கை' },
  { key: 'product_sales', en: '8. Product-wise Sales Report', ta: '8. பொருள் வாரியான விற்பனை அறிக்கை' },
  { key: 'category_sales', en: '9. Category-wise Sales Report', ta: '9. வகை வாரியான விற்பனை அறிக்கை' },
  { key: 'supplier_purchase', en: '10. Supplier-wise Purchase Report', ta: '10. சப்ளையர் வாரியான கொள்முதல் அறிக்கை' },
  { key: 'stock_movement', en: '11. Stock Movement Report', ta: '11. சரக்கு நகர்வு அறிக்கை' },
  { key: 'expense_report', en: '12. Expense Report', ta: '12. செலவு அறிக்கை' },
];

export function ReportsPage() {
  const { db, lang, t, markTourStep } = useInventory();

  const [activeReport, setActiveReport] = useState<ReportKey>('business_performance');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [showCharts, setShowCharts] = useState(true);

  useEffect(() => {
    markTourStep('generate_report');
  }, [markTourStep]);

  const reportData = useMemo(() => {
    if (!db) return null;
    const currency = db.settings.currency;
    const prodMap = new Map(db.products.map((p) => [p.id, p]));
    const catMap = new Map(db.categories.map((c) => [c.id, c]));

    const inDateRange = (dateStr: string) => {
      const d = dateStr.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    };

    const productMatches = (productId: string) => {
      if (productFilter !== 'ALL' && productId !== productFilter) return false;
      const p = prodMap.get(productId);
      if (!p) return false;
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      return true;
    };

    // Filtered finalized sales
    const finalizedSales = db.sales.filter((s) => {
      if (s.workflowStatus !== 'Finalized') return false;
      if (!inDateRange(s.salesDate)) return false;
      if (customerFilter !== 'ALL' && s.customerId !== customerFilter) return false;
      if (productFilter !== 'ALL' || categoryFilter !== 'ALL' || supplierFilter !== 'ALL') {
        return s.items.some((it) => productMatches(it.productId));
      }
      return true;
    });

    // Filtered non-cancelled/non-draft purchases
    const activePurchases = db.purchases.filter((p) => {
      if (p.status === 'Cancelled' || p.status === 'Draft') return false;
      if (!inDateRange(p.purchaseDate)) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      if (productFilter !== 'ALL' || categoryFilter !== 'ALL') {
        return p.items.some((it) => productMatches(it.productId));
      }
      return true;
    });

    // Filtered expenses
    const filteredExpenses = db.expenses.filter((e) => inDateRange(e.expenseDate));

    // Filtered products for stock reports
    const filteredProducts = db.products.filter((p) => {
      if (productFilter !== 'ALL' && p.id !== productFilter) return false;
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      return true;
    });

    // Filtered movements
    const filteredMovements = db.movements.filter((m) => {
      if (!inDateRange(m.date)) return false;
      return productMatches(m.productId);
    });

    // Calculate summary metrics + COGS accurately
    let totalSalesRevenue = 0;
    let totalCOGS = 0;
    let totalSoldQty = 0;
    let outstandingCustomerBalances = 0;

    for (const s of finalizedSales) {
      // Proportional discount if filtering by product/category
      const matchedItems = s.items.filter((it) => productMatches(it.productId));
      const matchedSubtotal = matchedItems.reduce((sum, it) => sum + it.lineTotal, 0);
      const ratio = s.subtotal > 0 ? matchedSubtotal / s.subtotal : 1;
      const netSalePortion =
        productFilter === 'ALL' && categoryFilter === 'ALL' && supplierFilter === 'ALL'
          ? s.totalAmount
          : Math.max(0, matchedSubtotal - s.discount * ratio);

      totalSalesRevenue += netSalePortion;
      outstandingCustomerBalances +=
        productFilter === 'ALL' && categoryFilter === 'ALL' && supplierFilter === 'ALL'
          ? s.balance
          : s.balance * ratio;

      for (const it of matchedItems) {
        totalSoldQty += it.quantity;
        totalCOGS += it.quantity * (it.costPrice || prodMap.get(it.productId)?.purchasePrice || 0);
      }
    }

    const totalPurchases = activePurchases.reduce((sum, p) => sum + p.totalAmount, 0);
    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const totalStockQty = filteredProducts.reduce((sum, p) => sum + p.currentStock, 0);
    const totalStockValue = filteredProducts.reduce((sum, p) => sum + p.currentStock * p.purchasePrice, 0);

    const grossProfit = totalSalesRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;

    // Build headers & rows per report
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (activeReport === 'business_performance') {
      headers = ['Metric', 'Amount / Value', 'Notes'];
      rows = [
        [t('salesRevenue'), formatCurrency(totalSalesRevenue, currency), `${finalizedSales.length} finalized invoices`],
        [t('cogs'), formatCurrency(totalCOGS, currency), 'Calculated using recorded WAC cost at time of sale'],
        [t('grossProfit'), formatCurrency(grossProfit, currency), 'Sales Revenue − Cost of Goods Sold'],
        [t('totalExpenses'), formatCurrency(totalExpenses, currency), `${filteredExpenses.length} expense entries`],
        [t('netProfit'), formatCurrency(netProfit, currency), 'Gross Profit − Operating Expenses'],
        [t('kpi_monthlyPurchases'), formatCurrency(totalPurchases, currency), 'Inventory replenishment (held in stock until sold)'],
        [t('stockValue'), formatCurrency(totalStockValue, currency), `${formatNumber(totalStockQty)} units currently on hand`],
        [t('outstandingBalance'), formatCurrency(outstandingCustomerBalances, currency), 'Receivable customer invoice balances'],
      ];
    } else if (activeReport === 'daily_sales') {
      const byDay = new Map<string, { count: number; qty: number; sales: number; cogs: number }>();
      for (const s of finalizedSales) {
        const prev = byDay.get(s.salesDate) || { count: 0, qty: 0, sales: 0, cogs: 0 };
        prev.count += 1;
        prev.sales += s.totalAmount;
        for (const it of s.items) {
          prev.qty += it.quantity;
          prev.cogs += it.quantity * it.costPrice;
        }
        byDay.set(s.salesDate, prev);
      }
      headers = ['Date', 'Invoices', 'Units Sold', 'Sales Revenue', 'COGS', 'Gross Profit'];
      rows = Array.from(byDay.entries())
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .map(([d, v]) => [
          formatDateDisplay(d),
          v.count,
          v.qty,
          formatCurrency(v.sales, currency),
          formatCurrency(v.cogs, currency),
          formatCurrency(v.sales - v.cogs, currency),
        ]);
    } else if (activeReport === 'monthly_sales') {
      const byMonth = new Map<string, { count: number; qty: number; sales: number; cogs: number }>();
      for (const s of finalizedSales) {
        const m = s.salesDate.slice(0, 7);
        const prev = byMonth.get(m) || { count: 0, qty: 0, sales: 0, cogs: 0 };
        prev.count += 1;
        prev.sales += s.totalAmount;
        for (const it of s.items) {
          prev.qty += it.quantity;
          prev.cogs += it.quantity * it.costPrice;
        }
        byMonth.set(m, prev);
      }
      headers = ['Month', 'Invoices', 'Units Sold', 'Sales Revenue', 'COGS', 'Gross Profit'];
      rows = Array.from(byMonth.entries())
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .map(([m, v]) => [
          m,
          v.count,
          v.qty,
          formatCurrency(v.sales, currency),
          formatCurrency(v.cogs, currency),
          formatCurrency(v.sales - v.cogs, currency),
        ]);
    } else if (activeReport === 'purchase_report') {
      headers = ['Date', 'Invoice #', 'Supplier', 'Items', 'Total Amount', 'Paid', 'Status'];
      rows = activePurchases.map((p) => [
        formatDateDisplay(p.purchaseDate),
        p.invoiceNumber,
        p.supplierName,
        p.items.reduce((s, it) => s + it.quantity, 0),
        formatCurrency(p.totalAmount, currency),
        formatCurrency(p.amountPaid, currency),
        translateStatus(p.status, lang),
      ]);
    } else if (activeReport === 'stock_summary') {
      headers = ['SKU', 'Product Name', 'Category', 'Qty', 'Min Level', 'Status'];
      rows = filteredProducts.map((p) => [
        p.sku,
        p.name,
        catMap.get(p.categoryId)?.name || '-',
        p.currentStock,
        p.minStockLevel,
        translateStatus(getStockStatus(p), lang),
      ]);
    } else if (activeReport === 'stock_valuation') {
      headers = ['SKU', 'Product Name', 'Qty', 'WAC Cost', 'Selling Price', 'Inventory Cost Value', 'Potential Retail Value'];
      rows = filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.currentStock,
        formatCurrency(p.purchasePrice, currency),
        formatCurrency(p.sellingPrice, currency),
        formatCurrency(p.currentStock * p.purchasePrice, currency),
        formatCurrency(p.currentStock * p.sellingPrice, currency),
      ]);
    } else if (activeReport === 'low_stock') {
      headers = ['SKU', 'Product Name', 'Supplier', 'Current Qty', 'Min Level', 'Suggested Reorder'];
      rows = filteredProducts
        .filter((p) => getStockStatus(p) === 'Low Stock')
        .map((p) => [
          p.sku,
          p.name,
          db.suppliers.find((s) => s.id === p.supplierId)?.name || '-',
          p.currentStock,
          p.minStockLevel,
          Math.max(0, (p.maxStockLevel || p.minStockLevel * 3) - p.currentStock),
        ]);
    } else if (activeReport === 'out_of_stock') {
      headers = ['SKU', 'Product Name', 'Category', 'Supplier', 'Last Cost'];
      rows = filteredProducts
        .filter((p) => getStockStatus(p) === 'Out of Stock')
        .map((p) => [
          p.sku,
          p.name,
          catMap.get(p.categoryId)?.name || '-',
          db.suppliers.find((s) => s.id === p.supplierId)?.name || '-',
          formatCurrency(p.purchasePrice, currency),
        ]);
    } else if (activeReport === 'product_sales') {
      const map = new Map<string, { sku: string; name: string; qty: number; revenue: number; cogs: number }>();
      for (const s of finalizedSales) {
        for (const it of s.items) {
          if (!productMatches(it.productId)) continue;
          const prev = map.get(it.productId) || { sku: it.sku, name: it.productName, qty: 0, revenue: 0, cogs: 0 };
          prev.qty += it.quantity;
          prev.revenue += it.lineTotal;
          prev.cogs += it.quantity * it.costPrice;
          map.set(it.productId, prev);
        }
      }
      headers = ['SKU', 'Product Name', 'Qty Sold', 'Sales Revenue', 'COGS', 'Gross Profit'];
      rows = Array.from(map.values())
        .sort((a, b) => b.revenue - a.revenue)
        .map((r) => [
          r.sku,
          r.name,
          r.qty,
          formatCurrency(r.revenue, currency),
          formatCurrency(r.cogs, currency),
          formatCurrency(r.revenue - r.cogs, currency),
        ]);
    } else if (activeReport === 'category_sales') {
      const map = new Map<string, { name: string; qty: number; revenue: number; cogs: number }>();
      for (const s of finalizedSales) {
        for (const it of s.items) {
          if (!productMatches(it.productId)) continue;
          const p = prodMap.get(it.productId);
          const catId = p?.categoryId || 'UNKNOWN';
          const catName = catMap.get(catId)?.name || 'Uncategorized';
          const prev = map.get(catId) || { name: catName, qty: 0, revenue: 0, cogs: 0 };
          prev.qty += it.quantity;
          prev.revenue += it.lineTotal;
          prev.cogs += it.quantity * it.costPrice;
          map.set(catId, prev);
        }
      }
      headers = ['Category', 'Units Sold', 'Sales Revenue', 'COGS', 'Gross Profit'];
      rows = Array.from(map.values())
        .sort((a, b) => b.revenue - a.revenue)
        .map((r) => [
          r.name,
          r.qty,
          formatCurrency(r.revenue, currency),
          formatCurrency(r.cogs, currency),
          formatCurrency(r.revenue - r.cogs, currency),
        ]);
    } else if (activeReport === 'supplier_purchase') {
      const map = new Map<string, { name: string; orders: number; qty: number; total: number }>();
      for (const p of activePurchases) {
        const prev = map.get(p.supplierId) || { name: p.supplierName, orders: 0, qty: 0, total: 0 };
        prev.orders += 1;
        prev.qty += p.items.reduce((s, it) => s + it.quantity, 0);
        prev.total += p.totalAmount;
        map.set(p.supplierId, prev);
      }
      headers = ['Supplier Name', 'Purchase Orders', 'Total Units Purchased', 'Total Spend'];
      rows = Array.from(map.values())
        .sort((a, b) => b.total - a.total)
        .map((r) => [r.name, r.orders, r.qty, formatCurrency(r.total, currency)]);
    } else if (activeReport === 'stock_movement') {
      headers = ['Date', 'SKU', 'Product', 'Movement Type', 'Ref', 'Change', 'New Stock'];
      rows = filteredMovements.slice(0, 150).map((m) => [
        formatDateTimeDisplay(m.date),
        m.sku,
        m.productName,
        m.movementType,
        m.referenceLabel,
        m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange,
        m.newStock,
      ]);
    } else if (activeReport === 'expense_report') {
      headers = ['ID', 'Date', 'Category', 'Description', 'Method', 'Amount'];
      rows = filteredExpenses.map((e) => [
        e.id,
        formatDateDisplay(e.expenseDate),
        translateStatus(e.category, lang),
        e.description,
        translateStatus(e.paymentMethod, lang),
        formatCurrency(e.amount, currency),
      ]);
    }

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

    const topProductMap = new Map<string, { name: string; revenue: number }>();
    for (const s of finalizedSales) {
      for (const it of s.items) {
        if (!productMatches(it.productId)) continue;
        const prev = topProductMap.get(it.productId) || { name: it.productName, revenue: 0 };
        prev.revenue += it.lineTotal;
        topProductMap.set(it.productId, prev);
      }
    }
    const topProducts = Array.from(topProductMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
      .map((p) => ({
        name: p.name.length > 20 ? p.name.slice(0, 19) + '…' : p.name,
        revenue: Math.round(p.revenue),
      }));

    return {
      totalStockQty,
      totalSoldQty,
      totalSalesRevenue,
      totalPurchases,
      totalExpenses,
      totalStockValue,
      outstandingCustomerBalances,
      totalCOGS,
      grossProfit,
      netProfit,
      monthlySeries,
      topProducts,
      headers,
      rows,
    };
  }, [db, activeReport, dateFrom, dateTo, productFilter, categoryFilter, supplierFilter, customerFilter, lang, t]);

  if (!db || !reportData) return null;

  const activeDef = REPORT_DEFS.find((r) => r.key === activeReport)!;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('reportsTitle')}
        subtitle={t('reportsSubtitle')}
        actions={
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() =>
                exportToCsv(`digiflow-${activeReport}.csv`, reportData.headers, reportData.rows)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              <span>{t('exportCsv')}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F2544] text-white text-sm font-medium hover:bg-[#193A68]"
            >
              <Printer className="w-4 h-4" />
              <span>{t('printReport')}</span>
            </button>
          </div>
        }
      />

      {/* Print Header */}
      <div className="hidden print:block pb-4 border-b border-slate-300">
        <div className="text-lg font-bold text-[#0F2544]">{db.settings.businessName}</div>
        <div className="text-sm font-semibold">{lang === 'ta' ? activeDef.ta : activeDef.en}</div>
        <div className="text-xs text-slate-500">
          {dateFrom || 'Start'} — {dateTo || 'Present'} · {t('portfolioNotice')}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 no-print">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('dateFrom')}</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('dateTo')}</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('productName')}</label>
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">{t('all')}</option>
            {db.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku} — {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('category')}</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">{t('all')}</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('supplier')}</label>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">{t('all')}</option>
            {db.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">{t('customerName')}</label>
          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">{t('all')}</option>
            {db.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6 Required Aggregate Strip Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('kpi_totalStockQty')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#0F2544]">
            {formatNumber(reportData.totalStockQty)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('salesRevenue')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-teal-700">
            {formatCurrency(reportData.totalSalesRevenue, db.settings.currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('kpi_monthlyPurchases')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#0F2544]">
            {formatCurrency(reportData.totalPurchases, db.settings.currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('totalExpenses')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-slate-800">
            {formatCurrency(reportData.totalExpenses, db.settings.currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('stockValue')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#0F2544]">
            {formatCurrency(reportData.totalStockValue, db.settings.currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] text-slate-500">{t('outstandingBalance')}</div>
          <div className="mt-1 text-base font-bold font-mono tabular-nums text-rose-700">
            {formatCurrency(reportData.outstandingCustomerBalances, db.settings.currency)}
          </div>
        </div>
      </div>

      {/* Report Selector + Table Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Report Menu */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#0F2544]">
            {t('nav_reports')} (13)
          </div>
          <div className="divide-y divide-slate-100">
            {REPORT_DEFS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setActiveReport(r.key)}
                className={`w-full text-left px-4 py-2.5 text-xs font-medium transition-colors ${
                  activeReport === r.key
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {lang === 'ta' ? r.ta : r.en}
              </button>
            ))}
          </div>
        </div>

        {/* Active Report Output */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {activeReport === 'business_performance' && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <div className="text-xs text-slate-500">{t('salesRevenue')}</div>
                  <div className="mt-1 font-mono font-bold text-[#0F2544]">
                    {formatCurrency(reportData.totalSalesRevenue, db.settings.currency)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <div className="text-xs text-slate-500">{t('cogs')}</div>
                  <div className="mt-1 font-mono font-bold text-slate-800">
                    {formatCurrency(reportData.totalCOGS, db.settings.currency)}
                  </div>
                </div>
                <div className="p-3 bg-teal-50 rounded border border-teal-200">
                  <div className="text-xs text-teal-800">{t('grossProfit')}</div>
                  <div className="mt-1 font-mono font-bold text-teal-800">
                    {formatCurrency(reportData.grossProfit, db.settings.currency)}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <div className="text-xs text-slate-500">{t('netProfit')}</div>
                  <div
                    className={`mt-1 font-mono font-bold ${
                      reportData.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {formatCurrency(reportData.netProfit, db.settings.currency)}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500">{t('profitMethodologyNote')}</p>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F2544]">
                {lang === 'ta' ? activeDef.ta : activeDef.en}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">{reportData.rows.length} rows</span>
            </div>

            {reportData.rows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t('noRecords')}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      {reportData.headers.map((h, i) => (
                        <th key={i} className="text-left py-2.5 px-4 font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-2.5 px-4 ${
                              typeof cell === 'number' || String(cell).startsWith(db.settings.currency)
                                ? 'font-mono tabular-nums text-slate-900'
                                : 'text-slate-700'
                            }`}
                          >
                            {cell === 'In Stock' || cell === 'Low Stock' || cell === 'Out of Stock' ? (
                              <StatusTag status={String(cell)} />
                            ) : (
                              cell
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Visual Analytics Section (Moved from main Dashboard to keep Dashboard focused) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
        <button
          type="button"
          onClick={() => setShowCharts((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left border-b border-slate-200 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-teal-600" />
            <h2 className="text-sm font-semibold text-[#0F2544]">{t('visualAnalytics')}</h2>
          </div>
          {showCharts ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>
        {showCharts && (
          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-[#0F2544] mb-3">{t('chart_monthlySales')}</h3>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.monthlySeries} margin={{ left: -12, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={44} />
                    <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), db.settings.currency)} />
                    <Bar dataKey="sales" name={t('nav_sales')} fill="#0D9488" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-[#0F2544] mb-3">{t('chart_monthlyPurchases')}</h3>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.monthlySeries} margin={{ left: -12, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={44} />
                    <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), db.settings.currency)} />
                    <Bar dataKey="purchases" name={t('nav_purchases')} fill="#0F2544" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-[#0F2544] mb-3">{t('chart_topProducts')}</h3>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.topProducts} layout="vertical" margin={{ left: 0, right: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), db.settings.currency)} />
                    <Bar dataKey="revenue" name={t('salesRevenue')} fill="#2563EB" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
