// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import InvoiceTool from './InvoiceTool';

describe('Nexus invoices and estimates', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates a document with multiple line items and persists them', async () => {
    render(<InvoiceTool moduleId="invoices" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du client'), { target: { value: 'Client test' } });
    fireEvent.change(screen.getByPlaceholderText('Désignation 1'), { target: { value: 'Prestation A' } });
    fireEvent.change(screen.getByPlaceholderText('Prix HT (€)'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Ajouter une ligne' }));
    fireEvent.change(screen.getByPlaceholderText('Désignation 2'), { target: { value: 'Prestation B' } });
    fireEvent.change(screen.getAllByPlaceholderText('Prix HT (€)')[1], { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la facture' }));
    expect(await screen.findByText(/2 ligne\(s\)/)).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:invoices');
      expect(row?.value).toMatchObject([expect.objectContaining({
        client: 'Client test',
        items: [
          expect.objectContaining({ description: 'Prestation A', quantity: 1, unitPrice: 100 }),
          expect.objectContaining({ description: 'Prestation B', quantity: 1, unitPrice: 50 }),
        ],
      })]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Nom du client'), { target: { value: 'Client modifié' } });
    fireEvent.change(screen.getAllByPlaceholderText('Prix HT (€)')[1], { target: { value: '75' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Accepté' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:invoices');
      expect(row?.value).toMatchObject([expect.objectContaining({
        client: 'Client modifié', status: 'Accepté',
        items: [expect.any(Object), expect.objectContaining({ description: 'Prestation B', unitPrice: 75 })],
      })]);
    });
    fireEvent.click(within(screen.getByRole('listitem')).getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:invoices'))?.value).toEqual([]));
  });
});
