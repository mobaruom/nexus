import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';

type Habit = { id: string; name: string; frequency: 'daily' | 'weekly'; checks: string[] };
const key = 'module-data:habits';
const id = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const dateKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const offsetKey = (offset: number) => { const date = new Date(); date.setDate(date.getDate() + offset); return dateKey(date); };
const cls = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white';

export default function HabitTool() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [ready, setReady] = useState(false);
  const today = dateKey(new Date());
  const week = useMemo(() => Array.from({ length: 7 }, (_, index) => offsetKey(index - 6)), []);
  const completed = habits.filter(habit => habit.frequency === 'weekly'
    ? week.some(day => habit.checks.includes(day))
    : habit.checks.includes(today)).length;

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      const saved = Array.isArray(row?.value) ? row.value as Partial<Habit>[] : [];
      setHabits(saved.map(habit => ({
        id: habit.id ?? id(),
        name: habit.name ?? 'Habitude',
        frequency: habit.frequency === 'weekly' ? 'weekly' : 'daily',
        checks: Array.isArray(habit.checks) ? habit.checks : [],
      })));
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const persist = async (next: Habit[]) => {
    setHabits(next);
    await db.settings.put({ key, value: next });
  };
  const add = async () => {
    if (!name.trim()) return;
    await persist([{ id: id(), name: name.trim(), frequency, checks: [] }, ...habits]);
    setName('');
    setFrequency('daily');
  };
  const toggleDate = (habit: Habit, date: string) => {
    const checks = habit.checks.includes(date) ? habit.checks.filter(value => value !== date) : [...habit.checks, date];
    void persist(habits.map(item => item.id === habit.id ? { ...item, checks } : item));
  };
  const streak = (habit: Habit) => {
    let count = 0;
    for (let offset = 0; offset < 366; offset += 1) {
      if (!habit.checks.includes(offsetKey(-offset))) break;
      count += 1;
    }
    return count;
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;
  return <div className="space-y-4">
    <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto]">
      <input className={cls} value={name} onChange={event => setName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void add(); }} placeholder="Nouvelle habitude…"/>
      <select className={cls} value={frequency} onChange={event => setFrequency(event.target.value as 'daily' | 'weekly')}>
        <option value="daily">Quotidienne</option><option value="weekly">Hebdomadaire</option>
      </select>
      <button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={!name.trim()} onClick={() => void add()}>Ajouter</button>
    </div>
    <div className="rounded-xl bg-white/[.04] p-3">
      <p className="text-2xl font-semibold">{completed}/{habits.length}</p>
      <p className="text-xs text-slate-500">Habitudes accomplies aujourd’hui ou cette semaine</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{ width: (habits.length ? completed / habits.length * 100 : 0) + '%' }}/></div>
    </div>
    {habits.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Ajoutez une habitude pour commencer votre suivi.</div> :
      <ul className="space-y-3">{habits.map(habit => {
        const currentStreak = streak(habit);
        const weeklyChecks = week.filter(day => habit.checks.includes(day)).length;
        return <li key={habit.id} className="rounded-xl border border-white/10 bg-white/[.02] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0"><p className="text-sm font-medium">{habit.name}</p><p className="text-[10px] text-slate-500">{habit.frequency === 'daily' ? `Série actuelle : ${currentStreak} jour(s)` : `${weeklyChecks}/7 jours cette semaine`} · {habit.checks.length} validation(s) au total</p></div>
            <button className="text-xs text-rose-300" aria-label={'Supprimer ' + habit.name} onClick={() => void persist(habits.filter(item => item.id !== habit.id))}>Supprimer</button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1.5">{week.map(day => {
            const checked = habit.checks.includes(day);
            return <label key={day} className="flex flex-col items-center gap-1 rounded-lg bg-white/[.035] p-2 text-[9px] text-slate-500">
              <span>{new Date(day + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
              <input aria-label={habit.name + ' ' + day} type="checkbox" checked={checked} onChange={() => toggleDate(habit, day)}/>
              <span>{new Date(day + 'T12:00:00').getDate()}</span>
            </label>;
          })}</div>
        </li>;
      })}</ul>}
  </div>;
}
