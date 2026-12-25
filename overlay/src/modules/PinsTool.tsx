import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';

type Pin = { id: string; title: string; content: string; color: string; createdAt: string; updatedAt: string };
const key = 'module-data:pins';
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const colors: Record<string, string> = { indigo: 'border-indigo-400/30 bg-indigo-400/10', amber: 'border-amber-400/30 bg-amber-400/10', emerald: 'border-emerald-400/30 bg-emerald-400/10', rose: 'border-rose-400/30 bg-rose-400/10' };
const field = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100';

export default function PinsTool() {
  const [pins, setPins] = useState<Pin[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('indigo');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      setPins(Array.isArray(row?.value) ? row.value as Pin[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const persist = async (next: Pin[]) => {
    setPins(next);
    await db.settings.put({ key, value: next });
  };
  const clear = () => { setTitle(''); setContent(''); setColor('indigo'); setEditing(null); };
  const save = async () => {
    if (!title.trim() && !content.trim()) return;
    const now = new Date().toISOString();
    const previous = pins.find(pin => pin.id === editing);
    const pin: Pin = { id: editing ?? uid(), title: title.trim() || 'Note épinglée', content, color, createdAt: previous?.createdAt ?? now, updatedAt: now };
    await persist(editing ? pins.map(item => item.id === editing ? pin : item) : [pin, ...pins]);
    clear();
  };
  const visible = useMemo(() => pins.filter(pin => (pin.title + ' ' + pin.content).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [pins, query]);

  if (!ready) return <p className="text-sm text-slate-500">Chargement des épingles…</p>;
  return <div className="space-y-4">
    <section className="space-y-2 rounded-xl border border-white/10 p-3">
      <input className={field} value={title} onChange={event => setTitle(event.target.value)} placeholder="Titre à garder sous les yeux"/>
      <textarea className={field} rows={3} value={content} onChange={event => setContent(event.target.value)} placeholder="Information importante, rappel, idée…"/>
      <div className="flex flex-wrap items-center justify-between gap-2"><select className={field + ' max-w-40'} value={color} onChange={event => setColor(event.target.value)}><option value="indigo">Indigo</option><option value="amber">Ambre</option><option value="emerald">Vert</option><option value="rose">Rose</option></select><div className="flex gap-2">{editing && <button className="rounded-xl border border-white/10 px-3 py-2 text-xs" onClick={clear}>Annuler</button>}<button className="rounded-xl bg-indigo-500 px-4 py-2 text-xs text-white" onClick={() => void save()}>{editing ? 'Modifier l’épingle' : 'Épingler'}</button></div></div>
    </section>
    <div className="flex items-center justify-between gap-2"><input className={field} value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher une épingle…"/><span className="shrink-0 text-xs text-slate-500">{pins.length} épingle(s)</span></div>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Aucune épingle. Ajoutez les informations à garder visibles.</div> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map(pin => <article key={pin.id} className={'rounded-xl border p-4 shadow-sm ' + (colors[pin.color] ?? colors.indigo)}><div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{pin.title}</h3><span className="text-xs">📌</span></div><p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-300">{pin.content}</p><p className="mt-3 text-[10px] text-slate-500">Mis à jour le {new Date(pin.updatedAt).toLocaleDateString('fr-FR')}</p><div className="mt-3 flex gap-3"><button className="text-xs text-indigo-300" onClick={() => { setEditing(pin.id); setTitle(pin.title); setContent(pin.content); setColor(pin.color); }}>Modifier</button><button className="text-xs text-rose-300" onClick={() => void persist(pins.filter(item => item.id !== pin.id))}>Supprimer</button></div></article>)}</div>}
  </div>;
}
