import { useEffect, useState } from 'react';
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { db } from '../lib/db';

type BlockType = 'paragraph' | 'heading1' | 'heading2' | 'heading3' | 'quote' | 'check' | 'bullet' | 'numbered' | 'code' | 'callout' | 'divider' | 'image' | 'table' | 'toggle';
type Block = { id: string; type: BlockType; text: string; content?: string; done: boolean; collapsed?: boolean };
const key = 'module-data:block-editor';
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const menu: { type: BlockType; label: string }[] = [
  { type: 'paragraph', label: 'Paragraphe' }, { type: 'heading1', label: 'Titre H1' }, { type: 'heading2', label: 'Titre H2' }, { type: 'heading3', label: 'Titre H3' },
  { type: 'bullet', label: 'Liste à puces' }, { type: 'numbered', label: 'Liste numérotée' }, { type: 'check', label: 'Checklist' },
  { type: 'quote', label: 'Citation' }, { type: 'code', label: 'Bloc de code' }, { type: 'callout', label: 'Callout' },
  { type: 'toggle', label: 'Toggle' }, { type: 'table', label: 'Tableau' }, { type: 'image', label: 'Image' }, { type: 'divider', label: 'Séparateur' },
];
type ItemProps = {
  block: Block; index: number; count: number; slashFor: string | null; setSlashFor: (id: string | null) => void;
  update: (id: string, text: string) => void; updateContent: (id: string, content: string) => void;
  transform: (id: string, type: BlockType) => void; move: (index: number, delta: number) => void;
  duplicate: (index: number) => void; remove: (id: string) => void; toggle: (id: string, done: boolean) => void;
  toggleCollapse: (id: string) => void; addImage: (id: string, file?: File) => void;
};
function SortableBlock({ block, index, count, slashFor, setSlashFor, update, updateContent, transform, move, duplicate, remove, toggle, toggleCollapse, addImage }: ItemProps) {
  const { attributes, listeners, setNodeRef, transform: position, transition, isDragging } = useSortable({ id: block.id });
  const base = 'min-w-0 flex-1 rounded-xl border border-white/10 p-3 ' + (block.type === 'callout' ? 'bg-indigo-400/10' : 'bg-white/[.025]') + (isDragging ? ' z-20 opacity-60' : '');
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(position), transition }} className={base}>
    <div className="flex items-start gap-2">
      <button type="button" {...attributes} {...listeners} aria-label="Déplacer le bloc" className="mt-1 cursor-grab touch-none text-xs text-slate-500 active:cursor-grabbing">⠿</button>
      <span className="pt-2 text-[10px] text-slate-600">{index + 1}</span>
      {block.type === 'check' && <input className="mt-2" type="checkbox" checked={block.done} onChange={event => toggle(block.id, event.target.checked)}/>}
      {block.type === 'divider' ? <hr className="my-3 flex-1 border-white/10"/> :
        block.type === 'image' ? <div className="min-w-0 flex-1 space-y-2"><label className="inline-flex cursor-pointer rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">Importer une image<input type="file" accept="image/*" className="hidden" onChange={event => addImage(block.id, event.target.files?.[0])}/></label>{block.text && <img src={block.text} alt="Image du bloc" className="max-h-80 max-w-full rounded-lg object-contain"/>}</div> :
        block.type === 'table' ? <div className="min-w-0 flex-1 space-y-2"><textarea rows={4} className="w-full resize-y rounded-lg bg-slate-950/60 p-2 font-mono text-xs text-slate-200 outline-none" value={block.text} onChange={event => update(block.id, event.target.value)} placeholder="Collez des cellules séparées par des tabulations, une ligne par rangée…"/><div className="overflow-auto"><table className="w-full border-collapse text-xs"><tbody>{block.text.split('\n').filter(Boolean).map((row, rowIndex) => <tr key={rowIndex}>{row.split('\t').map((cell, cellIndex) => <td key={cellIndex} className="border border-white/10 px-2 py-1">{cell}</td>)}</tr>)}</tbody></table></div></div> :
        block.type === 'toggle' ? <div className="min-w-0 flex-1 space-y-2"><div className="flex items-center gap-2"><button className="text-xs text-indigo-300" onClick={() => toggleCollapse(block.id)}>{block.collapsed ? '▶' : '▼'}</button><input className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-100 outline-none" value={block.text} onChange={event => update(block.id, event.target.value)} placeholder="Titre de la section repliable…"/></div>{!block.collapsed && <textarea rows={3} className="w-full rounded-lg bg-slate-950/50 p-2 text-sm text-slate-200 outline-none" value={block.content ?? ''} onChange={event => updateContent(block.id, event.target.value)} placeholder="Contenu de la section…"/>}</div> :
        <textarea rows={block.type.startsWith('heading') ? 1 : 2} className={'min-w-0 flex-1 resize-y bg-transparent text-sm text-slate-100 outline-none ' + (block.type.startsWith('heading') ? 'text-lg font-semibold' : block.type === 'quote' ? 'italic text-slate-300' : block.type === 'code' ? 'font-mono text-emerald-200' : '')} value={block.text} onChange={event => update(block.id, event.target.value)} onKeyDown={event => { if (event.key === '/' && !block.text.trim()) { event.preventDefault(); setSlashFor(block.id); } }} placeholder={block.type.startsWith('heading') ? 'Titre' : block.type === 'quote' ? 'Citation' : block.type === 'code' ? 'Code…' : 'Écrire…'}/>}
      <div className="flex flex-col gap-1"><button className="text-xs text-slate-400" disabled={index === 0} onClick={() => move(index, -1)}>↑</button><button className="text-xs text-slate-400" disabled={index === count - 1} onClick={() => move(index, 1)}>↓</button><button className="text-xs text-indigo-300" onClick={() => setSlashFor(slashFor === block.id ? null : block.id)}>/</button><button className="text-xs text-slate-400" onClick={() => duplicate(index)}>Dupliquer</button><button className="text-xs text-rose-300" onClick={() => remove(block.id)}>×</button></div>
    </div>
    {slashFor === block.id && <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-slate-950 p-2 sm:grid-cols-3">{menu.map(item => <button key={item.type} className="rounded-md px-2 py-1.5 text-left text-xs text-slate-300 hover:bg-white/[.06]" onClick={() => transform(block.id, item.type)}>{item.label}</button>)}</div>}
  </div>;
}

export default function BlockEditor() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [ready, setReady] = useState(false);
  const [slashFor, setSlashFor] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      const saved = Array.isArray(row?.value) ? row.value as Block[] : [];
      setBlocks(saved.map(block => ({ ...block, content: block.content ?? '', collapsed: block.collapsed ?? false })));
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const persist = async (next: Block[]) => { setBlocks(next); await db.settings.put({ key, value: next }); };
  const add = (type: BlockType) => void persist([...blocks, { id: uid(), type, text: '', content: '', done: false, collapsed: false }]);
  const update = (id: string, text: string) => void persist(blocks.map(block => block.id === id ? { ...block, text } : block));
  const updateContent = (id: string, content: string) => void persist(blocks.map(block => block.id === id ? { ...block, content } : block));
  const transform = (id: string, type: BlockType) => { void persist(blocks.map(block => block.id === id ? { ...block, type } : block)); setSlashFor(null); };
  const move = (index: number, delta: number) => { const target = index + delta; if (target < 0 || target >= blocks.length) return; const next = [...blocks]; [next[index], next[target]] = [next[target], next[index]]; void persist(next); };
  const duplicate = (index: number) => void persist([...blocks.slice(0, index + 1), { ...blocks[index], id: uid() }, ...blocks.slice(index + 1)]);
  const remove = (id: string) => void persist(blocks.filter(block => block.id !== id));
  const toggle = (id: string, done: boolean) => void persist(blocks.map(block => block.id === id ? { ...block, done } : block));
  const toggleCollapse = (id: string) => void persist(blocks.map(block => block.id === id ? { ...block, collapsed: !block.collapsed } : block));
  const addImage = (id: string, file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    if (file.size > 5 * 1024 * 1024) { window.alert('Image limitée à 5 Mo.'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') void update(id, reader.result); };
    reader.onerror = () => window.alert('Impossible de lire cette image.');
    reader.readAsDataURL(file);
  };
  const dragEnd = (event: DragEndEvent) => { const { active, over } = event; if (!over || active.id === over.id) return; const from = blocks.findIndex(block => block.id === active.id); const to = blocks.findIndex(block => block.id === over.id); if (from >= 0 && to >= 0) void persist(arrayMove(blocks, from, to)); };
  const downloadBlob = (markdown: string) => { const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'blocs-nexus.md'; anchor.click(); URL.revokeObjectURL(url); };
  const download = () => {
    const markdown = blocks.map(block => {
      if (block.type === 'heading1') return '# ' + block.text;
      if (block.type === 'heading2') return '## ' + block.text;
      if (block.type === 'heading3') return '### ' + block.text;
      if (block.type === 'quote') return '> ' + block.text;
      if (block.type === 'check') return (block.done ? '- [x] ' : '- [ ] ') + block.text;
      if (block.type === 'bullet') return '- ' + block.text;
      if (block.type === 'numbered') return '1. ' + block.text;
      if (block.type === 'code') return '```\n' + block.text + '\n```';
      if (block.type === 'callout') return '> [!NOTE]\n> ' + block.text;
      if (block.type === 'divider') return '---';
      if (block.type === 'image') return block.text ? '![](' + block.text + ')' : '';
      if (block.type === 'table') return block.text.split('\n').map(row => '| ' + row.split('\t').join(' | ') + ' |').join('\n');
      if (block.type === 'toggle') return '<details>\n<summary>' + block.text + '</summary>\n\n' + (block.content ?? '') + '\n</details>';
      return block.text;
    }).join('\n\n');
    downloadBlob(markdown);
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2"><button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={() => add('paragraph')}>+ Bloc</button><button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={() => add('heading1')}>+ Titre</button><button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={() => add('check')}>+ Checklist</button><button className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs text-white" onClick={download}>Exporter Markdown</button></div>
    {blocks.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">Ajoutez un bloc ou tapez / dans un bloc vide pour ouvrir le menu.</div> : <DndContext sensors={sensors} onDragEnd={dragEnd}><SortableContext items={blocks.map(block => block.id)} strategy={verticalListSortingStrategy}><div className="space-y-2">{blocks.map((block, index) => <SortableBlock key={block.id} block={block} index={index} count={blocks.length} slashFor={slashFor} setSlashFor={setSlashFor} update={update} updateContent={updateContent} transform={transform} move={move} duplicate={duplicate} remove={remove} toggle={toggle} toggleCollapse={toggleCollapse} addImage={addImage}/>)}</div></SortableContext></DndContext>}
    <p className="text-[11px] text-slate-600">Blocs réorganisables par glisser-déposer · Menu / · Sauvegarde locale automatique</p>
  </div>;
}
