import React, { useState } from 'react';
import { useModules } from '../context/ModulesContext';
import { ShoppingCart, Trash2, Check, Eraser } from 'lucide-react';

export const ShoppingTab: React.FC = () => {
  const {
    settings,
    setShoppingEnabled,
    shoppingItems,
    shoppingPendingCount,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems
  } = useModules();

  const [name, setName] = useState('');

  const sorted = [...shoppingItems]
    .filter(i => !i.deletedAt)
    .sort((a, b) => {
      // Pendientes primero, luego por sortOrder
      if (a.checked !== b.checked) return a.checked ? 1 : -1;
      return a.sortOrder - b.sortOrder;
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addShoppingItem(name);
    setName('');
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6 pb-16 animate-in fade-in duration-150">
      {/* Header del módulo */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-emerald-500" />
          <h2 className="text-sm font-semibold tracking-wide uppercase text-zinc-900 dark:text-zinc-100">
            Lista de compras
          </h2>
          {shoppingPendingCount > 0 && (
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              {shoppingPendingCount}
            </span>
          )}
        </div>
        {shoppingItems.some(i => i.checked && !i.deletedAt) && (
          <button
            onClick={clearCheckedShoppingItems}
            data-testid="clear-checked-btn"
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
          >
            <Eraser className="w-3.5 h-3.5" />
            Limpiar marcados
          </button>
        )}
      </div>

      {/* Configuración del módulo */}
      <label className="flex items-center justify-between gap-3 cursor-pointer px-1">
        <div>
          <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Módulo activo</div>
          <div className="text-[11px] text-zinc-400 dark:text-zinc-500">Muestra esta tab en la navegación</div>
        </div>
        <input
          type="checkbox"
          checked={settings.shopping.enabled}
          onChange={e => setShoppingEnabled(e.target.checked)}
          className="w-4 h-4 accent-emerald-500"
        />
      </label>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Añadir artículo..."
          data-testid="shopping-input"
          className="flex-1 px-3 py-2 text-sm rounded-xl bg-white/80 dark:bg-paper-darkcard/80 border border-zinc-200/70 dark:border-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="px-4 py-2 text-sm font-medium rounded-xl bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Añadir
        </button>
      </form>

      {/* Lista */}
      {sorted.length === 0 ? (
        <div className="py-12 text-center text-zinc-400 dark:text-zinc-600 text-xs">
          La lista está vacía. Escribí arriba qué necesitás. 🛒
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map(item => (
            <div
              key={item.id}
              className={`group flex items-center justify-between gap-3 p-3 rounded-xl border shadow-sm transition-colors ${
                item.checked
                  ? 'bg-zinc-50/60 dark:bg-zinc-900/30 border-zinc-200/40 dark:border-zinc-800/50'
                  : 'bg-white/70 dark:bg-paper-darkcard/70 border-zinc-200/60 dark:border-zinc-800/70'
              }`}
            >
              <button
                onClick={() => toggleShoppingItem(item.id)}
                data-testid="shopping-item"
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
              >
                <div
                  className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                    item.checked
                      ? 'bg-emerald-500 border-emerald-500'
                      : 'border-zinc-300 dark:border-zinc-600'
                  }`}
                >
                  {item.checked && <Check className="w-3.5 h-3.5 text-white" />}
                </div>
                <span
                  className={`text-sm truncate ${
                    item.checked
                      ? 'text-zinc-400 dark:text-zinc-500 line-through'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }`}
                >
                  {item.name}
                </span>
              </button>
              <button
                onClick={() => deleteShoppingItem(item.id)}
                title="Eliminar"
                className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-opacity"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};