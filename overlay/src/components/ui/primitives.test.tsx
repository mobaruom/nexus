// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Badge, Checkbox, Command, DropdownMenu, EmptyState, Progress, Sheet, Switch, Tabs, Textarea, Select } from './Primitives';

afterEach(() => cleanup());

describe('Nexus UI primitives', () => {
  it('renders the basic controls and feedback components', () => {
    render(<div>
      <Badge>Actif</Badge>
      <Checkbox label="Confirmer" defaultChecked />
      <Textarea aria-label="Description" defaultValue="Texte" />
      <Select aria-label="Choix" defaultValue="a"><option value="a">Option A</option></Select>
      <Progress value={140} label="Avancement" />
      <EmptyState title="Aucun résultat" description="Essayez une autre recherche." />
    </div>);
    expect(screen.getByText('Actif')).toBeTruthy();
    expect(screen.getByLabelText('Confirmer')).toBeTruthy();
    expect(screen.getByLabelText('Description')).toBeTruthy();
    expect(screen.getByLabelText('Choix')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
    expect(screen.getByText('Aucun résultat')).toBeTruthy();
  });

  it('supports accessible switches and tab selection', () => {
    const onCheckedChange = vi.fn();
    render(<div>
      <Switch checked={false} onCheckedChange={onCheckedChange} label="Activer" />
      <Tabs defaultValue="one" tabs={[
        { value: 'one', label: 'Premier', content: <p>Contenu un</p> },
        { value: 'two', label: 'Deuxième', content: <p>Contenu deux</p> },
      ]} />
    </div>);
    fireEvent.click(screen.getByRole('switch'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('tab', { name: 'Deuxième' }));
    expect(screen.getByText('Contenu deux')).toBeTruthy();
  });

  it('filters commands, runs menu actions and closes a sheet', () => {
    const onSelect = vi.fn();
    const onAction = vi.fn();
    const onOpenChange = vi.fn();
    render(<div>
      <Command items={[{ value: 'save', label: 'Sauvegarder' }, { value: 'open', label: 'Ouvrir' }]} onSelect={onSelect} />
      <DropdownMenu trigger="Actions" items={[{ label: 'Exporter', onSelect: onAction }]} />
      <Sheet open onOpenChange={onOpenChange} title="Paramètres"><p>Contenu du panneau</p></Sheet>
    </div>);
    fireEvent.change(screen.getByRole('textbox', { name: 'Rechercher une commande…' }), { target: { value: 'sauve' } });
    fireEvent.click(screen.getByRole('option', { name: 'Sauvegarder' }));
    expect(onSelect).toHaveBeenCalledWith('save');
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Exporter' }));
    expect(onAction).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
