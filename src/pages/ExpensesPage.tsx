import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { Expense, ExpenseCategory, PaymentMethod } from '../types/inventory';
import { formatCurrency, formatDateDisplay, todayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader } from '../components/ui/CommonUI';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Electricity',
  'Water',
  'Salaries',
  'Transport',
  'Maintenance',
  'Packaging',
  'Other',
];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Card', 'Cheque', 'Credit'];

export function ExpensesPage() {
  const { db, lang, t, saveExpense, deleteExpense, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [category, setCategory] = useState<ExpenseCategory>('Rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.expenses.filter((e) => {
      if (catFilter !== 'ALL' && e.category !== catFilter) return false;
      if (dateFrom && e.expenseDate < dateFrom) return false;
      if (dateTo && e.expenseDate > dateTo) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [db, search, catFilter, dateFrom, dateTo]);

  if (!db) return null;

  const totalFiltered = filtered.reduce((s, e) => s + e.amount, 0);

  const openAdd = () => {
    setEditingId(null);
    setExpenseDate(todayISO());
    setCategory('Rent');
    setDescription('');
    setAmount('');
    setPaymentMethod('Cash');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditingId(e.id);
    setExpenseDate(e.expenseDate);
    setCategory(e.category);
    setDescription(e.description);
    setAmount(String(e.amount));
    setPaymentMethod(e.paymentMethod);
    setNotes(e.notes || '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const amt = parseFloat(amount);
    if (!description.trim() || isNaN(amt) || amt <= 0) {
      setFormError(t('requiredField'));
      return;
    }
    const res = saveExpense({
      id: editingId || undefined,
      expenseDate,
      category,
      description: description.trim(),
      amount: amt,
      paymentMethod,
      notes: notes.trim(),
    });
    if (!res.ok) {
      setFormError(res.error || 'Error');
      return;
    }
    notify('success', editingId ? t('editExpense') : t('addExpense'), description.trim());
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('expensesTitle')}
        subtitle={t('expensesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addExpense')}</span>
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t('search')}...`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'ALL' | ExpenseCategory)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="ALL">{t('all')} — {t('expenseCategory')}</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {translateStatus(c, lang)}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between text-sm">
        <span className="text-slate-600 font-medium">{t('totalExpenses')}</span>
        <span className="font-mono font-bold text-[#0F2544] text-base">
          {formatCurrency(totalFiltered, db.settings.currency)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Receipt className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">ID</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('expenseDate')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('expenseCategory')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('description')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('paymentMethod')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('amount')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{e.id}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateDisplay(e.expenseDate)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{translateStatus(e.category, lang)}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900">{e.description}</div>
                      {e.notes && <div className="text-xs text-slate-400">{e.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{translateStatus(e.paymentMethod, lang)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(e.amount, db.settings.currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-slate-100"
                          title={t('edit')}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm({
                              title: t('delete'),
                              message: `${t('delete')} "${e.description}"?`,
                              destructive: true,
                              confirmLabel: t('delete'),
                              onConfirm: () => {
                                deleteExpense(e.id);
                                notify('success', t('delete'), e.description);
                              },
                            })
                          }
                          className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                          title={t('delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('editExpense') : t('addExpense')}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('expenseDate')} *</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('expenseCategory')} *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {translateStatus(c, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('description')} *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('amount')} *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('paymentMethod')}</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {translateStatus(pm, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('notes')}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white">
              {t('save')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
