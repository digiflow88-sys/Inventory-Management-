import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Edit2, FolderTree, Layers, Plus, Search, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { ActiveStatus, Category } from '../types/inventory';
import { formatCurrency } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, StatusTag } from '../components/ui/CommonUI';

export function CategoriesPage() {
  const { db, lang, t, saveCategory, deleteCategory, reassignCategoryProducts, notify, requestConfirm } =
    useInventory();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ActiveStatus>('Active');
  const [formError, setFormError] = useState('');

  const [productsModalCat, setProductsModalCat] = useState<Category | null>(null);
  const [reassignFrom, setReassignFrom] = useState<Category | null>(null);
  const [reassignToId, setReassignToId] = useState('');

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = search.trim().toLowerCase();
    return db.categories.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.tamilName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [db, search]);

  if (!db) return null;

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setTamilName('');
    setDescription('');
    setStatus('Active');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setTamilName(cat.tamilName);
    setDescription(cat.description);
    setStatus(cat.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(t('requiredField'));
      return;
    }
    const res = saveCategory({
      id: editingId || undefined,
      name: name.trim(),
      tamilName: tamilName.trim() || name.trim(),
      description: description.trim(),
      status,
    });
    if (!res.ok) {
      setFormError(res.error || 'Error');
      return;
    }
    notify('success', editingId ? t('editCategory') : t('addCategory'), name.trim());
    setFormOpen(false);
  };

  const handleDeleteAttempt = (cat: Category) => {
    const assignedCount = db.products.filter((p) => p.categoryId === cat.id).length;
    if (assignedCount > 0) {
      const otherCats = db.categories.filter((c) => c.id !== cat.id);
      if (otherCats.length > 0) {
        setReassignFrom(cat);
        setReassignToId(otherCats[0].id);
      } else {
        notify('error', t('categoryDeleteBlocked'));
      }
      return;
    }

    requestConfirm({
      title: t('delete'),
      message: `${t('delete')} "${cat.name}"?`,
      destructive: true,
      confirmLabel: t('delete'),
      onConfirm: () => {
        const res = deleteCategory(cat.id);
        if (!res.ok) notify('error', res.error || 'Cannot delete');
        else notify('success', t('delete'), cat.name);
      },
    });
  };

  const handleReassignAndKeepOrDelete = (andDelete: boolean) => {
    if (!reassignFrom || !reassignToId) return;
    reassignCategoryProducts(reassignFrom.id, reassignToId);
    if (andDelete) {
      const targetName = reassignFrom.name;
      // Delete after state update on next tick or directly via filter? Wait: reassign updates state asynchronously,
      // so notify user and let them click delete or handle directly! Let's notify clearly.
      notify(
        'success',
        lang === 'ta' ? 'பொருட்கள் மாற்றப்பட்டன' : 'Products reassigned',
        `${targetName} → ${db.categories.find((c) => c.id === reassignToId)?.name || ''}. ${
          lang === 'ta' ? 'இப்போது வகையை நீக்கலாம்.' : 'You can now delete the empty category.'
        }`
      );
    }
    setReassignFrom(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('categoriesTitle')}
        subtitle={t('categoriesSubtitle')}
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addCategory')}</span>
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
            placeholder={`${t('search')}...`}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<FolderTree className="w-5 h-5" />} title={t('noRecords')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((cat) => {
            const catProducts = db.products.filter((p) => p.categoryId === cat.id);
            const catValue = catProducts.reduce((s, p) => s + p.currentStock * p.purchasePrice, 0);
            return (
              <div key={cat.id} className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-slate-400">{cat.id}</div>
                      <h3 className="text-base font-semibold text-[#0F2544] mt-0.5">{cat.name}</h3>
                      <p className="text-xs text-teal-700 font-medium">{cat.tamilName}</p>
                    </div>
                    <StatusTag status={cat.status} />
                  </div>
                  <p className="mt-2.5 text-sm text-slate-600 line-clamp-2">{cat.description || '-'}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="text-slate-600 tabular-nums">
                    <span className="font-semibold text-slate-900">{catProducts.length}</span> {t('assignedProducts')}
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-mono">{formatCurrency(catValue, db.settings.currency)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setProductsModalCat(cat)}
                      className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium inline-flex items-center gap-1"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{t('viewProducts')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-slate-100"
                      title={t('edit')}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAttempt(cat)}
                      className="p-1.5 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                      title={t('delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Category Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('editCategory') : t('addCategory')}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-800 text-sm">{formError}</div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('categoryName')} *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('tamilCategoryName')}</label>
            <input
              type="text"
              value={tamilName}
              onChange={(e) => setTamilName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('description')}</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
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

      {/* View Products in Category Modal */}
      <Modal
        open={!!productsModalCat}
        onClose={() => setProductsModalCat(null)}
        title={productsModalCat ? `${productsModalCat.name} — ${t('assignedProducts')}` : ''}
        maxWidth="max-w-2xl"
        footer={
          <button
            type="button"
            onClick={() => setProductsModalCat(null)}
            className="px-4 py-2 text-sm rounded-md bg-[#0F2544] text-white"
          >
            {t('close')}
          </button>
        }
      >
        {productsModalCat && (
          <div className="overflow-x-auto">
            {db.products.filter((p) => p.categoryId === productsModalCat.id).length === 0 ? (
              <p className="text-sm text-slate-500 py-4">{t('noRecords')}</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-2 px-3">SKU</th>
                    <th className="text-left py-2 px-3">{t('productName')}</th>
                    <th className="text-right py-2 px-3">{t('currentStock')}</th>
                    <th className="text-right py-2 px-3">{t('sellingPrice')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.products
                    .filter((p) => p.categoryId === productsModalCat.id)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 px-3 font-mono text-xs">{p.sku}</td>
                        <td className="py-2 px-3 font-medium">{lang === 'ta' && p.tamilName ? p.tamilName : p.name}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{p.currentStock}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(p.sellingPrice, db.settings.currency)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Modal>

      {/* Reassign Products before Delete Modal */}
      <Modal
        open={!!reassignFrom}
        onClose={() => setReassignFrom(null)}
        title={t('categoryDeleteBlocked')}
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReassignFrom(null)}
              className="px-4 py-2 text-sm rounded-md border border-slate-300 bg-white text-slate-700"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              onClick={() => handleReassignAndKeepOrDelete(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-md bg-teal-600 text-white hover:bg-teal-700"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>{lang === 'ta' ? 'பொருட்களை மாற்று' : 'Reassign Products'}</span>
            </button>
          </>
        }
      >
        {reassignFrom && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">
              {t('categoryDeleteBlocked')} (
              <strong>{db.products.filter((p) => p.categoryId === reassignFrom.id).length}</strong>)
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'ta' ? 'புதிய வகையைத் தேர்ந்தெடுக்கவும்' : 'Move products to category:'}
              </label>
              <select
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {db.categories
                  .filter((c) => c.id !== reassignFrom.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
