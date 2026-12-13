import React from 'react';
import { Printer, X } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { translateStatus } from '../../i18n/translations';
import { Purchase, Sale } from '../../types/inventory';
import { formatCurrency, formatDateDisplay } from '../../utils/formatters';

interface PrintableInvoiceProps {
  mode: 'sale' | 'purchase';
  sale?: Sale;
  purchase?: Purchase;
  onClose: () => void;
}

export function PrintableInvoice({ mode, sale, purchase, onClose }: PrintableInvoiceProps) {
  const { db, lang, t, markTourStep } = useInventory();
  if (!db) return null;

  const settings = db.settings;
  const currency = settings.currency;

  const customer = sale?.customerId ? db.customers.find((c) => c.id === sale.customerId) : undefined;
  const supplier = purchase?.supplierId ? db.suppliers.find((s) => s.id === purchase.supplierId) : undefined;

  const handlePrint = () => {
    if (mode === 'sale') {
      markTourStep('print_invoice');
    }
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/60 overflow-y-auto p-4 sm:p-8 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Toolbar (hidden during print) */}
      <div className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-4 py-3 shadow-sm no-print">
        <div className="text-sm font-semibold text-[#0F2544]">
          {mode === 'sale' ? t('salesInvoice') : t('purchaseOrderInvoice')}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            <span>{t('print')}</span>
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

      {/* A4 Sheet */}
      <div className="max-w-[210mm] mx-auto bg-white border border-slate-200 shadow-lg p-5 sm:p-10 text-slate-900 print:border-0 print:shadow-none print:p-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between gap-6 pb-6 border-b-2 border-[#0F2544]">
          <div className="flex items-start gap-4">
            {settings.businessLogo ? (
              <img
                src={settings.businessLogo}
                alt={settings.businessName}
                className="w-16 h-16 object-contain border border-slate-200 rounded p-1"
              />
            ) : (
              <div className="w-14 h-14 rounded-md bg-[#0F2544] text-white flex items-center justify-center font-bold text-lg shrink-0">
                DF
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-[#0F2544]">{settings.businessName}</h1>
              <p className="text-xs text-slate-600 mt-1 max-w-xs">{settings.businessAddress}</p>
              <p className="text-xs text-slate-600 mt-0.5 font-mono">
                {settings.phone} · {settings.email}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <div className="text-lg font-bold tracking-tight text-teal-700 uppercase">
              {mode === 'sale' ? t('salesInvoice') : t('purchaseOrderInvoice')}
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <div>
                <span className="text-slate-500">{t('invoiceNumber')}: </span>
                <span className="font-mono font-bold text-slate-900">
                  {mode === 'sale' ? sale?.invoiceNumber : purchase?.invoiceNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-500">{t('date')}: </span>
                <span className="font-medium">
                  {formatDateDisplay(mode === 'sale' ? sale?.salesDate || '' : purchase?.purchaseDate || '')}
                </span>
              </div>
              <div>
                <span className="text-slate-500">{t('status')}: </span>
                <span className="font-semibold">
                  {translateStatus(
                    mode === 'sale'
                      ? sale?.workflowStatus === 'Draft'
                        ? 'Draft'
                        : sale?.workflowStatus === 'Cancelled'
                          ? 'Cancelled'
                          : sale?.paymentStatus || ''
                      : purchase?.status || '',
                    lang
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Party Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-b border-slate-200 text-xs">
          {mode === 'sale' && sale && (
            <div>
              <div className="font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                {lang === 'ta' ? 'வாடிக்கையாளர் விவரம்' : 'Bill To'}
              </div>
              <div className="text-sm font-bold text-slate-900">{sale.customerName}</div>
              {customer ? (
                <div className="mt-1 space-y-0.5 text-slate-600">
                  <div>{customer.address}</div>
                  <div className="font-mono">{customer.phone}</div>
                  {customer.email && <div>{customer.email}</div>}
                </div>
              ) : (
                <div className="mt-1 text-slate-500">{t('walkInCustomer')}</div>
              )}
            </div>
          )}

          {mode === 'purchase' && purchase && (
            <div>
              <div className="font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                {t('supplier')}
              </div>
              <div className="text-sm font-bold text-slate-900">{purchase.supplierName}</div>
              {supplier && (
                <div className="mt-1 space-y-0.5 text-slate-600">
                  <div>{supplier.contactPerson}</div>
                  <div>{supplier.address}</div>
                  <div className="font-mono">{supplier.phone}</div>
                  {supplier.email && <div>{supplier.email}</div>}
                  {supplier.businessRegNo && (
                    <div className="font-mono text-[11px] text-slate-500">
                      {t('businessRegNo')}: {supplier.businessRegNo}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="sm:text-right">
            <div className="font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              {t('paymentMethod')}
            </div>
            <div className="text-sm font-semibold text-slate-900">
              {translateStatus(mode === 'sale' ? sale?.paymentMethod || 'Cash' : purchase?.paymentMethod || 'Cash', lang)}
            </div>
            <div className="mt-1 text-slate-500">
              {t('refId')}: <span className="font-mono">{mode === 'sale' ? sale?.id : purchase?.id}</span>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="py-5 overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[460px]">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 text-slate-700">
                <th className="py-2.5 px-3 text-left font-semibold">#</th>
                <th className="py-2.5 px-3 text-left font-semibold">{t('productName')}</th>
                <th className="py-2.5 px-3 text-right font-semibold">{t('quantity')}</th>
                <th className="py-2.5 px-3 text-right font-semibold">{t('unitPrice')}</th>
                <th className="py-2.5 px-3 text-right font-semibold">{t('discount')}</th>
                <th className="py-2.5 px-3 text-right font-semibold">{t('total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {mode === 'sale' &&
                sale?.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{item.productName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{item.sku}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.unitPrice, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.discount, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(item.lineTotal, currency)}
                    </td>
                  </tr>
                ))}

              {mode === 'purchase' &&
                purchase?.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`}>
                    <td className="py-2.5 px-3 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{item.productName}</div>
                      <div className="font-mono text-[11px] text-slate-500">{item.sku}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.purchasePrice, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.discount, currency)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(item.lineTotal, currency)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-600 max-w-sm">
            {(mode === 'sale' ? sale?.notes : purchase?.notes) && (
              <div>
                <span className="font-semibold text-slate-700">{t('notes')}: </span>
                <span>{mode === 'sale' ? sale?.notes : purchase?.notes}</span>
              </div>
            )}
            <p className="mt-3 text-[11px] text-slate-400">
              {t('portfolioNotice')} · {t('brandFull')}
            </p>
          </div>

          <div className="w-full sm:w-72 space-y-1.5 text-xs">
            <div className="flex justify-between py-1">
              <span className="text-slate-600">{t('subtotal')}</span>
              <span className="font-mono tabular-nums font-medium">
                {formatCurrency(mode === 'sale' ? sale?.subtotal || 0 : purchase?.subtotal || 0, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">{t('discount')}</span>
              <span className="font-mono tabular-nums text-slate-700">
                − {formatCurrency(mode === 'sale' ? sale?.discount || 0 : purchase?.discount || 0, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">{t('tax')}</span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatCurrency(mode === 'sale' ? sale?.tax || 0 : purchase?.tax || 0, currency)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-y border-slate-300 text-sm font-bold text-[#0F2544]">
              <span>{t('grandTotal')}</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(mode === 'sale' ? sale?.totalAmount || 0 : purchase?.totalAmount || 0, currency)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">{t('amountPaid')}</span>
              <span className="font-mono tabular-nums text-emerald-700 font-medium">
                {formatCurrency(mode === 'sale' ? sale?.amountPaid || 0 : purchase?.amountPaid || 0, currency)}
              </span>
            </div>
            {mode === 'sale' && sale && (
              <div className="flex justify-between py-1 font-semibold">
                <span className="text-slate-700">{t('outstandingBalance')}</span>
                <span className="font-mono tabular-nums text-rose-700">
                  {formatCurrency(sale.balance, currency)}
                </span>
              </div>
            )}
            {mode === 'purchase' && purchase && (
              <div className="flex justify-between py-1 font-semibold">
                <span className="text-slate-700">{t('outstandingBalance')}</span>
                <span
                  className={`font-mono tabular-nums ${
                    purchase.status !== 'Cancelled' && purchase.totalAmount - purchase.amountPaid > 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                  }`}
                >
                  {formatCurrency(
                    purchase.status === 'Cancelled'
                      ? 0
                      : Math.max(0, Math.round((purchase.totalAmount - purchase.amountPaid) * 100) / 100),
                    currency
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
