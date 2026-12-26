// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import ArchiveTool from './ArchiveTool';
import BookmarksTool from './BookmarksTool';
import ClipboardTool from './ClipboardTool';
import SearchTool from './SearchTool';
import TagsTool from './TagsTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus organization tools — functional flows', () => {
  it('creates, searches, edits and deletes a bookmark', async () => {
    render(<BookmarksTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du favori'), { target: { value: 'Documentation Nexus' } });
    fireEvent.change(screen.getByPlaceholderText('https://…'), { target: { value: 'example.com/docs' } });
    fireEvent.change(screen.getByPlaceholderText('Tags'), { target: { value: 'dev tests' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('Documentation Nexus')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:bookmarks'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Documentation Nexus', url: 'https://example.com/docs', tags: 'dev tests' }),
    ]));
    fireEvent.change(screen.getByPlaceholderText('Rechercher un favori…'), { target: { value: 'dev tests' } });
    expect(screen.getByText('Documentation Nexus')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Nom du favori'), { target: { value: 'Nexus docs' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Nexus docs')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:bookmarks'))?.value).toEqual([]));
  });

  it('creates, edits and deletes a tag with its metadata', async () => {
    render(<TagsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du tag'), { target: { value: 'Prioritaire' } });
    fireEvent.change(screen.getByPlaceholderText('Description (facultative)'), { target: { value: 'À traiter rapidement' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));
    expect(await screen.findByText('Prioritaire')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:tags'))?.value).toMatchObject([
      expect.objectContaining({ name: 'Prioritaire', description: 'À traiter rapidement' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Nom du tag'), { target: { value: 'Urgent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Urgent')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '×' }));
    await waitFor(async () => expect((await db.settings.get('module-data:tags'))?.value).toEqual([]));
  });

  it('saves, copies through the UI action and deletes a clipboard entry', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<ClipboardTool />);
    fireEvent.change(await screen.findByPlaceholderText('Texte, lien ou code à conserver…'), { target: { value: 'Texte Nexus à conserver' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Texte Nexus à conserver')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:clipboard'))?.value).toMatchObject([
      expect.objectContaining({ text: 'Texte Nexus à conserver', label: 'Texte' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Copier' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Texte Nexus à conserver'));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:clipboard'))?.value).toEqual([]));
  });

  it('archives an active record and restores it to its original storage', async () => {
    await db.settings.put({ key: 'module-data:bookmarks', value: [{ id: 'bookmark-1', title: 'À archiver', url: 'https://example.com', tags: '' }] });
    render(<ArchiveTool />);
    fireEvent.click(await screen.findByRole('button', { name: /Archiver/ }));
    await waitFor(async () => expect((await db.settings.get('module-data:bookmarks'))?.value).toEqual([]));
    fireEvent.click(screen.getByRole('button', { name: /Archives/ }));
    expect(await screen.findByText('À archiver')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:bookmarks'))?.value).toMatchObject([
      expect.objectContaining({ id: 'bookmark-1', title: 'À archiver' }),
    ]));
    await waitFor(async () => expect((await db.settings.get('module-data:archive'))?.value).toEqual([]));
  });

  it('indexes local records and finds matching content', async () => {
    await db.settings.put({ key: 'module-data:bookmarks', value: [{ id: 'b-1', title: 'Projet Nexus', url: 'https://example.com', tags: 'validation' }] });
    render(<SearchTool />);
    fireEvent.change(await screen.findByPlaceholderText('Rechercher dans Nexus…'), { target: { value: 'validation' } });
    expect(await screen.findByText(/Projet Nexus/)).toBeTruthy();
    expect(screen.getByText(/settings/)).toBeTruthy();
  });
});
