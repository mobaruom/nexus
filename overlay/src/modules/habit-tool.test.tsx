// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import HabitTool from './HabitTool';

const today = () => { const date = new Date(); return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'); };

describe('Nexus habit tracking', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('saves daily and weekly check-ins with history', async () => {
    render(<HabitTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle habitude…'), { target: { value: 'Lecture' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    fireEvent.click(await screen.findByLabelText('Lecture ' + today()));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toMatchObject([expect.objectContaining({ name: 'Lecture', frequency: 'daily', checks: [today()] })]);
    });

    fireEvent.change(screen.getByPlaceholderText('Nouvelle habitude…'), { target: { value: 'Sport' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'weekly' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('Sport')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Sport', frequency: 'weekly', checks: [] })]));
    });
  });
  it('allows a check-in to be undone and removes a habit from persisted data', async () => {
    render(<HabitTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle habitude…'), { target: { value: 'Écriture' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    const checkbox = await screen.findByLabelText('Écriture ' + today());
    fireEvent.click(checkbox);
    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toMatchObject([expect.objectContaining({ name: 'Écriture', checks: [today()] })]);
    });

    fireEvent.click(checkbox);
    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toMatchObject([expect.objectContaining({ name: 'Écriture', checks: [] })]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Écriture' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toEqual([]);
    });
  });

  it('records a weekly check-in on a prior day in the seven-day window', async () => {
    render(<HabitTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle habitude…'), { target: { value: 'Natation' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'weekly' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    const prior = new Date();
    prior.setDate(prior.getDate() - 3);
    const priorKey = prior.getFullYear() + '-' + String(prior.getMonth() + 1).padStart(2, '0') + '-' + String(prior.getDate()).padStart(2, '0');
    fireEvent.click(await screen.findByLabelText('Natation ' + priorKey));

    await waitFor(async () => {
      const row = await db.settings.get('module-data:habits');
      expect(row?.value).toMatchObject([expect.objectContaining({
        name: 'Natation',
        frequency: 'weekly',
        checks: [priorKey],
      })]);
    });
    await waitFor(() => expect(screen.getByText(/1\/7 jours cette semaine/)).toBeTruthy());
  });

});
