import React from 'react';
import { Printer, X } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { formatCurrency, formatDateDisplay, formatDateTimeDisplay } from '../../utils/formatters';
import {
  MonthlyMetricPoint,
  NamedMetricPoint,
  ReportChartSection,
  ReportKey,
} from './ReportChartSection';

export interface ReportTableRow {
  id: string;
  cells: Array<string | number>;
  sortValues: Array<string | number>;
  searchIndex: string;
}

interface ReportPdfModalProps {
  open: boolean;
  onClose: () => void;
  activeReport: ReportKey;
  reportTitle: string;
  dateFrom: string;
  dateTo: string;
  filterSummary: string[];
  headers: string[];
  rows: ReportTableRow[];
  totalsRow: Array<string | number> | null;
  numericCols: number[];
  summary: {
    totalSalesRevenue: number;
    totalCashReceived: number;
    totalPurchases: number;
    totalExpenses: number;
    totalCOGS: number;
    grossProfit: number;
    netProfit: number;
    outstandingCustomerBalances: number;
    totalStockValue: number;
  };
  chartProps: {
    monthlySeries: MonthlyMetricPoint[];
    topProducts: NamedMetricPoint[];
    stockByCategory: NamedMetricPoint[];
    expenseBreakdown: NamedMetricPoint[];
  };
}

export function ReportPdfModal({
  open,
  onClose,
  activeReport,
  reportTitle,
  dateFrom,
  dateTo,
  filterSummary,
  headers,
  rows,
  totalsRow,
  numericCols,
  summary,
  chartProps,
}: ReportPdfModalProps) {
  const { db, t } = useInventory();
  if (!open || !db) return null;

  const settings = db.settings;
  const currency = settings.currency;
  const generatedAt = formatDateTimeDisplay(new Date().toISOString());
  const dateRangeText =
    dateFrom || dateTo
      ? `${dateFrom ? formatDateDisplay(dateFrom) : '...'} — ${dateTo ? formatDateDisplay(dateTo) : '...'}`
      : t('allDates');

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/60 overflow-y-auto p-4 sm:p-8 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Toolbar */}
      <div className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-4 py-3 shadow-sm no-print">
        <div className="text-sm font-semibold text-[#0F2544]">{t('pdfPreviewTitle')}</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            <span>{t('saveAsPdf')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 min-h-[38px] px-3 py-2 rounded-md border border-slate-300 bg-white text-slate-700 text-sm hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
            <span>{t('close')}</span>
          </button>
        </div>
      </div>

      {/* A4 Document */}
      <div className="max-w-[210mm] mx-auto bg-white border border-slate-200 shadow-lg p-5 sm:p-9 text-slate-900 space-y-5 print:border-0 print:shadow-none print:p-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between gap-4 pb-4 border-b-2 border-[#0F2544]">
          <div className="flex items-start gap-3">
            {settings.businessLogo ? (
              <img
                src={settings.businessLogo}
                alt={settings.businessName}
                className="w-12 h-12 object-contain border border-slate-200 rounded p-1"
              />
            ) : (
              <div className="w-11 h-11 rounded-md bg-[#0F2544] text-white flex items-center justify-center font-bold text-sm shrink-0">
                DF
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold text-[#0F2544]">{settings.businessName}</h1>
              <p className="text-[11px] text-slate-600">{settings.businessAddress}</p>
              <p className="text-[11px] text-slate-500 font-mono">
                {settings.phone} · {settings.email}
              </p>
            </div>
          </div>
          <div className="sm:text-right text-xs space-y-0.5">
            <div className="text-sm font-bold text-teal-700 uppercase">{reportTitle}</div>
            <div>
              <span className="text-slate-500">{t('reportPeriod')}: </span>
              <span className="font-medium">{dateRangeText}</span>
            </div>
            <div>
              <span className="text-slate-500">{t('generatedOn')}: </span>
              <span className="font-mono">{generatedAt}</span>
            </div>
            {filterSummary.length > 0 && (
              <div className="text-[11px] text-slate-500">{filterSummary.join(' · ')}</div>
            )}
          </div>
        </div>

        {/* Key Financial Summary (All 9 Audited Metrics) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('salesRevenue')}</div>
            <div className="font-mono tabular-nums font-bold text-teal-700 mt-0.5">
              {formatCurrency(summary.totalSalesRevenue, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('cashReceived')}</div>
            <div className="font-mono tabular-nums font-bold text-teal-800 mt-0.5">
              {formatCurrency(summary.totalCashReceived, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('totalPurchasesLabel')}</div>
            <div className="font-mono tabular-nums font-bold text-[#0F2544] mt-0.5">
              {formatCurrency(summary.totalPurchases, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('cogs')}</div>
            <div className="font-mono tabular-nums font-bold text-slate-800 mt-0.5">
              {formatCurrency(summary.totalCOGS, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('grossProfit')}</div>
            <div
              className={`font-mono tabular-nums font-bold mt-0.5 ${
                summary.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatCurrency(summary.grossProfit, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('totalExpenses')}</div>
            <div className="font-mono tabular-nums font-bold text-amber-800 mt-0.5">
              {formatCurrency(summary.totalExpenses, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('netProfit')}</div>
            <div
              className={`font-mono tabular-nums font-bold mt-0.5 ${
                summary.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatCurrency(summary.netProfit, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
            <div className="text-[11px] text-slate-500">{t('stockValue')}</div>
            <div className="font-mono tabular-nums font-bold text-[#0F2544] mt-0.5">
              {formatCurrency(summary.totalStockValue, currency)}
            </div>
          </div>
          <div className="p-2.5 rounded border border-slate-200 bg-slate-50 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-500">{t('outstandingBalance')}</div>
            <div
              className={`font-mono tabular-nums font-bold mt-0.5 ${
                summary.outstandingCustomerBalances > 0 ? 'text-rose-700' : 'text-slate-700'
              }`}
            >
              {formatCurrency(summary.outstandingCustomerBalances, currency)}
            </div>
          </div>
        </div>

        {/* Visual Chart */}
        <div className="break-inside-avoid">
          <ReportChartSection
            activeReport={activeReport}
            currency={currency}
            monthlySeries={chartProps.monthlySeries}
            topProducts={chartProps.topProducts}
            stockByCategory={chartProps.stockByCategory}
            expenseBreakdown={chartProps.expenseBreakdown}
            forPrint
          />
        </div>

        {/* Full Filtered Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 text-slate-700">
                {headers.map((h, i) => (
                  <th
                    key={i}
                    className={`py-2 px-2.5 font-semibold ${
                      numericCols.includes(i) ? 'text-right' : 'text-left'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2 px-2.5 ${
                        numericCols.includes(cIdx) ? 'text-right font-mono tabular-nums' : 'text-left'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {totalsRow && (
              <tfoot>
                <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-[#0F2544]">
                  {totalsRow.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-2.5 ${
                        numericCols.includes(cIdx) ? 'text-right font-mono tabular-nums' : 'text-left'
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

        <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-400 flex flex-wrap justify-between gap-2">
          <span>{t('portfolioNotice')} · {t('brandFull')}</span>
          <span>{t('wacMethodNote')}</span>
        </div>
      </div>
    </div>
  );
}
