import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MODULE_REGISTRY } from './registry';

describe('Nexus module rendering smoke test', () => {
  it('renders every registered module component without throwing', () => {
    for (const module of MODULE_REGISTRY) {
      expect(() => renderToString(createElement(module.component, { moduleId: module.id })), module.id).not.toThrow();
    }
  });
});
