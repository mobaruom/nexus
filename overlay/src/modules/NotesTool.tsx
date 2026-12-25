import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';

type Note = { id: string; title: string; content: string; tags: string[]; pinned: boolean; archived: boolean; createdAt: string; updatedAt: string };
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const field = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';
const action = 'rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/[.06]';

export default function NotesTool({ moduleId = 'notes' }: ModuleProps) {
  const quick = moduleId === 'quick-notes';
  const key = 'module-data:' + moduleId;
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [ready, setReady] = useState(false);
  const notesRef = useRef(notes);
  const selectedRef = useRef(selected);
  const quickSignatureRef = useRef('');

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      const saved = Array.isArray(row?.value) ? row.value as Partial<Note>[] : [];
      setNotes(saved.map(note => ({
        id: note.id ?? uid(),
        title: note.title ?? 'Sans titre',
        content: note.content ?? '',
        tags: Array.isArray(note.tags) ? note.tags : [],
        pinned: note.pinned === true,
        archived: note.archived === true,
        createdAt: note.createdAt ?? new Date().toISOString(),
        updatedAt: note.updatedAt ?? note.createdAt ?? new Date().toISOString(),
      })));
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, [key]);

  useEffect(() => { notesRef.current = notes; }, [notes]);
  useEffect(() => { selectedRef.current = selected; }, [selected]);

  useEffect(() => {
    if (!quick || !ready || (!title.trim() && !content.trim())) return;
    const signature = JSON.stringify([title, content, tags]);
    if (signature === quickSignatureRef.current) return;
    const timer = window.setTimeout(async () => {
      const current = notesRef.current;
      const selectedId = selectedRef.current;
      const existing = current.find(note => note.id === selectedId);
      const now = new Date().toISOString();
      const note: Note = {
        id: selectedId ?? uid(),
        title: title.trim() || 'Note rapide',
        content,
        tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
        pinned: existing?.pinned ?? false,
        archived: existing?.archived ?? false,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      const next = selectedId ? current.map(item => item.id === selectedId ? note : item) : [note, ...current];
      await db.settings.put({ key, value: next });
      notesRef.current = next;
      setNotes(next);
      if (!selectedId) { selectedRef.current = note.id; setSelected(note.id); }
      quickSignatureRef.current = signature;
    }, 500);
    return () => window.clearTimeout(timer);
  }, [quick, ready, title, content, tags, key]);

  const persist = async (next: Note[]) => {
    setNotes(next);
    await db.settings.put({ key, value: next });
  };
  const clear = () => { quickSignatureRef.current = ''; setSelected(null); setTitle(''); setContent(''); setTags(''); };
  const save = async () => {
    if (!title.trim() && !content.trim()) return;
    const now = new Date().toISOString();
    const existing = notes.find(note => note.id === selected);
    const note: Note = {
      id: selected ?? uid(),
      title: title.trim() || (quick ? 'Note rapide' : 'Sans titre'),
      content,
      tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
      pinned: existing?.pinned ?? false,
      archived: existing?.archived ?? false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await persist(selected ? notes.map(item => item.id === selected ? note : item) : [note, ...notes]);
    if (quick) { quickSignatureRef.current = JSON.stringify([title, content, tags]); setSelected(note.id); }
    else clear();
  };
  const visible = useMemo(() => notes
    .filter(note => note.archived === (view === 'archived'))
    .filter(note => (note.title + ' ' + note.content + ' ' + note.tags.join(' ')).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)), [notes, query, view]);
  const edit = (note: Note) => { quickSignatureRef.current = ''; setSelected(note.id); setTitle(note.title); setContent(note.content); setTags(note.tags.join(', ')); };
  const exportNote = (note: Note) => {
    const blob = new Blob([`# ${note.title}\n\n${note.content}\n\nTags : ${note.tags.join(', ')}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = (note.title || 'note').replace(/[^a-z0-9-_ ]/gi, '').trim() + '.md'; link.click();
    URL.revokeObjectURL(url);
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement des notes…</p>;
  return <div className="space-y-4">
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <button className={view === 'active' ? 'rounded-xl bg-indigo-500 px-3 py-2 text-xs text-white' : action} onClick={() => setView('active')}>Notes actives ({notes.filter(n => !n.archived).length})</button>
          <button className={view === 'archived' ? 'rounded-xl bg-indigo-500 px-3 py-2 text-xs text-white' : action} onClick={() => setView('archived')}>Archives ({notes.filter(n => n.archived).length})</button>
        </div>
        <input className={field} value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher dans les notes…"/>
        <div className="flex justify-end"><button className="rounded-xl bg-indigo-500 px-3 py-2 text-xs font-medium text-white" onClick={clear}>+ Nouvelle note</button></div>
        <ul className="max-h-[28rem] space-y-2 overflow-y-auto">
          {visible.map(note => <li key={note.id} className={'rounded-xl border p-3 ' + (selected === note.id ? 'border-indigo-400/50 bg-indigo-400/[.06]' : 'border-white/10 bg-white/[.02]')}>
            <button className="w-full text-left" onClick={() => edit(note)}>
              <span className="flex items-center justify-between gap-2"><strong className="truncate text-sm">{note.title}</strong><span className="text-[10px] text-slate-500">{note.pinned ? 'Épinglée' : ''}</span></span>
              <span className="mt-1 block line-clamp-2 whitespace-pre-wrap text-xs text-slate-400">{note.content || 'Note vide'}</span>
              <span className="mt-2 block text-[10px] text-slate-600">{new Date(note.updatedAt).toLocaleString('fr-FR')}</span>
            </button>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={action} onClick={() => void persist(notes.map(n => n.id === note.id ? { ...n, pinned: !n.pinned } : n))}>{note.pinned ? 'Désépingler' : 'Épingler'}</button>
              <button className={action} onClick={() => exportNote(note)}>Exporter .md</button>
              <button className={action} onClick={() => void persist(notes.map(n => n.id === note.id ? { ...n, archived: !n.archived } : n))}>{note.archived ? 'Restaurer' : 'Archiver'}</button>
              <button className="rounded-xl px-3 py-2 text-xs text-rose-300 hover:bg-rose-400/10" onClick={() => { if (selected === note.id) clear(); void persist(notes.filter(n => n.id !== note.id)); }}>Supprimer</button>
            </div>
          </li>)}
          {visible.length === 0 && <li className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">Aucune note pour cette recherche.</li>}
        </ul>
      </section>
      <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[.02] p-3 sm:p-4">
        <input className={field} value={title} onChange={e => setTitle(e.target.value)} placeholder={quick ? 'Titre de la note rapide' : 'Titre de la note'}/>
        <textarea className={field} rows={quick ? 10 : 16} value={content} onChange={e => setContent(e.target.value)} placeholder="Écrivez librement…"/>
        <input className={field} value={tags} onChange={e => setTags(e.target.value)} placeholder="Tags séparés par des virgules"/>
        <div className="flex flex-wrap justify-end gap-2">
          {selected && <button className={action} onClick={clear}>Annuler</button>}
          <button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!title.trim() && !content.trim()} onClick={() => void save()}>{quick ? 'Enregistrer maintenant' : selected ? 'Enregistrer les modifications' : 'Enregistrer la note'}</button>
        </div>
        <p className="text-[10px] text-slate-600">{quick ? 'Sauvegarde automatique après chaque modification · ' : 'Stockage local sur cet appareil · '}{notes.length} note(s)</p>
      </section>
    </div>
  </div>;
}
