/* eslint-disable react-refresh/only-export-components -- this file intentionally exports the shared UI primitive library. */
import { useId, useMemo, useState, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

const control = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 disabled:cursor-not-allowed disabled:opacity-50';
const action = 'inline-flex items-center justify-center rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/[.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400';

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={control + ' min-h-20 resize-y ' + (props.className ?? '')} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={control + ' ' + (props.className ?? '')} />;
}

export function Checkbox({ label, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode }) {
  return <label className={'inline-flex items-center gap-2 text-sm text-slate-300 ' + className}>
    <input {...props} type="checkbox" className="size-4 accent-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" />
    {label}
  </label>;
}

export function Switch({ checked, onCheckedChange, label, disabled, className = '' }: { checked: boolean; onCheckedChange: (checked: boolean) => void; label?: ReactNode; disabled?: boolean; className?: string }) {
  return <label className={'inline-flex items-center gap-3 text-sm text-slate-300 ' + className}>
    {label}
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onCheckedChange(!checked)} className={'relative h-6 w-11 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-50 ' + (checked ? 'bg-indigo-500' : 'bg-slate-700')}>
      <span className={'absolute top-1 size-4 rounded-full bg-white transition-transform ' + (checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  </label>;
}

export function Tabs({ tabs, value, defaultValue, onChange, className = '' }: { tabs: { value: string; label: ReactNode; content: ReactNode }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; className?: string }) {
  const [internal, setInternal] = useState(defaultValue ?? tabs[0]?.value ?? '');
  const active = value ?? internal;
  const selected = tabs.find(tab => tab.value === active) ?? tabs[0];
  const choose = (next: string) => { if (value === undefined) setInternal(next); onChange?.(next); };
  return <div className={className}>
    <div role="tablist" aria-label="Onglets" className="flex flex-wrap gap-1 border-b border-white/10">
      {tabs.map(tab => <button key={tab.value} type="button" role="tab" aria-selected={active === tab.value} onClick={() => choose(tab.value)} className={'rounded-t-lg px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ' + (active === tab.value ? 'border-b-2 border-indigo-400 text-white' : 'text-slate-400 hover:text-white')}>{tab.label}</button>)}
    </div>
    {selected && <div role="tabpanel" className="pt-3">{selected.content}</div>}
  </div>;
}

export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  const id = useId();
  return <span className="relative inline-flex" title={content} aria-describedby={id}>
    {children}<span id={id} role="tooltip" className="sr-only">{content}</span>
  </span>;
}

export function Badge({ children, variant = 'default', className = '' }: { children: ReactNode; variant?: 'default' | 'success' | 'warning' | 'danger'; className?: string }) {
  const variants = { default: 'bg-white/10 text-slate-300', success: 'bg-emerald-400/10 text-emerald-300', warning: 'bg-amber-400/10 text-amber-300', danger: 'bg-rose-400/10 text-rose-300' };
  return <span className={'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ' + variants[variant] + ' ' + className}>{children}</span>;
}

export function Avatar({ src, alt = '', fallback = 'N', size = 'md' }: { src?: string; alt?: string; fallback?: string; size?: 'sm' | 'md' | 'lg' }) {
  const [failed, setFailed] = useState(false);
  const sizes = { sm: 'size-7 text-xs', md: 'size-9 text-sm', lg: 'size-12 text-base' };
  return <span className={'inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-indigo-400/15 font-semibold text-indigo-200 ' + sizes[size]}>
    {src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} className="size-full object-cover" /> : <span aria-label={alt || 'Avatar'}>{fallback.slice(0, 2).toUpperCase()}</span>}
  </span>;
}

export function Separator({ orientation = 'horizontal', className = '' }: { orientation?: 'horizontal' | 'vertical'; className?: string }) {
  return <div role="separator" aria-orientation={orientation} className={(orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px self-stretch') + ' bg-white/10 ' + className} />;
}

export function Progress({ value, label }: { value: number; label?: string }) {
  const normalized = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return <div className="space-y-1">
    {label && <div className="flex justify-between text-xs text-slate-400"><span>{label}</span><span>{Math.round(normalized)}%</span></div>}
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={normalized} className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-indigo-400 transition-[width]" style={{ width: normalized + '%' }} /></div>
  </div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={'animate-pulse rounded-lg bg-white/10 ' + className} />;
}

export function EmptyState({ title, description, action: actionNode }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="grid min-h-32 place-items-center rounded-2xl border border-dashed border-white/10 p-6 text-center">
    <div><p className="text-sm font-medium text-slate-200">{title}</p>{description && <p className="mt-1 text-xs text-slate-500">{description}</p>}{actionNode && <div className="mt-3">{actionNode}</div>}</div>
  </div>;
}

export function ScrollArea({ children, className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={'min-h-0 overflow-auto overscroll-contain ' + className}>{children}</div>;
}

export function Popover({ trigger, children, align = 'start' }: { trigger: ReactNode; children: ReactNode; align?: 'start' | 'end' }) {
  const [open, setOpen] = useState(false);
  return <div className="relative inline-block">
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="inline-flex">{trigger}</button>
    {open && <div className={'absolute z-40 mt-2 min-w-48 rounded-xl border border-white/10 bg-slate-900 p-3 shadow-2xl ' + (align === 'end' ? 'right-0' : 'left-0')}>
      <button type="button" aria-label="Fermer" onClick={() => setOpen(false)} className="absolute right-2 top-2 text-xs text-slate-500">✕</button>{children}
    </div>}
  </div>;
}

export function DropdownMenu({ trigger, items }: { trigger: ReactNode; items: { label: string; onSelect: () => void; disabled?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  return <div className="relative inline-block">
    <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(value => !value)}>{trigger}</button>
    {open && <div role="menu" className="absolute right-0 z-40 mt-2 min-w-44 rounded-xl border border-white/10 bg-slate-900 p-1 shadow-2xl">
      {items.map(item => <button key={item.label} type="button" role="menuitem" disabled={item.disabled} onClick={() => { setOpen(false); item.onSelect(); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-300 hover:bg-white/[.06] disabled:opacity-40">{item.label}</button>)}
    </div>}
  </div>;
}

export function Command({ items, placeholder = 'Rechercher une commande…', onSelect }: { items: { label: string; description?: string; value: string }[]; placeholder?: string; onSelect: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => items.filter(item => (item.label + ' ' + (item.description ?? '')).toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))), [items, query]);
  return <div className="w-full space-y-2 rounded-xl border border-white/10 bg-slate-950 p-2">
    <input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder={placeholder} aria-label={placeholder} className={control} />
    <div role="listbox" className="max-h-64 overflow-auto">
      {visible.map(item => <button key={item.value} type="button" role="option" aria-selected="false" onClick={() => onSelect(item.value)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/[.06]"><span className="block text-sm text-slate-200">{item.label}</span>{item.description && <span className="block text-xs text-slate-500">{item.description}</span>}</button>)}
      {visible.length === 0 && <p className="p-3 text-center text-xs text-slate-500">Aucun résultat.</p>}
    </div>
  </div>;
}

export function Sheet({ open, onOpenChange, title, children, side = 'right' }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; children: ReactNode; side?: 'left' | 'right' | 'bottom' }) {
  if (!open) return null;
  const placement = side === 'bottom' ? 'inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl' : side === 'left' ? 'inset-y-0 left-0 h-full w-full max-w-md rounded-r-2xl' : 'inset-y-0 right-0 h-full w-full max-w-md rounded-l-2xl';
  return <div className="fixed inset-0 z-[70] bg-black/60" onMouseDown={event => { if (event.target === event.currentTarget) onOpenChange(false); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className={'absolute border border-white/10 bg-slate-950 p-5 shadow-2xl ' + placement}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-base font-semibold text-white">{title}</h2><button type="button" aria-label="Fermer" onClick={() => onOpenChange(false)} className={action}>Fermer</button></div>
      {children}
    </section>
  </div>;
}
