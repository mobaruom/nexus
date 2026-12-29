// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import PinsTool from './PinsTool';

describe('Nexus pinned notes', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates, searches, edits and deletes pinned notes with persistence', async () => {
    render(<PinsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Titre à garder sous les yeux'), { target: { value: 'À retenir' } });
    fireEvent.change(screen.getByPlaceholderText('Information importante, rappel, idée…'), { target: { value: 'Appeler demain.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Épingler' }));
    expect(await screen.findByText('À retenir')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Rechercher une épingle…'), { target: { value: 'demain' } });
    expect(screen.getByText('À retenir')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'À retenir', content: 'Appeler demain.' })]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Titre à garder sous les yeux'), { target: { value: 'À faire demain' } });
    fireEvent.click(screen.getByRole('button', { name: 'Modifier l’épingle' }));
    expect(await screen.findByText('À faire demain')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'À faire demain', content: 'Appeler demain.' })]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toEqual([]);
    });
    expect(screen.getByText('Aucune épingle. Ajoutez les informations à garder visibles.')).toBeTruthy();
  });
  it('rejects an empty pin and supplies a fallback title for content-only notes', async () => {
    render(<PinsTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Épingler' }));
    expect(await db.settings.get('module-data:pins')).toBeUndefined();

    fireEvent.change(screen.getByPlaceholderText('Information importante, rappel, idée…'), { target: { value: 'Ne pas oublier le dossier.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Épingler' }));
    expect(await screen.findByText('Note épinglée')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'Note épinglée', content: 'Ne pas oublier le dossier.' })]);
    });
  });

  it('persists the selected pin color and filters without changing stored notes', async () => {
    render(<PinsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Titre à garder sous les yeux'), { target: { value: 'Projet' } });
    fireEvent.change(screen.getByPlaceholderText('Information importante, rappel, idée…'), { target: { value: 'Version finale' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'amber' } });
    fireEvent.click(screen.getByRole('button', { name: 'Épingler' }));

    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'Projet', color: 'amber' })]);
    });
    fireEvent.change(screen.getByPlaceholderText('Rechercher une épingle…'), { target: { value: 'absent' } });
    expect(screen.getByText('Aucune épingle. Ajoutez les informations à garder visibles.')).toBeTruthy();
    expect((await db.settings.get('module-data:pins'))?.value).toMatchObject([expect.objectContaining({ title: 'Projet', color: 'amber' })]);
  });

});
