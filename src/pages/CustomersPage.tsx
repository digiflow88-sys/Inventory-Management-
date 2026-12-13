import React, { useMemo, useState } from 'react';
import { Edit2, Eye, Plus, Search, Trash2, Users } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { translateStatus } from '../i18n/translations';
import { Customer, CustomerType } from '../types/inventory';
import { formatCurrency, formatDateDisplay } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, StatusTag } from '../components/ui/CommonUI';

const CUSTOMER_TYPES: CustomerType[] = ['Retail', 'Wholesale', 'Regular Customer'];

export function CustomersPage() {
  const { db, lang, t, saveCustomer, deleteCustomer, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CustomerType>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('Retail');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.customers.filter((c) => {
      if (typeFilter !== 'ALL' && c.customerType !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [db, search, typeFilter]);

  if (!db) return null;

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setCustomerType('Retail');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address);
    setCustomerType(c.customerType);
    setNotes(c.notes || '');
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setFormError(t('requiredField'));
      return;
    }
    const res = saveCustomer({
      id: editingId || undefined,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      customerType,
      notes: notes.trim(),
    });
    if (!res.ok) {
      setFormError(res.error || 'Error');
      return;
    }
    notify('success', editingId ? t('editCustomer') : t('addCustomer'), name.trim());
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('customersTitle')}
        subtitle={t('customersSubtitle')}
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addCustomer')}</span>
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t('search')} (${t('customerName')} / ${t('phone')})`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | CustomerType)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="ALL">{t('all')} — {t('customerType')}</option>
          {CUSTOMER_TYPES.map((ct) => (
            <option key={ct} value={ct}>
              {translateStatus(ct, lang)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Users className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">ID</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('customerName')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('customerType')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('phone')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('totalPurchases')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('outstandingBalance')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const custSales = db.sales.filter((s) => s.customerId === c.id && s.workflowStatus === 'Finalized');
                  const totalSpent = custSales.reduce((sum, s) => sum + s.totalAmount, 0);
                  const balance = custSales.reduce((sum, s) => sum + s.balance, 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{c.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.email}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{translateStatus(c.customerType, lang)}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">{c.phone}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(totalSpent, db.settings.currency)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          balance > 0 ? 'text-rose-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {formatCurrency(balance, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewCustomer(c)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                            title={t('view')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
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
                                message: `${t('delete')} "${c.name}"?`,
                                destructive: true,
                                confirmLabel: t('delete'),
                                onConfirm: () => {
                                  const res = deleteCustomer(c.id);
                                  if (!res.ok) notify('error', res.error || 'Error');
                                  else notify('success', t('delete'), c.name);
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('editCustomer') : t('addCustomer')}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('customerName')} *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('phone')} *</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('email')}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('customerType')}</label>
              <select
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {CUSTOMER_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {translateStatus(ct, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('address')}</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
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

      {/* Customer History Modal */}
      <Modal
        open={!!viewCustomer}
        onClose={() => setViewCustomer(null)}
        title={viewCustomer ? `${viewCustomer.name} — ${t('customerHistory')}` : ''}
        maxWidth="max-w-2xl"
        footer={
          <button
            type="button"
            onClick={() => setViewCustomer(null)}
            className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
          >
            {t('close')}
          </button>
        }
      >
        {viewCustomer && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-md border border-slate-200">
              <div>
                <span className="text-xs text-slate-500">{t('customerType')}: </span>
                <span className="font-medium text-slate-900">{translateStatus(viewCustomer.customerType, lang)}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500">{t('phone')}: </span>
                <span className="font-mono text-slate-900">{viewCustomer.phone}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-500">{t('address')}: </span>
                <span className="text-slate-900">{viewCustomer.address || '-'}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2 px-3">{t('date')}</th>
                    <th className="text-left py-2 px-3">{t('invoiceNumber')}</th>
                    <th className="text-right py-2 px-3">{t('total')}</th>
                    <th className="text-right py-2 px-3">{t('balance')}</th>
                    <th className="text-right py-2 px-3">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.sales
                    .filter((s) => s.customerId === viewCustomer.id)
                    .map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 text-xs">{formatDateDisplay(s.salesDate)}</td>
                        <td className="py-2 px-3 font-mono text-xs">{s.invoiceNumber}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(s.totalAmount, db.settings.currency)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(s.balance, db.settings.currency)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <StatusTag status={s.workflowStatus === 'Draft' ? 'Draft' : s.paymentStatus} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
