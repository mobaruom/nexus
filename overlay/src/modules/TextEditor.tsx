import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { JSONContent } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import { db } from '../lib/db';

const key='module-data:word';
const action='rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[.06]';
const downloadBlob=(blob:Blob,name:string)=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);};
const flatten=(node:JSONContent):string=>typeof node?.text==='string'?node.text:(node?.content??[]).map(flatten).join(' ');

export default function TextEditor(){
 const [ready,setReady]=useState(false);const [fullScreen,setFullScreen]=useState(false);
 const editor=useEditor({immediatelyRender:false,extensions:[StarterKit,Underline,Link.configure({openOnClick:false}),Table.configure({resizable:true}),TableRow,TableHeader,TableCell],content:'<p></p>',editorProps:{attributes:{class:'min-h-72 px-4 py-4 text-sm leading-7 text-slate-100 outline-none'}} ,onUpdate:({editor})=>{void db.settings.put({key,value:editor.getHTML()});}});
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){if(typeof row?.value==='string'&&editor)editor.commands.setContent(row.value);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[editor]);
 const exportHtml=()=>{if(editor)downloadBlob(new Blob([editor.getHTML()],{type:'text/html;charset=utf-8'}),'document-nexus.html');};
 const exportPdf=()=>{if(!editor)return;const pdf=new jsPDF();const lines=pdf.splitTextToSize(editor.getText()||'Document Nexus',170);let y=20;for(const line of lines){if(y>280){pdf.addPage();y=20;}pdf.text(line,20,y);y+=7;}pdf.save('document-nexus.pdf');};
 const exportDocx=async()=>{if(!editor)return;const json=editor.getJSON();const children=(json.content??[]).map(node=>{const text=flatten(node);if(node.type==='heading'){const level=Number(node.attrs?.level??1);const heading=level===1?HeadingLevel.HEADING_1:level===2?HeadingLevel.HEADING_2:HeadingLevel.HEADING_3;return new Paragraph({text,heading});}if(node.type==='horizontalRule')return new Paragraph({children:[new TextRun('────────────────────────')]});return new Paragraph({children:[new TextRun(text)]});});const document=new Document({sections:[{children}]});const blob=await Packer.toBlob(document);downloadBlob(blob,'document-nexus.docx');};
 const exportMarkdown=()=>{if(!editor)return;const text=editor.getText();downloadBlob(new Blob([text],{type:'text/markdown;charset=utf-8'}),'document-nexus.md');};
 const words=editor?.getText().trim().split(/\s+/u).filter(Boolean).length??0;const chars=editor?.getText().length??0;
 const tools=[{label:'H1',run:()=>editor?.chain().focus().toggleHeading({level:1}).run()},{label:'H2',run:()=>editor?.chain().focus().toggleHeading({level:2}).run()},{label:'H3',run:()=>editor?.chain().focus().toggleHeading({level:3}).run()},{label:'Gras',run:()=>editor?.chain().focus().toggleBold().run()},{label:'Italique',run:()=>editor?.chain().focus().toggleItalic().run()},{label:'Souligné',run:()=>editor?.chain().focus().toggleUnderline().run()},{label:'Barré',run:()=>editor?.chain().focus().toggleStrike().run()},{label:'Code',run:()=>editor?.chain().focus().toggleCode().run()},{label:'Liste',run:()=>editor?.chain().focus().toggleBulletList().run()},{label:'Numérotée',run:()=>editor?.chain().focus().toggleOrderedList().run()},{label:'Citation',run:()=>editor?.chain().focus().toggleBlockquote().run()},{label:'Séparateur',run:()=>editor?.chain().focus().setHorizontalRule().run()},{label:'Tableau 3×3',run:()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},{label:'Lien',run:()=>{const href=window.prompt('Adresse du lien');if(href)editor?.chain().focus().setLink({href}).run();}},{label:'Annuler',run:()=>editor?.chain().focus().undo().run()},{label:'Rétablir',run:()=>editor?.chain().focus().redo().run()}];
 return <div className={fullScreen?'fixed inset-3 z-50 flex flex-col gap-3 overflow-auto rounded-2xl border border-white/10 bg-[#0B0F14] p-4 shadow-2xl':'space-y-3'}><div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/90 p-2 backdrop-blur-md">{tools.map(item=><button key={item.label} type="button" className={action} onClick={()=>item.run()}>{item.label}</button>)}<span className="flex-1"/><button type="button" className={action} onClick={()=>setFullScreen(v=>!v)}>{fullScreen?'Réduire':'Plein écran'}</button><button type="button" className={action} onClick={exportHtml}>HTML</button><button type="button" className={action} onClick={exportMarkdown}>MD</button><button type="button" className={action} onClick={exportPdf}>PDF</button><button type="button" className={action} onClick={()=>void exportDocx()}>DOCX</button></div><div className="min-h-72 flex-1 overflow-hidden rounded-xl border border-white/10 bg-white/[.025]">{!ready?<p className="p-4 text-xs text-slate-500">Chargement…</p>:<EditorContent editor={editor}/>}</div><div className="flex justify-between text-[11px] text-slate-500"><span>{words} mot(s) · {chars} caractère(s)</span><span>Enregistrement automatique local</span></div></div>;
}
