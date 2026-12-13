import React, { useEffect, useMemo, useState } from 'react';
import { format, subMonths } from 'date-fns';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Filter,
  Info,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { getStockStatus } from '../services/inventoryEngine';
import { exportToCsv } from '../utils/csvExport';
import { formatCurrency, formatDateDisplay, formatDateTimeDisplay, formatNumber } from '../utils/formatters';
import { EmptyState, PageHeader, Pagination, StatusTag } from '../components/ui/CommonUI';
import {
  MonthlyMetricPoint,
  NamedMetricPoint,
  ReportChartSection,
  ReportKey,
} from '../components/reports/ReportChartSection';
import { ReportPdfModal, ReportTableRow } from '../components/reports/ReportPdfModal';

const PAGE_SIZE = 10;

const REPORT_DEFS: Array<{ key: ReportKey; en: string; ta: string; shortEn: string; shortTa: string }> = [
  {
    key: 'business_performance',
    en: 'Profit & Loss Report',
    ta: 'இலாப நட்ட அறிக்கை',
    shortEn: 'Profit & Loss',
    shortTa: 'இலாப நட்டம்',
  },
  {
    key: 'daily_sales',
    en: 'Daily Sales Report',
    ta: 'தினசரி விற்பனை அறிக்கை',
    shortEn: 'Daily Sales',
    shortTa: 'தினசரி விற்பனை',
  },
  {
    key: 'monthly_sales',
    en: 'Monthly Sales Report',
    ta: 'மாதாந்திர விற்பனை அறிக்கை',
    shortEn: 'Monthly Sales',
    shortTa: 'மாதாந்திர விற்பனை',
  },
  {
    key: 'purchase_report',
    en: 'Purchase Report',
    ta: 'கொள்முதல் அறிக்கை',
    shortEn: 'Purchases',
    shortTa: 'கொள்முதல்',
  },
  {
    key: 'stock_summary',
    en: 'Stock Summary Report',
    ta: 'சரக்கு சுருக்க அறிக்கை',
    shortEn: 'Stock Summary',
    shortTa: 'சரக்கு சுருக்கம்',
  },
  {
    key: 'stock_valuation',
    en: 'Stock Valuation Report',
    ta: 'சரக்கு மதிப்பீட்டு அறிக்கை',
    shortEn: 'Stock Valuation',
    shortTa: 'சரக்கு மதிப்பீடு',
  },
  {
    key: 'expense_report',
    en: 'Expense Report',
    ta: 'செலவு அறிக்கை',
    shortEn: 'Expenses',
    shortTa: 'செலவுகள்',
  },
  {
    key: 'low_stock',
    en: 'Low Stock Report',
    ta: 'குறைந்த சரக்கு அறிக்கை',
    shortEn: 'Low Stock',
    shortTa: 'குறைந்த சரக்கு',
  },
  {
    key: 'out_of_stock',
    en: 'Out of Stock Report',
    ta: 'கையிருப்பு இல்லா அறிக்கை',
    shortEn: 'Out of Stock',
    shortTa: 'கையிருப்பு இல்லை',
  },
  {
    key: 'stock_movement',
    en: 'Stock Movement Report',
    ta: 'சரக்கு நகர்வு அறிக்கை',
    shortEn: 'Stock Movement',
    shortTa: 'சரக்கு நகர்வு',
  },
  {
    key: 'product_sales',
    en: 'Product-wise Sales Report',
    ta: 'பொருள் வாரியான விற்பனை அறிக்கை',
    shortEn: 'Product Sales',
    shortTa: 'பொருள் விற்பனை',
  },
  {
    key: 'category_sales',
    en: 'Category-wise Sales Report',
    ta: 'வகை வாரியான விற்பனை அறிக்கை',
    shortEn: 'Category Sales',
    shortTa: 'வகை விற்பனை',
  },
  {
    key: 'supplier_purchase',
    en: 'Supplier-wise Purchase Report',
    ta: 'சப்ளையர் வாரியான கொள்முதல் அறிக்கை',
    shortEn: 'Supplier Purchases',
    shortTa: 'சப்ளையர் கொள்முதல்',
  },
];

interface ReportFilterState {
  dateFrom: string;
  dateTo: string;
  productFilter: string;
  categoryFilter: string;
  supplierFilter: string;
  customerFilter: string;
}

const DEFAULT_FILTERS: ReportFilterState = {
  dateFrom: '',
  dateTo: '',
  productFilter: 'ALL',
  categoryFilter: 'ALL',
  supplierFilter: 'ALL',
  customerFilter: 'ALL',
};

const STATUS_VALUES = new Set(['In Stock', 'Low Stock', 'Out of Stock', 'Paid', 'Partially Paid', 'Unpaid', 'Received', 'Draft', 'Cancelled']);

export function ReportsPage() {
  const { db, lang, t, markTourStep } = useInventory();

  const [activeReport, setActiveReport] = useState<ReportKey>('business_performance');
  const [draftReport, setDraftReport] = useState<ReportKey>('business_performance');
  const [draftFilters, setDraftFilters] = useState<ReportFilterState>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<ReportFilterState>(DEFAULT_FILTERS);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showCharts, setShowCharts] = useState(true);
  const [tableSearch, setTableSearch] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [activeMetricInfo, setActiveMetricInfo] = useState<string | null>(null);

  useEffect(() => {
    markTourStep('generate_report');
  }, [markTourStep]);

  const handleSelectReport = (key: ReportKey) => {
    setActiveReport(key);
    setDraftReport(key);
    setTableSearch('');
    setSortCol(null);
    setPage(1);
  };

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveReport(draftReport);
    setAppliedFilters({ ...draftFilters });
    setPage(1);
    setSortCol(null);
  };

  const handleResetFilters = () => {
    setDraftReport(activeReport);
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setTableSearch('');
    setSortCol(null);
    setPage(1);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.dateFrom) count += 1;
    if (appliedFilters.dateTo) count += 1;
    if (appliedFilters.productFilter !== 'ALL') count += 1;
    if (appliedFilters.categoryFilter !== 'ALL') count += 1;
    if (appliedFilters.supplierFilter !== 'ALL') count += 1;
    if (appliedFilters.customerFilter !== 'ALL') count += 1;
    return count;
  }, [appliedFilters]);

  const reportData = useMemo(() => {
    if (!db) return null;
    const currency = db.settings.currency;
    const { dateFrom, dateTo, productFilter, categoryFilter, supplierFilter, customerFilter } = appliedFilters;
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

    const finalizedSales = db.sales.filter((s) => {
      if (s.workflowStatus !== 'Finalized') return false;
      if (!inDateRange(s.salesDate)) return false;
      if (customerFilter !== 'ALL' && s.customerId !== customerFilter) return false;
      if (productFilter !== 'ALL' || categoryFilter !== 'ALL' || supplierFilter !== 'ALL') {
        return s.items.some((it) => productMatches(it.productId));
      }
      return true;
    });

    const activePurchases = db.purchases.filter((p) => {
      if (p.status === 'Cancelled' || p.status === 'Draft') return false;
      if (!inDateRange(p.purchaseDate)) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      if (productFilter !== 'ALL' || categoryFilter !== 'ALL') {
        return p.items.some((it) => productMatches(it.productId));
      }
      return true;
    });

    const filteredExpenses = db.expenses.filter((e) => inDateRange(e.expenseDate));

    const filteredProducts = db.products.filter((p) => {
      if (productFilter !== 'ALL' && p.id !== productFilter) return false;
      if (categoryFilter !== 'ALL' && p.categoryId !== categoryFilter) return false;
      if (supplierFilter !== 'ALL' && p.supplierId !== supplierFilter) return false;
      return true;
    });

    const filteredMovements = db.movements.filter((m) => {
      if (!inDateRange(m.date)) return false;
      return productMatches(m.productId);
    });

    // Core financial calculations (preserving existing WAC & ledger formulas)
    let totalSalesRevenue = 0;
    let totalCashReceived = 0;
    let totalCOGS = 0;
    let totalSoldQty = 0;
    let outstandingCustomerBalances = 0;
    const isUnfilteredProductScope =
      productFilter === 'ALL' && categoryFilter === 'ALL' && supplierFilter === 'ALL';
    const isUnfilteredPurchaseScope = productFilter === 'ALL' && categoryFilter === 'ALL';

    for (const s of finalizedSales) {
      const matchedItems = s.items.filter((it) => productMatches(it.productId));
      const matchedSubtotal = matchedItems.reduce((sum, it) => sum + it.lineTotal, 0);
      const ratio = s.subtotal > 0 ? matchedSubtotal / s.subtotal : 1;

      const netSalePortion = isUnfilteredProductScope
        ? s.totalAmount
        : Math.max(0, matchedSubtotal - s.discount * ratio + s.tax * ratio);

      totalSalesRevenue += netSalePortion;
      totalCashReceived += isUnfilteredProductScope ? s.amountPaid : s.amountPaid * ratio;
      outstandingCustomerBalances += isUnfilteredProductScope ? s.balance : s.balance * ratio;

      for (const it of matchedItems) {
        totalSoldQty += it.quantity;
        totalCOGS += it.quantity * (it.costPrice || prodMap.get(it.productId)?.purchasePrice || 0);
      }
    }

    const totalPurchases = activePurchases.reduce((sum, p) => {
      if (isUnfilteredPurchaseScope) return sum + p.totalAmount;
      const matchedSubtotal = p.items
        .filter((it) => productMatches(it.productId))
        .reduce((s, it) => s + it.lineTotal, 0);
      const ratio = p.subtotal > 0 ? matchedSubtotal / p.subtotal : 1;
      return sum + Math.max(0, matchedSubtotal - p.discount * ratio + p.tax * ratio);
    }, 0);
    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const totalStockQty = filteredProducts.reduce((sum, p) => sum + p.currentStock, 0);
    const totalStockValue = filteredProducts.reduce((sum, p) => sum + p.currentStock * p.purchasePrice, 0);

    const grossProfit = totalSalesRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;

    let headers: string[] = [];
    let rows: ReportTableRow[] = [];
    let numericCols: number[] = [];
    let statusCol: number | null = null;
    let totalsRow: Array<string | number> | null = null;

    if (activeReport === 'business_performance') {
      headers = [t('col_metric'), t('col_amountValue'), t('col_notes')];
      numericCols = [1];
      const noteText =
        lang === 'ta'
          ? {
              rev: `${finalizedSales.length} இறுதி விற்பனை பில்கள்`,
              cash: 'வாடிக்கையாளர்களிடம் வசூலிக்கப்பட்ட பணம்',
              cogs: 'விற்பனை நேரத்தில் பதிவு செய்யப்பட்ட WAC அடக்க விலை',
              gp: 'விற்பனை வருமானம் − விற்கப்பட்ட பொருட்களின் அடக்க விலை',
              exp: `${filteredExpenses.length} செலவு பதிவுகள்`,
              np: 'மொத்த லாபம் − செயல்பாட்டுச் செலவுகள்',
              pur: 'சரக்கு கொள்முதல் (விற்கப்படும் வரை கையிருப்பு மதிப்பில் இருக்கும்)',
              stk: `${formatNumber(totalStockQty)} அலகுகள் கையிருப்பில்`,
              bal: 'வாடிக்கையாளர் பில்களில் நிலுவைத் தொகை',
            }
          : {
              rev: `${finalizedSales.length} finalized invoices`,
              cash: 'Actual cash/payments collected from customers',
              cogs: 'Calculated using recorded WAC cost at time of sale',
              gp: 'Sales Revenue − Cost of Goods Sold',
              exp: `${filteredExpenses.length} expense entries`,
              np: 'Gross Profit − Operating Expenses',
              pur: 'Inventory replenishment (held in stock value until sold)',
              stk: `${formatNumber(totalStockQty)} units currently on hand`,
              bal: 'Receivable customer invoice balances',
            };

      const entries: Array<[string, number, string]> = [
        [t('salesRevenue'), totalSalesRevenue, noteText.rev],
        [t('cashReceived'), totalCashReceived, noteText.cash],
        [t('cogs'), totalCOGS, noteText.cogs],
        [t('grossProfit'), grossProfit, noteText.gp],
        [t('totalExpenses'), totalExpenses, noteText.exp],
        [t('netProfit'), netProfit, noteText.np],
        [t('totalPurchasesLabel'), totalPurchases, noteText.pur],
        [t('stockValue'), totalStockValue, noteText.stk],
        [t('outstandingBalance'), outstandingCustomerBalances, noteText.bal],
      ];

      rows = entries.map(([metric, val, note], idx) => ({
        id: `bp-${idx}`,
        cells: [metric, formatCurrency(val, currency), note],
        sortValues: [metric, val, note],
        searchIndex: `${metric} ${note} ${val}`.toLowerCase(),
      }));
    } else if (activeReport === 'daily_sales') {
      const byDay = new Map<string, { count: number; qty: number; sales: number; paid: number; cogs: number }>();
      for (const s of finalizedSales) {
        const matchedItems = s.items.filter((it) => productMatches(it.productId));
        const matchedSubtotal = matchedItems.reduce((sum, it) => sum + it.lineTotal, 0);
        const ratio = s.subtotal > 0 ? matchedSubtotal / s.subtotal : 1;
        const prev = byDay.get(s.salesDate) || { count: 0, qty: 0, sales: 0, paid: 0, cogs: 0 };
        prev.count += 1;
        prev.sales += isUnfilteredProductScope
          ? s.totalAmount
          : Math.max(0, matchedSubtotal - s.discount * ratio + s.tax * ratio);
        prev.paid += isUnfilteredProductScope ? s.amountPaid : s.amountPaid * ratio;
        for (const it of matchedItems) {
          prev.qty += it.quantity;
          prev.cogs += it.quantity * (it.costPrice || prodMap.get(it.productId)?.purchasePrice || 0);
        }
        byDay.set(s.salesDate, prev);
      }
      headers = [
        t('date'),
        t('col_invoices'),
        t('col_unitsSold'),
        t('salesRevenue'),
        t('col_paid'),
        t('cogs'),
        t('grossProfit'),
      ];
      numericCols = [1, 2, 3, 4, 5, 6];
      const sorted = Array.from(byDay.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
      let sumInv = 0;
      let sumQty = 0;
      let sumSales = 0;
      let sumPaid = 0;
      let sumCogs = 0;
      rows = sorted.map(([d, v]) => {
        sumInv += v.count;
        sumQty += v.qty;
        sumSales += v.sales;
        sumPaid += v.paid;
        sumCogs += v.cogs;
        const gp = v.sales - v.cogs;
        return {
          id: d,
          cells: [
            formatDateDisplay(d),
            v.count,
            v.qty,
            formatCurrency(v.sales, currency),
            formatCurrency(v.paid, currency),
            formatCurrency(v.cogs, currency),
            formatCurrency(gp, currency),
          ],
          sortValues: [d, v.count, v.qty, v.sales, v.paid, v.cogs, gp],
          searchIndex: `${d} ${formatDateDisplay(d)}`.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          sumInv,
          sumQty,
          formatCurrency(sumSales, currency),
          formatCurrency(sumPaid, currency),
          formatCurrency(sumCogs, currency),
          formatCurrency(sumSales - sumCogs, currency),
        ];
      }
    } else if (activeReport === 'monthly_sales') {
      const byMonth = new Map<string, { count: number; qty: number; sales: number; paid: number; cogs: number }>();
      for (const s of finalizedSales) {
        const m = s.salesDate.slice(0, 7);
        const matchedItems = s.items.filter((it) => productMatches(it.productId));
        const matchedSubtotal = matchedItems.reduce((sum, it) => sum + it.lineTotal, 0);
        const ratio = s.subtotal > 0 ? matchedSubtotal / s.subtotal : 1;
        const prev = byMonth.get(m) || { count: 0, qty: 0, sales: 0, paid: 0, cogs: 0 };
        prev.count += 1;
        prev.sales += isUnfilteredProductScope
          ? s.totalAmount
          : Math.max(0, matchedSubtotal - s.discount * ratio + s.tax * ratio);
        prev.paid += isUnfilteredProductScope ? s.amountPaid : s.amountPaid * ratio;
        for (const it of matchedItems) {
          prev.qty += it.quantity;
          prev.cogs += it.quantity * (it.costPrice || prodMap.get(it.productId)?.purchasePrice || 0);
        }
        byMonth.set(m, prev);
      }
      headers = [
        t('col_month'),
        t('col_invoices'),
        t('col_unitsSold'),
        t('salesRevenue'),
        t('col_paid'),
        t('cogs'),
        t('grossProfit'),
      ];
      numericCols = [1, 2, 3, 4, 5, 6];
      const sorted = Array.from(byMonth.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
      let sumInv = 0;
      let sumQty = 0;
      let sumSales = 0;
      let sumPaid = 0;
      let sumCogs = 0;
      rows = sorted.map(([m, v]) => {
        sumInv += v.count;
        sumQty += v.qty;
        sumSales += v.sales;
        sumPaid += v.paid;
        sumCogs += v.cogs;
        const gp = v.sales - v.cogs;
        return {
          id: m,
          cells: [
            m,
            v.count,
            v.qty,
            formatCurrency(v.sales, currency),
            formatCurrency(v.paid, currency),
            formatCurrency(v.cogs, currency),
            formatCurrency(gp, currency),
          ],
          sortValues: [m, v.count, v.qty, v.sales, v.paid, v.cogs, gp],
          searchIndex: m.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          sumInv,
          sumQty,
          formatCurrency(sumSales, currency),
          formatCurrency(sumPaid, currency),
          formatCurrency(sumCogs, currency),
          formatCurrency(sumSales - sumCogs, currency),
        ];
      }
    } else if (activeReport === 'purchase_report') {
      headers = [
        t('date'),
        t('invoiceNumber'),
        t('supplier'),
        t('col_items'),
        t('col_totalAmount'),
        t('col_paid'),
        t('status'),
      ];
      numericCols = [3, 4, 5];
      statusCol = 6;
      let sumItems = 0;
      let sumTotal = 0;
      let sumPaid = 0;
      rows = activePurchases.map((p) => {
        const matchedItems = isUnfilteredPurchaseScope
          ? p.items
          : p.items.filter((it) => productMatches(it.productId));
        const matchedSubtotal = matchedItems.reduce((s, it) => s + it.lineTotal, 0);
        const ratio = p.subtotal > 0 ? matchedSubtotal / p.subtotal : 1;
        const qty = matchedItems.reduce((s, it) => s + it.quantity, 0);
        const amt = isUnfilteredPurchaseScope
          ? p.totalAmount
          : Math.max(0, matchedSubtotal - p.discount * ratio + p.tax * ratio);
        const paidAmt = isUnfilteredPurchaseScope ? p.amountPaid : p.amountPaid * ratio;
        sumItems += qty;
        sumTotal += amt;
        sumPaid += paidAmt;
        return {
          id: p.id,
          cells: [
            formatDateDisplay(p.purchaseDate),
            p.invoiceNumber,
            p.supplierName,
            qty,
            formatCurrency(amt, currency),
            formatCurrency(paidAmt, currency),
            p.status,
          ],
          sortValues: [p.purchaseDate, p.invoiceNumber, p.supplierName, qty, amt, paidAmt, p.status],
          searchIndex: `${p.invoiceNumber} ${p.supplierName} ${p.purchaseDate} ${p.status}`.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          `${rows.length}`,
          '',
          sumItems,
          formatCurrency(sumTotal, currency),
          formatCurrency(sumPaid, currency),
          '',
        ];
      }
    } else if (activeReport === 'stock_summary') {
      headers = ['SKU', t('productName'), t('category'), t('col_qty'), t('col_minLevel'), t('status')];
      numericCols = [3, 4];
      statusCol = 5;
      let sumQty = 0;
      rows = filteredProducts.map((p) => {
        sumQty += p.currentStock;
        const cat = catMap.get(p.categoryId);
        const catName = cat ? (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name) : '-';
        const prodName = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
        const st = getStockStatus(p);
        return {
          id: p.id,
          cells: [p.sku, prodName, catName, p.currentStock, p.minStockLevel, st],
          sortValues: [p.sku, prodName, catName, p.currentStock, p.minStockLevel, st],
          searchIndex: `${p.sku} ${p.name} ${p.tamilName || ''} ${catName} ${st}`.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [t('totalsLabel'), `${rows.length}`, '', sumQty, '', ''];
      }
    } else if (activeReport === 'stock_valuation') {
      headers = [
        'SKU',
        t('productName'),
        t('col_qty'),
        t('col_wacCost'),
        t('sellingPrice'),
        t('col_inventoryCostValue'),
        t('col_potentialRetailValue'),
      ];
      numericCols = [2, 3, 4, 5, 6];
      let sumQty = 0;
      let sumCost = 0;
      let sumRetail = 0;
      rows = filteredProducts.map((p) => {
        const costVal = p.currentStock * p.purchasePrice;
        const retailVal = p.currentStock * p.sellingPrice;
        sumQty += p.currentStock;
        sumCost += costVal;
        sumRetail += retailVal;
        const prodName = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
        return {
          id: p.id,
          cells: [
            p.sku,
            prodName,
            p.currentStock,
            formatCurrency(p.purchasePrice, currency),
            formatCurrency(p.sellingPrice, currency),
            formatCurrency(costVal, currency),
            formatCurrency(retailVal, currency),
          ],
          sortValues: [p.sku, prodName, p.currentStock, p.purchasePrice, p.sellingPrice, costVal, retailVal],
          searchIndex: `${p.sku} ${p.name} ${p.tamilName || ''}`.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          `${rows.length}`,
          sumQty,
          '',
          '',
          formatCurrency(sumCost, currency),
          formatCurrency(sumRetail, currency),
        ];
      }
    } else if (activeReport === 'low_stock') {
      headers = [
        'SKU',
        t('productName'),
        t('supplier'),
        t('col_currentQty'),
        t('col_minLevel'),
        t('col_suggestedReorder'),
      ];
      numericCols = [3, 4, 5];
      let sumCurrent = 0;
      let sumReorder = 0;
      rows = filteredProducts
        .filter((p) => getStockStatus(p) === 'Low Stock')
        .map((p) => {
          const sup = db.suppliers.find((s) => s.id === p.supplierId)?.name || '-';
          const reorder = Math.max(0, (p.maxStockLevel || p.minStockLevel * 3) - p.currentStock);
          const prodName = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
          sumCurrent += p.currentStock;
          sumReorder += reorder;
          return {
            id: p.id,
            cells: [p.sku, prodName, sup, p.currentStock, p.minStockLevel, reorder],
            sortValues: [p.sku, prodName, sup, p.currentStock, p.minStockLevel, reorder],
            searchIndex: `${p.sku} ${p.name} ${p.tamilName || ''} ${sup}`.toLowerCase(),
          };
        });
      if (rows.length > 0) {
        totalsRow = [t('totalsLabel'), `${rows.length}`, '', sumCurrent, '', sumReorder];
      }
    } else if (activeReport === 'out_of_stock') {
      headers = ['SKU', t('productName'), t('category'), t('supplier'), t('col_lastCost')];
      numericCols = [4];
      rows = filteredProducts
        .filter((p) => getStockStatus(p) === 'Out of Stock')
        .map((p) => {
          const cat = catMap.get(p.categoryId);
          const catName = cat ? (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name) : '-';
          const sup = db.suppliers.find((s) => s.id === p.supplierId)?.name || '-';
          const prodName = lang === 'ta' && p.tamilName ? p.tamilName : p.name;
          return {
            id: p.id,
            cells: [p.sku, prodName, catName, sup, formatCurrency(p.purchasePrice, currency)],
            sortValues: [p.sku, prodName, catName, sup, p.purchasePrice],
            searchIndex: `${p.sku} ${p.name} ${p.tamilName || ''} ${catName} ${sup}`.toLowerCase(),
          };
        });
    } else if (activeReport === 'product_sales') {
      const map = new Map<string, { sku: string; name: string; qty: number; revenue: number; cogs: number }>();
      for (const s of finalizedSales) {
        for (const it of s.items) {
          if (!productMatches(it.productId)) continue;
          const prod = prodMap.get(it.productId);
          const prodName = prod && lang === 'ta' && prod.tamilName ? prod.tamilName : it.productName;
          const prev = map.get(it.productId) || { sku: it.sku, name: prodName, qty: 0, revenue: 0, cogs: 0 };
          prev.qty += it.quantity;
          prev.revenue += it.lineTotal;
          prev.cogs += it.quantity * (it.costPrice || prod?.purchasePrice || 0);
          map.set(it.productId, prev);
        }
      }
      headers = ['SKU', t('productName'), t('col_qtySold'), t('salesRevenue'), t('cogs'), t('grossProfit')];
      numericCols = [2, 3, 4, 5];
      let sumQty = 0;
      let sumRev = 0;
      let sumCogs = 0;
      rows = Array.from(map.entries())
        .sort((a, b) => b[1].revenue - a[1].revenue)
        .map(([pid, r]) => {
          sumQty += r.qty;
          sumRev += r.revenue;
          sumCogs += r.cogs;
          const gp = r.revenue - r.cogs;
          return {
            id: pid,
            cells: [
              r.sku,
              r.name,
              r.qty,
              formatCurrency(r.revenue, currency),
              formatCurrency(r.cogs, currency),
              formatCurrency(gp, currency),
            ],
            sortValues: [r.sku, r.name, r.qty, r.revenue, r.cogs, gp],
            searchIndex: `${r.sku} ${r.name}`.toLowerCase(),
          };
        });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          `${rows.length}`,
          sumQty,
          formatCurrency(sumRev, currency),
          formatCurrency(sumCogs, currency),
          formatCurrency(sumRev - sumCogs, currency),
        ];
      }
    } else if (activeReport === 'category_sales') {
      const map = new Map<string, { name: string; qty: number; revenue: number; cogs: number }>();
      for (const s of finalizedSales) {
        for (const it of s.items) {
          if (!productMatches(it.productId)) continue;
          const p = prodMap.get(it.productId);
          const catId = p?.categoryId || 'UNKNOWN';
          const cat = catMap.get(catId);
          const catName = cat ? (lang === 'ta' && cat.tamilName ? cat.tamilName : cat.name) : 'Uncategorized';
          const prev = map.get(catId) || { name: catName, qty: 0, revenue: 0, cogs: 0 };
          prev.qty += it.quantity;
          prev.revenue += it.lineTotal;
          prev.cogs += it.quantity * (it.costPrice || p?.purchasePrice || 0);
          map.set(catId, prev);
        }
      }
      headers = [t('category'), t('col_unitsSold'), t('salesRevenue'), t('cogs'), t('grossProfit')];
      numericCols = [1, 2, 3, 4];
      let sumQty = 0;
      let sumRev = 0;
      let sumCogs = 0;
      rows = Array.from(map.entries())
        .sort((a, b) => b[1].revenue - a[1].revenue)
        .map(([cid, r]) => {
          sumQty += r.qty;
          sumRev += r.revenue;
          sumCogs += r.cogs;
          const gp = r.revenue - r.cogs;
          return {
            id: cid,
            cells: [
              r.name,
              r.qty,
              formatCurrency(r.revenue, currency),
              formatCurrency(r.cogs, currency),
              formatCurrency(gp, currency),
            ],
            sortValues: [r.name, r.qty, r.revenue, r.cogs, gp],
            searchIndex: r.name.toLowerCase(),
          };
        });
      if (rows.length > 0) {
        totalsRow = [
          t('totalsLabel'),
          sumQty,
          formatCurrency(sumRev, currency),
          formatCurrency(sumCogs, currency),
          formatCurrency(sumRev - sumCogs, currency),
        ];
      }
    } else if (activeReport === 'supplier_purchase') {
      const map = new Map<string, { name: string; orders: number; qty: number; total: number }>();
      for (const p of activePurchases) {
        const matchedItems = isUnfilteredPurchaseScope
          ? p.items
          : p.items.filter((it) => productMatches(it.productId));
        const matchedSubtotal = matchedItems.reduce((s, it) => s + it.lineTotal, 0);
        const ratio = p.subtotal > 0 ? matchedSubtotal / p.subtotal : 1;
        const amt = isUnfilteredPurchaseScope
          ? p.totalAmount
          : Math.max(0, matchedSubtotal - p.discount * ratio + p.tax * ratio);
        const prev = map.get(p.supplierId) || { name: p.supplierName, orders: 0, qty: 0, total: 0 };
        prev.orders += 1;
        prev.qty += matchedItems.reduce((s, it) => s + it.quantity, 0);
        prev.total += amt;
        map.set(p.supplierId, prev);
      }
      headers = [t('supplierName'), t('col_purchaseOrders'), t('col_totalUnitsPurchased'), t('col_totalSpend')];
      numericCols = [1, 2, 3];
      let sumOrders = 0;
      let sumQty = 0;
      let sumTotal = 0;
      rows = Array.from(map.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .map(([sid, r]) => {
          sumOrders += r.orders;
          sumQty += r.qty;
          sumTotal += r.total;
          return {
            id: sid,
            cells: [r.name, r.orders, r.qty, formatCurrency(r.total, currency)],
            sortValues: [r.name, r.orders, r.qty, r.total],
            searchIndex: r.name.toLowerCase(),
          };
        });
      if (rows.length > 0) {
        totalsRow = [t('totalsLabel'), sumOrders, sumQty, formatCurrency(sumTotal, currency)];
      }
    } else if (activeReport === 'stock_movement') {
      headers = [
        t('date'),
        'SKU',
        t('productName'),
        t('col_movementType'),
        t('col_reference'),
        t('col_change'),
        t('col_newStock'),
      ];
      numericCols = [5, 6];
      rows = filteredMovements.slice(0, 150).map((m) => ({
        id: m.id,
        cells: [
          formatDateTimeDisplay(m.date),
          m.sku,
          m.productName,
          m.movementType,
          m.referenceLabel,
          m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange,
          m.newStock,
        ],
        sortValues: [m.date, m.sku, m.productName, m.movementType, m.referenceLabel, m.quantityChange, m.newStock],
        searchIndex: `${m.sku} ${m.productName} ${m.movementType} ${m.referenceLabel}`.toLowerCase(),
      }));
    } else if (activeReport === 'expense_report') {
      headers = [t('col_id'), t('date'), t('category'), t('description'), t('col_method'), t('amount')];
      numericCols = [5];
      let sumAmount = 0;
      rows = filteredExpenses.map((e) => {
        sumAmount += e.amount;
        const catLabel = translateStatus(e.category, lang);
        const methodLabel = translateStatus(e.paymentMethod, lang);
        return {
          id: e.id,
          cells: [e.id, formatDateDisplay(e.expenseDate), catLabel, e.description, methodLabel, formatCurrency(e.amount, currency)],
          sortValues: [e.id, e.expenseDate, catLabel, e.description, methodLabel, e.amount],
          searchIndex: `${e.id} ${catLabel} ${e.description} ${methodLabel}`.toLowerCase(),
        };
      });
      if (rows.length > 0) {
        totalsRow = [t('totalsLabel'), `${rows.length}`, '', '', '', formatCurrency(sumAmount, currency)];
      }
    }

    // Charts series (6 months) computed from filtered transactions
    const monthlySeries: MonthlyMetricPoint[] = Array.from({ length: 6 }, (_, i) => {
      const refDate = subMonths(new Date(), 5 - i);
      const monthKey = format(refDate, 'yyyy-MM');
      const monthLabel = format(refDate, 'MMM yy');

      const monthSales = finalizedSales.filter((s) => s.salesDate.startsWith(monthKey));
      let salesSum = 0;
      let cogsSum = 0;
      for (const s of monthSales) {
        const matchedItems = s.items.filter((it) => productMatches(it.productId));
        const matchedSubtotal = matchedItems.reduce((sum, it) => sum + it.lineTotal, 0);
        const ratio = s.subtotal > 0 ? matchedSubtotal / s.subtotal : 1;
        salesSum += isUnfilteredProductScope
          ? s.totalAmount
          : Math.max(0, matchedSubtotal - s.discount * ratio + s.tax * ratio);
        for (const it of matchedItems) {
          cogsSum += it.quantity * (it.costPrice || prodMap.get(it.productId)?.purchasePrice || 0);
        }
      }

      const purchaseSum = activePurchases
        .filter((p) => p.purchaseDate.startsWith(monthKey))
        .reduce((sum, p) => {
          if (isUnfilteredPurchaseScope) return sum + p.totalAmount;
          const matchedSubtotal = p.items
            .filter((it) => productMatches(it.productId))
            .reduce((s, it) => s + it.lineTotal, 0);
          const ratio = p.subtotal > 0 ? matchedSubtotal / p.subtotal : 1;
          return sum + Math.max(0, matchedSubtotal - p.discount * ratio + p.tax * ratio);
        }, 0);

      const expenseSum = filteredExpenses
        .filter((e) => e.expenseDate.startsWith(monthKey))
        .reduce((sum, e) => sum + e.amount, 0);

      const gp = salesSum - cogsSum;
      const np = gp - expenseSum;

      return {
        month: monthLabel,
        sales: Math.round(salesSum),
        purchases: Math.round(purchaseSum),
        grossProfit: Math.round(gp),
        netProfit: Math.round(np),
      };
    });

    const topProductMap = new Map<string, { name: string; revenue: number }>();
    for (const s of finalizedSales) {
      for (const it of s.items) {
        if (!productMatches(it.productId)) continue;
        const p = prodMap.get(it.productId);
        const display = p && lang === 'ta' && p.tamilName ? p.tamilName : it.productName;
        const prev = topProductMap.get(it.productId) || { name: display, revenue: 0 };
        prev.revenue += it.lineTotal;
        topProductMap.set(it.productId, prev);
      }
    }
    const topProducts: NamedMetricPoint[] = Array.from(topProductMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6)
      .map((p) => ({
        name: p.name.length > 18 ? p.name.slice(0, 17) + '…' : p.name,
        value: Math.round(p.revenue),
      }));

    const stockByCategory: NamedMetricPoint[] = db.categories
      .map((c) => {
        const label = lang === 'ta' && c.tamilName ? c.tamilName : c.name;
        const val = filteredProducts
          .filter((p) => p.categoryId === c.id)
          .reduce((sum, p) => sum + p.currentStock * p.purchasePrice, 0);
        return {
          name: label.length > 18 ? label.slice(0, 17) + '…' : label,
          value: Math.round(val),
        };
      })
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);

    const expCatMap = new Map<string, number>();
    for (const e of filteredExpenses) {
      const label = translateStatus(e.category, lang);
      expCatMap.set(label, (expCatMap.get(label) || 0) + e.amount);
    }
    const expenseBreakdown: NamedMetricPoint[] = Array.from(expCatMap.entries())
      .map(([name, val]) => ({
        name: name.length > 18 ? name.slice(0, 17) + '…' : name,
        value: Math.round(val),
      }))
      .sort((a, b) => b.value - a.value);

    return {
      totalStockQty,
      totalSoldQty,
      totalSalesRevenue,
      totalCashReceived,
      totalPurchases,
      totalExpenses,
      totalStockValue,
      outstandingCustomerBalances,
      totalCOGS,
      grossProfit,
      netProfit,
      monthlySeries,
      topProducts,
      stockByCategory,
      expenseBreakdown,
      headers,
      rows,
      numericCols,
      statusCol,
      totalsRow,
    };
  }, [db, activeReport, appliedFilters, lang, t]);

  const displayedRows = useMemo(() => {
    if (!reportData) return [];
    const q = tableSearch.trim().toLowerCase();
    const list = q
      ? reportData.rows.filter((r) => r.searchIndex.includes(q))
      : [...reportData.rows];

    if (sortCol !== null && sortCol < reportData.headers.length) {
      list.sort((a, b) => {
        const va = a.sortValues[sortCol];
        const vb = b.sortValues[sortCol];
        let cmp = 0;
        if (typeof va === 'number' && typeof vb === 'number') {
          cmp = va - vb;
        } else {
          cmp = String(va).localeCompare(String(vb));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [reportData, tableSearch, sortCol, sortDir]);

  if (!db || !reportData) return null;

  const activeDef = REPORT_DEFS.find((r) => r.key === activeReport)!;
  const activeTitle = lang === 'ta' ? activeDef.ta : activeDef.en;
  const currency = db.settings.currency;

  const totalPages = Math.max(1, Math.ceil(displayedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = displayedRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSortToggle = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colIdx);
      setSortDir(reportData.numericCols.includes(colIdx) ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const buildFilterSummaryText = (): string[] => {
    const parts: string[] = [];
    if (appliedFilters.productFilter !== 'ALL') {
      const p = db.products.find((x) => x.id === appliedFilters.productFilter);
      if (p) parts.push(`${t('productName')}: ${p.sku}`);
    }
    if (appliedFilters.categoryFilter !== 'ALL') {
      const c = db.categories.find((x) => x.id === appliedFilters.categoryFilter);
      if (c) parts.push(`${t('category')}: ${lang === 'ta' && c.tamilName ? c.tamilName : c.name}`);
    }
    if (appliedFilters.supplierFilter !== 'ALL') {
      const s = db.suppliers.find((x) => x.id === appliedFilters.supplierFilter);
      if (s) parts.push(`${t('supplier')}: ${s.name}`);
    }
    if (appliedFilters.customerFilter !== 'ALL') {
      const c = db.customers.find((x) => x.id === appliedFilters.customerFilter);
      if (c) parts.push(`${t('customerName')}: ${c.name}`);
    }
    return parts;
  };

  const reportPeriodText =
    appliedFilters.dateFrom || appliedFilters.dateTo
      ? `${appliedFilters.dateFrom ? formatDateDisplay(appliedFilters.dateFrom) : '...'} — ${
          appliedFilters.dateTo ? formatDateDisplay(appliedFilters.dateTo) : '...'
        }`
      : t('allDates');

  const handleExportCsv = () => {
    const csvRows = displayedRows.map((r) =>
      r.cells.map((cell, idx) =>
        reportData.statusCol === idx ? translateStatus(String(cell), lang) : cell
      )
    );
    if (reportData.totalsRow && !tableSearch.trim()) {
      csvRows.push(reportData.totalsRow);
    }
    const dateSuffix =
      appliedFilters.dateFrom || appliedFilters.dateTo
        ? `-${appliedFilters.dateFrom || 'start'}_to_${appliedFilters.dateTo || 'end'}`
        : '';
    exportToCsv(`digiflow-${activeReport}${dateSuffix}.csv`, reportData.headers, csvRows);
  };

  const renderCell = (cell: string | number, cIdx: number) => {
    if (reportData.statusCol === cIdx && STATUS_VALUES.has(String(cell))) {
      return <StatusTag status={String(cell)} />;
    }
    return cell;
  };

  const summaryMetrics = [
    {
      key: 'salesRevenue',
      label: t('salesRevenue'),
      value: formatCurrency(reportData.totalSalesRevenue, currency),
      info: t('metricInfo_salesRevenue'),
      valueClass: 'text-teal-700',
    },
    {
      key: 'cashReceived',
      label: t('cashReceived'),
      value: formatCurrency(reportData.totalCashReceived, currency),
      info: t('metricInfo_cashReceived'),
      valueClass: 'text-teal-800',
    },
    {
      key: 'totalPurchases',
      label: t('totalPurchasesLabel'),
      value: formatCurrency(reportData.totalPurchases, currency),
      info: t('metricInfo_totalPurchases'),
      valueClass: 'text-[#0F2544]',
    },
    {
      key: 'cogs',
      label: t('cogs'),
      value: formatCurrency(reportData.totalCOGS, currency),
      info: t('metricInfo_cogs'),
      valueClass: 'text-slate-800',
    },
    {
      key: 'grossProfit',
      label: t('grossProfit'),
      value: formatCurrency(reportData.grossProfit, currency),
      info: t('metricInfo_grossProfit'),
      valueClass: reportData.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700',
    },
    {
      key: 'totalExpenses',
      label: t('totalExpenses'),
      value: formatCurrency(reportData.totalExpenses, currency),
      info: t('metricInfo_totalExpenses'),
      valueClass: 'text-amber-800',
    },
    {
      key: 'netProfit',
      label: t('netProfit'),
      value: formatCurrency(reportData.netProfit, currency),
      info: t('metricInfo_netProfit'),
      valueClass: reportData.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700',
    },
    {
      key: 'stockValue',
      label: t('stockValue'),
      value: formatCurrency(reportData.totalStockValue, currency),
      info: t('metricInfo_stockValue'),
      valueClass: 'text-[#0F2544]',
    },
    {
      key: 'outstandingBalance',
      label: t('outstandingBalance'),
      value: formatCurrency(reportData.outstandingCustomerBalances, currency),
      info: t('metricInfo_outstandingBalance'),
      valueClass: reportData.outstandingCustomerBalances > 0 ? 'text-rose-700' : 'text-slate-700',
    },
  ];

  const activeFilterSummaryParts = buildFilterSummaryText();

  return (
    <>
      <div className={`space-y-4 sm:space-y-5 overflow-x-hidden ${pdfOpen ? 'no-print' : ''}`}>
        <PageHeader
          title={t('reportsTitle')}
          subtitle={t('reportsSubtitle')}
          actions={
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => setPdfOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>{t('exportPdf')}</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{t('exportCsv')}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md bg-[#0F2544] hover:bg-[#193A68] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>{t('printReport')}</span>
              </button>
            </div>
          }
        />

        {/* Print Header (Direct Browser Print when PDF Modal is closed) */}
        <div className="hidden print:block pb-4 border-b-2 border-[#0F2544]">
          <div className="text-lg font-bold text-[#0F2544]">{db.settings.businessName}</div>
          <div className="text-sm font-semibold text-teal-700">{activeTitle}</div>
          <div className="text-xs text-slate-600 mt-0.5">
            {t('reportPeriod')}: {reportPeriodText} · {t('generatedOn')}:{' '}
            {formatDateTimeDisplay(new Date().toISOString())}
          </div>
          {activeFilterSummaryParts.length > 0 && (
            <div className="text-xs text-slate-500 mt-0.5">{activeFilterSummaryParts.join(' · ')}</div>
          )}
        </div>

        {/* Report Navigation Tabs */}
        <div className="bg-white border border-slate-200 rounded-lg p-2 sm:p-2.5 no-print">
          {/* Mobile Horizontally Scrollable Navigation */}
          <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {REPORT_DEFS.map((r) => {
              const active = activeReport === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => handleSelectReport(r.key)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#0F2544] text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {lang === 'ta' ? r.shortTa : r.shortEn}
                </button>
              );
            })}
          </div>

          {/* Desktop Wrapped Report Tabs */}
          <div className="hidden md:flex flex-wrap gap-1.5">
            {REPORT_DEFS.map((r) => {
              const active = activeReport === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => handleSelectReport(r.key)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0F2544] text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                  }`}
                >
                  {lang === 'ta' ? r.shortTa : r.shortEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Report Filters */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Filter className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="text-sm font-semibold text-[#0F2544]">{t('reportFilters')}</span>
              {activeFilterCount > 0 && (
                <span className="text-xs font-medium text-teal-700 tabular-nums">({activeFilterCount})</span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500">
              <span className="hidden sm:inline truncate max-w-[260px]">{activeTitle}</span>
              {filtersOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {filtersOpen && (
            <form onSubmit={handleApplyFilters} className="p-3.5 sm:p-4 border-t border-slate-200 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="rf-type" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('reportType')}
                  </label>
                  <select
                    id="rf-type"
                    value={draftReport}
                    onChange={(e) => setDraftReport(e.target.value as ReportKey)}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {REPORT_DEFS.map((r) => (
                      <option key={r.key} value={r.key}>
                        {lang === 'ta' ? r.ta : r.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="rf-from" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('dateFrom')}
                  </label>
                  <input
                    id="rf-from"
                    type="date"
                    value={draftFilters.dateFrom}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="rf-to" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('dateTo')}
                  </label>
                  <input
                    id="rf-to"
                    type="date"
                    value={draftFilters.dateTo}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="rf-product" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('productName')}
                  </label>
                  <select
                    id="rf-product"
                    value={draftFilters.productFilter}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, productFilter: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="ALL">{t('all')}</option>
                    {db.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {lang === 'ta' && p.tamilName ? p.tamilName : p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="rf-category" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('category')}
                  </label>
                  <select
                    id="rf-category"
                    value={draftFilters.categoryFilter}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, categoryFilter: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="ALL">{t('all')}</option>
                    {db.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'ta' && c.tamilName ? c.tamilName : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="rf-supplier" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('supplier')}
                  </label>
                  <select
                    id="rf-supplier"
                    value={draftFilters.supplierFilter}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, supplierFilter: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                  <label htmlFor="rf-customer" className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('customerName')}
                  </label>
                  <select
                    id="rf-customer"
                    value={draftFilters.customerFilter}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, customerFilter: e.target.value }))}
                    className="w-full min-w-0 min-h-[40px] px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="ALL">{t('all')}</option>
                    {db.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-3 lg:col-span-1 flex items-end gap-2">
                  <button
                    type="submit"
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    {t('applyFilters')}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[40px] px-3 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap"
                    title={t('resetFilters')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="sm:hidden lg:inline">{t('reset')}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>

        {/* Prominent Report Period Bar (Visible at top of every report) */}
        <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 no-print">
          <div className="min-w-0 space-y-0.5">
            <div className="text-sm font-bold text-[#0F2544]">{activeTitle}</div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t('reportPeriod')}: {reportPeriodText}
                </span>
              </span>
              {activeFilterSummaryParts.length > 0 && (
                <span className="text-slate-500">· {activeFilterSummaryParts.join(' · ')}</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="self-start sm:self-center inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-[#0F2544] transition-colors shrink-0"
          >
            <Filter className="w-3.5 h-3.5 text-teal-600" />
            <span>{t('reportFilters')}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono font-semibold text-teal-700">({activeFilterCount})</span>
            )}
          </button>
        </div>

        {/* 9 Financial Summary Cards with Explanations */}
        <section aria-label="Financial Summary">
          <div className="grid grid-cols-1 min-[390px]:grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {summaryMetrics.map((metric) => {
              const isExpanded = activeMetricInfo === metric.key;
              return (
                <div
                  key={metric.key}
                  className="bg-white border border-slate-200 rounded-lg p-3 sm:p-3.5 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-medium text-slate-600 leading-snug">{metric.label}</span>
                    <button
                      type="button"
                      onClick={() => setActiveMetricInfo((prev) => (prev === metric.key ? null : metric.key))}
                      title={metric.info}
                      aria-label={`${metric.label}: ${metric.info}`}
                      aria-expanded={isExpanded}
                      className={`no-print p-1 -m-1 rounded transition-colors shrink-0 ${
                        isExpanded
                          ? 'text-teal-700 bg-teal-50'
                          : 'text-slate-400 hover:text-teal-700 hover:bg-slate-100'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div
                    className={`mt-1.5 text-[15px] sm:text-base font-bold font-mono tabular-nums break-words ${metric.valueClass}`}
                  >
                    {metric.value}
                  </div>

                  {isExpanded && (
                    <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed no-print">
                      {metric.info}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            {t('salesVsCashNote')} · {t('profitMethodologyNote')}
          </p>
        </section>

        {/* Report-Specific Charts */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between no-print">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2544]">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              <span>{t('visualAnalytics')}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowCharts((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 py-1 px-2 rounded hover:bg-teal-50 transition-colors"
            >
              <span>{showCharts ? t('hideCharts') : t('showCharts')}</span>
              {showCharts ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showCharts && (
            <ReportChartSection
              activeReport={activeReport}
              currency={currency}
              monthlySeries={reportData.monthlySeries}
              topProducts={reportData.topProducts}
              stockByCategory={reportData.stockByCategory}
              expenseBreakdown={reportData.expenseBreakdown}
            />
          )}
        </section>

        {/* Active Report Table (Desktop) / Cards (Mobile) */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F2544]">{activeTitle}</h2>
              <span className="text-xs text-slate-500 tabular-nums shrink-0">
                {displayedRows.length}
              </span>
            </div>

            {/* Search & Mobile Sort Controls */}
            <div className="flex items-center gap-2 no-print">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => {
                    setTableSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={t('searchReportPlaceholder')}
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>

              {/* Mobile Sort Dropdown */}
              <div className="md:hidden shrink-0">
                <select
                  aria-label={t('sortColumn')}
                  value={sortCol === null ? '' : `${sortCol}:${sortDir}`}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      setSortCol(null);
                    } else {
                      const [c, d] = val.split(':');
                      setSortCol(Number(c));
                      setSortDir(d as 'asc' | 'desc');
                    }
                    setPage(1);
                  }}
                  className="min-h-[38px] max-w-[140px] px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="">{t('sortColumn')}</option>
                  {reportData.headers.map((h, i) => (
                    <React.Fragment key={i}>
                      <option value={`${i}:desc`}>{h} ↓</option>
                      <option value={`${i}:asc`}>{h} ↑</option>
                    </React.Fragment>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {displayedRows.length === 0 ? (
            <div className="p-4">
              <EmptyState icon={<BarChart3 className="w-5 h-5" />} title={t('noRecords')} />
            </div>
          ) : (
            <>
              {/* Mobile Report Cards (< 768px) */}
              <div className="md:hidden p-3 space-y-2.5 no-print">
                {pagedRows.map((row) => {
                  const statusValue =
                    reportData.statusCol !== null ? String(row.cells[reportData.statusCol]) : null;
                  const detailCols = reportData.headers
                    .map((label, idx) => ({ label, value: row.cells[idx], idx }))
                    .filter((item) => item.idx !== 0 && item.idx !== reportData.statusCol);

                  return (
                    <article
                      key={row.id}
                      className="border border-slate-200 rounded-lg p-3 space-y-2 bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500">{reportData.headers[0]}</div>
                          <div className="text-sm font-semibold text-[#0F2544] break-words">
                            {row.cells[0]}
                          </div>
                        </div>
                        {statusValue && STATUS_VALUES.has(statusValue) && (
                          <div className="shrink-0">
                            <StatusTag status={statusValue} />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-slate-100 text-xs">
                        {detailCols.map(({ label, value, idx }) => (
                          <div
                            key={idx}
                            className={`min-w-0 ${
                              detailCols.length % 2 === 1 && idx === detailCols[detailCols.length - 1].idx
                                ? 'col-span-2'
                                : ''
                            }`}
                          >
                            <div className="text-[11px] text-slate-500 truncate">{label}</div>
                            <div
                              className={`font-medium break-words ${
                                reportData.numericCols.includes(idx)
                                  ? 'font-mono tabular-nums text-slate-900 font-semibold'
                                  : 'text-slate-800'
                              }`}
                            >
                              {renderCell(value, idx)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}

                {reportData.totalsRow && !tableSearch.trim() && (
                  <div className="border border-teal-200 bg-teal-50/60 rounded-lg p-3 space-y-1.5 text-xs">
                    <div className="font-bold text-[#0F2544]">{t('totalsLabel')}</div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                      {reportData.headers.map((label, idx) => {
                        const val = reportData.totalsRow![idx];
                        if (idx === 0 || val === '' || val === undefined) return null;
                        return (
                          <div key={idx} className="min-w-0">
                            <div className="text-[11px] text-slate-600 truncate">{label}</div>
                            <div className="font-mono tabular-nums font-bold text-[#0F2544]">{val}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  totalItems={displayedRows.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </div>

              {/* Desktop Sortable Table (>= 768px & Print) */}
              <div className="hidden md:block print:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        {reportData.headers.map((h, i) => {
                          const isNum = reportData.numericCols.includes(i);
                          const isSorted = sortCol === i;
                          return (
                            <th
                              key={i}
                              className={`py-2.5 px-4 font-semibold whitespace-nowrap ${
                                isNum ? 'text-right' : 'text-left'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSortToggle(i)}
                                className={`inline-flex items-center gap-1 hover:text-[#0F2544] transition-colors ${
                                  isNum ? 'flex-row-reverse' : ''
                                }`}
                              >
                                <span>{h}</span>
                                <span className="no-print text-slate-400">
                                  {isSorted ? (
                                    sortDir === 'asc' ? (
                                      <ArrowUp className="w-3 h-3 text-teal-600" />
                                    ) : (
                                      <ArrowDown className="w-3 h-3 text-teal-600" />
                                    )
                                  ) : (
                                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                                  )}
                                </span>
                              </button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {/* On screen show pagedRows; when printing show all displayedRows */}
                      {pagedRows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50 print:hidden">
                          {row.cells.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2.5 px-4 ${
                                reportData.numericCols.includes(cIdx)
                                  ? 'text-right font-mono tabular-nums text-slate-900 whitespace-nowrap'
                                  : 'text-slate-700'
                              }`}
                            >
                              {renderCell(cell, cIdx)}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {displayedRows.map((row) => (
                        <tr key={`print-${row.id}`} className="hidden print:table-row">
                          {row.cells.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2 px-3 ${
                                reportData.numericCols.includes(cIdx)
                                  ? 'text-right font-mono tabular-nums text-slate-900 whitespace-nowrap'
                                  : 'text-slate-700'
                              }`}
                            >
                              {renderCell(cell, cIdx)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                    {reportData.totalsRow && !tableSearch.trim() && (
                      <tfoot>
                        <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-[#0F2544]">
                          {reportData.totalsRow.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2.5 px-4 ${
                                reportData.numericCols.includes(cIdx)
                                  ? 'text-right font-mono tabular-nums whitespace-nowrap'
                                  : 'text-left'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                <div className="px-4 pb-4 no-print">
                  <Pagination
                    page={safePage}
                    totalPages={totalPages}
                    totalItems={displayedRows.length}
                    pageSize={PAGE_SIZE}
                    onPageChange={setPage}
                  />
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <ReportPdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        activeReport={activeReport}
        reportTitle={activeTitle}
        dateFrom={appliedFilters.dateFrom}
        dateTo={appliedFilters.dateTo}
        filterSummary={buildFilterSummaryText()}
        headers={reportData.headers}
        rows={displayedRows.map((r) => ({
          ...r,
          cells: r.cells.map((cell, idx) =>
            reportData.statusCol === idx && STATUS_VALUES.has(String(cell))
              ? translateStatus(String(cell), lang)
              : cell
          ),
        }))}
        totalsRow={!tableSearch.trim() ? reportData.totalsRow : null}
        numericCols={reportData.numericCols}
        summary={{
          totalSalesRevenue: reportData.totalSalesRevenue,
          totalCashReceived: reportData.totalCashReceived,
          totalPurchases: reportData.totalPurchases,
          totalExpenses: reportData.totalExpenses,
          totalCOGS: reportData.totalCOGS,
          grossProfit: reportData.grossProfit,
          netProfit: reportData.netProfit,
          outstandingCustomerBalances: reportData.outstandingCustomerBalances,
          totalStockValue: reportData.totalStockValue,
        }}
        chartProps={{
          monthlySeries: reportData.monthlySeries,
          topProducts: reportData.topProducts,
          stockByCategory: reportData.stockByCategory,
          expenseBreakdown: reportData.expenseBreakdown,
        }}
      />
    </>
  );
}
