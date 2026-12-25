// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { createElement } from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MODULE_REGISTRY } from './registry';

afterEach(() => cleanup());

describe('Nexus module rendering smoke test', () => {
  it('loads and renders the real component behind every registered module', async () => {
    for (const module of MODULE_REGISTRY) {
      const { container, unmount } = render(createElement(module.component, { moduleId: module.id }));
      await waitFor(() => {
        expect(container.querySelector('[data-module-loading="' + module.id + '"]')).toBeNull();
      }, { timeout: 10000 });
      expect(container.querySelector('[data-module-id="' + module.id + '"]')).not.toBeNull();
      expect(container.textContent?.trim().length ?? 0, module.id).toBeGreaterThan(0);
      unmount();
    }
  }, 60000);
});
