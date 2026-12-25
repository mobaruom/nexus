// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import StructuredTool from './StructuredTool';

describe('Nexus structured planning tools', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates a routine and persists completed checklist steps', async () => {
    render(<StructuredTool moduleId="routine" />);
    fireEvent.change(await screen.findByLabelText('Routine'), { target: { value: 'Routine du matin' } });
    fireEvent.change(screen.getByLabelText('Étapes'), { target: { value: 'Boire de l’eau\nFaire son lit\nLire dix minutes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la routine' }));

    const firstStep = await screen.findByLabelText('Boire de l’eau');
    fireEvent.click(firstStep);
    await waitFor(async () => {
      const row = await db.settings.get('module-data:routine');
      expect(row?.value).toMatchObject([
        expect.objectContaining({ values: { name: 'Routine du matin', steps: 'Boire de l’eau\nFaire son lit\nLire dix minutes' }, completed: ['0'] }),
      ]);
    });
  });

  it('places activities in a seven-day weekly planner', async () => {
    render(<StructuredTool moduleId="weekly-planner" />);
    fireEvent.change(await screen.findByLabelText('Jour'), { target: { value: 'Lundi' } });
    fireEvent.change(screen.getByLabelText('Créneau'), { target: { value: '09:00–10:00' } });
    fireEvent.change(screen.getByLabelText('Activité'), { target: { value: 'Réviser le BTS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au planning' }));
    expect(await screen.findByText('Réviser le BTS')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:weekly-planner');
      expect(row?.value).toMatchObject([expect.objectContaining({ values: { day: 'Lundi', time: '09:00–10:00', activity: 'Réviser le BTS' } })]);
    });
  });
});
