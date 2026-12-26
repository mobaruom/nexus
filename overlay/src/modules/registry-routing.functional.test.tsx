// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { MODULE_BY_ID } from './registry';

describe('Nexus registry component routing', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('routes activity to the dedicated stopwatch workflow', async () => {
    const Activity = MODULE_BY_ID.get('activity')!.component;
    render(<Activity moduleId="activity" />);
    expect(await screen.findByPlaceholderText('Nom de l’activité')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeTruthy();
  });

  it('routes pins to the dedicated pinned-notes workflow', async () => {
    const Pins = MODULE_BY_ID.get('pins')!.component;
    render(<Pins moduleId="pins" />);
    expect(await screen.findByPlaceholderText('Titre à garder sous les yeux')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Épingler' })).toBeTruthy();
  });
});
