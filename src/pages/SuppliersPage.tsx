import React, { useMemo, useState } from 'react';
import { Edit2, Eye, Plus, Search, Trash2, Truck } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { ActiveStatus, Supplier } from '../types/inventory';
import { formatCurrency, formatDateDisplay } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, StatusTag } from '../components/ui/CommonUI';

export function SuppliersPage() {
  const { db, t, saveSupplier, deleteSupplier, notify, requestConfirm } = useInventory();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewSupplier, setViewSupplier] = useState<Supplier | null>(null);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [businessRegNo, setBusinessRegNo] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ActiveStatus>('Active');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [db, search]);

  if (!db) return null;

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setBusinessRegNo('');
    setNotes('');
    setStatus('Active');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setContactPerson(s.contactPerson);
    setPhone(s.phone);
    setEmail(s.email);
    setAddress(s.address);
    setBusinessRegNo(s.businessRegNo || '');
    setNotes(s.notes || '');
    setStatus(s.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setFormError(t('requiredField'));
      return;
    }
    const res = saveSupplier({
      id: editingId || undefined,
      name: name.trim(),
      contactPerson: contactPerson.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      businessRegNo: businessRegNo.trim(),
      notes: notes.trim(),
      status,
    });
    if (!res.ok) {
      setFormError(res.error || 'Error');
      return;
    }
    notify('success', editingId ? t('editSupplier') : t('addSupplier'), name.trim());
    setFormOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('suppliersTitle')}
        subtitle={t('suppliersSubtitle')}
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addSupplier')}</span>
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t('search')} (${t('supplierName')} / ${t('phone')})`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Truck className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold">ID</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('supplierName')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('contactPerson')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('phone')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('totalPurchases')}</th>
                  <th className="text-left py-3 px-4 font-semibold">{t('status')}</th>
                  <th className="text-right py-3 px-4 font-semibold">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const supPurchases = db.purchases.filter((p) => p.supplierId === s.id && p.status !== 'Cancelled');
                  const totalBought = supPurchases.reduce((sum, p) => sum + p.totalAmount, 0);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{s.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.name}</div>
                        <div className="text-xs text-slate-500">{s.email}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{s.contactPerson || '-'}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">{s.phone}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(totalBought, db.settings.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusTag status={s.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewSupplier(s)}
                            className="p-1.5 rounded text-slate-500 hover:text-[#0F2544] hover:bg-slate-100"
                            title={t('view')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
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
                                message: `${t('delete')} "${s.name}"?`,
                                destructive: true,
                                confirmLabel: t('delete'),
                                onConfirm: () => {
                                  const res = deleteSupplier(s.id);
                                  if (!res.ok) notify('error', res.error || 'Error');
                                  else notify('success', t('delete'), s.name);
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

      {/* Add/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('editSupplier') : t('addSupplier')}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('supplierName')} *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('contactPerson')}</label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('businessRegNo')}</label>
              <input
                type="text"
                value={businessRegNo}
                onChange={(e) => setBusinessRegNo(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('status')}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ActiveStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="Active">{t('active')}</option>
                <option value="Inactive">{t('inactive')}</option>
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

      {/* Supplier Details & Purchase History Modal */}
      <Modal
        open={!!viewSupplier}
        onClose={() => setViewSupplier(null)}
        title={viewSupplier ? `${viewSupplier.name} — ${t('purchaseHistory')}` : ''}
        maxWidth="max-w-2xl"
        footer={
          <button
            type="button"
            onClick={() => setViewSupplier(null)}
            className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
          >
            {t('close')}
          </button>
        }
      >
        {viewSupplier && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-md border border-slate-200">
              <div>
                <span className="text-xs text-slate-500">{t('contactPerson')}: </span>
                <span className="font-medium text-slate-900">{viewSupplier.contactPerson || '-'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500">{t('phone')}: </span>
                <span className="font-mono text-slate-900">{viewSupplier.phone}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500">{t('email')}: </span>
                <span className="text-slate-900">{viewSupplier.email || '-'}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500">{t('businessRegNo')}: </span>
                <span className="font-mono text-slate-900">{viewSupplier.businessRegNo || '-'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-500">{t('address')}: </span>
                <span className="text-slate-900">{viewSupplier.address || '-'}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2 px-3">{t('date')}</th>
                    <th className="text-left py-2 px-3">{t('invoiceNumber')}</th>
                    <th className="text-right py-2 px-3">{t('total')}</th>
                    <th className="text-right py-2 px-3">{t('status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.purchases
                    .filter((p) => p.supplierId === viewSupplier.id)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 text-xs">{formatDateDisplay(p.purchaseDate)}</td>
                        <td className="py-2 px-3 font-mono text-xs">{p.invoiceNumber}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(p.totalAmount, db.settings.currency)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <StatusTag status={p.status} />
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
