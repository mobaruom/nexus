import type { ModuleManifest } from '../types/module';
import { MODULE_DEFINITIONS } from './catalog';
import ModuleWorkbench from './ModuleWorkbench';

export const MODULE_REGISTRY: ModuleManifest[] = MODULE_DEFINITIONS.map((definition, index) => ({
  ...definition,
  version: '1.0.0',
  defaultSize: 'md',
  component: ModuleWorkbench,
  canDisable: true,
  canResize: true,
  canMove: true,
  keywords: [definition.name.toLowerCase(), definition.category, definition.description.toLowerCase()],
}));
export const MODULE_BY_ID = new Map(MODULE_REGISTRY.map(module => [module.id, module]));
