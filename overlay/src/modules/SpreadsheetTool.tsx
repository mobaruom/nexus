/* eslint-disable react-refresh/only-export-components -- this module intentionally exports reusable helpers. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { HyperFormula } from 'hyperformula';
import Papa from 'papaparse';
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { db } from '../lib/db';

type CellStyle = { bold?: boolean; italic?: boolean; color?: string; background?: string; align?: 'left' | 'center' | 'right'; numberFormat?: 'general' | 'integer' | 'decimal' | 'percent' | 'currency' };
type Sheet = { id: string; name: string; cells: Record<string, string>; styles?: Record<string, CellStyle> };
type Workbook = { sheets: Sheet[] };
type ChartKind = 'bar' | 'line' | 'pie';
const key = 'module-data:spreadsheet';
const ROWS = 1000;
const COLS = 52;
export const columnName = (index: number) => {
  let number = index + 1;
  let name = '';
  while (number > 0) { const remainder = (number - 1) % 26; name = String.fromCharCode(65 + remainder) + name; number = Math.floor((number - 1) / 26); }
  return name;
};
const letters = Array.from({ length: COLS }, (_, index) => columnName(index));
export const columnIndex = (name: string) => { let number = 0; for (const char of name) number = number * 26 + char.charCodeAt(0) - 64; return number - 1; };
const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const excelNames: Record<string, string> = { 'SOMME.SI': 'SUMIF', 'NB.SI': 'COUNTIF', SOMME: 'SUM', MOYENNE: 'AVERAGE', NB: 'COUNT', SI: 'IF', ET: 'AND', OU: 'OR', RECHERCHEV: 'VLOOKUP' };
const frenchNames: Record<string, string> = { SUMIF: 'SOMME.SI', COUNTIF: 'NB.SI', AVERAGE: 'MOYENNE', SUM: 'SOMME', COUNT: 'NB', IF: 'SI', AND: 'ET', OR: 'OU', VLOOKUP: 'RECHERCHEV' };
const replaceFormulaSeparators = (formula: string, from: string, to: string) => formula.replace(/("(?:[^"]|"")*")|[;,]/g, (match, quoted) => quoted ?? (match === from ? to : match));
export const toExcelFormula = (formula: string) => replaceFormulaSeparators(formula.replace(/\b(SOMME\.SI|NB\.SI|SOMME|MOYENNE|NB|SI|ET|OU|RECHERCHEV)\b(?=\s*\()/gi, match => excelNames[match.toUpperCase()] ?? match), ';', ',');
export const toFrenchFormula = (formula: string) => replaceFormulaSeparators(formula.replace(/\b(SUMIF|COUNTIF|AVERAGE|SUM|COUNT|IF|AND|OR|VLOOKUP)\b(?=\s*\()/gi, match => frenchNames[match.toUpperCase()] ?? match), ',', ';');
const emptySheet = (name: string): Sheet => ({ id: uid(), name, cells: {}, styles: {} });
const cellKey = (row: number, col: number) => row + ',' + col;
const field = 'rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-400';
const action = 'rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/[.06] disabled:opacity-40';

export default function SpreadsheetTool() {
  const [sheets, setSheets] = useState<Sheet[]>([emptySheet('Feuille 1')]);
  const sheetsRef = useRef(sheets);
  const [activeId, setActiveId] = useState('');
  const [activeCell, setActiveCell] = useState('A1');
  const [ready, setReady] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [fileError, setFileError] = useState('');
  const [filterText, setFilterText] = useState('');
  const [columnWidth, setColumnWidth] = useState(112);
  const [chartOpen, setChartOpen] = useState(false);
  const [chartKind, setChartKind] = useState<ChartKind>('bar');

  useEffect(() => {
    let alive = true;
    db.settings.get(key).then(row => {
      if (!alive) return;
      const saved = row?.value as Workbook | undefined;
      if (Array.isArray(saved?.sheets) && saved.sheets.length) {
        const loadedSheets = saved.sheets.map(sheet => ({ ...sheet, styles: sheet.styles ?? {} }));
        sheetsRef.current = loadedSheets;
        setSheets(loadedSheets);
        setActiveId(saved.sheets[0].id);
      } else {
        const first = emptySheet('Feuille 1');
        sheetsRef.current = [first];
        setSheets([first]);
        setActiveId(first.id);
      }
      setReady(true);
    }).catch(() => setReady(true));
    return () => { alive = false; };
  }, []);

  const active = sheets.find(sheet => sheet.id === activeId) ?? sheets[0];
  const sheetsData = useMemo(() => Object.fromEntries(sheets.map(sheet => [
    sheet.name,
    Array.from({ length: ROWS }, (_, row) => Array.from({ length: COLS }, (_, col) => {
      const value = sheet.cells[cellKey(row, col)] ?? '';
      return value.startsWith('=') ? '=' + toExcelFormula(value.slice(1)) : value;
    })),
  ])), [sheets]);
  const engine = useMemo(() => HyperFormula.buildFromSheets(sheetsData, { licenseKey: 'gpl-v3', maxRows: ROWS, maxColumns: COLS }), [sheetsData]);
  useEffect(() => () => engine.destroy(), [engine]);

  const match = activeCell.match(/^([A-Z]+)(\d+)$/);
  const activeRow = match ? Number(match[2]) - 1 : 0;
  const activeCol = match ? columnIndex(match[1]) : 0;
  const activeSheetId = active ? engine.getSheetId(active.name) ?? 0 : 0;
  const raw = active?.cells[cellKey(activeRow, activeCol)] ?? '';
  const computed = active ? engine.getCellValue({ sheet: activeSheetId, row: activeRow, col: activeCol }) : '';
  const currentStyle = active?.styles?.[cellKey(activeRow, activeCol)] ?? {};

  const persist = async (next: Sheet[]) => {
    sheetsRef.current = next;
    setSheets(next);
    await db.settings.put({ key, value: { sheets: next } });
  };
  const updateCell = (row: number, col: number, value: string) => {
    if (!active) return;
    const currentSheets = sheetsRef.current;
    void persist(currentSheets.map(sheet => sheet.id === active.id ? { ...sheet, cells: { ...sheet.cells, [cellKey(row, col)]: value } } : sheet));
  };
  const updateStyle = (patch: Partial<CellStyle>) => {
    if (!active) return;
    const previous = active.styles?.[cellKey(activeRow, activeCol)] ?? {};
    void persist(sheets.map(sheet => sheet.id === active.id ? { ...sheet, styles: { ...(sheet.styles ?? {}), [cellKey(activeRow, activeCol)]: { ...previous, ...patch } } } : sheet));
  };
  const addSheet = () => {
    let number = sheets.length + 1;
    while (sheets.some(sheet => sheet.name === 'Feuille ' + number)) number += 1;
    const sheet = emptySheet('Feuille ' + number);
    void persist([...sheets, sheet]);
    setActiveId(sheet.id);
    setActiveCell('A1');
    setScrollTop(0);
  };
  const renameSheet = async () => {
    if (!renameId || !renameValue.trim()) return;
    const name = renameValue.trim();
    if (sheets.some(sheet => sheet.name === name && sheet.id !== renameId)) return;
    await persist(sheets.map(sheet => sheet.id === renameId ? { ...sheet, name } : sheet));
    setRenameId(null);
  };
  const deleteSheet = async (id: string) => {
    if (sheets.length <= 1) return;
    const next = sheets.filter(sheet => sheet.id !== id);
    await persist(next);
    if (activeId === id) setActiveId(next[0].id);
  };
  const exportCsv = () => {
    if (!active) return;
    const used = active.cells;
    const maxRow = Math.max(0, ...Object.keys(used).map(value => Number(value.split(',')[0])));
    const matrix = Array.from({ length: maxRow + 1 }, (_, row) => Array.from({ length: COLS }, (_, col) => used[cellKey(row, col)] ?? ''));
    const csv = Papa.unparse(matrix, { delimiter: ';' });
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = active.name + '.csv'; anchor.click(); URL.revokeObjectURL(url);
  };
  const importCsv = (file?: File) => {
    if (!file) return;
    setFileError('');
    Papa.parse<string[]>(file, {
      skipEmptyLines: true,
      complete: result => {
        if (result.errors.length) { setFileError(result.errors[0].message); return; }
        const imported = emptySheet(file.name.replace(/\.csv$/i, '').slice(0, 31) || 'Import CSV');
        result.data.slice(0, ROWS).forEach((row, rowIndex) => row.slice(0, COLS).forEach((value, colIndex) => {
          if (value !== '') imported.cells[cellKey(rowIndex, colIndex)] = String(value);
        }));
        const next = [...sheets, imported];
        void persist(next);
        setActiveId(imported.id);
        setActiveCell('A1');
      },
      error: error => setFileError(error.message),
    });
  };
  const exportXlsx = async () => {
    if (!sheets.length) return;
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    for (const sheet of sheets) {
      const worksheet = workbook.addWorksheet(sheet.name.slice(0, 31));
      const maxRow = Math.max(0, ...Object.keys(sheet.cells).map(value => Number(value.split(',')[0])));
      for (let row = 0; row <= maxRow; row += 1) {
        worksheet.addRow(Array.from({ length: COLS }, (_, col) => {
          const value = sheet.cells[cellKey(row, col)] ?? '';
          return value.startsWith('=') ? { formula: toExcelFormula(value.slice(1)) } : value;
        }));
      }
      for (const [position, style] of Object.entries(sheet.styles ?? {})) {
        const [row, col] = position.split(',').map(Number);
        const cell = worksheet.getCell(row + 1, col + 1);
        if (style.bold || style.italic) cell.font = { bold: style.bold, italic: style.italic };
        if (style.color) cell.font = { ...(cell.font ?? {}), color: { argb: 'FF' + style.color.replace('#', '') } };
        if (style.background) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + style.background.replace('#', '') } };
        if (style.align) cell.alignment = { horizontal: style.align };
      }
    }
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'nexus-classeur.xlsx'; anchor.click(); URL.revokeObjectURL(url);
  };
  const importXlsx = async (file?: File) => {
    if (!file) return;
    try {
      setFileError('');
      const { default: ExcelJS } = await import('exceljs');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const imported: Sheet[] = [];
      for (const worksheet of workbook.worksheets) {
        const cells: Record<string, string> = {};
        const styles: Record<string, CellStyle> = {};
        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber > ROWS) return;
          row.eachCell((cell, colNumber) => {
            if (colNumber <= COLS) {
              const value = cell.value && typeof cell.value === 'object' && 'formula' in cell.value
                ? '=' + toFrenchFormula(String((cell.value as { formula: string }).formula))
                : cell.text || String(cell.value ?? '');
              if (value) cells[cellKey(rowNumber - 1, colNumber - 1)] = value;
              const style: CellStyle = {};
              if (cell.font?.bold) style.bold = true;
              if (cell.font?.italic) style.italic = true;
              if (cell.font?.color && 'argb' in cell.font.color && typeof cell.font.color.argb === 'string') style.color = '#' + cell.font.color.argb.slice(-6);
              if (cell.fill && 'fgColor' in cell.fill && cell.fill.fgColor && 'argb' in cell.fill.fgColor && typeof cell.fill.fgColor.argb === 'string') style.background = '#' + cell.fill.fgColor.argb.slice(-6);
              if (cell.alignment?.horizontal === 'left' || cell.alignment?.horizontal === 'center' || cell.alignment?.horizontal === 'right') style.align = cell.alignment.horizontal;
              if (Object.keys(style).length) styles[cellKey(rowNumber - 1, colNumber - 1)] = style;
            }
          });
        });
        imported.push({ id: uid(), name: worksheet.name.slice(0, 31) || 'Feuille', cells, styles });
      }
      if (!imported.length) throw new Error('Aucune feuille trouvée dans le fichier.');
      await persist(imported);
      setActiveId(imported[0].id);
      setActiveCell('A1');
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'Import XLSX impossible.');
    }
  };
  const moveSelection = (row: number, col: number) => {
    const nextRow = Math.max(0, Math.min(ROWS - 1, row));
    const nextCol = Math.max(0, Math.min(COLS - 1, col));
    setActiveCell(columnName(nextCol) + (nextRow + 1));
  };
  const pasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const matrix = text.split(/\r?\n/).filter((line, index, list) => line.length || index < list.length - 1).map(line => line.split('\t'));
      if (!active) return;
      const cells = { ...active.cells };
      matrix.forEach((row, rowOffset) => row.forEach((value, colOffset) => {
        const targetRow = activeRow + rowOffset;
        const targetCol = activeCol + colOffset;
        if (targetRow < ROWS && targetCol < COLS) cells[cellKey(targetRow, targetCol)] = value;
      }));
      void persist(sheets.map(sheet => sheet.id === active.id ? { ...sheet, cells } : sheet));
    } catch {
      setFileError('Autorisez l’accès au presse-papiers pour coller une plage.');
    }
  };
  const sortByActiveColumn = () => {
    if (!active) return;
    const entries = Array.from({ length: ROWS }, (_, row) => ({
      row,
      value: active.cells[cellKey(row, activeCol)] ?? '',
      cells: Array.from({ length: COLS }, (_, col) => active.cells[cellKey(row, col)] ?? ''),
    })).filter(entry => entry.cells.some(Boolean));
    entries.sort((a, b) => a.value.localeCompare(b.value, 'fr', { numeric: true, sensitivity: 'base' }));
    const cells: Record<string, string> = {};
    entries.forEach((entry, row) => entry.cells.forEach((value, col) => { if (value) cells[cellKey(row, col)] = value; }));
    void persist(sheets.map(sheet => sheet.id === active.id ? { ...sheet, cells } : sheet));
  };
  const changeRow = (deleteRow: boolean) => {
    if (!active) return;
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    for (const [position, value] of Object.entries(active.cells)) {
      const [row, col] = position.split(',').map(Number);
      if (deleteRow && row === activeRow) continue;
      const nextRow = deleteRow && row > activeRow ? row - 1 : !deleteRow && row >= activeRow ? row + 1 : row;
      if (nextRow < ROWS) cells[cellKey(nextRow, col)] = value;
    }
    for (const [position, value] of Object.entries(active.styles ?? {})) {
      const [row, col] = position.split(',').map(Number);
      if (deleteRow && row === activeRow) continue;
      const nextRow = deleteRow && row > activeRow ? row - 1 : !deleteRow && row >= activeRow ? row + 1 : row;
      if (nextRow < ROWS) styles[cellKey(nextRow, col)] = value;
    }
    void persist(sheets.map(sheet => sheet.id === active.id ? { ...sheet, cells, styles } : sheet));
  };
  const changeColumn = (deleteColumn: boolean) => {
    if (!active) return;
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    for (const [position, value] of Object.entries(active.cells)) {
      const [row, col] = position.split(',').map(Number);
      if (deleteColumn && col === activeCol) continue;
      const nextCol = deleteColumn && col > activeCol ? col - 1 : !deleteColumn && col >= activeCol ? col + 1 : col;
      if (nextCol < COLS) cells[cellKey(row, nextCol)] = value;
    }
    for (const [position, value] of Object.entries(active.styles ?? {})) {
      const [row, col] = position.split(',').map(Number);
      if (deleteColumn && col === activeCol) continue;
      const nextCol = deleteColumn && col > activeCol ? col - 1 : !deleteColumn && col >= activeCol ? col + 1 : col;
      if (nextCol < COLS) styles[cellKey(row, nextCol)] = value;
    }
    void persist(sheets.map(sheet => sheet.id === active.id ? { ...sheet, cells, styles } : sheet));
  };

  const startRow = Math.max(0, Math.floor(scrollTop / 34) - 2);
  const endRow = Math.min(ROWS, startRow + 40);
  const rowIndexes = filterText
    ? Array.from({ length: ROWS }, (_, row) => row).filter(row => String(active?.cells[cellKey(row, activeCol)] ?? '').toLocaleLowerCase('fr').includes(filterText.toLocaleLowerCase('fr')))
    : Array.from({ length: endRow - startRow }, (_, offset) => startRow + offset);
  const chartData = active ? Array.from({ length: ROWS }, (_, row) => ({
    name: active.cells[cellKey(row, 0)] || 'Ligne ' + (row + 1),
    value: Number(engine.getCellValue({ sheet: activeSheetId, row, col: 1 })) || 0,
  })).filter((item, index) => item.value !== 0 || Boolean(active.cells[cellKey(index, 0)])).slice(0, 30) : [];
  const formatValue = (value: unknown, style: CellStyle) => {
    if (typeof value !== 'number') return value === null ? '' : String(value);
    if (style.numberFormat === 'integer') return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value);
    if (style.numberFormat === 'decimal') return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
    if (style.numberFormat === 'percent') return new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 }).format(value);
    if (style.numberFormat === 'currency') return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value);
    return String(value);
  };

  if (!ready || !active) return <p className="text-sm text-slate-500">Chargement du tableur…</p>;
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-semibold">{activeCell}</span>
      <input aria-label="Barre de formule" className={'min-w-0 flex-1 ' + field} value={raw} onChange={event => updateCell(activeRow, activeCol, event.target.value)} placeholder="Saisir une valeur ou une formule…"/>
      <span className="text-xs text-emerald-300">{formatValue(computed, currentStyle)}</span>
      <button className={action} onClick={exportCsv}>CSV</button>
      <label className={action + ' cursor-pointer'}>Importer CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={event => importCsv(event.target.files?.[0])}/></label>
      <button className={action} onClick={() => void exportXlsx()}>XLSX</button>
      <label className={action + ' cursor-pointer'}>Importer XLSX<input type="file" accept=".xlsx" className="hidden" onChange={event => void importXlsx(event.target.files?.[0])}/></label>
    </div>
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[.025] p-2">
      <button className={action} onClick={() => updateStyle({ bold: !currentStyle.bold })}>Gras</button>
      <button className={action} onClick={() => updateStyle({ italic: !currentStyle.italic })}>Italique</button>
      <label className="flex items-center gap-1 text-[10px] text-slate-400">Texte <input aria-label="Couleur du texte" type="color" value={currentStyle.color ?? '#e2e8f0'} onChange={event => updateStyle({ color: event.target.value })}/></label>
      <label className="flex items-center gap-1 text-[10px] text-slate-400">Fond <input aria-label="Couleur de fond" type="color" value={currentStyle.background ?? '#0f172a'} onChange={event => updateStyle({ background: event.target.value })}/></label>
      <select aria-label="Alignement" className={field} value={currentStyle.align ?? 'left'} onChange={event => updateStyle({ align: event.target.value as CellStyle['align'] })}><option value="left">Gauche</option><option value="center">Centré</option><option value="right">Droite</option></select>
      <select aria-label="Format numérique" className={field} value={currentStyle.numberFormat ?? 'general'} onChange={event => updateStyle({ numberFormat: event.target.value as CellStyle['numberFormat'] })}><option value="general">Standard</option><option value="integer">Entier</option><option value="decimal">Décimal</option><option value="percent">Pourcentage</option><option value="currency">Euro</option></select>
      <button className={action} onClick={sortByActiveColumn}>Trier la colonne</button>
      <input className={'w-32 ' + field} value={filterText} onChange={event => setFilterText(event.target.value)} placeholder="Filtrer colonne…"/>
      <label className="flex items-center gap-2 text-[10px] text-slate-400">Largeur <input type="range" min="80" max="240" step="8" value={columnWidth} onChange={event => setColumnWidth(Number(event.target.value))}/></label>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <button className={action} onClick={() => changeRow(false)}>+ Ligne</button>
      <button className={action} onClick={() => changeRow(true)}>− Ligne active</button>
      <button className={action} onClick={() => changeColumn(false)}>+ Colonne</button>
      <button className={action} onClick={() => changeColumn(true)}>− Colonne active</button>
      <button className={action} onClick={() => void pasteClipboard()}>Coller plage</button>
      <button className={action} onClick={() => setChartOpen(value => !value)}>Graphique</button>
      {chartOpen && <select className={field} value={chartKind} onChange={event => setChartKind(event.target.value as ChartKind)}><option value="bar">Barres</option><option value="line">Ligne</option><option value="pie">Camembert</option></select>}
    </div>
    {chartOpen && <div className="h-64 rounded-xl border border-white/10 bg-white/[.02] p-3">
      <ResponsiveContainer width="100%" height="100%">
        {chartKind === 'bar' ? <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" fill="#818cf8"/></BarChart>
          : chartKind === 'line' ? <LineChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="name"/><YAxis/><Tooltip/><Line type="monotone" dataKey="value" stroke="#818cf8"/></LineChart>
          : <PieChart><Pie data={chartData} dataKey="value" nameKey="name" outerRadius={90} label>{chartData.map((item, index) => <Cell key={item.name + index} fill={['#818cf8','#34d399','#f59e0b','#f472b6','#38bdf8'][index % 5]}/>)}</Pie><Tooltip/></PieChart>}
      </ResponsiveContainer>
    </div>}
    <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-2">
      {sheets.map(sheet => renameId === sheet.id
        ? <input key={sheet.id} autoFocus className={'w-28 ' + field} value={renameValue} onChange={event => setRenameValue(event.target.value)} onBlur={() => void renameSheet()} onKeyDown={event => { if (event.key === 'Enter') void renameSheet(); if (event.key === 'Escape') setRenameId(null); }}/>
        : <button key={sheet.id} className={'rounded-lg px-3 py-1.5 text-xs ' + (sheet.id === active.id ? 'bg-indigo-500 text-white' : 'border border-white/10 text-slate-400')} onClick={() => { setActiveId(sheet.id); setActiveCell('A1'); setScrollTop(0); }} onDoubleClick={() => { setRenameId(sheet.id); setRenameValue(sheet.name); }}>{sheet.name}</button>)}
      <button className={action} onClick={addSheet}>+ Feuille</button>
      <button className="ml-auto text-xs text-rose-300 disabled:opacity-40" disabled={sheets.length <= 1} onClick={() => void deleteSheet(active.id)}>Supprimer feuille</button>
    </div>
    <div className="overflow-auto rounded-xl border border-white/10" style={{ height: 500 }} onScroll={event => setScrollTop(event.currentTarget.scrollTop)}>
      <table className="w-full border-collapse text-xs"><thead className="sticky top-0 z-20"><tr><th className="sticky left-0 z-30 bg-slate-900 p-2 text-slate-500">#</th>{letters.map(letter => <th key={letter} style={{ minWidth: columnWidth, width: columnWidth }} className="border-b border-l border-white/10 bg-slate-900 p-2 font-semibold text-slate-400">{letter}</th>)}</tr></thead>
        <tbody>
          {!filterText && startRow > 0 && <tr><td colSpan={COLS + 1} style={{ height: startRow * 34, padding: 0, border: 0 }}/></tr>}
          {rowIndexes.map(row => <tr key={row}><th className="sticky left-0 z-10 border-t border-white/10 bg-slate-900 p-2 text-slate-500">{row + 1}</th>{letters.map((letter, col) => {
            const position = cellKey(row, col);
            const selected = activeCell === letter + (row + 1);
            const value = selected ? (active.cells[position] ?? '') : formatValue(engine.getCellValue({ sheet: activeSheetId, row, col }), active.styles?.[position] ?? {});
            const style = active.styles?.[position] ?? {};
            return <td key={letter} className={'border-l border-t border-white/10 p-0 ' + (selected ? 'ring-1 ring-inset ring-indigo-400' : '')} style={{ position: col === 0 ? 'sticky' : undefined, left: col === 0 ? 44 : undefined, zIndex: col === 0 ? 5 : undefined, background: style.background ?? (selected ? 'rgba(129,140,248,.12)' : '#0b1220') }}>
              <input aria-label={'Cellule ' + letter + (row + 1)} className="w-full bg-transparent px-2 py-2 text-xs outline-none focus:bg-indigo-400/10" style={{ minWidth: columnWidth, width: columnWidth, color: style.color ?? '#e2e8f0', fontWeight: style.bold ? 700 : 400, fontStyle: style.italic ? 'italic' : 'normal', textAlign: style.align ?? 'left' }} value={value} onFocus={() => setActiveCell(letter + (row + 1))} onChange={event => updateCell(row, col, event.target.value)} onKeyDown={event => {
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v') { event.preventDefault(); void pasteClipboard(); return; }
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c') { event.preventDefault(); void navigator.clipboard?.writeText(raw); return; }
                if (event.key === 'ArrowDown') { event.preventDefault(); moveSelection(row + 1, col); }
                if (event.key === 'ArrowUp') { event.preventDefault(); moveSelection(row - 1, col); }
                if (event.key === 'ArrowRight' && event.currentTarget.selectionStart === value.length) { event.preventDefault(); moveSelection(row, col + 1); }
                if (event.key === 'ArrowLeft' && event.currentTarget.selectionStart === 0) { event.preventDefault(); moveSelection(row, col - 1); }
                if (event.key === 'Enter') { event.preventDefault(); moveSelection(row + 1, col); }
                if (event.key === 'Tab') { event.preventDefault(); moveSelection(row, col + 1); }
              }}/></td>;
          })}</tr>)}
          {!filterText && endRow < ROWS && <tr><td colSpan={COLS + 1} style={{ height: (ROWS - endRow) * 34, padding: 0, border: 0 }}/></tr>}
        </tbody>
      </table>
    </div>
    {fileError && <p className="text-xs text-rose-300">{fileError}</p>}
    <p className="text-[11px] text-slate-500">52 colonnes (A–AZ) × 1 000 lignes par feuille · CSV/XLSX · Formules françaises et références inter-feuilles.</p>
  </div>;
}
