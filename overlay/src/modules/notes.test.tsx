// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import NotesTool from './NotesTool';

describe('Nexus notes workspace', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    cleanup();
    await db.delete();
  });


  it('auto-saves quick notes without requiring a manual save', async () => {
    render(<NotesTool moduleId="quick-notes" />);
    fireEvent.change(await screen.findByPlaceholderText('Titre de la note rapide'), {
      target: { value: 'Idée à garder' },
    });
    fireEvent.change(screen.getByPlaceholderText('Écrivez librement…'), {
      target: { value: 'Contenu sauvegardé automatiquement.' },
    });

    await waitFor(async () => {
      const row = await db.settings.get('module-data:quick-notes');
      expect(row?.value).toMatchObject([
        expect.objectContaining({ title: 'Idée à garder', content: 'Contenu sauvegardé automatiquement.' }),
      ]);
    }, { timeout: 2500 });
  });

  it('creates, searches, archives and restores a note in IndexedDB', async () => {
    render(<NotesTool moduleId="notes" />);
    const title = await screen.findByPlaceholderText('Titre de la note');
    fireEvent.change(title, { target: { value: 'Projet Nexus' } });
    fireEvent.change(screen.getByPlaceholderText('Écrivez librement…'), {
      target: { value: 'Préparer les 100 modules.' },
    });
    fireEvent.change(screen.getByPlaceholderText('Tags séparés par des virgules'), {
      target: { value: 'projet, travail' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la note' }));

    expect(await screen.findByText('Projet Nexus')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:notes');
      expect(row?.value).toMatchObject([
        expect.objectContaining({ title: 'Projet Nexus', content: 'Préparer les 100 modules.', tags: ['projet', 'travail'] }),
      ]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Archiver' }));
    fireEvent.click(screen.getByRole('button', { name: 'Archives (1)' }));
    expect(await screen.findByText('Projet Nexus')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Restaurer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Notes actives (1)' }));
    expect(await screen.findByText('Projet Nexus')).toBeTruthy();
  });
});
