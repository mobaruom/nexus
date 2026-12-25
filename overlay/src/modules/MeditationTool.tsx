import { useEffect, useState } from 'react';
import { db } from '../lib/db';
const key='module-data:meditation';
const fmt=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export default function MeditationTool(){
 const [minutes,setMinutes]=useState(10);const [remaining,setRemaining]=useState(600);const [running,setRunning]=useState(false);const [sessions,setSessions]=useState<string[]>([]);const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){setSessions(Array.isArray(row?.value)?row.value as string[]:[]);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 useEffect(()=>{if(!running)return;if(remaining<=0){setRunning(false);const next=[new Date().toISOString(),...sessions].slice(0,50);setSessions(next);void db.settings.put({key,value:next});return;}const timer=window.setTimeout(()=>setRemaining(v=>v-1),1000);return()=>window.clearTimeout(timer);},[running,remaining,sessions]);
 if(!ready)return <p className="text-sm text-slate-500">Chargement…</p>;
 return <div className="space-y-4 text-center"><p className="text-5xl font-semibold tabular-nums">{fmt(remaining)}</p><p className="text-xs text-slate-500">Prenez un moment pour vous recentrer.</p><div className="flex flex-wrap justify-center gap-2">{[5,10,15,20,30].map(n=><button key={n} disabled={running} className={'rounded-lg px-3 py-1.5 text-xs '+(minutes===n?'bg-indigo-500 text-white':'border border-white/10 text-slate-400')} onClick={()=>{setMinutes(n);setRemaining(n*60);}}>{n} min</button>)}</div><div className="flex justify-center gap-2"><button className="rounded-xl bg-indigo-500 px-5 py-2 text-sm text-white" onClick={()=>setRunning(v=>!v)}>{running?'Pause':'Commencer'}</button><button className="rounded-xl border border-white/10 px-4 py-2 text-sm" onClick={()=>{setRunning(false);setRemaining(minutes*60);}}>Réinitialiser</button></div><p className="text-xs text-slate-500">{sessions.length} séance(s) terminée(s) enregistrée(s)</p></div>;
}
