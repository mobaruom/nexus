import { useEffect, useMemo, useState } from 'react';
import { HyperFormula } from 'hyperformula';
import { db } from '../lib/db';
const key='module-data:spreadsheet';const rows=12;const cols=8;
const letters=Array.from({length:cols},(_,i)=>String.fromCharCode(65+i));
const translate=(value:string)=>value.replace(/SOMME\(/gi,'SUM(').replace(/MOYENNE\(/gi,'AVERAGE(').replace(/SI\(/gi,'IF(').replace(/RECHERCHEV\(/gi,'VLOOKUP(');
type Cells=Record<string,string>;
export default function SpreadsheetTool(){
 const [cells,setCells]=useState<Cells>({});const [active,setActive]=useState('A1');const [ready,setReady]=useState(false);
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){setCells(row?.value&&typeof row.value==='object'?row.value as Cells:{});setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const matrix=useMemo(()=>Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>translate(cells[r+','+c]??''))),[cells]);
 const engine=useMemo(()=>HyperFormula.buildFromArray(matrix,{licenseKey:'gpl-v3'}),[matrix]);
 useEffect(()=>()=>engine.destroy(),[engine]);
 const [colText,rowText]=active.match(/([A-H])(\d+)/)?.slice(1)??['A','1'];const activeRow=Number(rowText)-1;const activeCol=letters.indexOf(colText);const raw=cells[activeRow+','+activeCol]??'';
 const computed=engine.getCellValue({sheet:0,row:activeRow,col:activeCol});
 const update=(r:number,c:number,value:string)=>{const next={...cells,[r+','+c]:value};setCells(next);void db.settings.put({key,value:next});};
 const exportCsv=()=>{const csv=matrix.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\n');const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='tableur-nexus.csv';a.click();URL.revokeObjectURL(url);};
 if(!ready)return <p className="text-sm text-slate-500">Chargement du tableur…</p>;
 return <div className="space-y-3"><div className="grid gap-2 sm:grid-cols-[5rem_1fr]"><div className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-center text-xs font-semibold">{active}</div><div className="rounded-lg border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-slate-300">Formule : <span className="font-mono text-indigo-300">{raw||'—'}</span><span className="mx-3 text-slate-600">Résultat :</span><strong className="font-mono text-emerald-300">{computed===null?'':String(computed)}</strong></div></div><div className="overflow-auto rounded-xl border border-white/10"><table className="w-full border-collapse text-xs"><thead><tr><th className="sticky left-0 bg-slate-900 p-2 text-slate-500">#</th>{letters.map(letter=><th key={letter} className="min-w-24 border-b border-l border-white/10 bg-slate-900 p-2 font-semibold text-slate-400">{letter}</th>)}</tr></thead><tbody>{Array.from({length:rows},(_,r)=><tr key={r}><th className="sticky left-0 border-t border-white/10 bg-slate-900 p-2 text-slate-500">{r+1}</th>{letters.map((letter,c)=>{const cell=r+','+c;const selected=active===letter+(r+1);return <td key={letter} className={'border-l border-t border-white/10 p-0 '+(selected?'bg-indigo-400/10':'bg-slate-950/40')}><input aria-label={'Cellule '+letter+(r+1)} className="w-full min-w-24 bg-transparent px-2 py-2 text-xs text-slate-200 outline-none focus:bg-indigo-400/10" value={cells[cell]??''} onFocus={()=>setActive(letter+(r+1))} onChange={e=>update(r,c,e.target.value)} /></td>;})}</tr>)}</tbody></table></div><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] text-slate-500">Formules : =SOMME(A1:A5), =MOYENNE(...), =SI(...), opérations arithmétiques.</p><button className="rounded-xl bg-indigo-500 px-4 py-2 text-xs text-white" onClick={exportCsv}>Exporter CSV</button></div><p className="text-[11px] text-slate-600">12 lignes × 8 colonnes · Calcul HyperFormula · Sauvegarde locale automatique</p></div>;
}
