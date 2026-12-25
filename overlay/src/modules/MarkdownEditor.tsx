import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { db } from '../lib/db';
const key='module-data:markdown';
export default function MarkdownEditor(){
 const [value,setValue]=useState('# Mon document\n\nCommencez à écrire en **Markdown**…');const [ready,setReady]=useState(false);const [preview,setPreview]=useState(false);
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){if(typeof row?.value==='string')setValue(row.value);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const change=(next:string)=>{setValue(next);void db.settings.put({key,value:next});};
 const download=()=>{const blob=new Blob([value],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='document-nexus.md';a.click();URL.revokeObjectURL(url);};
 if(!ready)return <p className="text-sm text-slate-500">Chargement…</p>;
 return <div className="space-y-3"><div className="flex justify-between gap-2"><div className="flex gap-2"><button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={()=>setPreview(false)}>Édition</button><button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={()=>setPreview(true)}>Aperçu</button></div><button className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs text-white" onClick={download}>Exporter .md</button></div>{preview?<div className="prose prose-invert max-w-none min-h-72 rounded-xl border border-white/10 bg-white/[.025] p-4 text-sm"><ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown></div>:<textarea className="min-h-72 w-full rounded-xl border border-white/10 bg-slate-950/60 p-4 font-mono text-sm leading-6 text-slate-100 outline-none focus:border-indigo-400" value={value} onChange={e=>change(e.target.value)} spellCheck/>}<p className="text-[11px] text-slate-600">Markdown avec aperçu GFM · Sauvegarde automatique locale</p></div>;
}
