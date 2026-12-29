// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { createElement } from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { MODULE_REGISTRY } from './registry';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus — 100 registered tools expose usable controls', () => {
  it('audits the complete catalog: exactly 100 distinct registered tools', () => {
    const ids = MODULE_REGISTRY.map(module => module.id);
    expect(ids).toHaveLength(100);
    expect(new Set(ids).size).toBe(100);
    expect(ids.every(Boolean)).toBe(true);
  });

  it.each(MODULE_REGISTRY)('$id exposes an interactive tool surface', async module => {
    if (['csv-export', 'filters', 'pivots'].includes(module.id)) {
      await db.settings.put({
        key: 'module-data:csv-import',
        value: {
          headers: ['Catégorie', 'Montant'],
          rows: [{ 'Catégorie': 'A', 'Montant': '12' }, { 'Catégorie': 'B', 'Montant': '8' }],
        },
      });
    }
    const { container, unmount } = render(createElement(module.component, { moduleId: module.id }));
    await waitFor(() => {
      expect(container.querySelector('[data-module-id="' + module.id + '"]')).not.toBeNull();
      expect(container.querySelector('[data-module-loading="' + module.id + '"]')).toBeNull();
      const controls = container.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"]',
      );
      expect(controls.length, module.id + ' must finish loading and expose at least one usable control').toBeGreaterThan(0);
    }, { timeout: 12000 });
    unmount();
  }, 15000);
});
