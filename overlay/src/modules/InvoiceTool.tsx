import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { db } from '../lib/db';
import type { ModuleProps } from '../types/module';

type LineItem = { id: string; description: string; quantity: number; unitPrice: number };
type LineDraft = { id: string; description: string; quantity: string; unitPrice: string };
type DocumentItem = { id: string; number: string; client: string; date: string; description: string; quantity: number; unitPrice: number; vat: number; status: string; createdAt: string; items?: LineItem[] };
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const newLine = (): LineDraft => ({ id: uid(), description: '', quantity: '1', unitPrice: '' });
const cls = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';
const euro = (value: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);

export default function InvoiceTool({ moduleId = 'invoices' }: ModuleProps) {
  const estimate = moduleId === 'estimates';
  const key = 'module-data:' + moduleId;
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [number, setNumber] = useState('');
  const [client, setClient] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [vat, setVat] = useState('20');
  const [status, setStatus] = useState('Brouillon');
  const [edit, setEdit] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      setDocs(Array.isArray(row?.value) ? row.value as DocumentItem[] : []);
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, [key]);

  const persist = async (next: DocumentItem[]) => { setDocs(next); await db.settings.put({ key, value: next }); };
  const normalizedLines: LineItem[] = lines.map(line => ({ id: line.id, description: line.description.trim(), quantity: Number(line.quantity) || 0, unitPrice: Number(line.unitPrice) || 0 }));
  const subtotal = normalizedLines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const tax = Number(vat) || 0;
  const vatAmount = subtotal * tax / 100;
  const total = subtotal + vatAmount;
  const clear = () => { setNumber(''); setClient(''); setDate(new Date().toISOString().slice(0, 10)); setLines([newLine()]); setVat('20'); setStatus('Brouillon'); setEdit(null); };
  const save = async () => {
    if (!client.trim() || !date || !normalizedLines.length || normalizedLines.some(line => !line.description || line.quantity <= 0 || line.unitPrice < 0) || tax < 0) return;
    const first = normalizedLines[0];
    const previous = docs.find(document => document.id === edit);
    const item: DocumentItem = {
      id: edit ?? uid(),
      number: number.trim() || (estimate ? 'DEV-' : 'FAC-') + Date.now(),
      client: client.trim(), date, description: first.description, quantity: first.quantity, unitPrice: first.unitPrice,
      items: normalizedLines, vat: tax, status, createdAt: previous?.createdAt ?? new Date().toISOString(),
    };
    await persist(edit ? docs.map(document => document.id === edit ? item : document) : [item, ...docs]);
    clear();
  };
  const editDoc = (document: DocumentItem) => {
    setEdit(document.id); setNumber(document.number); setClient(document.client); setDate(document.date); setVat(String(document.vat)); setStatus(document.status);
    const stored = Array.isArray(document.items) && document.items.length ? document.items : [{ id: uid(), description: document.description, quantity: document.quantity, unitPrice: document.unitPrice }];
    setLines(stored.map(line => ({ id: line.id, description: line.description, quantity: String(line.quantity), unitPrice: String(line.unitPrice) })));
  };
  const documentLines = (document: DocumentItem): LineItem[] => Array.isArray(document.items) && document.items.length ? document.items : [{ id: uid(), description: document.description, quantity: document.quantity, unitPrice: document.unitPrice }];
  const pdf = (document: DocumentItem) => {
    const doc = new jsPDF();
    const rows = documentLines(document);
    const ht = rows.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
    const vatValue = ht * document.vat / 100;
    doc.setFontSize(20); doc.text(estimate ? 'DEVIS' : 'FACTURE', 20, 25);
    doc.setFontSize(11); doc.text('Numéro : ' + document.number, 20, 40); doc.text('Client : ' + document.client, 20, 48); doc.text('Date : ' + document.date, 20, 56);
    doc.setFontSize(10); doc.text('Désignation', 20, 75); doc.text('Qté', 125, 75); doc.text('Prix HT', 145, 75); doc.text('Total HT', 180, 75);
    let y = 84;
    rows.forEach(line => {
      if (y > 260) { doc.addPage(); y = 25; }
      doc.text(line.description.slice(0, 70), 20, y);
      doc.text(String(line.quantity), 125, y);
      doc.text(euro(line.unitPrice), 145, y);
      doc.text(euro(line.quantity * line.unitPrice), 180, y);
      y += 9;
    });
    if (y > 255) { doc.addPage(); y = 25; }
    doc.text('Total HT : ' + euro(ht), 130, y + 10);
    doc.text('TVA (' + document.vat + ' %) : ' + euro(vatValue), 130, y + 18);
    doc.setFontSize(14); doc.text('Total TTC : ' + euro(ht + vatValue), 130, y + 30);
    doc.save(document.number + '.pdf');
  };
  const convert = async (document: DocumentItem) => {
    const target = 'module-data:invoices';
    const existing = await db.settings.get(target);
    const list = Array.isArray(existing?.value) ? existing.value as DocumentItem[] : [];
    const copy = { ...document, id: uid(), number: 'FAC-' + Date.now(), status: 'Brouillon', createdAt: new Date().toISOString() };
    await db.settings.put({ key: target, value: [copy, ...list] });
  };
  const sorted = useMemo(() => [...docs].sort((a, b) => b.date.localeCompare(a.date)), [docs]);

  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;
  return <div className="space-y-4">
    <div className="grid gap-2 sm:grid-cols-2"><input className={cls} value={number} onChange={event => setNumber(event.target.value)} placeholder={estimate ? 'Numéro de devis (auto)' : 'Numéro de facture (auto)'}/><input className={cls} value={client} onChange={event => setClient(event.target.value)} placeholder="Nom du client"/><input className={cls} type="date" value={date} onChange={event => setDate(event.target.value)}/></div>
    <section className="space-y-2 rounded-xl border border-white/10 p-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Lignes du document</h3><button className="text-xs text-indigo-300" onClick={() => setLines(values => [...values, newLine()])}>+ Ajouter une ligne</button></div>
      {lines.map((line, index) => <div key={line.id} className="grid gap-2 rounded-lg bg-white/[.025] p-2 sm:grid-cols-[minmax(0,2fr)_90px_130px_auto]"><input className={cls} value={line.description} onChange={event => setLines(values => values.map(item => item.id === line.id ? { ...item, description: event.target.value } : item))} placeholder={'Désignation ' + (index + 1)}/><input className={cls} type="number" min="0.01" step="any" value={line.quantity} onChange={event => setLines(values => values.map(item => item.id === line.id ? { ...item, quantity: event.target.value } : item))} placeholder="Qté"/><input className={cls} type="number" min="0" step="any" value={line.unitPrice} onChange={event => setLines(values => values.map(item => item.id === line.id ? { ...item, unitPrice: event.target.value } : item))} placeholder="Prix HT (€)"/><button className="text-xs text-rose-300 disabled:opacity-30" disabled={lines.length === 1} onClick={() => setLines(values => values.filter(item => item.id !== line.id))}>Supprimer</button></div>)}
    </section>
    <div className="grid gap-2 sm:grid-cols-2"><input className={cls} type="number" min="0" step="any" value={vat} onChange={event => setVat(event.target.value)} placeholder="TVA (%)"/><select className={cls} value={status} onChange={event => setStatus(event.target.value)}><option>Brouillon</option><option>Envoyé</option><option>Accepté</option><option>Payé</option><option>Annulé</option></select></div>
    <div className="rounded-xl bg-white/[.04] p-3 text-sm"><div className="flex justify-between"><span className="text-slate-400">Total HT</span><strong>{euro(subtotal)}</strong></div><div className="mt-1 flex justify-between"><span className="text-slate-400">TVA</span><strong>{euro(vatAmount)}</strong></div><div className="mt-2 flex justify-between border-t border-white/10 pt-2"><span>Total TTC</span><strong className="text-lg text-indigo-300">{euro(total)}</strong></div></div>
    <div className="flex justify-end gap-2">{edit && <button className="rounded-xl border border-white/10 px-4 py-2 text-sm" onClick={clear}>Annuler</button>}<button className="rounded-xl bg-indigo-500 px-4 py-2 text-sm text-white disabled:opacity-40" disabled={!client.trim() || normalizedLines.some(line => !line.description || line.quantity <= 0 || line.unitPrice < 0) || tax < 0} onClick={() => void save()}>{edit ? 'Enregistrer' : estimate ? 'Créer le devis' : 'Créer la facture'}</button></div>
    {sorted.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-7 text-center text-sm text-slate-500">Aucun document enregistré.</div> : <ul className="space-y-2">{sorted.map(document => { const rows = documentLines(document); const ht = rows.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0); return <li key={document.id} className="rounded-xl border border-white/10 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-semibold">{document.number} · {document.client}</p><p className="text-xs text-slate-500">{document.date} · {rows.length} ligne(s) · {rows.map(line => line.description).join(', ')}</p><p className="mt-1 text-sm font-medium">{euro(ht * (1 + document.vat / 100))} TTC · {document.status}</p></div><div className="flex flex-col gap-2"><button className="text-xs text-indigo-300" onClick={() => editDoc(document)}>Modifier</button><button className="text-xs text-indigo-300" onClick={() => pdf(document)}>PDF</button>{estimate && <button className="text-xs text-emerald-300" onClick={() => void convert(document)}>Convertir</button>}<button className="text-xs text-rose-300" onClick={() => void persist(docs.filter(item => item.id !== document.id))}>Supprimer</button></div></div></li>; })}</ul>}
  </div>;
}
