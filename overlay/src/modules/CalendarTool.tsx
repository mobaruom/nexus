import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';

type EventItem = { id: string; title: string; date: string; time: string; description: string; color: string; allDay: boolean };
type CalendarView = 'month' | 'week' | 'day';
const key = 'module-data:calendar';
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const dateKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const today = () => dateKey(new Date());
const cls = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';
const colors: Record<string, string> = { indigo: 'bg-indigo-400', emerald: 'bg-emerald-400', amber: 'bg-amber-400', rose: 'bg-rose-400', sky: 'bg-sky-400' };

export default function CalendarTool() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today());
  const [time, setTime] = useState('09:00');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('indigo');
  const [allDay, setAllDay] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today());
  const [view, setView] = useState<CalendarView>('month');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      setEvents(Array.isArray(row?.value) ? row.value as EventItem[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const persist = async (next: EventItem[]) => {
    setEvents(next);
    await db.settings.put({ key, value: next });
  };
  const clear = () => { setTitle(''); setDate(today()); setTime('09:00'); setDescription(''); setColor('indigo'); setAllDay(false); setEdit(null); };
  const save = async () => {
    if (!title.trim() || !date) return;
    const item: EventItem = { id: edit ?? uid(), title: title.trim(), date, time, description: description.trim(), color, allDay };
    await persist(edit ? events.map(event => event.id === edit ? item : event) : [item, ...events]);
    setSelectedDate(date);
    setMonth(date.slice(0, 7));
    clear();
  };

  const weekDates = useMemo(() => {
    const start = new Date(selectedDate + 'T12:00:00');
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const current = new Date(start);
      current.setDate(start.getDate() + index);
      return dateKey(current);
    });
  }, [selectedDate]);
  const monthCells = useMemo(() => {
    const [year, monthNumber] = month.split('-').map(Number);
    const count = new Date(year, monthNumber, 0).getDate();
    const offset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
    return [...Array<string | null>(offset).fill(null), ...Array.from({ length: count }, (_, index) => year + '-' + String(monthNumber).padStart(2, '0') + '-' + String(index + 1).padStart(2, '0'))];
  }, [month]);
  const visible = useMemo(() => {
    const list = events.filter(event => view === 'month' ? event.date.startsWith(month) : view === 'day' ? event.date === selectedDate : weekDates.includes(event.date));
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [events, month, selectedDate, view, weekDates]);
  const eventsFor = (day: string) => events.filter(event => event.date === day).sort((a, b) => a.time.localeCompare(b.time));

  if (!ready) return <p className="text-sm text-slate-500">Chargement du calendrier…</p>;
  return <div className="space-y-4">
    <div className="grid gap-2 sm:grid-cols-2">
      <input className={cls + ' sm:col-span-2'} value={title} onChange={event => setTitle(event.target.value)} placeholder="Nom de l’événement"/>
      <input className={cls} type="date" value={date} onChange={event => setDate(event.target.value)}/>
      <input className={cls} type="time" value={time} onChange={event => setTime(event.target.value)} disabled={allDay}/>
      <select className={cls} value={color} onChange={event => setColor(event.target.value)}><option value="indigo">Indigo</option><option value="emerald">Vert</option><option value="amber">Ambre</option><option value="rose">Rose</option><option value="sky">Bleu</option></select>
      <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={allDay} onChange={event => setAllDay(event.target.checked)}/>Toute la journée</label>
      <textarea className={cls + ' sm:col-span-2'} rows={2} value={description} onChange={event => setDescription(event.target.value)} placeholder="Description…"/>
    </div>
    <div className="flex justify-end gap-2">{edit && <button className="rounded-xl border border-white/10 px-4 py-2 text-sm" onClick={clear}>Annuler</button>}<button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={!title.trim() || !date} onClick={() => void save()}>{edit ? 'Enregistrer' : 'Ajouter l’événement'}</button></div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex gap-1">{(['month', 'week', 'day'] as const).map(item => <button key={item} className={'rounded-lg px-3 py-2 text-xs ' + (view === item ? 'bg-indigo-500 text-white' : 'border border-white/10 text-slate-400')} onClick={() => setView(item)}>{item === 'month' ? 'Mois' : item === 'week' ? 'Semaine' : 'Jour'}</button>)}</div>
      {view === 'month'
        ? <input className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white" type="month" value={month} onChange={event => setMonth(event.target.value)}/>
        : <input className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white" type="date" value={selectedDate} onChange={event => { setSelectedDate(event.target.value); setMonth(event.target.value.slice(0, 7)); }}/>}
    </div>
    {view === 'month' && <div className="space-y-2"><div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500">{['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(day => <span key={day}>{day}</span>)}</div><div className="grid grid-cols-7 gap-1">{monthCells.map((day, index) => day ? <button key={day} onClick={() => { setSelectedDate(day); setDate(day); setView('day'); }} className={'min-h-16 rounded-lg border p-1 text-left ' + (day === selectedDate ? 'border-indigo-400 bg-indigo-400/10' : 'border-white/10 bg-white/[.02]')}><span className="text-xs">{Number(day.slice(-2))}</span><span className="mt-1 block text-[9px] text-slate-500">{eventsFor(day).length ? eventsFor(day).length + ' événement(s)' : ''}</span></button> : <div key={'blank-' + index} className="min-h-16 rounded-lg bg-white/[.015]"/>)}</div></div>}
    {view === 'week' && <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">{weekDates.map(day => <section key={day} className="min-h-28 rounded-xl border border-white/10 p-2"><button className="mb-2 text-xs font-semibold text-indigo-300" onClick={() => { setSelectedDate(day); setDate(day); setView('day'); }}>{new Date(day + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}</button>{eventsFor(day).map(event => <p key={event.id} className="mb-1 rounded bg-white/[.04] p-1 text-[10px]">{event.allDay ? 'Toute la journée' : event.time} · {event.title}</p>)}</section>)}</div>}
    <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{view === 'month' ? 'Agenda du mois' : view === 'week' ? 'Agenda de la semaine' : 'Agenda du jour'}</h3><span className="text-xs text-slate-500">{visible.length} événement(s)</span></div>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Aucun événement pour cette période.</div> : <ul className="space-y-2">{visible.map(event => <li key={event.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/10 p-3"><div className="flex min-w-0 gap-3"><div className={'mt-1 h-10 w-1 shrink-0 rounded-full ' + (colors[event.color] ?? colors.indigo)}/><div className="min-w-0"><p className="text-sm font-medium">{event.title}</p><p className="text-xs text-slate-500">{new Date(event.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' })} · {event.allDay ? 'Toute la journée' : event.time}</p>{event.description && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">{event.description}</p>}</div></div><div className="flex shrink-0 gap-2"><button className="text-xs text-indigo-300" onClick={() => { setEdit(event.id); setTitle(event.title); setDate(event.date); setTime(event.time); setDescription(event.description); setColor(event.color); setAllDay(event.allDay); }}>Modifier</button><button className="text-xs text-rose-300" onClick={() => void persist(events.filter(item => item.id !== event.id))}>Supprimer</button></div></li>)}</ul>}
  </div>;
}
