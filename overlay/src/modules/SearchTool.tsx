import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
type SettingRow={key:string;value:unknown};
export default function SearchTool(){
 const [index,setIndex]=useState<SettingRow[]>([]);const [query,setQuery]=useState('');const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;db.settings.toArray().then(rows=>{if(alive){setIndex(rows as SettingRow[]);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const results=useMemo(()=>{const q=query.trim().toLowerCase();if(!q)return [];return index.filter(row=>!['module-data:files','module-data:photos','module-data:voice-notes'].includes(row.key)&&JSON.stringify(row.value).toLowerCase().includes(q)).slice(0,100);},[index,query]);
 const refresh=async()=>setIndex(await db.settings.toArray() as SettingRow[]);
 if(!ready)return <p className="text-sm text-slate-500">Indexation des données locales…</p>;
 return <div className="space-y-3"><div className="flex gap-2"><input className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher dans Nexus…"/><button className="rounded-xl border border-white/10 px-3 py-2 text-xs" onClick={()=>void refresh()}>Actualiser</button></div><p className="text-xs text-slate-500">{query.trim()?results.length+' résultat(s)':'Recherche dans les données locales de tous les modules'}</p>{results.map(row=><article key={row.key} className="rounded-xl border border-white/10 p-3"><p className="text-xs font-semibold text-indigo-300">{row.key.replace('module-data:','').replace(/-/g,' ')}</p><p className="mt-1 break-words text-xs leading-5 text-slate-400">{JSON.stringify(row.value).slice(0,320)}</p></article>)}</div>;
}
