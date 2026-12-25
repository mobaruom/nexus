import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db, exportDatabase, importDatabase } from './db';

describe('Nexus database backup', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    await db.delete();
  });

  it('exports and restores module rows and settings', async () => {
    await db.tasks.add({ id: 'task-backup-test', title: 'Tâche à restaurer' });
    await db.settings.put({
      key: 'module-data:notes',
      value: [{ id: 'note-backup-test', title: 'Note locale' }],
    });

    const backup = await exportDatabase();
    await db.tasks.clear();
    await db.settings.clear();
    await importDatabase(backup);

    expect(await db.tasks.get('task-backup-test')).toMatchObject({
      id: 'task-backup-test',
      title: 'Tâche à restaurer',
    });
    expect(await db.settings.get('module-data:notes')).toEqual({
      key: 'module-data:notes',
      value: [{ id: 'note-backup-test', title: 'Note locale' }],
    });
  });

  it('rejects a backup without a data object', async () => {
    await expect(importDatabase('{"version":1}')).rejects.toThrow('Fichier de sauvegarde invalide.');
  });
});
