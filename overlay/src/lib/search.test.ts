// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { globalSearch } from './search';

describe('Nexus global search', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { await db.delete(); });

  it('finds notes stored inside the settings table value array', async () => {
    await db.settings.put({
      key: 'module-data:notes',
      value: [
        { id: 'note-1', title: 'Dossier BTS', content: 'Préparer les documents de stage.' },
        { id: 'note-2', title: 'Courses', content: 'Pain et lait.' },
      ],
    });
    const results = await globalSearch('documents de stage');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ table: 'notes', id: 'note-1', label: 'Dossier BTS' });
  });

  it('searches nested spreadsheet cells and returns the matching sheet record', async () => {
    await db.settings.put({
      key: 'module-data:spreadsheet',
      value: { sheets: [{ id: 'sheet-1', name: 'Budget', cells: { '0,0': 'Loyer', '1,0': '=SOMME(A1:A5)' } }] },
    });
    const results = await globalSearch('somme');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ table: 'spreadsheet', id: 'sheet-1', label: 'Budget' });
  });


  it('matches accents without requiring the same keyboard layout', async () => {
    await db.settings.put({
      key: 'module-data:notes',
      value: [{ id: 'note-accent', title: 'Préparer la rentrée', content: 'Documents importants.' }],
    });
    const results = await globalSearch('preparer la rentree');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ table: 'notes', id: 'note-accent' });
  });

  it('does not index base64 image payloads', async () => {
    await db.settings.put({
      key: 'module-data:photos',
      value: { title: 'Photo', dataUrl: 'sensitive-payload-marker' },
    });
    expect(await globalSearch('sensitive-payload-marker')).toEqual([]);
  });

  it('returns no results for an empty query', async () => {
    expect(await globalSearch('   ')).toEqual([]);
  });

  it.each([
    ['case-insensitive text', 'NEXUS', [{ id: 'case-1', title: 'Nexus Project' }], 'case-1'],
    ['numeric values', '2048', [{ id: 'number-1', title: 'Capacity', value: 2048 }], 'number-1'],
    ['boolean values', 'true', [{ id: 'boolean-1', title: 'Enabled', active: true }], 'boolean-1'],
    ['nested objects', 'marseille', [{ id: 'nested-1', metadata: { location: 'Marseille' } }], 'nested-1'],
    ['nested arrays', 'urgent', [{ id: 'array-1', items: [{ label: 'Urgent task' }] }], 'array-1'],
    ['module settings', 'compact', [{ id: 'setting-1', title: 'Display', mode: 'compact' }], 'setting-1'],
    ['trimmed queries', '  facture  ', [{ id: 'trim-1', title: 'Facture client' }], 'trim-1'],
  ])('supports %s', async (_label, query, records, expectedId) => {
    const key = _label === 'module settings' ? 'module-settings:preferences' : 'module-data:search-contract';
    await db.settings.put({ key, value: records });
    const results = await globalSearch(query);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(expectedId);
    if (_label === 'module settings') expect(results[0].table).toBe('preferences');
  });

  it('does not match text found only in nested binary payload fields', async () => {
    await db.settings.put({
      key: 'module-data:photos',
      value: [{
        id: 'photo-binary',
        title: 'Photo de vacances',
        metadata: { thumbnail: 'hidden-thumbnail-marker', dataUrl: 'hidden-data-url-marker' },
      }],
    });
    expect(await globalSearch('hidden-thumbnail-marker')).toEqual([]);
    expect(await globalSearch('hidden-data-url-marker')).toEqual([]);
  });

  it('returns every matching record once when several records contain the query', async () => {
    await db.settings.put({
      key: 'module-data:notes',
      value: [
        { id: 'match-1', title: 'Projet Nexus' },
        { id: 'match-2', title: 'Réunion Nexus' },
        { id: 'miss-1', title: 'Autre sujet' },
      ],
    });
    const results = await globalSearch('nexus');
    expect(results.map(result => result.id).sort()).toEqual(['match-1', 'match-2']);
  });

});
