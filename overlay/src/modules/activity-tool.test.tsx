// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import ActivityTool from './ActivityTool';

describe('Nexus activity stopwatch', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('records a timed activity with lap support', async () => {
    render(<ActivityTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’activité'), { target: { value: 'Marche' } });
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    await new Promise(resolve => setTimeout(resolve, 140));
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminer et enregistrer' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:activity');
      expect(row?.value).toMatchObject([expect.objectContaining({ label: 'Marche', duration: expect.any(Number), laps: expect.any(Array) })]);
    });
  });
});
