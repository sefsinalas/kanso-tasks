import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { localDb } from '../services/db';
import { generateId } from '../utils/id';
import { getTodayDateString } from '../utils/date';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface Birthday {
  id: string;
  userId: string;
  name: string;
  date: string; // YYYY-MM-DD (solo importa mes y día)
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface ShoppingItem {
  id: string;
  userId: string;
  name: string;
  checked: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface ModuleSettings {
  birthdays: {
    enabled: boolean;
    addTodayTaskOnBirthday: boolean; // crea tarea "🎂 Cumple de X" en HOY cada día
    lastAutoDate: string | null; // YYYY-MM-DD del último auto-regalo (evita duplicados)
  };
  shopping: {
    enabled: boolean;
  };
}

const DEFAULT_SETTINGS: ModuleSettings = {
  birthdays: {
    enabled: false,
    addTodayTaskOnBirthday: false,
    lastAutoDate: null
  },
  shopping: {
    enabled: false
  }
};

export type ModuleTab = 'birthdays' | 'shopping';

interface ModulesContextType {
  settings: ModuleSettings;
  loaded: boolean;
  setBirthdaysEnabled: (v: boolean) => void;
  setAddTodayTaskOnBirthday: (v: boolean) => void;
  setShoppingEnabled: (v: boolean) => void;

  activeModuleTabs: ModuleTab[];

  birthdays: Birthday[];
  nextBirthday: Birthday | null;
  addBirthday: (name: string, date: string) => Promise<Birthday>;
  updateBirthday: (id: string, updates: Partial<Birthday>) => Promise<void>;
  deleteBirthday: (id: string) => Promise<void>;

  shoppingItems: ShoppingItem[];
  shoppingPendingCount: number;
  addShoppingItem: (name: string) => Promise<ShoppingItem>;
  toggleShoppingItem: (id: string) => Promise<void>;
  deleteShoppingItem: (id: string) => Promise<void>;
  clearCheckedShoppingItems: () => Promise<void>;
}

const ModulesContext = createContext<ModulesContextType | undefined>(undefined);

const SETTINGS_KEY = 'kanso-module-settings';

export function loadModuleSettings(): ModuleSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    // Merge defensivo con defaults
    return {
      birthdays: { ...DEFAULT_SETTINGS.birthdays, ...(parsed.birthdays || {}) },
      shopping: { ...DEFAULT_SETTINGS.shopping, ...(parsed.shopping || {}) }
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveModuleSettings(settings: ModuleSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  // Persistimos también en IndexedDB por si acaso
  localDb.setMeta('modules', settings).catch(() => {});
}

/**
 * Hook de bajo nivel para leer/escribir los ajustes de módulos desde
 * cualquier parte (ej. TaskContext para la tarea automática de cumpleaños).
 */
export function useModuleSettings() {
  const [settings, setSettings] = useState<ModuleSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(loadModuleSettings());
  }, []);

  const update = useCallback((updater: (prev: ModuleSettings) => ModuleSettings) => {
    setSettings(prev => {
      const next = updater(prev);
      saveModuleSettings(next);
      return next;
    });
  }, []);

  return { settings, update, saveSettings: saveModuleSettings, DEFAULT_SETTINGS };
}

export const ModulesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<ModuleSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [todayDate, setTodayDate] = useState<string>(getTodayDateString());

  const effectiveUserId = useMemo(() => {
    let guestId = localStorage.getItem('kanso-guest-id');
    if (!guestId) {
      guestId = 'guest_' + generateId();
      localStorage.setItem('kanso-guest-id', guestId);
    }
    const session = localStorage.getItem('kanso-user-session');
    if (session) {
      try {
        const parsed = JSON.parse(session);
        if (parsed?.id) return parsed.id;
      } catch { /* ignore */ }
    }
    return guestId;
  }, []);

  // Carga inicial
  useEffect(() => {
    const initial = loadModuleSettings();
    setSettings(initial);
    (async () => {
      try {
        const [b, s] = await Promise.all([
          localDb.getAllBirthdays(),
          localDb.getAllShoppingItems()
        ]);
        setBirthdays(b.filter(x => x.userId === effectiveUserId));
        setShoppingItems(s.filter(x => x.userId === effectiveUserId).sort((a, z) => a.sortOrder - z.sortOrder));
      } catch (err) {
        console.error('Error cargando datos de módulos:', err);
      } finally {
        setLoaded(true);
      }
    })();
  }, [effectiveUserId]);

  // Midnight rollover
  useEffect(() => {
    const interval = setInterval(() => {
      const current = getTodayDateString();
      if (current !== todayDate) setTodayDate(current);
    }, 10000);
    return () => clearInterval(interval);
  }, [todayDate]);

  const updateSettings = useCallback((updater: (prev: ModuleSettings) => ModuleSettings) => {
    setSettings(prev => {
      const next = updater(prev);
      saveModuleSettings(next);
      return next;
    });
  }, []);

  const setBirthdaysEnabled = useCallback((v: boolean) => {
    updateSettings(prev => ({ ...prev, birthdays: { ...prev.birthdays, enabled: v } }));
  }, [updateSettings]);

  const setAddTodayTaskOnBirthday = useCallback((v: boolean) => {
    updateSettings(prev => ({ ...prev, birthdays: { ...prev.birthdays, addTodayTaskOnBirthday: v } }));
  }, [updateSettings]);

  const setShoppingEnabled = useCallback((v: boolean) => {
    updateSettings(prev => ({ ...prev, shopping: { ...prev.shopping, enabled: v } }));
  }, [updateSettings]);

  // Tabs activos: solo módulos habilitados
  const activeModuleTabs = useMemo<ModuleTab[]>(() => {
    const tabs: ModuleTab[] = [];
    if (settings.birthdays.enabled) tabs.push('birthdays');
    if (settings.shopping.enabled) tabs.push('shopping');
    return tabs;
  }, [settings.birthdays.enabled, settings.shopping.enabled]);

  // -------------------------------------------------------------------------
  // Cumpleaños
  // -------------------------------------------------------------------------

  const addBirthday = useCallback(async (name: string, date: string): Promise<Birthday> => {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('El nombre no puede estar vacío');
    const now = new Date().toISOString();
    const birthday: Birthday = {
      id: generateId(),
      userId: effectiveUserId,
      name: trimmed,
      date,
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };
    setBirthdays(prev => [...prev, birthday]);
    await localDb.saveBirthday(birthday);
    return birthday;
  }, [effectiveUserId]);

  const updateBirthday = useCallback(async (id: string, updates: Partial<Birthday>): Promise<void> => {
    const existing = birthdays.find(b => b.id === id);
    if (!existing) return;
    const updated: Birthday = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    setBirthdays(prev => prev.map(b => (b.id === id ? updated : b)));
    await localDb.saveBirthday(updated);
  }, [birthdays]);

  const deleteBirthday = useCallback(async (id: string): Promise<void> => {
    const existing = birthdays.find(b => b.id === id);
    if (!existing) return;
    const deleted: Birthday = { ...existing, deletedAt: new Date().toISOString() };
    setBirthdays(prev => prev.filter(b => b.id !== id));
    await localDb.deleteBirthday(id);
  }, [birthdays]);

  // Próximo cumpleaños (por mes/día)
  const nextBirthday = useMemo(() => {
    const active = birthdays.filter(b => !b.deletedAt);
    if (active.length === 0) return null;
    const today = new Date(`${todayDate}T00:00:00`);
    let best: { b: Birthday; diff: number } | null = null;
    for (const b of active) {
      const [, mm, dd] = b.date.split('-').map(Number);
      if (!mm || !dd) continue;
      let next = new Date(today.getFullYear(), mm - 1, dd);
      if (next < today) next = new Date(today.getFullYear() + 1, mm - 1, dd);
      const diff = Math.round((next.getTime() - today.getTime()) / 86400000);
      if (!best || diff < best.diff) best = { b, diff };
    }
    return best?.b ?? null;
  }, [birthdays, todayDate]);

  // -------------------------------------------------------------------------
  // Lista de compras
  // -------------------------------------------------------------------------

  const addShoppingItem = useCallback(async (name: string): Promise<ShoppingItem> => {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('El nombre no puede estar vacío');
    const now = new Date().toISOString();
    const item: ShoppingItem = {
      id: generateId(),
      userId: effectiveUserId,
      name: trimmed,
      checked: false,
      sortOrder: Date.now(),
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };
    setShoppingItems(prev => [...prev, item]);
    await localDb.saveShoppingItem(item);
    return item;
  }, [effectiveUserId]);

  const toggleShoppingItem = useCallback(async (id: string): Promise<void> => {
    const existing = shoppingItems.find(i => i.id === id);
    if (!existing) return;
    const updated: ShoppingItem = {
      ...existing,
      checked: !existing.checked,
      updatedAt: new Date().toISOString()
    };
    setShoppingItems(prev => prev.map(i => (i.id === id ? updated : i)));
    await localDb.saveShoppingItem(updated);
  }, [shoppingItems]);

  const deleteShoppingItem = useCallback(async (id: string): Promise<void> => {
    const existing = shoppingItems.find(i => i.id === id);
    if (!existing) return;
    const deleted: ShoppingItem = { ...existing, deletedAt: new Date().toISOString() };
    setShoppingItems(prev => prev.filter(i => i.id !== id));
    await localDb.deleteShoppingItem(id);
  }, [shoppingItems]);

  const clearCheckedShoppingItems = useCallback(async (): Promise<void> => {
    const checked = shoppingItems.filter(i => i.checked && !i.deletedAt);
    for (const item of checked) {
      const deleted: ShoppingItem = { ...item, deletedAt: new Date().toISOString() };
      await localDb.deleteShoppingItem(item.id);
    }
    setShoppingItems(prev => prev.filter(i => !i.checked));
  }, [shoppingItems]);

  const shoppingPendingCount = useMemo(
    () => shoppingItems.filter(i => !i.checked && !i.deletedAt).length,
    [shoppingItems]
  );

  const value: ModulesContextType = {
    settings,
    loaded,
    setBirthdaysEnabled,
    setAddTodayTaskOnBirthday,
    setShoppingEnabled,
    activeModuleTabs,
    birthdays,
    nextBirthday,
    addBirthday,
    updateBirthday,
    deleteBirthday,
    shoppingItems,
    shoppingPendingCount,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems
  };

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
};

export function useModules() {
  const ctx = useContext(ModulesContext);
  if (!ctx) throw new Error('useModules must be used within a ModulesProvider');
  return ctx;
}