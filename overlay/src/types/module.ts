import type { ComponentType } from 'react';
export type ModuleCategory = 'productivite' | 'ecriture' | 'donnees' | 'finance' | 'bien-etre' | 'apprentissage' | 'organisation' | 'utilitaires' | 'creativite';
export type ModuleSize = 'sm' | 'md' | 'lg' | 'full';
export interface ModuleProps { compact?: boolean; moduleId?: string }
export interface ModuleSetting { key: string; label: string; type: 'text' | 'number' | 'boolean' | 'select'; options?: string[] }
export interface ModuleManifest {
  id: string; name: string; description: string; category: ModuleCategory; icon: string;
  version: string; defaultSize: ModuleSize; component: ComponentType<ModuleProps>;
  settingsSchema?: ModuleSetting[]; canDisable: boolean; canResize: boolean; canMove: boolean; keywords: string[];
}
