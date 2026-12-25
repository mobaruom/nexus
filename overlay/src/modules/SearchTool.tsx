import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';
type SearchEntry={table:string;key:string;content:string};
const collect=async():Promise<SearchEntry[]>=>{const entries:SearchEntry[]=[];for(const table of db.tables){const rows=await table.toArray() as Record<string,unknown>[];for(const row of rows){const key=String(row.id??row.key??'');if(table.name==='settings'&&['module-data:files','module-data:photos','module-data:voice-notes','module-data:capture'].includes(String(row.key)))continue;const content=JSON.stringify(row,(field,value)=>/^(dataUrl|image|audio|blob|base64|binary)$/i.test(field)?undefined:value);entries.push({table:table.name,key,content});}}return entries;};
export default function SearchTool(){
 const [index,setIndex]=useState<SearchEntry[]>([]);const [query,setQuery]=useState('');const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;collect().then(rows=>{if(alive){setIndex(rows);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const results=useMemo(()=>{const q=query.trim().toLowerCase();if(!q)return [];return index.filter(row=>row.content.toLowerCase().includes(q)).slice(0,100);},[index,query]);
 const refresh=async()=>setIndex(await collect());
 if(!ready)return <p className="text-sm text-slate-500">Indexation des données locales…</p>;
 return <div className="space-y-3"><div className="flex gap-2"><input className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher dans Nexus…"/><button className="rounded-xl border border-white/10 px-3 py-2 text-xs" onClick={()=>void refresh()}>Actualiser</button></div><p className="text-xs text-slate-500">{query.trim()?results.length+' résultat(s)':'Recherche dans les tables locales de Nexus'}</p>{results.map((row,i)=><article key={row.table+row.key+i} className="rounded-xl border border-white/10 p-3"><p className="text-xs font-semibold text-indigo-300">{row.table} · {row.key}</p><p className="mt-1 break-words text-xs leading-5 text-slate-400">{row.content.slice(0,320)}</p></article>)}</div>;
}
