import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';

type Entry = { id: string; title: string; content: string; createdAt: string; updatedAt: string };
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function ModuleWorkbench({ moduleId = 'notes' }: ModuleProps) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);
  const storageKey = `module-data:${moduleId}`;
  useEffect(() => {
    let alive = true;
    db.settings.get(storageKey).then(row => {
      if (!alive) return;
      const value = row?.value;
      setEntries(Array.isArray(value) ? value as Entry[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, [storageKey]);
  const save = async (next: Entry[]) => {
    setEntries(next);
    await db.settings.put({ key: storageKey, value: next });
  };
  const visible = useMemo(() => entries.filter(item => `${item.title} ${item.content}`.toLowerCase().includes(query.toLowerCase())), [entries, query]);
  const add = async () => {
    if (!title.trim() && !content.trim()) return;
    const now = new Date().toISOString();
    await save([{ id: makeId(), title: title.trim() || 'Sans titre', content: content.trim(), createdAt: now, updatedAt: now }, ...entries]);
    setTitle(''); setContent('');
  };
  const remove = (id: string) => { void save(entries.filter(item => item.id !== id)); };
  if (!ready) return <p className="text-sm text-slate-500">Chargement des données…</p>;
  return <div className="space-y-4">
    <div className="grid gap-2"><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Titre" aria-label="Titre" className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm outline-none focus:border-indigo-400"/><textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Ajouter une note ou un élément…" aria-label="Contenu" rows={3} className="resize-y rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm outline-none focus:border-indigo-400"/><div className="flex justify-end"><button onClick={() => void add()} className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400">Ajouter</button></div></div>
    <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher dans ce module…" aria-label="Rechercher" className="w-full rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm outline-none focus:border-indigo-400"/>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">Aucun élément. Ajoutez votre premier contenu.</div> : <ul className="space-y-2">{visible.map(item => <li key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-200">{item.title}</p>{item.content && <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-400">{item.content}</p>}<p className="mt-2 text-[10px] text-slate-600">{new Date(item.updatedAt).toLocaleString('fr-FR')}</p></div><button onClick={() => remove(item.id)} aria-label={`Supprimer ${item.title}`} className="shrink-0 rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-400/10">Supprimer</button></li>)}</ul>}
    <p className="text-[11px] text-slate-600">Stockage local sur cet appareil · {entries.length} élément(s)</p>
  </div>;
}
