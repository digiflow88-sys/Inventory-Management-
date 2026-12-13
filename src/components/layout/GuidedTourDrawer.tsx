import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Compass, X } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';

interface TourStep {
  id: string;
  en: string;
  ta: string;
  route: string;
}

const TOUR_STEPS: TourStep[] = [
  { id: 'browse_products', en: '1. Browse products', ta: '1. பொருட்கள் பட்டியலைப் பார்க்கவும்', route: '/products' },
  { id: 'add_product', en: '2. Add a new product', ta: '2. புதிய பொருளைச் சேர்க்கவும்', route: '/products' },
  { id: 'register_supplier', en: '3. Register a supplier', ta: '3. புதிய சப்ளையரைப் பதிவு செய்யவும்', route: '/suppliers' },
  { id: 'create_purchase', en: '4. Create a purchase', ta: '4. கொள்முதல் பதிவு உருவாக்கவும்', route: '/purchases' },
  { id: 'receive_stock', en: '5. Receive stock', ta: '5. சரக்கைப் பெறவும் (Receive Stock)', route: '/purchases' },
  { id: 'create_sale', en: '6. Create a sale', ta: '6. புதிய விற்பனை பில் உருவாக்கவும்', route: '/sales' },
  { id: 'print_invoice', en: '7. Print an invoice', ta: '7. பில்லை அச்சிடவும்', route: '/sales' },
  { id: 'view_stock', en: '8. View updated stock quantities', ta: '8. புதுப்பிக்கப்பட்ட சரக்கு அளவைப் பார்க்கவும்', route: '/stock' },
  { id: 'check_low_stock', en: '9. Check low-stock alerts', ta: '9. குறைந்த சரக்கு எச்சரிக்கைகளைப் பார்க்கவும்', route: '/' },
  { id: 'generate_report', en: '10. Generate a monthly report', ta: '10. மாதாந்திர அறிக்கையை உருவாக்கவும்', route: '/reports' },
];

export function GuidedTourDrawer() {
  const { tourOpen, setTourOpen, tourCompleted, markTourStep, lang, t } = useInventory();
  const navigate = useNavigate();

  if (!tourOpen) return null;

  const doneCount = TOUR_STEPS.filter((s) => tourCompleted.includes(s.id)).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 no-print">
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#0F2544] text-white">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-teal-300" />
            <div>
              <h2 className="text-sm font-semibold">{t('guidedTour')}</h2>
              <p className="text-xs text-slate-300 tabular-nums">
                {doneCount} / {TOUR_STEPS.length} {lang === 'ta' ? 'நிறைவடைந்தது' : 'completed'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
          {lang === 'ta'
            ? 'DigiFlow சரக்கு அமைப்பின் முக்கிய வணிக செயல்முறைகளைப் பரிசோதிக்க கீழே உள்ள படிகளைக் கிளிக் செய்யவும்.'
            : 'Follow these 10 interactive workflows to test real stock calculations, billing, and financial reporting.'}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {TOUR_STEPS.map((step) => {
            const done = tourCompleted.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  if (
                    step.id === 'browse_products' ||
                    step.id === 'view_stock' ||
                    step.id === 'check_low_stock' ||
                    step.id === 'generate_report'
                  ) {
                    markTourStep(step.id);
                  }
                  navigate(step.route);
                  setTourOpen(false);
                }}
                className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-slate-300 shrink-0" />
                  )}
                  <span
                    className={`text-sm font-medium truncate ${
                      done ? 'text-slate-500 line-through' : 'text-slate-800'
                    }`}
                  >
                    {lang === 'ta' ? step.ta : step.en}
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center justify-between">
          <span>{t('portfolioNotice')}</span>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="px-3 py-1.5 rounded bg-[#0F2544] text-white font-medium hover:bg-[#193A68]"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
