import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { db } from '../lib/db';
const key='module-data:word';
const action='rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[.06]';
export default function TextEditor(){
 const [ready,setReady]=useState(false);
 const editor=useEditor({extensions:[StarterKit],content:'<p></p>',editorProps:{attributes:{class:'min-h-72 px-4 py-4 text-sm leading-7 text-slate-100 outline-none'}} ,onUpdate:({editor})=>{void db.settings.put({key,value:editor.getHTML()});}});
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){if(typeof row?.value==='string'&&editor)editor.commands.setContent(row.value);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[editor]);
 const download=()=>{if(!editor)return;const blob=new Blob([editor.getHTML()],{type:'text/html;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='document-nexus.html';a.click();URL.revokeObjectURL(url);};
 return <div className="space-y-3"><div className="flex flex-wrap gap-2">{[{label:'Gras',run:()=>editor?.chain().focus().toggleBold().run()},{label:'Italique',run:()=>editor?.chain().focus().toggleItalic().run()},{label:'Titre',run:()=>editor?.chain().focus().toggleHeading({level:2}).run()},{label:'Liste',run:()=>editor?.chain().focus().toggleBulletList().run()},{label:'Numérotée',run:()=>editor?.chain().focus().toggleOrderedList().run()},{label:'Citation',run:()=>editor?.chain().focus().toggleBlockquote().run()},{label:'Annuler',run:()=>editor?.chain().focus().undo().run()},{label:'Rétablir',run:()=>editor?.chain().focus().redo().run()}].map(item=><button key={item.label} type="button" className={action} onClick={()=>item.run()}>{item.label}</button>)}<button type="button" className={action} onClick={download}>Exporter HTML</button></div><div className="overflow-hidden rounded-xl border border-white/10 bg-white/[.025]">{!ready?<p className="p-4 text-xs text-slate-500">Chargement…</p>:<EditorContent editor={editor}/>}</div><p className="text-[11px] text-slate-600">Éditeur riche · Sauvegarde automatique locale</p></div>;
}
