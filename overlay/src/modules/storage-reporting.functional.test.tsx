// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, value: ResizeObserverMock });
import { db } from '../lib/db';
import FileVaultTool from './FileVaultTool';
import ChartTool from './ChartTool';
import DataDashboardTool from './DataDashboardTool';
import VoiceNotesTool from './VoiceNotesTool';
import CaptureTool from './CaptureTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus storage and reporting tools — functional flows', () => {
  it('imports a file, renames it and deletes it from local storage', async () => {
    render(<FileVaultTool moduleId="files" />);
    const file = new File(['contenu Nexus'], 'notes.txt', { type: 'text/plain' });
    const picker = await screen.findByLabelText(/Importer des fichiers/);
    fireEvent.change(picker as HTMLInputElement, { target: { files: [file] } });
    expect(await screen.findByText('notes.txt')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:files'))?.value).toMatchObject([
      expect.objectContaining({ name: 'notes.txt', type: 'text/plain' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Renommer' }));
    const rename = screen.getByDisplayValue('notes.txt');
    fireEvent.change(rename, { target: { value: 'nexus.txt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }));
    expect(await screen.findByText('nexus.txt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:files'))?.value).toEqual([]));
  });

  it('builds and persists a chart from matching labels and numeric values', async () => {
    render(<ChartTool />);
    fireEvent.change(await screen.findByPlaceholderText('Titre du graphique'), { target: { value: 'Ventes Nexus' } });
    fireEvent.change(screen.getByLabelText('Libellés (un par ligne)'), { target: { value: 'A\nB' } });
    fireEvent.change(screen.getByLabelText('Valeurs (un nombre par ligne)'), { target: { value: '10\n20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour' }));
    await waitFor(async () => expect((await db.settings.get('module-data:charts'))?.value).toMatchObject({
      title: 'Ventes Nexus', data: [{ label: 'A', value: 10 }, { label: 'B', value: 20 }],
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Lignes' }));
    await waitFor(async () => expect((await db.settings.get('module-data:charts'))?.value).toMatchObject({ type: 'line' }));
  });

  it('aggregates existing local module data into dashboard metrics', async () => {
    await db.settings.put({ key: 'module-data:tasks', value: [{ id: '1', title: 'Tâche faite', status: 'done' }, { id: '2', title: 'À faire', status: 'todo' }] });
    await db.settings.put({ key: 'module-data:ledger-expenses', value: [{ id: 'e1', label: 'Loyer', amount: 500, date: new Date().toISOString().slice(0,10) }] });
    await db.settings.put({ key: 'module-data:ledger-income', value: [{ id: 'i1', label: 'Salaire', amount: 1000, date: new Date().toISOString().slice(0,10) }] });
    render(<DataDashboardTool />);
    expect(await screen.findByText('1 terminée(s) sur 2')).toBeTruthy();
    expect(screen.getByText('1 dépense(s) enregistrée(s)')).toBeTruthy();
    expect(screen.getByText('1 revenu(s) enregistré(s)')).toBeTruthy();
  });

  it('reports unsupported microphone access without crashing', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<VoiceNotesTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Commencer à enregistrer' }));
    expect(await screen.findByText(/pas pris en charge par ce navigateur/)).toBeTruthy();
  });

  it('reports unsupported screen capture without crashing', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<CaptureTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Capturer un écran ou une fenêtre' }));
    expect(await screen.findByText(/capture d’écran n’est pas prise en charge par ce navigateur/)).toBeTruthy();
  });
});
