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
  it.each(MODULE_REGISTRY)('$id exposes an interactive tool surface', async module => {
    const { container, unmount } = render(createElement(module.component, { moduleId: module.id }));
    let controls: NodeListOf<Element> = container.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"]');
    await waitFor(() => {
      expect(container.querySelector('[data-module-id="' + module.id + '"]')).not.toBeNull();
      expect(container.querySelector('[data-module-loading="' + module.id + '"]')).toBeNull();
      controls = container.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"]',
      );
      expect(controls.length, module.id + ' must finish loading and expose at least one usable control').toBeGreaterThan(0);
    }, { timeout: 10000 });
    unmount();
  });
});
