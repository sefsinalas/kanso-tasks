import React, { useState, useMemo } from 'react';
import { useModules } from '../context/ModulesContext';
import { Cake, Trash2, PartyPopper } from 'lucide-react';

function daysUntilBirthday(dateStr: string, todayStr: string): number {
  const [, mm, dd] = dateStr.split('-').map(Number);
  if (!mm || !dd) return 999;
  const today = new Date(`${todayStr}T00:00:00`);
  let next = new Date(today.getFullYear(), mm - 1, dd);
  if (next < today) next = new Date(today.getFullYear() + 1, mm - 1, dd);
  return Math.round((next.getTime() - today.getTime()) / 86400000);
}

function formatDateShort(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

export const BirthdaysTab: React.FC = () => {
  const {
    settings,
    setBirthdaysEnabled,
    setAddTodayTaskOnBirthday,
    birthdays,
    addBirthday,
    deleteBirthday
  } = useModules();

  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  const sorted = useMemo(() => {
    return [...birthdays]
      .filter(b => !b.deletedAt)
      .sort((a, b) => {
        const [, amm, add] = a.date.split('-').map(Number);
        const [, bmm, bdd] = b.date.split('-').map(Number);
        if (amm !== bmm) return amm - bmm;
        return add - bdd;
      });
  }, [birthdays]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !date) return;
    await addBirthday(name, date);
    setName('');
    setDate('');
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6 pb-16 animate-in fade-in duration-150">
      {/* Header del módulo */}
      <div className="flex items-center gap-2 px-1">
        <Cake className="w-4 h-4 text-pink-500" />
        <h2 className="text-sm font-semibold tracking-wide uppercase text-zinc-900 dark:text-zinc-100">
          Cumpleaños
        </h2>
        <span className="text-xs text-zinc-400">({birthdays.length})</span>
      </div>

      {/* Configuración del módulo */}
      <div className="rounded-2xl border border-zinc-200/60 dark:border-zinc-800/70 bg-white/70 dark:bg-paper-darkcard/70 p-4 space-y-3">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Módulo activo</div>
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">Muestra esta tab en la navegación</div>
          </div>
          <input
            type="checkbox"
            checked={settings.birthdays.enabled}
            onChange={e => setBirthdaysEnabled(e.target.checked)}
            className="w-4 h-4 accent-pink-500"
          />
        </label>
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Tarea automática en HOY</div>
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
              Cada día crea «🎂 Cumple de …» en la lista principal si alguien cumple hoy
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.birthdays.addTodayTaskOnBirthday}
            onChange={e => setAddTodayTaskOnBirthday(e.target.checked)}
            className="w-4 h-4 accent-pink-500"
          />
        </label>
      </div>

      {/* Formulario */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Nombre (ej. Ana)"
          data-testid="birthday-name-input"
          className="flex-1 px-3 py-2 text-sm rounded-xl bg-white/80 dark:bg-paper-darkcard/80 border border-zinc-200/70 dark:border-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/30"
        />
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          data-testid="birthday-date-input"
          className="px-3 py-2 text-sm rounded-xl bg-white/80 dark:bg-paper-darkcard/80 border border-zinc-200/70 dark:border-zinc-800/80 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pink-500/30"
        />
        <button
          type="submit"
          disabled={!name.trim() || !date}
          className="px-4 py-2 text-sm font-medium rounded-xl bg-pink-500 text-white hover:bg-pink-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Añadir
        </button>
      </form>

      {/* Lista */}
      {sorted.length === 0 ? (
        <div className="py-12 text-center text-zinc-400 dark:text-zinc-600 text-xs">
          Aún no hay cumpleaños. Agregá el primero arriba. 🎈
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map(b => {
            const days = daysUntilBirthday(b.date, new Date().toISOString().slice(0, 10));
            const isToday = days === 0;
            return (
              <div
                key={b.id}
                className={`group flex items-center justify-between gap-3 p-3 rounded-xl border shadow-sm ${
                  isToday
                    ? 'bg-pink-500/10 border-pink-500/30'
                    : 'bg-white/70 dark:bg-paper-darkcard/70 border-zinc-200/60 dark:border-zinc-800/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isToday ? (
                    <PartyPopper className="w-4 h-4 text-pink-500 flex-shrink-0" />
                  ) : (
                    <Cake className="w-4 h-4 text-zinc-300 dark:text-zinc-600 flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm text-zinc-900 dark:text-zinc-100 truncate">{b.name}</div>
                    <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      {formatDateShort(b.date)}
                      {isToday ? ' · 🎉 ¡Hoy!' : days === 1 ? ' · Mañana' : ` · En ${days} días`}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => deleteBirthday(b.id)}
                  title="Eliminar"
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};