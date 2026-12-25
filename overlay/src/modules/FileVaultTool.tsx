import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';

type StoredFile = { id: string; name: string; type: string; size: number; dataUrl: string; createdAt: string; folder?: string };
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const sizeLabel = (size: number) => size < 1024 ? size + ' o' : size < 1048576 ? (size / 1024).toFixed(1) + ' Ko' : (size / 1048576).toFixed(1) + ' Mo';
const field = 'rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100';

export default function FileVaultTool({ moduleId = 'files' }: ModuleProps) {
  const photos = moduleId === 'photos';
  const key = 'module-data:' + moduleId;
  const foldersKey = 'module-data:files-folders';
  const [files, setFiles] = useState<StoredFile[]>([]);
  const filesRef = useRef<StoredFile[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [currentFolder, setCurrentFolder] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [query, setQuery] = useState('');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([db.settings.get(key), photos ? Promise.resolve(undefined) : db.settings.get(foldersKey)]).then(([row, folderRow]) => {
      if (!alive) return;
      const loaded = Array.isArray(row?.value) ? (row.value as StoredFile[]).map(file => ({ ...file, folder: file.folder ?? '' })) : [];
      filesRef.current = loaded;
      setFiles(loaded);
      setFolders(Array.isArray(folderRow?.value) ? folderRow.value as string[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, [key, photos]);

  const persist = async (next: StoredFile[]) => {
    filesRef.current = next;
    setFiles(next);
    await db.settings.put({ key, value: next });
  };
  const add = (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError('Fichier trop volumineux : maximum 5 Mo.'); return; }
    if (photos && !file.type.startsWith('image/')) { setError('Sélectionnez une image.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const item: StoredFile = { id: uid(), name: file.name, type: file.type, size: file.size, dataUrl: reader.result, folder: currentFolder, createdAt: new Date().toISOString() };
      void persist([item, ...filesRef.current]);
      setError('');
    };
    reader.onerror = () => setError('Impossible de lire ce fichier.');
    reader.readAsDataURL(file);
  };
  const download = (file: StoredFile) => {
    const anchor = document.createElement('a');
    anchor.href = file.dataUrl; anchor.download = file.name; anchor.click();
  };
  const createFolder = async () => {
    const name = newFolder.trim();
    if (!name || folders.some(folder => folder.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'))) return;
    const next = [...folders, name].sort((a, b) => a.localeCompare(b, 'fr'));
    setFolders(next); setNewFolder(''); setCurrentFolder(name);
    await db.settings.put({ key: foldersKey, value: next });
  };
  const saveRename = async (file: StoredFile) => {
    const name = renameValue.trim();
    if (!name) return;
    await persist(files.map(item => item.id === file.id ? { ...item, name } : item));
    setRenameId(null); setRenameValue('');
  };
  const visible = useMemo(() => files.filter(file => (photos || (file.folder ?? '') === currentFolder) && (file.name + ' ' + file.type).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))), [files, currentFolder, query, photos]);

  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;
  return <div className="space-y-3">
    {!photos && <section className="space-y-2 rounded-xl border border-white/10 p-3">
      <div className="flex flex-wrap gap-2"><input className={field + ' min-w-0 flex-1'} value={newFolder} onChange={event => setNewFolder(event.target.value)} placeholder="Nom du nouveau dossier"/><button className="rounded-xl bg-indigo-500 px-3 py-2 text-xs text-white" onClick={() => void createFolder()}>Créer un dossier</button></div>
      <div className="flex flex-wrap gap-2"><button className={'rounded-lg px-3 py-1.5 text-xs ' + (!currentFolder ? 'bg-indigo-500 text-white' : 'border border-white/10 text-slate-400')} onClick={() => setCurrentFolder('')}>Racine ({files.filter(file => !file.folder).length})</button>{folders.map(folder => <button key={folder} className={'rounded-lg px-3 py-1.5 text-xs ' + (currentFolder === folder ? 'bg-indigo-500 text-white' : 'border border-white/10 text-slate-400')} onClick={() => setCurrentFolder(folder)}>{folder} ({files.filter(file => file.folder === folder).length})</button>)}</div>
    </section>}
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400 hover:border-indigo-400/40"><span className="text-lg font-medium text-slate-200">{photos ? 'Ajouter des photos' : 'Importer des fichiers'}</span><span className="text-xs">Stockage local · 5 Mo maximum par fichier</span><input className="max-w-full text-xs" type="file" accept={photos ? 'image/*' : undefined} multiple onChange={event => Array.from(event.target.files ?? []).forEach(add)}/></label>
    {error && <p className="rounded-lg bg-rose-400/10 p-3 text-xs text-rose-300">{error}</p>}
    {!photos && <input className={field + ' w-full'} value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un fichier…"/>}
    <p className="text-xs text-slate-500">{visible.length} élément(s) affiché(s) · {sizeLabel(files.reduce((sum, file) => sum + file.size, 0))} au total</p>
    {visible.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Aucun élément enregistré dans cette vue.</div> : photos
      ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{visible.map(file => <div key={file.id} className="overflow-hidden rounded-xl border border-white/10"><img src={file.dataUrl} alt={file.name} className="aspect-square w-full object-cover"/><div className="space-y-2 p-2"><p className="truncate text-xs">{file.name}</p><div className="flex justify-between"><a className="text-xs text-indigo-300" href={file.dataUrl} target="_blank" rel="noreferrer">Aperçu</a><button className="text-xs text-indigo-300" onClick={() => download(file)}>Télécharger</button><button className="text-xs text-rose-300" onClick={() => void persist(files.filter(item => item.id !== file.id))}>Supprimer</button></div></div></div>)}</div>
      : <ul className="space-y-2">{visible.map(file => <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3"><div className="min-w-0 flex-1">{renameId === file.id ? <input autoFocus className={field + ' w-full'} value={renameValue} onChange={event => setRenameValue(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void saveRename(file); if (event.key === 'Escape') setRenameId(null); }}/> : <p className="truncate text-sm font-medium">{file.name}</p>}<p className="text-[10px] text-slate-500">{file.type || 'Fichier'} · {sizeLabel(file.size)} · {file.folder || 'Racine'}</p></div><div className="flex shrink-0 gap-2">{renameId === file.id ? <button className="text-xs text-emerald-300" onClick={() => void saveRename(file)}>Valider</button> : <button className="text-xs text-indigo-300" onClick={() => { setRenameId(file.id); setRenameValue(file.name); }}>Renommer</button>}<button className="text-xs text-indigo-300" onClick={() => download(file)}>Télécharger</button><button className="text-xs text-rose-300" onClick={() => void persist(files.filter(item => item.id !== file.id))}>Supprimer</button></div></li>)}</ul>}
    <p className="text-[11px] text-slate-600">Les fichiers restent sur cet appareil. Évitez les fichiers volumineux : stockage limité par le navigateur.</p>
  </div>;
}
