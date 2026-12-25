import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';
type Habit={id:string;name:string;checks:string[]};
const key='module-data:habits';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const id=()=>globalThis.crypto?.randomUUID?.()??String(Date.now())+Math.random().toString(36).slice(2);
export default function HabitTool(_props:ModuleProps){
 const [habits,setHabits]=useState<Habit[]>([]);const [name,setName]=useState('');const [ready,setReady]=useState(false);const date=today();
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){setHabits(Array.isArray(row?.value)?row.value as Habit[]:[]);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const persist=async(next:Habit[])=>{setHabits(next);await db.settings.put({key,value:next});};
 const completed=useMemo(()=>habits.filter(h=>h.checks.includes(date)).length,[habits,date]);
 const add=async()=>{if(!name.trim())return;await persist([{id:id(),name:name.trim(),checks:[]},...habits]);setName('');};
 const toggle=(habit:Habit)=>{const checks=habit.checks.includes(date)?habit.checks.filter(d=>d!==date):[...habit.checks,date];void persist(habits.map(h=>h.id===habit.id?{...h,checks}:h));};
 if(!ready)return <p className="text-sm text-slate-500">Chargement…</p>;
 return <div className="space-y-4"><div className="flex gap-2"><input className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')void add();}} placeholder="Nouvelle habitude…"/><button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white" onClick={()=>void add()}>Ajouter</button></div><div className="rounded-xl bg-white/[.04] p-3"><p className="text-2xl font-semibold">{completed}/{habits.length}</p><p className="text-xs text-slate-500">Habitudes accomplies aujourd’hui</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{width:(habits.length?completed/habits.length*100:0)+'%'}}/></div></div>{habits.length===0?<div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Ajoutez une habitude pour commencer votre suivi.</div>:<ul className="space-y-2">{habits.map(h=><li key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3"><label className="flex min-w-0 items-center gap-3 text-sm"><input type="checkbox" checked={h.checks.includes(date)} onChange={()=>toggle(h)}/><span className={h.checks.includes(date)?'text-slate-500 line-through':'text-slate-100'}>{h.name}</span></label><div className="flex items-center gap-3"><span className="text-xs text-slate-500">{h.checks.length} jour(s)</span><button className="text-xs text-rose-300" aria-label={'Supprimer '+h.name} onClick={()=>void persist(habits.filter(x=>x.id!==h.id))}>Supprimer</button></div></li>)}</ul>}</div>;
}
