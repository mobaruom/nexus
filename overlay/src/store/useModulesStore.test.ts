import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { useModulesStore } from './useModulesStore';

describe('module dashboard store', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    useModulesStore.setState({ modules: [], loaded: false });
  });

  afterEach(async () => {
    await db.delete();
  });

  it('loads modules and persists order, size and per-module settings', async () => {
    await db.modules.add({
      id: 'dashboard-test',
      enabled: true,
      order: 0,
      size: 'md',
      settings: {},
    });

    await useModulesStore.getState().load();
    expect(useModulesStore.getState().modules).toHaveLength(1);

    await useModulesStore.getState().update('dashboard-test', {
      order: 3,
      size: 'lg',
      settings: { compact: true, pinToTop: true },
    });

    expect(await db.modules.get('dashboard-test')).toMatchObject({
      order: 3,
      size: 'lg',
      settings: { compact: true, pinToTop: true },
    });
    expect(useModulesStore.getState().modules[0]).toMatchObject({
      order: 3,
      size: 'lg',
      settings: { compact: true, pinToTop: true },
    });
  });
});
