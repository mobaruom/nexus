import { useEffect, useMemo, useState } from 'react';
import { Search, Sparkles, Boxes, HardDrive, ShieldCheck } from 'lucide-react';
import Card from '../components/ui/Card';
import { MODULE_REGISTRY } from '../modules/registry';
import { MODULE_CATEGORIES } from '../modules/catalog';
import { useModulesStore } from '../store/useModulesStore';
import { db } from '../lib/db';

export default function Dashboard() {
  const { modules, loaded, load, update } = useModulesStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('tous');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { void (async () => { await load(); const existing = await db.modules.count(); if (!existing) { await db.modules.bulkAdd(MODULE_REGISTRY.map((m, order) => ({ id: m.id, enabled: order < 12, order, size: m.defaultSize, settings: {} }))); await load(); } })(); }, [load]);
  const enabled = useMemo(() => new Set(modules.filter(m => m.enabled).map(m => m.id)), [modules]);
  const filtered = useMemo(() => MODULE_REGISTRY.filter(m => (category === 'tous' || m.category === category) && `${m.name} ${m.description} ${m.keywords.join(' ')}`.toLowerCase().includes(query.toLowerCase())), [category, query]);
  const current = selected ? MODULE_REGISTRY.find(m => m.id === selected) : undefined;
  const Component = current?.component;
  const stats = [{ label: 'Modules disponibles', value: String(MODULE_REGISTRY.length), icon: Boxes }, { label: 'Stockage', value: 'Local', icon: HardDrive }, { label: 'Confidentialité', value: 'Privée', icon: ShieldCheck }];
  return <div className="space-y-7">
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1 text-xs text-indigo-300"><Sparkles size={13}/> Votre espace personnel</div><h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Tout commence ici.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">100 outils personnels, organisés dans un espace local et privé.</p></div><div className="text-xs text-slate-600">Nexus · Version 1.0.0</div></div>
    <div className="grid gap-3 sm:grid-cols-3">{stats.map(({label,value,icon:Icon})=><Card key={label} className="flex items-center gap-4"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white/[.05] text-indigo-300"><Icon size={19}/></div><div><div className="text-xl font-semibold">{value}</div><div className="text-xs text-slate-500">{label}</div></div></Card>)}</div>
    {selected && current && <Card className="space-y-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs text-indigo-300">{MODULE_CATEGORIES.find(c=>c.id===current.category)?.label}</p><h2 className="text-lg font-semibold">{current.name}</h2><p className="text-xs text-slate-500">{current.description}</p></div><button onClick={()=>setSelected(null)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">Fermer</button></div>{Component && <Component moduleId={current.id}/>}</Card>}
    <div className="flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un outil…" className="w-full rounded-xl border border-white/10 bg-white/[.04] py-3 pl-9 pr-3 text-sm outline-none focus:border-indigo-400"/></label><select value={category} onChange={e=>setCategory(e.target.value)} className="rounded-xl border border-white/10 bg-slate-900 px-3 py-3 text-sm text-slate-300"><option value="tous">Toutes les catégories</option>{MODULE_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></div>
    <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-200">Bibliothèque des outils</h2><span className="text-xs text-slate-500">{filtered.length} résultat(s) · {loaded ? enabled.size : '…'} actif(s)</span></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(m=>{const active=enabled.has(m.id);return <div key={m.id} className="rounded-2xl border border-white/10 bg-white/[.025] p-4 transition hover:border-indigo-400/30"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-medium text-slate-200">{m.name}</p><p className="mt-1 text-xs leading-5 text-slate-500">{m.description}</p></div><button onClick={()=>{const current=modules.find(item=>item.id===m.id);void update(m.id,{enabled:!active,order:current?.order??modules.length,size:current?.size??m.defaultSize,settings:current?.settings??{}});}} className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] ${active?'bg-emerald-400/10 text-emerald-300':'bg-white/[.06] text-slate-400'}`}>{active?'Actif':'Activer'}</button></div><div className="mt-4 flex items-center justify-between"><span className="text-[10px] uppercase tracking-wider text-slate-600">{MODULE_CATEGORIES.find(c=>c.id===m.category)?.label}</span><button onClick={()=>setSelected(m.id)} className="text-xs font-medium text-indigo-300 hover:text-indigo-200">Ouvrir l’outil →</button></div></div>})}</div>
  </div>;
}
