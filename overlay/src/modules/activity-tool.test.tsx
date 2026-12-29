// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import ActivityTool from './ActivityTool';

describe('Nexus activity stopwatch', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('records, pauses, resumes, saves and deletes a timed activity with lap support', async () => {
    render(<ActivityTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’activité'), { target: { value: 'Marche' } });
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    await new Promise(resolve => setTimeout(resolve, 140));
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByText('Chronomètre en pause')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre' }));
    await new Promise(resolve => setTimeout(resolve, 80));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminer et enregistrer' }));

    await waitFor(async () => {
      const row = await db.settings.get('module-data:activity');
      expect(row?.value).toMatchObject([expect.objectContaining({
        label: 'Marche',
        duration: expect.any(Number),
        laps: [expect.any(Number)],
        date: expect.any(String),
      })]);
    });
    expect(await screen.findByText('Marche')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:activity');
      expect(row?.value).toEqual([]);
    });
    expect(screen.getByText('Les séances terminées apparaîtront ici.')).toBeTruthy();
  });

  it('resets an unfinished timer without saving a session', async () => {
    render(<ActivityTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Démarrer' }));
    await new Promise(resolve => setTimeout(resolve, 80));
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(screen.getByText('Prêt à démarrer')).toBeTruthy();
    expect(await db.settings.get('module-data:activity')).toBeUndefined();
  });
  it('saves a running session directly without requiring a pause first', async () => {
    render(<ActivityTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’activité'), { target: { value: 'Course' } });
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    await new Promise(resolve => setTimeout(resolve, 70));
    fireEvent.click(screen.getByRole('button', { name: 'Terminer et enregistrer' }));

    await waitFor(async () => {
      const row = await db.settings.get('module-data:activity');
      const sessions = Array.isArray(row?.value) ? row.value : [];
      expect(sessions).toMatchObject([expect.objectContaining({
        label: 'Course',
        duration: expect.any(Number),
        laps: [],
      })]);
      expect((sessions[0] as { duration: number }).duration).toBeGreaterThan(0);
    });
    expect(await screen.findByText('Course')).toBeTruthy();
  });

});
