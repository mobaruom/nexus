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
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { db } from '../lib/db';
type Comment={id:string;selectedText:string;content:string;createdAt:string};
type DocxApi = typeof import('docx');
const key='module-data:word';const commentsKey='module-data:word-comments';
const action='rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[.06]';
const downloadBlob=(blob:Blob,name:string)=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);};
const flattenPlain=(node:JSONContent):string=>typeof node?.text==='string'?node.text:(node?.content??[]).map(flattenPlain).join('');
const textRuns=(node:JSONContent,api:DocxApi):InstanceType<DocxApi['TextRun']> []=>{
 if(node.type==='text'){
  const options:Record<string,unknown>={text:node.text??''};
  for(const mark of node.marks??[]){
   if(mark.type==='bold')options.bold=true;
   if(mark.type==='italic')options.italics=true;
   if(mark.type==='underline')options.underline={};
   if(mark.type==='strike')options.strike=true;
   if(mark.type==='code')options.font='Courier New';
   if(mark.type==='link'){options.color='2563EB';options.underline={};}
   if(mark.type==='textStyle'&&typeof mark.attrs?.color==='string')options.color=String(mark.attrs.color).replace('#','');
  }
  return [new api.TextRun(options as ConstructorParameters<typeof api.TextRun>[0])];
 }
 if(node.type==='image')return [new api.TextRun({text:'[Image : '+String(node.attrs?.alt??'image')+']',italics:true})];
 if(node.type==='hardBreak')return [new api.TextRun({text:'\n'})];
 return (node.content??[]).flatMap(child=>textRuns(child,api));
};
const buildDocxParagraphs=(node:JSONContent,api:DocxApi,indent=0):InstanceType<DocxApi['Paragraph']> []=>{
 if(node.type==='heading'){
  const level=Number(node.attrs?.level??1);
  const heading=level===1?api.HeadingLevel.HEADING_1:level===2?api.HeadingLevel.HEADING_2:level===3?api.HeadingLevel.HEADING_3:level===4?api.HeadingLevel.HEADING_4:level===5?api.HeadingLevel.HEADING_5:api.HeadingLevel.HEADING_6;
  return [new api.Paragraph({heading,indent:{left:indent},children:textRuns(node,api)})];
 }
 if(node.type==='paragraph'){
  const align=String(node.attrs?.textAlign??'left');
  const alignment=align==='center'?api.AlignmentType.CENTER:align==='right'?api.AlignmentType.RIGHT:align==='justify'?api.AlignmentType.JUSTIFIED:api.AlignmentType.LEFT;
  return [new api.Paragraph({alignment,indent:{left:indent},children:textRuns(node,api)})];
 }
 if(node.type==='blockquote')return (node.content??[]).flatMap(child=>buildDocxParagraphs(child,api,indent+360));
 if(node.type==='bulletList'||node.type==='taskList')return (node.content??[]).map(item=>new api.Paragraph({indent:{left:indent+720},children:[...(node.type==='taskList'?[new api.TextRun({text:Boolean(item.attrs?.checked)?'☑ ':'☐ '})]:[new api.TextRun({text:'• '})]),...textRuns(item,api)]}));
 if(node.type==='orderedList')return (node.content??[]).map((item,index)=>new api.Paragraph({indent:{left:indent+720},children:[new api.TextRun({text:String(index+1)+'. '}),...textRuns(item,api)]}));
 if(node.type==='codeBlock')return [new api.Paragraph({indent:{left:indent},children:[new api.TextRun({text:flattenPlain(node),font:'Courier New',color:'065F46'})]})];
 if(node.type==='horizontalRule')return [new api.Paragraph({children:[new api.TextRun('────────────────────────────────') ]})];
 if(node.type==='table')return (node.content??[]).map(row=>{const cells=row.content??[];const runs:InstanceType<DocxApi['TextRun']> []=[];cells.forEach((cell,index)=>{if(index)runs.push(new api.TextRun({text:'  |  '}));runs.push(...textRuns(cell,api));});return new api.Paragraph({indent:{left:indent},children:runs});});
 if(node.type==='image')return [new api.Paragraph({children:textRuns(node,api)})];
 return node.content?.length?(node.content.flatMap(child=>buildDocxParagraphs(child,api,indent))):[new api.Paragraph({children:textRuns(node,api)})];
};
export default function TextEditor(){
 const [ready,setReady]=useState(false);const [fullScreen,setFullScreen]=useState(false);const [searchText,setSearchText]=useState('');const [replaceText,setReplaceText]=useState('');const [commentText,setCommentText]=useState('');const [comments,setComments]=useState<Comment[]>([]);
 const editor=useEditor({immediatelyRender:false,extensions:[StarterKit.configure({heading:{levels:[1,2,3,4,5,6]}}),Underline,Link.configure({openOnClick:false}),Table.configure({resizable:true}),TableRow,TableHeader,TableCell,TextStyle,Color,Highlight.configure({multicolor:true}),TextAlign.configure({types:['heading','paragraph']}),Image.configure({allowBase64:true}),TaskList,TaskItem.configure({nested:true})],content:'<p></p>',editorProps:{attributes:{class:'min-h-72 px-4 py-4 text-sm leading-7 text-slate-100 outline-none'}} ,onUpdate:({editor})=>{void db.settings.put({key,value:editor.getHTML()});}});
 useEffect(()=>{let alive=true;db.settings.get(key).then(row=>{if(alive){if(typeof row?.value==='string'&&editor)editor.commands.setContent(row.value);setReady(true);}}).catch(()=>setReady(true));return()=>{alive=false;};},[editor]);
 useEffect(()=>{let alive=true;db.settings.get(commentsKey).then(row=>{if(alive)setComments(Array.isArray(row?.value)?row.value as Comment[]:[]);});return()=>{alive=false;};},[]);
 const exportHtml=()=>{if(editor)downloadBlob(new Blob([editor.getHTML()],{type:'text/html;charset=utf-8'}),'document-nexus.html');};
 const exportPdf=async()=>{if(!editor)return;try{const [{default:html2canvas},{jsPDF}]=await Promise.all([import('html2canvas'),import('jspdf')]);const canvas=await html2canvas(editor.view.dom as HTMLElement,{scale:2,backgroundColor:'#ffffff',useCORS:true,onclone:documentClone=>{const root=documentClone.querySelector('.ProseMirror') as HTMLElement|null;if(root){root.style.color='#111827';root.style.background='#ffffff';root.style.padding='24px';root.style.width='760px';root.style.minHeight='0';}documentClone.querySelectorAll('.ProseMirror h1,.ProseMirror h2,.ProseMirror h3,.ProseMirror h4,.ProseMirror h5,.ProseMirror h6,.ProseMirror p,.ProseMirror li,.ProseMirror blockquote').forEach(node=>{(node as HTMLElement).style.color='#111827';});documentClone.querySelectorAll('.ProseMirror pre,.ProseMirror table').forEach(node=>{(node as HTMLElement).style.backgroundColor='#f3f4f6';(node as HTMLElement).style.color='#111827';});}});const image=canvas.toDataURL('image/png');const pdf=new jsPDF('p','mm','a4');const pageWidth=190;const pageHeight=277;const imageHeight=canvas.height*pageWidth/canvas.width;const pages=Math.max(1,Math.ceil(imageHeight/pageHeight));for(let page=0;page<pages;page++){if(page>0)pdf.addPage();pdf.addImage(image,'PNG',10,10-page*pageHeight,pageWidth,imageHeight);}pdf.save('document-nexus.pdf');}catch(error){window.alert(error instanceof Error?'Export PDF impossible : '+error.message:'Export PDF impossible.');}};
 const exportDocx=async()=>{if(!editor)return;const api=await import('docx');const json=editor.getJSON();const children=(json.content??[]).flatMap(node=>buildDocxParagraphs(node,api));const document=new api.Document({sections:[{children:children.length?children:[new api.Paragraph('')]}]});const blob=await api.Packer.toBlob(document);downloadBlob(blob,'document-nexus.docx');};
 const exportMarkdown=()=>{if(!editor)return;const text=editor.getText();downloadBlob(new Blob([text],{type:'text/markdown;charset=utf-8'}),'document-nexus.md');};
 const findNext=()=>{if(!editor||!searchText)return;let found=false;editor.state.doc.descendants((node,pos)=>{if(found)return false;if(node.isText&&node.text){const index=node.text.toLowerCase().indexOf(searchText.toLowerCase());if(index>=0){editor.commands.setTextSelection({from:pos+index,to:pos+index+searchText.length});found=true;return false;}}return true;});};
 const replaceCurrent=()=>{if(!editor||!replaceText&&editor.state.selection.empty)return;if(editor.state.selection.empty)findNext();if(!editor.state.selection.empty)editor.chain().focus().insertContent(replaceText).run();};
 const replaceAll=()=>{if(!editor||!searchText)return;const matches:{from:number;to:number}[]=[];editor.state.doc.descendants((node,pos)=>{if(node.isText&&node.text){let offset=0;const lower=node.text.toLowerCase();const needle=searchText.toLowerCase();while(true){const index=lower.indexOf(needle,offset);if(index<0)break;matches.push({from:pos+index,to:pos+index+searchText.length});offset=index+searchText.length;}}});for(const match of matches.reverse())editor.commands.insertContentAt(match,replaceText);};
 const addComment=async()=>{if(!editor||!commentText.trim())return;const selection=editor.state.selection;const selectedText=editor.state.doc.textBetween(selection.from,selection.to,' ').trim();if(!selectedText)return;const next=[{id:globalThis.crypto?.randomUUID?.()??String(Date.now()),selectedText,content:commentText.trim(),createdAt:new Date().toISOString()},...comments];setComments(next);await db.settings.put({key:commentsKey,value:next});setCommentText('');};
 const deleteComment=async(id:string)=>{const next=comments.filter(c=>c.id!==id);setComments(next);await db.settings.put({key:commentsKey,value:next});};
 const insertImage=(file?:File)=>{if(!file||!editor)return;if(file.size>3*1024*1024)return;const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')editor.chain().focus().setImage({src:reader.result,alt:file.name}).run();};reader.readAsDataURL(file);};
 const words=editor?.getText().trim().split(/\s+/u).filter(Boolean).length??0;const chars=editor?.getText().length??0;
 const tools=[{label:'H1',run:()=>editor?.chain().focus().toggleHeading({level:1}).run()},{label:'H2',run:()=>editor?.chain().focus().toggleHeading({level:2}).run()},{label:'H3',run:()=>editor?.chain().focus().toggleHeading({level:3}).run()},{label:'H4',run:()=>editor?.chain().focus().toggleHeading({level:4}).run()},{label:'H5',run:()=>editor?.chain().focus().toggleHeading({level:5}).run()},{label:'H6',run:()=>editor?.chain().focus().toggleHeading({level:6}).run()},{label:'Gras',run:()=>editor?.chain().focus().toggleBold().run()},{label:'Italique',run:()=>editor?.chain().focus().toggleItalic().run()},{label:'Souligné',run:()=>editor?.chain().focus().toggleUnderline().run()},{label:'Barré',run:()=>editor?.chain().focus().toggleStrike().run()},{label:'Code',run:()=>editor?.chain().focus().toggleCode().run()},{label:'Liste',run:()=>editor?.chain().focus().toggleBulletList().run()},{label:'Numérotée',run:()=>editor?.chain().focus().toggleOrderedList().run()},{label:'Checklist',run:()=>editor?.chain().focus().toggleTaskList().run()},{label:'Citation',run:()=>editor?.chain().focus().toggleBlockquote().run()},{label:'Séparateur',run:()=>editor?.chain().focus().setHorizontalRule().run()},{label:'Tableau 3×3',run:()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},{label:'Lien',run:()=>{const href=window.prompt('Adresse du lien');if(href)editor?.chain().focus().setLink({href}).run();}},{label:'Aligner gauche',run:()=>editor?.chain().focus().setTextAlign('left').run()},{label:'Centrer',run:()=>editor?.chain().focus().setTextAlign('center').run()},{label:'Aligner droite',run:()=>editor?.chain().focus().setTextAlign('right').run()},{label:'Surligner',run:()=>editor?.chain().focus().toggleHighlight({color:'#fef08a'}).run()}];
 return <div className={fullScreen?'fixed inset-3 z-50 flex flex-col gap-3 overflow-auto rounded-2xl border border-white/10 bg-[#0B0F14] p-4 shadow-2xl':'space-y-3'}><div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/90 p-2 backdrop-blur-md">{tools.map(item=><button key={item.label} type="button" className={action} onClick={()=>item.run()}>{item.label}</button>)}<label className="flex items-center gap-1 text-[10px] text-slate-400">Couleur<input aria-label="Couleur du texte" type="color" className="h-7 w-8 rounded" defaultValue="#ffffff" onChange={e=>editor?.chain().focus().setColor(e.target.value).run()}/></label><label className={action}>Image<input type="file" accept="image/*" className="hidden" onChange={e=>insertImage(e.target.files?.[0])}/></label><span className="flex-1"/><button type="button" className={action} onClick={()=>setFullScreen(v=>!v)}>{fullScreen?'Réduire':'Plein écran'}</button><button type="button" className={action} onClick={exportHtml}>HTML</button><button type="button" className={action} onClick={exportMarkdown}>MD</button><button type="button" className={action} onClick={()=>void exportPdf()}>PDF</button><button type="button" className={action} onClick={()=>void exportDocx()}>DOCX</button></div><div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"><input className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" value={searchText} onChange={e=>setSearchText(e.target.value)} placeholder="Rechercher dans le document"/><input className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" value={replaceText} onChange={e=>setReplaceText(e.target.value)} placeholder="Remplacer par…"/><button className={action} onClick={findNext}>Suivant</button><button className={action} onClick={replaceCurrent}>Remplacer</button><button className={action+' sm:col-span-4'} onClick={replaceAll}>Tout remplacer</button></div><div className="min-h-72 flex-1 overflow-hidden rounded-xl border border-white/10 bg-white/[.025]">{!ready?<p className="p-4 text-xs text-slate-500">Chargement…</p>:<EditorContent editor={editor}/>}</div><div className="grid gap-2 sm:grid-cols-[1fr_auto]"><input className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white" value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Commentaire sur le texte sélectionné…"/><button className={action} onClick={()=>void addComment()}>Ajouter un commentaire</button></div>{comments.length>0&&<div className="space-y-2 rounded-xl border border-white/10 p-3"><h3 className="text-xs font-semibold">Commentaires ({comments.length})</h3>{comments.map(comment=><article key={comment.id} className="rounded-lg bg-white/[.03] p-2"><p className="text-[10px] text-indigo-300">« {comment.selectedText} »</p><p className="mt-1 text-xs text-slate-300">{comment.content}</p><div className="mt-1 flex justify-between"><span className="text-[10px] text-slate-500">{new Date(comment.createdAt).toLocaleString('fr-FR')}</span><button className="text-[10px] text-rose-300" onClick={()=>void deleteComment(comment.id)}>Supprimer</button></div></article>)}</div>}<div className="flex justify-between text-[11px] text-slate-500"><span>{words} mot(s) · {chars} caractère(s)</span><span>Enregistrement automatique local</span></div></div>;
}
