import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';

type Task = { id: string; title: string; description: string; status: 'todo'|'doing'|'done'; priority: 'basse'|'moyenne'|'haute'; dueDate: string; tags: string[]; createdAt: string };
const key = 'module-data:tasks';
const id = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const inputClass = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';

export default function TaskTool(_props: ModuleProps) {
  const [tasks,setTasks] = useState<Task[]>([]);
  const [title,setTitle] = useState('');
  const [description,setDescription] = useState('');
  const [priority,setPriority] = useState<Task['priority']>('moyenne');
  const [dueDate,setDueDate] = useState('');
  const [tags,setTags] = useState('');
  const [filter,setFilter] = useState('all');
  const [query,setQuery] = useState('');
  const [ready,setReady] = useState(false);
  useEffect(() => { let alive=true; db.settings.get(key).then(row=>{if(alive){setTasks(Array.isArray(row?.value)?row.value as Task[]:[]);setReady(true);}}).catch(()=>setReady(true)); return()=>{alive=false;}; },[]);
  const persist = async (next:Task[]) => { setTasks(next); await db.settings.put({key,value:next}); };
  const add = async () => { if(!title.trim()) return; const task:Task={id:id(),title:title.trim(),description:description.trim(),status:'todo',priority,dueDate,tags:tags.split(',').map(s=>s.trim()).filter(Boolean),createdAt:new Date().toISOString()}; await persist([task,...tasks]); setTitle('');setDescription('');setDueDate('');setTags('');setPriority('moyenne'); };
  const visible = useMemo(()=>tasks.filter(t=>(filter==='all'||t.status===filter)&&[t.title,t.description,t.tags.join(' ')].join(' ').toLowerCase().includes(query.toLowerCase())),[tasks,filter,query]);
  const changeStatus = (task:Task,status:Task['status']) => void persist(tasks.map(t=>t.id===task.id?{...t,status}:t));
  if(!ready) return <p className="text-sm text-slate-500">Chargement des tâches…</p>;
  return <div className="space-y-4">
    <div className="grid gap-2 sm:grid-cols-2">
      <input className={inputClass} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Titre de la tâche" aria-label="Titre de la tâche"/>
      <select className={inputClass} value={priority} onChange={e=>setPriority(e.target.value as Task['priority'])}><option value="basse">Priorité basse</option><option value="moyenne">Priorité moyenne</option><option value="haute">Priorité haute</option></select>
      <textarea className={inputClass+' sm:col-span-2'} rows={2} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description (facultative)"/>
      <input className={inputClass} type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} aria-label="Échéance"/>
      <input className={inputClass} value={tags} onChange={e=>setTags(e.target.value)} placeholder="Tags séparés par des virgules"/>
    </div>
    <div className="flex justify-end"><button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!title.trim()} onClick={()=>void add()}>Ajouter la tâche</button></div>
    <div className="flex flex-col gap-2 sm:flex-row"><input className={inputClass+' flex-1'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher une tâche…"/><select className={inputClass+' sm:w-48'} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Tous les statuts</option><option value="todo">À faire</option><option value="doing">En cours</option><option value="done">Terminées</option></select></div>
    <div className="grid grid-cols-3 gap-2">{[['À faire',tasks.filter(t=>t.status==='todo').length],['En cours',tasks.filter(t=>t.status==='doing').length],['Terminées',tasks.filter(t=>t.status==='done').length]].map(([label,value])=><div key={String(label)} className="rounded-xl bg-white/[.04] p-3"><p className="text-xl font-semibold">{value}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
    {visible.length===0?<div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">Aucune tâche pour ces critères.</div>:<ul className="space-y-2">{visible.map(task=><li key={task.id} className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><p className={'text-sm font-medium '+(task.status==='done'?'text-slate-500 line-through':'text-slate-100')}>{task.title}</p>{task.description&&<p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">{task.description}</p>}<div className="mt-2 flex flex-wrap gap-2 text-[10px] text-slate-500"><span>Priorité {task.priority}</span>{task.dueDate&&<span>Échéance {new Date(task.dueDate+'T12:00:00').toLocaleDateString('fr-FR')}</span>}{task.tags.map(tag=><span key={tag} className="rounded-full bg-indigo-400/10 px-2 py-0.5 text-indigo-300">#{tag}</span>)}</div></div><div className="flex items-center gap-2"><select aria-label={'Statut de '+task.title} className="max-w-32 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs" value={task.status} onChange={e=>changeStatus(task,e.target.value as Task['status'])}><option value="todo">À faire</option><option value="doing">En cours</option><option value="done">Terminée</option></select><button aria-label={'Supprimer '+task.title} className="rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-400/10" onClick={()=>void persist(tasks.filter(t=>t.id!==task.id))}>Supprimer</button></div></div></li>)}</ul>}
    <p className="text-[11px] text-slate-600">Enregistré localement sur cet appareil · {tasks.length} tâche(s)</p>
  </div>;
}
