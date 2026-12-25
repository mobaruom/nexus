import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/db';

type FieldType = 'text' | 'number' | 'date' | 'select' | 'checkbox';
type Field = { id: string; name: string; type: FieldType; options: string[] };
type Row = Record<string, string> & { __id: string };
type SavedDatabase = { fields?: Field[]; columns?: string[]; rows?: Row[] };

const key = 'module-data:database';
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const cls = 'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-400';
const fieldLabels: Record<FieldType, string> = { text: 'Texte', number: 'Nombre', date: 'Date', select: 'Liste', checkbox: 'Case à cocher' };
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');

export default function DatabaseTool() {
  const [fields, setFields] = useState<Field[]>([]);
  const [fieldName, setFieldName] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [fieldOptions, setFieldOptions] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [sortField, setSortField] = useState('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [edit, setEdit] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      const saved = row?.value as SavedDatabase | undefined;
      const loadedFields: Field[] = Array.isArray(saved?.fields)
        ? saved.fields
        : Array.isArray(saved?.columns)
          ? saved.columns.map(name => ({ id: name, name, type: 'text', options: [] }))
          : [];
      setFields(loadedFields);
      setRows(Array.isArray(saved?.rows) ? saved.rows : []);
      setSortField(loadedFields[0]?.id ?? '');
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const persist = async (nextFields: Field[], nextRows: Row[]) => {
    setFields(nextFields);
    setRows(nextRows);
    await db.settings.put({
      key,
      value: { fields: nextFields, columns: nextFields.map(field => field.name), rows: nextRows },
    });
  };

  const addField = async () => {
    const name = fieldName.trim();
    const options = fieldOptions.split(/[,;\n]/).map(option => option.trim()).filter(Boolean);
    if (!name) return;
    if (fields.some(field => normalize(field.name) === normalize(name))) {
      setError('Ce champ existe déjà.');
      return;
    }
    if (fieldType === 'select' && options.length === 0) {
      setError('Ajoutez au moins une option pour ce champ.');
      return;
    }
    const field: Field = { id: name, name, type: fieldType, options: fieldType === 'select' ? options : [] };
    await persist([...fields, field], rows);
    setSortField(current => current || field.id);
    setFieldName('');
    setFieldOptions('');
    setError('');
  };

  const removeField = async (fieldId: string) => {
    const nextFields = fields.filter(field => field.id !== fieldId);
    const nextRows = rows.map(row => {
      const next = { ...row };
      delete next[fieldId];
      return next;
    });
    await persist(nextFields, nextRows);
    if (sortField === fieldId) setSortField(nextFields[0]?.id ?? '');
  };

  const save = async () => {
    if (!fields.length) return;
    const item = { ...values, __id: edit || uid() };
    await persist(fields, edit ? rows.map(row => row.__id === edit ? item : row) : [item, ...rows]);
    setValues({});
    setEdit(null);
  };

  const visible = useMemo(() => {
    const filtered = rows.filter(row => fields.some(field => normalize(String(row[field.id] ?? '')).includes(normalize(query))));
    if (!sortField) return filtered;
    const field = fields.find(item => item.id === sortField);
    return [...filtered].sort((a, b) => {
      const left = a[sortField] ?? '';
      const right = b[sortField] ?? '';
      const comparison = field?.type === 'number'
        ? (Number(left) || 0) - (Number(right) || 0)
        : left.localeCompare(right, 'fr', { numeric: true, sensitivity: 'base' });
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [rows, fields, query, sortField, sortDirection]);

  const exportCsv = () => {
    const quote = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [
      fields.map(field => quote(field.name)).join(';'),
      ...rows.map(row => fields.map(field => quote(
        field.type === 'checkbox' ? (row[field.id] === 'true' ? 'Oui' : 'Non') : String(row[field.id] ?? ''),
      )).join(';')),
    ].join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'base-nexus.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement de la base…</p>;

  return (
    <div className="space-y-3">
      <section className="space-y-3 rounded-xl border border-white/10 p-3">
        <p className="text-xs font-medium text-slate-300">Schéma de la base</p>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto]">
          <input aria-label="Nom du champ" className={cls} value={fieldName} onChange={event => setFieldName(event.target.value)} placeholder="Nom du champ" />
          <select aria-label="Type du champ" className={cls} value={fieldType} onChange={event => setFieldType(event.target.value as FieldType)}>
            {Object.entries(fieldLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {fieldType === 'select'
            ? <input aria-label="Options du champ" className={cls} value={fieldOptions} onChange={event => setFieldOptions(event.target.value)} placeholder="Options séparées par des virgules" />
            : <span className="hidden sm:block" />}
          <button className="rounded-lg bg-indigo-500 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-400" onClick={() => void addField()}>Ajouter un champ</button>
        </div>
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        {fields.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {fields.map(field => (
              <span key={field.id} className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[.03] px-2.5 py-1.5 text-[11px] text-slate-300">
                {field.name} · {fieldLabels[field.type]}
                <button aria-label={'Supprimer le champ ' + field.name} className="text-slate-500 hover:text-rose-300" onClick={() => void removeField(field.id)}>×</button>
              </span>
            ))}
          </div>
        )}
      </section>

      {fields.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map(field => (
              <label key={field.id} className="flex min-w-0 flex-col gap-1 text-xs text-slate-400">
                <span>{field.name}</span>
                {field.type === 'checkbox' ? (
                  <span className="flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2">
                    <input aria-label={field.name} type="checkbox" checked={values[field.id] === 'true'} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.checked ? 'true' : 'false' }))} />
                    <span>{values[field.id] === 'true' ? 'Oui' : 'Non'}</span>
                  </span>
                ) : field.type === 'select' ? (
                  <select aria-label={field.name} className={cls} value={values[field.id] ?? ''} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}>
                    <option value="">Choisir…</option>
                    {field.options.map(option => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <input aria-label={field.name} className={cls} type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'} value={values[field.id] ?? ''} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))} placeholder={field.name} />
                )}
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            {edit && <button className="rounded-lg border border-white/10 px-3 py-1.5 text-xs" onClick={() => { setValues({}); setEdit(null); }}>Annuler</button>}
            <button className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs text-white" onClick={() => void save()}>{edit ? 'Enregistrer' : 'Ajouter une ligne'}</button>
          </div>

          <div className="flex flex-wrap gap-2">
            <input aria-label="Filtrer la base" className={cls + ' min-w-40 flex-1'} value={query} onChange={event => setQuery(event.target.value)} placeholder="Filtrer la base…" />
            <select aria-label="Trier par champ" className={cls + ' w-auto min-w-32'} value={sortField} onChange={event => setSortField(event.target.value)}>
              <option value="">Sans tri</option>
              {fields.map(field => <option key={field.id} value={field.id}>{field.name}</option>)}
            </select>
            <button aria-label={sortDirection === 'asc' ? 'Inverser le tri' : 'Inverser le tri'} className="rounded-lg border border-white/10 px-3 py-2 text-xs" onClick={() => setSortDirection(direction => direction === 'asc' ? 'desc' : 'asc')}>{sortDirection === 'asc' ? '↑ Croissant' : '↓ Décroissant'}</button>
            <button className="rounded-lg border border-white/10 px-3 py-2 text-xs" onClick={exportCsv}>CSV</button>
          </div>

          <div className="overflow-auto rounded-xl border border-white/10">
            <table className="w-full border-collapse text-xs">
              <thead><tr>{fields.map(field => <th key={field.id} className="border-b border-white/10 bg-white/[.04] p-2 text-left text-slate-400">{field.name}</th>)}<th className="p-2" /></tr></thead>
              <tbody>
                {visible.map(row => (
                  <tr key={row.__id}>
                    {fields.map(field => <td key={field.id} className="max-w-40 truncate border-t border-white/5 p-2 text-slate-300">{field.type === 'checkbox' ? (row[field.id] === 'true' ? 'Oui' : 'Non') : row[field.id]}</td>)}
                    <td className="whitespace-nowrap border-t border-white/5 p-2">
                      <button aria-label={'Modifier la ligne ' + row.__id} className="mr-2 text-indigo-300" onClick={() => { setEdit(row.__id); setValues(Object.fromEntries(fields.map(field => [field.id, row[field.id] ?? '']))); }}>Modifier</button>
                      <button aria-label={'Supprimer la ligne ' + row.__id} className="text-rose-300" onClick={() => void persist(fields, rows.filter(item => item.__id !== row.__id))}>×</button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && <tr><td colSpan={fields.length + 1} className="p-5 text-center text-slate-500">Aucune ligne trouvée.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
