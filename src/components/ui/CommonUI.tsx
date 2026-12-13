import React from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, X, XCircle } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { translateStatus } from '../../i18n/translations';

export function StatusTag({ status }: { status: string }) {
  const { lang } = useInventory();
  const label = translateStatus(status, lang);

  let style = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    status === 'In Stock' ||
    status === 'Paid' ||
    status === 'Received' ||
    status === 'Active' ||
    status === 'Finalized' ||
    status === 'Stock Increase' ||
    status === 'Opening Stock'
  ) {
    style = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (
    status === 'Low Stock' ||
    status === 'Partially Paid' ||
    status === 'Draft' ||
    status === 'Correction'
  ) {
    style = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (
    status === 'Out of Stock' ||
    status === 'Unpaid' ||
    status === 'Cancelled' ||
    status === 'Inactive' ||
    status === 'Damaged Goods' ||
    status === 'Expired Goods' ||
    status === 'Stock Decrease'
  ) {
    style = 'bg-rose-50 text-rose-800 border-rose-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-200">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F2544]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-white border border-slate-200 rounded-lg">
      <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-500 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
  footer?: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col max-h-[90vh]`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <h2 className="text-base font-semibold text-[#0F2544] truncate">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 rounded-b-lg flex flex-wrap items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  const { t } = useInventory();
  if (totalItems === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200 text-xs text-slate-600">
      <div className="tabular-nums">
        {t('showing')} <span className="font-semibold text-slate-900">{start}–{end}</span> {t('of')}{' '}
        <span className="font-semibold text-slate-900">{totalItems}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>{t('prev')}</span>
        </button>
        <span className="px-2.5 py-1 tabular-nums font-medium text-slate-800">
          {page} / {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <span>{t('next')}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useInventory();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 no-print">
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />,
          error: <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />,
          info: <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />,
        };
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-2.5 p-3.5 bg-white border border-slate-200 rounded-lg shadow-lg text-sm"
          >
            {iconMap[toast.type]}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-900">{toast.title}</p>
              {toast.message && <p className="text-xs text-slate-600 mt-0.5">{toast.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ConfirmModal() {
  const { confirmDialog, closeConfirm, t } = useInventory();
  if (!confirmDialog.open) return null;

  return (
    <Modal
      open={confirmDialog.open}
      onClose={closeConfirm}
      title={confirmDialog.title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={closeConfirm}
            className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              confirmDialog.onConfirm();
              closeConfirm();
            }}
            className={`px-4 py-2 text-sm font-medium rounded-md text-white transition-colors ${
              confirmDialog.destructive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#0F2544] hover:bg-[#193A68]'
            }`}
          >
            {confirmDialog.confirmLabel || t('confirm')}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 leading-relaxed">{confirmDialog.message}</p>
    </Modal>
  );
}
