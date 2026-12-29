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


  it('seeds all missing modules without overwriting existing preferences', async () => {
    await db.modules.add({
      id: 'tasks',
      enabled: false,
      order: 4,
      size: 'lg',
      settings: { compact: true },
    });

    await useModulesStore.getState().load();

    expect(await db.modules.count()).toBe(100);
    expect(await db.modules.get('tasks')).toMatchObject({
      enabled: false,
      order: 4,
      size: 'lg',
      settings: { compact: true },
    });
  });

  it('loads modules and persists order, size and per-module settings', async () => {
    await db.modules.add({
      id: 'tasks',
      enabled: true,
      order: 0,
      size: 'md',
      settings: {},
    });

    await useModulesStore.getState().load();
    expect(useModulesStore.getState().modules).toHaveLength(100);

    await useModulesStore.getState().update('tasks', {
      order: 3,
      size: 'lg',
      settings: { compact: true, pinToTop: true },
    });

    expect(await db.modules.get('tasks')).toMatchObject({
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

  it('enables only the initial recommended modules on a fresh install', async () => {
    await useModulesStore.getState().load();

    const modules = await db.modules.orderBy('order').toArray();
    expect(modules).toHaveLength(100);
    expect(modules.filter((module) => module.enabled)).toHaveLength(12);
    expect(modules.slice(0, 12).every((module) => module.enabled)).toBe(true);
    expect(modules.slice(12).every((module) => !module.enabled)).toBe(true);
    expect(modules.map((module) => module.order)).toEqual(
      Array.from({ length: 100 }, (_, index) => index),
    );
  });

  it('does not create a module when updating an unknown id', async () => {
    await useModulesStore.getState().load();
    const before = await db.modules.count();

    await useModulesStore.getState().update('unknown-module-id', {
      enabled: true,
      order: 999,
    });

    expect(await db.modules.count()).toBe(before);
    expect(await db.modules.get('unknown-module-id')).toBeUndefined();
    expect(useModulesStore.getState().modules).toHaveLength(100);
  });
