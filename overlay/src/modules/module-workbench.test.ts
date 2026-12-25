import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tool } from './ModuleWorkbench';

const utilityIds = [
  'word-counter', 'case-converter', 'passwords', 'calculator', 'bmi',
  'loan', 'interest', 'converter', 'random', 'dice', 'draw', 'counter',
  'lorem', 'text-diff', 'name-generator', 'quotes', 'palette',
  'multiplication', 'project-names', 'slogans',
];

describe('Nexus standalone utility tools', () => {
  it('renders a dedicated interface for each utility module', () => {
    for (const id of utilityIds) {
      const markup = renderToString(createElement(Tool, { id }));
      expect(markup.trim().length, id).toBeGreaterThan(0);
    }
  });
});
