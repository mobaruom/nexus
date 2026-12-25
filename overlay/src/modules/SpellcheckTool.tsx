import { useEffect, useState } from 'react';
import { db } from '../lib/db';
const key='module-data:spellcheck';
export default function SpellcheckTool(){
 const [value,setValue]=useState('');const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){if(typeof row?.value==='string')setValue(row.value);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const change=(v:string)=>{setValue(v);void db.settings.put({key,value:v});};
 const words=value.trim()?value.trim().split(/\s+/u).length:0;
 if(!ready)return <p className="text-sm text-slate-500">Chargement…</p>;
 return <div className="space-y-3"><textarea className="min-h-64 w-full rounded-xl border border-white/10 bg-slate-950/60 p-4 text-sm leading-7 text-slate-100 outline-none focus:border-indigo-400" value={value} onChange={e=>change(e.target.value)} spellCheck={true} lang="fr" placeholder="Collez votre texte ici. La vérification orthographique du navigateur soulignera les mots suspects…"/><div className="flex justify-between text-xs text-slate-500"><span>{words} mot(s) · {value.length} caractère(s)</span><span>Correcteur du navigateur · français</span></div><p className="text-[11px] text-slate-600">La disponibilité du dictionnaire dépend du navigateur et de la langue activée sur votre appareil.</p></div>;
}
