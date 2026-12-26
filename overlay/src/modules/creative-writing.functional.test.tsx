// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import MarkdownEditor from './MarkdownEditor';
import CodeTool from './CodeTool';
import MindMapTool from './MindMapTool';
import BrainstormTool from './BrainstormTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus writing and creativity tools — functional flows', () => {
  it('auto-saves Markdown and renders a formatted preview', async () => {
    render(<MarkdownEditor />);
    const editor = await screen.findByDisplayValue(/Mon document/);
    fireEvent.change(editor, { target: { value: '# Nexus\n\n**Texte important**' } });
    await waitFor(async () => expect((await db.settings.get('module-data:markdown'))?.value).toBe('# Nexus\n\n**Texte important**'));
    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    expect(await screen.findByRole('heading', { name: 'Nexus' })).toBeTruthy();
    expect(screen.getByText('Texte important')).toBeTruthy();
  });

  it('changes code language and persists code and language together', async () => {
    render(<CodeTool />);
    const editor = await screen.findByDisplayValue(/Écrivez votre code ici/);
    fireEvent.change(editor, { target: { value: 'print("Nexus")' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'python' } });
    await waitFor(async () => expect((await db.settings.get('module-data:code'))?.value).toEqual({
      code: 'print("Nexus")', language: 'python',
    }));
    expect(screen.getByText(/1 ligne\(s\)/)).toBeTruthy();
  });

  it('creates a mind map hierarchy, edits a node and removes its descendants', async () => {
    render(<MindMapTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle idée / branche'), { target: { value: 'Projet Nexus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByDisplayValue('Projet Nexus')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Nouvelle idée / branche'), { target: { value: 'Tests' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: (await db.settings.get('module-data:mind-map').then(r=>(r?.value as Array<{id:string}>)[0].id)) } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await waitFor(async () => expect((await db.settings.get('module-data:mind-map'))?.value).toHaveLength(2));
    fireEvent.change(screen.getByPlaceholderText('Filtrer les branches…'), { target: { value: 'Tests' } });
    expect(screen.getByDisplayValue('Tests')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Filtrer les branches…'), { target: { value: '' } });
    fireEvent.click(screen.getAllByRole('button', { name: '×' })[0]);
    await waitFor(async () => expect((await db.settings.get('module-data:mind-map'))?.value).toEqual([]));
  });

  it('generates ideas from keywords and saves and removes a selected idea', async () => {
    render(<BrainstormTool />);
    fireEvent.change(await screen.findByPlaceholderText('Mots-clés séparés par des virgules'), { target: { value: 'Nexus, tests' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Générer des idées' }));
    const ideas = await screen.findAllByRole('button', { name: 'Garder' });
    expect(ideas).toHaveLength(5);
    fireEvent.click(ideas[0]);
    await waitFor(async () => expect((await db.settings.get('module-data:brainstorm'))?.value).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: '×' }));
    await waitFor(async () => expect((await db.settings.get('module-data:brainstorm'))?.value).toEqual([]));
  });
});
