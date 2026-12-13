import React, { useEffect, useState } from 'react';
import { Database, RotateCcw, Save, Upload } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { BusinessSettings, Language } from '../types/inventory';
import { PageHeader } from '../components/ui/CommonUI';

export function SettingsPage() {
  const { db, backendMode, t, updateSettings, resetDemo, notify, requestConfirm, lang } = useInventory();

  const [form, setForm] = useState<BusinessSettings | null>(null);

  useEffect(() => {
    if (db?.settings) {
      setForm({ ...db.settings });
    }
  }, [db]);

  if (!db || !form) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => (prev ? { ...prev, businessLogo: reader.result as string } : prev));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    notify('success', t('saveSettings'), form.businessName);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title={t('settingsTitle')} subtitle={t('settingsSubtitle')} />

      {/* Backend Mode Notice */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-md bg-slate-100 text-[#0F2544] flex items-center justify-center shrink-0">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#0F2544]">
              {backendMode === 'supabase'
                ? 'Supabase Cloud Database Active'
                : 'LocalStorage Demo Persistence Active (Supabase-Ready Architecture)'}
            </div>
            <div className="text-xs text-slate-500">
              {backendMode === 'supabase'
                ? 'Connected via public anon key with Row Level Security.'
                : 'All CRUD changes persist automatically in browser LocalStorage. Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to enable cloud sync.'}
            </div>
          </div>
        </div>
        <span className="text-xs font-mono font-semibold text-teal-700 whitespace-nowrap">
          {t('portfolioNotice')}
        </span>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('businessName')} *</label>
            <input
              type="text"
              required
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('phone')}</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('email')}</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('currency')}</label>
            <select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="LKR">LKR (Sri Lankan Rupees)</option>
              <option value="USD">USD (US Dollar)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="GBP">GBP (British Pound)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('businessAddress')}</label>
            <input
              type="text"
              value={form.businessAddress}
              onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('invoicePrefix')}</label>
            <input
              type="text"
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('productCodePrefix')}</label>
            <input
              type="text"
              value={form.productCodePrefix}
              onChange={(e) => setForm({ ...form, productCodePrefix: e.target.value })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('languageLabel')}</label>
            <select
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value as Language })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="en">English</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('lowStockDefault')}</label>
            <input
              type="number"
              min="0"
              value={form.defaultMinStockLevel}
              onChange={(e) =>
                setForm({ ...form, defaultMinStockLevel: Math.max(0, parseInt(e.target.value, 10) || 0) })
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>

        {/* Tax Settings */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="text-sm font-semibold text-[#0F2544]">{t('taxSettings')}</div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.taxEnabled}
                onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
                className="rounded border-slate-300 text-teal-600"
              />
              <span>{t('enableTax')}</span>
            </label>
            {form.taxEnabled && (
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-600">{t('defaultTaxRate')}</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={form.defaultTaxRate}
                  onChange={(e) => setForm({ ...form, defaultTaxRate: parseFloat(e.target.value) || 0 })}
                  className="w-24 px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
            )}
          </div>
        </div>

        {/* Business Logo */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="text-sm font-semibold text-[#0F2544]">{t('businessLogo')}</div>
          <div className="flex items-center gap-4">
            {form.businessLogo ? (
              <img
                src={form.businessLogo}
                alt="Logo"
                className="w-16 h-16 object-contain border border-slate-200 rounded p-1"
              />
            ) : (
              <div className="w-16 h-16 rounded-md bg-[#0F2544] text-white flex items-center justify-center font-bold text-lg">
                DF
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t('uploadLogo')}</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {form.businessLogo && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, businessLogo: '' })}
                  className="px-3 py-2 rounded-md border border-slate-300 text-xs text-rose-700 hover:bg-rose-50"
                >
                  {t('removeLogo')}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium"
          >
            <Save className="w-4 h-4" />
            <span>{t('saveSettings')}</span>
          </button>
        </div>
      </form>

      {/* Reset Demo Data Section */}
      <div className="bg-white border border-rose-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-rose-800">{t('resetDemoData')}</h3>
          <p className="text-xs text-slate-600 mt-1">{t('resetDemoWarning')}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            requestConfirm({
              title: t('resetDemoData'),
              message: t('resetDemoWarning'),
              destructive: true,
              confirmLabel: lang === 'ta' ? 'மீட்டமை' : 'Reset Demo Data',
              onConfirm: () => {
                void resetDemo();
              },
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{t('resetDemoData')}</span>
        </button>
      </div>
    </div>
  );
}
