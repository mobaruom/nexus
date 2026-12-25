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
    expect(results[0]).toMatchObject({ table: 'settings', id: 'note-1', label: 'Dossier BTS' });
  });

  it('searches nested spreadsheet cells and returns the matching sheet record', async () => {
    await db.settings.put({
      key: 'module-data:spreadsheet',
      value: { sheets: [{ id: 'sheet-1', name: 'Budget', cells: { '0,0': 'Loyer', '1,0': '=SOMME(A1:A5)' } }] },
    });
    const results = await globalSearch('somme');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ table: 'settings', id: 'sheet-1', label: 'Budget' });
  });

  it('returns no results for an empty query', async () => {
    expect(await globalSearch('   ')).toEqual([]);
  });
});
