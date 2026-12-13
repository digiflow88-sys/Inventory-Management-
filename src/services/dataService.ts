import { createSeedDatabase } from '../data/seedData';
import { InventoryDatabase, Language } from '../types/inventory';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const STORAGE_KEY = 'digiflow_ims_db_v1';
const LANGUAGE_KEY = 'digiflow_lang';
const TOUR_KEY = 'digiflow_demo_tour_v1';

export type DataBackendMode = 'localStorage' | 'supabase';

export function getSavedLanguage(): Language {
  try {
    const val = localStorage.getItem(LANGUAGE_KEY);
    if (val === 'ta' || val === 'en') return val;
  } catch {
    // ignore storage access issues
  }
  return 'en';
}

export function saveLanguagePreference(lang: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    // ignore
  }
}

export function getActiveBackendMode(): DataBackendMode {
  return isSupabaseConfigured ? 'supabase' : 'localStorage';
}

export async function loadDatabase(): Promise<InventoryDatabase> {
  const supabase = getSupabaseClient();
  const savedLang = getSavedLanguage();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('inventory_snapshots')
        .select('payload')
        .eq('id', 'default_workspace')
        .maybeSingle();

      if (!error && data?.payload) {
        const parsed = data.payload as InventoryDatabase;
        parsed.settings.language = savedLang;
        return parsed;
      }
    } catch {
      // Fallback safely to LocalStorage if Supabase table isn't initialized yet
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as InventoryDatabase;
      if (parsed && Array.isArray(parsed.products) && parsed.settings) {
        parsed.settings.language = savedLang;
        return parsed;
      }
    }
  } catch {
    // Corrupted JSON fallback -> reseed cleanly
  }

  const seeded = createSeedDatabase(savedLang);
  await saveDatabase(seeded);
  return seeded;
}

export async function saveDatabase(db: InventoryDatabase): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    if (db.settings?.language) {
      saveLanguagePreference(db.settings.language);
    }
  } catch {
    // ignore quota errors gracefully
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await supabase.from('inventory_snapshots').upsert(
        {
          id: 'default_workspace',
          payload: db,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    } catch {
      // LocalStorage already holds the latest snapshot
    }
  }
}

export async function resetDemoDatabase(): Promise<InventoryDatabase> {
  const savedLang = getSavedLanguage();
  const fresh = createSeedDatabase(savedLang);
  await saveDatabase(fresh);
  try {
    localStorage.removeItem(TOUR_KEY);
  } catch {
    // ignore
  }
  return fresh;
}

export function loadTourProgress(): string[] {
  try {
    const raw = localStorage.getItem(TOUR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveTourProgress(completedIds: string[]): void {
  try {
    localStorage.setItem(TOUR_KEY, JSON.stringify(completedIds));
  } catch {
    // ignore
  }
}
