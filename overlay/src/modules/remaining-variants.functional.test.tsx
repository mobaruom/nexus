// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import MoodboardTool from './MoodboardTool';
import FileVaultTool from './FileVaultTool';
import GoalTool from './GoalTool';
import LedgerTool from './LedgerTool';
import InvoiceTool from './InvoiceTool';
import CsvTool from './CsvTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus remaining module variants — functional flows', () => {
  it('creates and removes a moodboard inspiration card', async () => {
    render(<MoodboardTool />);
    fireEvent.change(await screen.findByPlaceholderText('Titre / inspiration'), { target: { value: 'Direction artistique Nexus' } });
    fireEvent.change(screen.getByPlaceholderText('Lien de référence'), { target: { value: 'https://example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Notes, ambiance, matériaux…'), { target: { value: 'Minimaliste et lisible' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter à la planche' }));
    expect(await screen.findByText('Direction artistique Nexus')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:moodboard'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Direction artistique Nexus', note: 'Minimaliste et lisible', url: 'https://example.com' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:moodboard'))?.value).toEqual([]));
  });

  it('rejects non-image files in the Photos module', async () => {
    render(<FileVaultTool moduleId="photos" />);
    const picker = await screen.findByLabelText(/Ajouter des photos/);
    const file = new File(['not an image'], 'document.txt', { type: 'text/plain' });
    fireEvent.change(picker as HTMLInputElement, { target: { files: [file] } });
    expect(await screen.findByText('Sélectionnez une image.')).toBeTruthy();
    expect((await db.settings.get('module-data:photos'))?.value).toBeUndefined();
  });

  it('stores documents in the documents module namespace', async () => {
    render(<FileVaultTool moduleId="documents" />);
    const picker = await screen.findByLabelText(/Importer des fichiers/);
    const file = new File(['document'], 'contrat.txt', { type: 'text/plain' });
    fireEvent.change(picker as HTMLInputElement, { target: { files: [file] } });
    await waitFor(async () => expect((await db.settings.get('module-data:documents'))?.value).toMatchObject([
      expect.objectContaining({ name: 'contrat.txt' }),
    ]));
  });

  it('persists savings progress under the savings module ID', async () => {
    render(<GoalTool moduleId="savings" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’objectif'), { target: { value: 'Épargne vacances' } });
    fireEvent.change(screen.getByPlaceholderText('Cible à atteindre'), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’objectif' }));
    expect(await screen.findByText('Épargne vacances')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+' }));
    await waitFor(async () => expect((await db.settings.get('module-data:savings'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Épargne vacances', target: 1000, current: 1 }),
    ]));
  });

  it('records income separately from expenses', async () => {
    render(<LedgerTool moduleId="income" />);
    fireEvent.change(await screen.findByPlaceholderText('Source du revenu'), { target: { value: 'Bourse' } });
    fireEvent.change(screen.getByPlaceholderText('Montant en euros'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await waitFor(async () => expect((await db.settings.get('module-data:ledger-income'))?.value).toMatchObject([
      expect.objectContaining({ label: 'Bourse', amount: 150 }),
    ]));
  });

  it('persists the monthly budget limit independently', async () => {
    await db.settings.put({ key: 'module-data:ledger-expenses', value: [{ id: 'e1', label: 'Courses', amount: 80, category: 'Alimentation', date: new Date().toISOString().slice(0,10), note: '' }] });
    render(<LedgerTool moduleId="budget" />);
    fireEvent.change(await screen.findByLabelText('Budget mensuel (€)'), { target: { value: '500' } });
    await waitFor(async () => expect((await db.settings.get('module-data:budget-limit'))?.value).toBe('500'));
    expect(screen.getByText(/80,00\s*€/)).toBeTruthy();
  });

  it('creates a quote with a calculated total in the estimates namespace', async () => {
    render(<InvoiceTool moduleId="estimates" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du client'), { target: { value: 'Client Nexus' } });
    fireEvent.change(screen.getByPlaceholderText('Désignation 1'), { target: { value: 'Audit' } });
    fireEvent.change(screen.getByPlaceholderText('Prix HT (€)'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le devis' }));
    await waitFor(async () => expect((await db.settings.get('module-data:estimates'))?.value).toMatchObject([
      expect.objectContaining({ client: 'Client Nexus', description: 'Audit', unitPrice: 100 }),
    ]));
  });

  it('exports CSV with semicolon delimiters and escaped cell values', async () => {
    await db.settings.put({ key: 'module-data:csv-import', value: {
      headers: ['Nom', 'Note'],
      rows: [{ Nom: 'Doe, Jane', Note: 'A; B' }],
    } });
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    let exported: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob | MediaSource) => {
      exported = blob as Blob;
      return 'blob:test-csv-content';
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = vi.fn();
    try {
      render(<CsvTool moduleId="csv-export" />);
      fireEvent.click(await screen.findByRole('button', { name: 'Exporter CSV' }));
      expect(exported).toBeInstanceOf(Blob);
      expect(await exported!.text()).toBe('\\ufeffNom;Note\\r\\n"Doe, Jane";"A; B"');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });

  it('keeps CSV export disabled when no imported rows exist', async () => {
    render(<CsvTool moduleId="csv-export" />);
    const exportButton = await screen.findByRole('button', { name: 'Exporter CSV' }) as HTMLButtonElement;
    expect(exportButton.disabled).toBe(true);
    expect(exportButton).toBeTruthy();
  });

  it('exports stored CSV rows through the download action', async () => {
    await db.settings.put({ key: 'module-data:csv-import', value: { headers: ['Nom', 'Note'], rows: [{ Nom: 'Ada', Note: '20' }] } });
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (() => 'blob:test-export') as typeof URL.createObjectURL;
    URL.revokeObjectURL = (() => undefined) as typeof URL.revokeObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    const clicked = vi.fn();
    HTMLAnchorElement.prototype.click = clicked;
    try {
      render(<CsvTool moduleId="csv-export" />);
      fireEvent.click(await screen.findByRole('button', { name: 'Exporter CSV' }));
      expect(clicked).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });
});
