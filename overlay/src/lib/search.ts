import { db } from './db';

type SearchRecord = Record<string, unknown>;
export interface GlobalSearchResult {
  table: string;
  id: string;
  label: string;
  record: SearchRecord;
}

const ignoredBinaryKeys = new Set(['data', 'dataurl', 'blob', 'base64', 'bytes', 'arraybuffer', 'filedata', 'image', 'audio', 'thumbnail', 'preview']);

function normalizeSearchText(value: string) {
  return value.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLocaleLowerCase('fr');
}

function resolveModule(tableName: string, record: SearchRecord) {
  const key = record.moduleKey;
  if (tableName === 'settings' && typeof key === 'string') {
    if (key.startsWith('module-data:')) return key.slice('module-data:'.length);
    if (key.startsWith('module-settings:')) return key.slice('module-settings:'.length);
  }
  return tableName;
}

function flattenSearchable(value: unknown, key = ''): string {
  if (ignoredBinaryKeys.has(key.toLocaleLowerCase('fr'))) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(item => flattenSearchable(item)).filter(Boolean).join(' ');
  if (value && typeof value === 'object') {
    if (value instanceof Blob || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return '';
    return Object.entries(value as SearchRecord).map(([childKey, child]) => flattenSearchable(child, childKey)).filter(Boolean).join(' ');
  }
  return '';
}

function findNestedString(value: unknown, preferredKeys: string[]): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNestedString(item, preferredKeys);
      if (found) return found;
    }
    return undefined;
  }
  if (!value || typeof value !== 'object') return undefined;
  const object = value as SearchRecord;
  for (const key of preferredKeys) {
    const candidate = object[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  for (const [key, child] of Object.entries(object)) {
    if (ignoredBinaryKeys.has(key.toLocaleLowerCase('fr'))) continue;
    const found = findNestedString(child, preferredKeys);
    if (found) return found;
  }
  return undefined;
}

function expandSettingRow(row: SearchRecord): SearchRecord[] {
  const value = row.value;
  if (Array.isArray(value)) {
    return value.filter(item => item && typeof item === 'object' && !Array.isArray(item))
      .map(item => ({ ...(item as SearchRecord), moduleKey: row.key }));
  }
  if (value && typeof value === 'object' && !(value instanceof Blob) && !(value instanceof ArrayBuffer)) {
    return [{ ...(value as SearchRecord), moduleKey: row.key }];
  }
  return [row];
}

export async function globalSearch(query: string): Promise<GlobalSearchResult[]> {
  const needle = normalizeSearchText(query.trim());
  if (!needle) return [];
  const results: GlobalSearchResult[] = [];
  for (const table of db.tables) {
    const rows = await table.toArray();
    for (const raw of rows) {
      const row = raw as SearchRecord;
      const candidates = table.name === 'settings' ? expandSettingRow(row) : [row];
      for (const record of candidates) {
        const searchable = normalizeSearchText(flattenSearchable(record));
        if (!searchable.includes(needle)) continue;
        const id = String(record.id ?? findNestedString(record, ['id']) ?? record.key ?? record.moduleKey ?? row.key ?? '');
        const label = findNestedString(record, ['title', 'name', 'word', 'label', 'task', 'idea', 'book']) ?? id ?? table.name;
        results.push({ table: resolveModule(table.name, record), id, label: label || table.name, record });
      }
    }
  }
  return results;
}
