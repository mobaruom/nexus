import { describe, expect, it } from 'vitest';
import { MODULE_DEFINITIONS } from './catalog';
import { MODULE_BY_ID, MODULE_REGISTRY } from './registry';

describe('Nexus module catalogue', () => {
  it('exposes exactly 100 modules with unique stable identifiers', () => {
    const ids = MODULE_DEFINITIONS.map(module => module.id);
    expect(MODULE_DEFINITIONS).toHaveLength(100);
    expect(new Set(ids).size).toBe(100);
    expect(ids.every(id => /^[a-z0-9-]+$/.test(id))).toBe(true);
  });

  it('builds a complete manifest for every catalogue entry', () => {
    expect(MODULE_REGISTRY).toHaveLength(100);
    for (const definition of MODULE_DEFINITIONS) {
      const manifest = MODULE_BY_ID.get(definition.id);
      expect(manifest).toBeDefined();
      expect(manifest?.name).toBe(definition.name);
      expect(manifest?.component).toBeTypeOf('function');
      expect(manifest?.canDisable).toBe(true);
      expect(manifest?.canResize).toBe(true);
      expect(manifest?.canMove).toBe(true);
    }
  });

  it('assigns a distinct React component wrapper to every module', () => {
    expect(new Set(MODULE_REGISTRY.map(module => module.component)).size).toBe(100);
  });

  it('covers all nine requested categories', () => {
    expect(new Set(MODULE_DEFINITIONS.map(module => module.category)).size).toBe(9);
  });
});
