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
  it('converts an estimate into a separate draft invoice while preserving the estimate', async () => {
    render(<InvoiceTool moduleId="estimates" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du client'), { target: { value: 'Client conversion' } });
    fireEvent.change(screen.getByPlaceholderText('Désignation 1'), { target: { value: 'Accompagnement' } });
    fireEvent.change(screen.getByPlaceholderText('Prix HT (€)'), { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le devis' }));

    const estimateCard = await screen.findByText(/Client conversion/);
    const estimate = estimateCard.closest('li') as HTMLElement;
    fireEvent.click(within(estimate).getByRole('button', { name: 'Convertir' }));

    await waitFor(async () => {
      const estimates = (await db.settings.get('module-data:estimates'))?.value as Array<{ client: string; description: string }>;
      const invoices = (await db.settings.get('module-data:invoices'))?.value as Array<{ number: string; client: string; description: string; unitPrice: number; status: string }>;
      expect(estimates).toHaveLength(1);
      expect(estimates[0]).toMatchObject({ client: 'Client conversion', description: 'Accompagnement' });
      expect(invoices).toHaveLength(1);
      expect(invoices[0]).toMatchObject({
        client: 'Client conversion', description: 'Accompagnement', unitPrice: 250, status: 'Brouillon',
      });
      expect(invoices[0].number).toMatch(/^FAC-/);
    });
  });

  it('blocks invalid quantities and negative VAT before persisting a document', async () => {
    render(<InvoiceTool moduleId="invoices" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du client'), { target: { value: 'Client invalide' } });
    fireEvent.change(screen.getByPlaceholderText('Désignation 1'), { target: { value: 'Prestation' } });
    fireEvent.change(screen.getByPlaceholderText('Prix HT (€)'), { target: { value: '100' } });

    const create = screen.getByRole('button', { name: 'Créer la facture' }) as HTMLButtonElement;
    fireEvent.change(screen.getByPlaceholderText('Qté'), { target: { value: '-1' } });
    expect(create.disabled).toBe(true);
    expect((await db.settings.get('module-data:invoices'))?.value).toBeUndefined();

    fireEvent.change(screen.getByPlaceholderText('Qté'), { target: { value: '1' } });
    fireEvent.change(screen.getByPlaceholderText('TVA (%)'), { target: { value: '-5' } });
    expect(create.disabled).toBe(true);
    expect((await db.settings.get('module-data:invoices'))?.value).toBeUndefined();
  });

});
