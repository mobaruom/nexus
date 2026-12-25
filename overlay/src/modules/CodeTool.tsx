import { useEffect, useState } from 'react';
import { db } from '../lib/db';
const key='module-data:code';
export default function CodeTool(){
 const [code,setCode]=useState('// Écrivez votre code ici…');const [language,setLanguage]=useState('javascript');const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){const saved=row?.value as {code?:string;language?:string}|undefined;if(saved?.code)setCode(saved.code);if(saved?.language)setLanguage(saved.language);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const update=(value:string)=>{setCode(value);void db.settings.put({key,value:{code:value,language}});};
 const setLang=(value:string)=>{setLanguage(value);void db.settings.put({key,value:{code,language:value}});};
 const download=()=>{const blob=new Blob([code],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='snippet.'+({javascript:'js',typescript:'ts',python:'py',html:'html',css:'css',json:'json'}[language]||'txt');a.click();URL.revokeObjectURL(url);};
 if(!ready)return <p className="text-sm text-slate-500">Chargement…</p>;
 return <div className="space-y-3"><div className="flex flex-wrap justify-between gap-2"><select className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" value={language} onChange={e=>setLang(e.target.value)}>{['javascript','typescript','python','html','css','json'].map(v=><option key={v}>{v}</option>)}</select><div className="flex gap-2"><button className="rounded-lg border border-white/10 px-3 py-2 text-xs" onClick={()=>void navigator.clipboard?.writeText(code)}>Copier</button><button className="rounded-lg bg-indigo-500 px-3 py-2 text-xs text-white" onClick={download}>Télécharger</button></div></div><textarea className="min-h-72 w-full rounded-xl border border-white/10 bg-[#080b12] p-4 font-mono text-xs leading-6 text-emerald-200 outline-none focus:border-indigo-400" value={code} onChange={e=>update(e.target.value)} spellCheck={false}/><p className="text-[11px] text-slate-600">{code.split('\n').length} ligne(s) · Sauvegarde locale automatique</p></div>;
}
