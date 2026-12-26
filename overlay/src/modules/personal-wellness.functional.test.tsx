// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import ContactsTool from './ContactsTool';
import PortfolioTool from './PortfolioTool';
import LedgerTool from './LedgerTool';
import CurrencyTool from './CurrencyTool';
import BreathingTool from './BreathingTool';
import MeditationTool from './MeditationTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus personal and wellness tools — functional flows', () => {
  it('creates, searches, edits and deletes a contact', async () => {
    render(<ContactsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom et prénom'), { target: { value: 'Ada Lovelace' } });
    fireEvent.change(screen.getByPlaceholderText('Adresse e-mail'), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Téléphone'), { target: { value: '0600000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le contact' }));
    expect(await screen.findByText('Ada Lovelace')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Rechercher un contact…'), { target: { value: 'ada@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Nom et prénom'), { target: { value: 'Ada Byron' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:contacts'))?.value).toMatchObject([
      expect.objectContaining({ name: 'Ada Byron', email: 'ada@example.com' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:contacts'))?.value).toEqual([]));
  });

  it('calculates portfolio valuation and persists asset edits', async () => {
    render(<PortfolioTool />);
    fireEvent.change(await screen.findByPlaceholderText('Actif / symbole'), { target: { value: 'TEST' } });
    fireEvent.change(screen.getByPlaceholderText('Quantité'), { target: { value: '2' } });
    fireEvent.change(screen.getByPlaceholderText('Prix d’achat unitaire (€)'), { target: { value: '10' } });
    fireEvent.change(screen.getByPlaceholderText('Prix actuel unitaire (€)'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('TEST')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:portfolio'))?.value).toMatchObject([
      expect.objectContaining({ name: 'TEST', quantity: 2, buy: 10, current: 15 }),
    ]));
    expect(screen.getAllByText(/10,00/).length).toBe(2);
  });

  it('records an expense and calculates the monthly total', async () => {
    render(<LedgerTool moduleId="expenses" />);
    fireEvent.change(await screen.findByPlaceholderText('Libellé de la dépense'), { target: { value: 'Transport' } });
    fireEvent.change(screen.getByPlaceholderText('Montant en euros'), { target: { value: '12.50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await waitFor(async () => expect((await db.settings.get('module-data:ledger-expenses'))?.value).toMatchObject([
      expect.objectContaining({ label: 'Transport', amount: 12.5 }),
    ]));
    expect(screen.getAllByText('Transport').length).toBeGreaterThanOrEqual(2);
  });

  it('converts using a manual rate and persists conversion history', async () => {
    render(<CurrencyTool />);
    fireEvent.change(await screen.findByLabelText('Montant'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Taux manuel (1 unité source = ?)'), { target: { value: '1.1' } });
    fireEvent.change(screen.getByLabelText('De'), { target: { value: 'EUR' } });
    fireEvent.change(screen.getByLabelText('Vers'), { target: { value: 'USD' } });
    fireEvent.click(screen.getByRole('button', { name: 'Convertir' }));
    expect(await screen.findByText('110 USD')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:currency'))?.value).toMatchObject([
      expect.objectContaining({ amount: 100, rate: 1.1, from: 'EUR', to: 'USD', result: expect.closeTo(110, 8) }),
    ]));
  });

  it('starts, pauses and resets a breathing exercise', async () => {
    render(<BreathingTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Démarrer' }));
    expect(screen.getByText('Inspirez')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Carrée' }));
    expect(screen.getByText('Prêt ?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(screen.getByText(/0\s*cycle\(s\) terminé\(s\)/)).toBeTruthy();
  });

  it('changes meditation duration and supports pause and reset', async () => {
    render(<MeditationTool />);
    fireEvent.click(await screen.findByRole('button', { name: '5 min' }));
    expect(screen.getByText('05:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Commencer' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(screen.getByText('05:00')).toBeTruthy();
    expect(screen.getByText(/0\s*séance\(s\) terminée\(s\) enregistrée\(s\)/)).toBeTruthy();
  });
});
