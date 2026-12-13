import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useInventory } from '../../context/InventoryContext';
import { formatCurrency } from '../../utils/formatters';

export type ReportKey =
  | 'business_performance'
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
  | 'expense_report';

export interface MonthlyMetricPoint {
  month: string;
  sales: number;
  purchases: number;
  grossProfit: number;
  netProfit: number;
}

export interface NamedMetricPoint {
  name: string;
  value: number;
}

interface ReportChartSectionProps {
  activeReport: ReportKey;
  currency: string;
  monthlySeries: MonthlyMetricPoint[];
  topProducts: NamedMetricPoint[];
  stockByCategory: NamedMetricPoint[];
  expenseBreakdown: NamedMetricPoint[];
  forPrint?: boolean;
}

const BAR_COLORS = ['#0F2544', '#0D9488', '#2563EB', '#475569', '#0284C7', '#059669'];

export function ReportChartSection({
  activeReport,
  currency,
  monthlySeries,
  topProducts,
  stockByCategory,
  expenseBreakdown,
  forPrint = false,
}: ReportChartSectionProps) {
  const { t } = useInventory();
  const anim = !forPrint;

  const formatAxisK = (v: number) => {
    if (Math.abs(v) >= 1000) return `${Math.round(v / 1000)}k`;
    return String(Math.round(v));
  };

  if (activeReport === 'business_performance') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_salesVsPurchases')}</h3>
          <div className="h-48 sm:h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} width={44} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="sales"
                  name={t('salesRevenue')}
                  fill="#0D9488"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={anim}
                />
                <Bar
                  dataKey="purchases"
                  name={t('totalPurchasesLabel')}
                  fill="#0F2544"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={anim}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_profitTrends')}</h3>
          <div className="h-48 sm:h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} width={44} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line
                  type="monotone"
                  dataKey="grossProfit"
                  name={t('grossProfit')}
                  stroke="#0D9488"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={anim}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name={t('netProfit')}
                  stroke="#0F2544"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={anim}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (activeReport === 'daily_sales' || activeReport === 'monthly_sales') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
          <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_monthlySales')}</h3>
          <div className="h-48 sm:h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} width={44} />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                <Bar
                  dataKey="sales"
                  name={t('salesRevenue')}
                  fill="#0D9488"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={anim}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {activeReport === 'monthly_sales' ? (
          <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
            <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_profitTrends')}</h3>
            <div className="h-48 sm:h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySeries} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} width={44} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="grossProfit"
                    name={t('grossProfit')}
                    stroke="#0D9488"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    isAnimationActive={anim}
                  />
                  <Line
                    type="monotone"
                    dataKey="netProfit"
                    name={t('netProfit')}
                    stroke="#0F2544"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    isAnimationActive={anim}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
            <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_topProducts')}</h3>
            <div className="h-48 sm:h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} />
                  <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 10, fill: '#334155' }} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
                  <Bar
                    dataKey="value"
                    name={t('salesRevenue')}
                    fill="#0F2544"
                    radius={[0, 3, 3, 0]}
                    isAnimationActive={anim}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeReport === 'purchase_report' || activeReport === 'supplier_purchase') {
    return (
      <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
        <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_monthlyPurchases')}</h3>
        <div className="h-48 sm:h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} width={44} />
              <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
              <Bar
                dataKey="purchases"
                name={t('totalPurchasesLabel')}
                fill="#0F2544"
                radius={[3, 3, 0, 0]}
                isAnimationActive={anim}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (activeReport === 'product_sales' || activeReport === 'category_sales') {
    return (
      <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
        <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_topProducts')}</h3>
        <div className="h-48 sm:h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topProducts} layout="vertical" margin={{ left: 0, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} />
              <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 10, fill: '#334155' }} />
              <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
              <Bar dataKey="value" name={t('salesRevenue')} radius={[0, 3, 3, 0]} isAnimationActive={anim}>
                {topProducts.map((_, idx) => (
                  <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (activeReport === 'expense_report') {
    return (
      <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
        <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_expenseBreakdown')}</h3>
        <div className="h-48 sm:h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={expenseBreakdown} layout="vertical" margin={{ left: 0, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} />
              <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 10, fill: '#334155' }} />
              <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
              <Bar dataKey="value" name={t('totalExpenses')} radius={[0, 3, 3, 0]} isAnimationActive={anim}>
                {expenseBreakdown.map((_, idx) => (
                  <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  // Stock Summary, Stock Valuation, Low Stock, Out of Stock, Stock Movement -> Stock Value by Category
  return (
    <div className="min-w-0 bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4">
      <h3 className="text-xs font-semibold text-[#0F2544] mb-2.5">{t('chart_stockByCategory')}</h3>
      <div className="h-48 sm:h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={stockByCategory} layout="vertical" margin={{ left: 0, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={formatAxisK} />
            <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 10, fill: '#334155' }} />
            <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0), currency)} />
            <Bar dataKey="value" name={t('stockValue')} radius={[0, 3, 3, 0]} isAnimationActive={anim}>
              {stockByCategory.map((_, idx) => (
                <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
