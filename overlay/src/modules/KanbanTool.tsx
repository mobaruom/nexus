import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent, useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { db } from '../lib/db';
type CardItem={id:string;title:string;description:string;status:'todo'|'doing'|'done';createdAt:string};
type Status=CardItem['status'];
const key='module-data:kanban';const uid=()=>globalThis.crypto?.randomUUID?.()??String(Date.now())+Math.random().toString(36).slice(2);
const cls='w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';
const columns:[Status,string][]=[['todo','À faire'],['doing','En cours'],['done','Terminé']];
function DraggableCard({card,onStatus,onDelete}:{card:CardItem;onStatus:(id:string,status:Status)=>void;onDelete:(id:string)=>void}){
 const {attributes,listeners,setNodeRef,transform,transition,isDragging}=useDraggable({id:card.id,data:{status:card.status}});
 return <article ref={setNodeRef} style={{transform:CSS.Translate.toString(transform),transition}} className={'rounded-xl border border-white/10 bg-slate-900/90 p-3 '+(isDragging?'z-20 opacity-50':'')}><div className="flex items-start gap-2"><button type="button" {...attributes} {...listeners} aria-label={'Déplacer '+card.title} className="cursor-grab touch-none text-slate-500 active:cursor-grabbing">⠿</button><div className="min-w-0 flex-1"><p className="text-sm font-medium">{card.title}</p>{card.description&&<p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">{card.description}</p>}</div></div><div className="mt-3 flex items-center justify-between gap-2"><select aria-label={'Déplacer '+card.title} className="min-w-0 rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs" value={card.status} onChange={e=>onStatus(card.id,e.target.value as Status)}>{columns.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><button className="text-xs text-rose-300" onClick={()=>onDelete(card.id)}>Supprimer</button></div></article>;
}
function DroppableColumn({status,label,count,children}:{status:Status;label:string;count:number;children:ReactNode}){
 const {setNodeRef,isOver}=useDroppable({id:status,data:{status}});
 return <section ref={setNodeRef} className={'min-w-0 rounded-xl border p-3 transition-colors '+(isOver?'border-indigo-400/60 bg-indigo-400/10':'border-white/10 bg-white/[.025]')}><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">{label}</h3><span className="rounded-full bg-white/[.06] px-2 py-0.5 text-xs text-slate-400">{count}</span></div><div className="min-h-28 space-y-2">{children}</div></section>;
}
export default function KanbanTool(){
 const [cards,setCards]=useState<CardItem[]>([]);const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [ready,setReady]=useState(false);const [query,setQuery]=useState('');
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){setCards(Array.isArray(row?.value)?row.value as CardItem[]:[]);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[]);
 const persist=async(next:CardItem[])=>{setCards(next);await db.settings.put({key,value:next});};
 const add=async()=>{if(!title.trim())return;await persist([{id:uid(),title:title.trim(),description:description.trim(),status:'todo',createdAt:new Date().toISOString()},...cards]);setTitle('');setDescription('');};
 const filtered=useMemo(()=>cards.filter(c=>(c.title+' '+c.description).toLowerCase().includes(query.toLowerCase())),[cards,query]);
 const changeStatus=(id:string,status:Status)=>void persist(cards.map(c=>c.id===id?{...c,status}:c));
 const deleteCard=(id:string)=>void persist(cards.filter(c=>c.id!==id));
 const dragEnd=(event:DragEndEvent)=>{const {active,over}=event;if(!over)return;const card=cards.find(c=>c.id===active.id);if(!card)return;const target=columns.some(([status])=>status===over.id)?over.id as Status:cards.find(c=>c.id===over.id)?.status;if(target&&target!==card.status)changeStatus(card.id,target);};
 if(!ready)return <p className="text-sm text-slate-500">Chargement du tableau…</p>;
 return <div className="space-y-4"><div className="grid gap-2 sm:grid-cols-2"><input className={cls} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nouvelle carte…"/><textarea className={cls} rows={1} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description (facultative)"/></div><div className="flex justify-end"><button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={!title.trim()} onClick={()=>void add()}>Ajouter une carte</button></div><input className={cls} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filtrer les cartes…"/><DndContext sensors={sensors} onDragEnd={dragEnd}><div className="grid gap-3 md:grid-cols-3">{columns.map(([status,label])=>{const list=filtered.filter(c=>c.status===status);return <DroppableColumn key={status} status={status} label={label} count={list.length}>{list.map(card=><DraggableCard key={card.id} card={card} onStatus={changeStatus} onDelete={deleteCard}/>)}{list.length===0&&<p className="py-5 text-center text-xs text-slate-600">Déposez une carte ici</p>}</DroppableColumn>;})}</div></DndContext></div>;
}
