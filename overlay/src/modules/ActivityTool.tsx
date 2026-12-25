import { useEffect, useRef, useState } from 'react';
import { db } from '../lib/db';

type ActivitySession = { id: string; label: string; duration: number; laps: number[]; date: string };
const key = 'module-data:activity';
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const format = (milliseconds: number) => {
  const total = Math.floor(milliseconds / 1000);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60].map(value => String(value).padStart(2, '0')).join(':');
};
const cls = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100';

export default function ActivityTool() {
  const [history, setHistory] = useState<ActivitySession[]>([]);
  const [label, setLabel] = useState('Activité');
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const lastLap = useRef(0);

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      setHistory(Array.isArray(row?.value) ? row.value as ActivitySession[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsed(Date.now() - startedAt), 50);
    return () => window.clearInterval(timer);
  }, [running, startedAt]);

  const start = () => { setStartedAt(Date.now() - elapsed); setRunning(true); };
  const pause = () => { setElapsed(Date.now() - startedAt); setRunning(false); };
  const addLap = () => { const current = running ? Date.now() - startedAt : elapsed; setLaps(values => [...values, current]); lastLap.current = current; };
  const finish = async () => {
    const duration = running ? Date.now() - startedAt : elapsed;
    if (duration <= 0) return;
    const session: ActivitySession = { id: uid(), label: label.trim() || 'Activité', duration, laps, date: new Date().toISOString() };
    const next = [session, ...history].slice(0, 100);
    setHistory(next);
    await db.settings.put({ key, value: next });
    setRunning(false); setElapsed(0); setLaps([]); lastLap.current = 0;
  };
  const remove = async (id: string) => {
    const next = history.filter(session => session.id !== id);
    setHistory(next);
    await db.settings.put({ key, value: next });
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement du chronomètre…</p>;
  return <div className="space-y-4">
    <input className={cls} value={label} onChange={event => setLabel(event.target.value)} placeholder="Nom de l’activité"/>
    <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5 text-center">
      <p className="font-mono text-5xl font-semibold tabular-nums tracking-tight">{format(elapsed)}</p>
      <p className="mt-2 text-xs text-slate-500">{running ? 'Activité en cours' : elapsed ? 'Chronomètre en pause' : 'Prêt à démarrer'}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {running ? <button className="rounded-xl bg-amber-500 px-4 py-2 text-sm text-slate-950" onClick={pause}>Pause</button> : <button className="rounded-xl bg-emerald-500 px-4 py-2 text-sm text-slate-950" onClick={start}>{elapsed ? 'Reprendre' : 'Démarrer'}</button>}
        <button className="rounded-xl border border-white/10 px-4 py-2 text-sm disabled:opacity-40" disabled={!running} onClick={addLap}>Tour</button>
        <button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={elapsed === 0 && !running} onClick={() => void finish()}>Terminer et enregistrer</button>
        <button className="rounded-xl border border-white/10 px-4 py-2 text-sm" onClick={() => { setRunning(false); setElapsed(0); setLaps([]); lastLap.current = 0; }}>Réinitialiser</button>
      </div>
    </section>
    {laps.length > 0 && <section className="space-y-2"><h3 className="text-sm font-semibold">Tours de la séance</h3>{laps.map((lap, index) => <div key={index} className="flex justify-between rounded-lg bg-white/[.035] p-2 text-xs"><span>Tour {index + 1}</span><strong className="font-mono">{format(lap)}</strong></div>)}</section>}
    <section className="space-y-2"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Historique</h3><span className="text-xs text-slate-500">{history.length} séance(s)</span></div>{history.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">Les séances terminées apparaîtront ici.</p> : history.map(session => <article key={session.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3"><div><p className="text-sm font-medium">{session.label}</p><p className="text-xs text-slate-500">{new Date(session.date).toLocaleString('fr-FR')} · {format(session.duration)} · {session.laps.length} tour(s)</p></div><button className="text-xs text-rose-300" onClick={() => void remove(session.id)}>Supprimer</button></article>)}</section>
  </div>;
}
