import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Compass,
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { TranslationKey } from '../../i18n/translations';
import { GuidedTourDrawer } from './GuidedTourDrawer';
import { ConfirmModal, ToastContainer } from '../ui/CommonUI';

interface NavItem {
  path: string;
  key: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', key: 'nav_dashboard', icon: LayoutDashboard },
  { path: '/products', key: 'nav_products', icon: Package },
  { path: '/categories', key: 'nav_categories', icon: FolderTree },
  { path: '/suppliers', key: 'nav_suppliers', icon: Truck },
  { path: '/customers', key: 'nav_customers', icon: Users },
  { path: '/purchases', key: 'nav_purchases', icon: ShoppingBag },
  { path: '/sales', key: 'nav_sales', icon: ShoppingCart },
  { path: '/stock', key: 'nav_stock', icon: Boxes },
  { path: '/stock-adjustments', key: 'nav_adjustments', icon: ArrowLeftRight },
  { path: '/expenses', key: 'nav_expenses', icon: Receipt },
  { path: '/reports', key: 'nav_reports', icon: BarChart3 },
  { path: '/settings', key: 'nav_settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { db, loading, lang, setLanguage, t, setTourOpen, tourCompleted } = useInventory();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  if (loading || !db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9]">
        <div className="text-center">
          <div className="w-9 h-9 border-2 border-[#0F2544] border-t-teal-600 rounded-full animate-spin mx-auto" />
          <p className="mt-3 text-sm font-medium text-slate-600">{t('loading')}</p>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.path === location.pathname) || NAV_ITEMS[0];

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <div className="flex flex-col h-full bg-[#0F2544] text-slate-100 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between h-14 px-4 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-teal-600 flex items-center justify-center font-bold text-white text-sm shrink-0">
            DF
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{t('brandName')}</div>
              <div className="text-[11px] text-teal-300 truncate">{t('brandOwner')}</div>
            </div>
          )}
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? t(item.key) : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{t(item.key)}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Portfolio notice footer */}
      <div className="p-3 border-t border-white/10 text-[11px] text-slate-300 shrink-0">
        {(!collapsed || isMobile) ? (
          <div className="space-y-1">
            <p className="font-semibold text-teal-300 tracking-tight">{t('portfolioNotice')}</p>
            <p className="text-slate-400 truncate">{db.settings.businessName}</p>
          </div>
        ) : (
          <div className="text-center font-semibold text-teal-300" title={t('portfolioNotice')}>
            DEMO
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent isMobile />
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              aria-label="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline font-medium text-slate-400 whitespace-nowrap">
                {t('brandOwner')}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-[#0F2544] truncate">{t(activeNav.key)}</span>
              <span className="hidden md:inline text-slate-300">·</span>
              <span className="hidden md:inline text-xs font-medium text-teal-700 whitespace-nowrap">
                {t('portfolioNotice')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Language Switcher */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
              role="group"
              aria-label={t('languageLabel')}
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#0F2544] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  lang === 'ta' ? 'bg-white text-[#0F2544] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                தமிழ்
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t('guidedTour')}</span>
              <span className="tabular-nums opacity-90">({tourCompleted.length}/10)</span>
            </button>
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <GuidedTourDrawer />
      <ConfirmModal />
      <ToastContainer />
    </div>
  );
}
