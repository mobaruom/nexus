// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import StructuredTool from './StructuredTool';

const moduleIds = [
  'sleep', 'sport', 'food', 'mood', 'gratitude', 'reading', 'library', 'courses',
  'study-plan', 'progress', 'routine', 'weekly-planner', 'knowledge', 'wiki',
  'ideas', 'templates', 'journal', 'activity', 'pins', 'storyboard', 'novel',
  'characters', 'universe',
] as const;

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus structured tools — create and persist', () => {
  it.each(moduleIds)('%s accepts data and persists a record', async moduleId => {
    const { container } = render(<StructuredTool moduleId={moduleId} />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    const firstField = container.querySelector('input, textarea, select');
    expect(firstField, moduleId + ' should expose an editable field').not.toBeNull();
    if (firstField instanceof HTMLSelectElement) {
      fireEvent.change(firstField, { target: { value: firstField.options[1]?.value ?? '' } });
    } else {
      const value = firstField instanceof HTMLInputElement && firstField.type === 'date'
        ? '2026-12-25'
        : firstField instanceof HTMLInputElement && firstField.type === 'time'
          ? '08:00'
          : 'Nexus test';
      fireEvent.change(firstField as HTMLInputElement | HTMLTextAreaElement, { target: { value } });
    }

    const saveLabel = moduleId === 'routine' ? 'Créer la routine'
      : moduleId === 'weekly-planner' ? 'Ajouter au planning'
        : moduleId === 'wiki' ? 'Créer la page' : 'Ajouter';
    fireEvent.click(screen.getByRole('button', { name: saveLabel }));

    await waitFor(async () => {
      const row = await db.settings.get('module-data:' + moduleId);
      expect(Array.isArray(row?.value), moduleId + ' should persist its collection').toBe(true);
      expect((row?.value as Array<{ values: Record<string, string> }>).length).toBe(1);
      expect(Object.values((row?.value as Array<{ values: Record<string, string> }>)[0].values).some(Boolean)).toBe(true);
    });
  });
});

const genericCrudModuleIds = [
  'sleep', 'sport', 'food', 'mood', 'gratitude', 'reading', 'library', 'courses',
  'study-plan', 'progress', 'knowledge', 'ideas', 'templates', 'journal',
  'storyboard', 'novel', 'characters', 'universe',
] as const;

describe('Nexus structured tools — update, search and delete', () => {
  it.each(genericCrudModuleIds)('%s updates, filters and deletes saved records', async moduleId => {
    const { container } = render(<StructuredTool moduleId={moduleId} />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    const firstField = container.querySelector('input, textarea, select');
    expect(firstField, moduleId + ' should expose an editable field').not.toBeNull();
    const initialValue = firstField instanceof HTMLSelectElement
      ? firstField.options[1]?.value ?? ''
      : firstField instanceof HTMLInputElement && firstField.type === 'date'
        ? '2026-12-25'
        : firstField instanceof HTMLInputElement && firstField.type === 'time'
          ? '08:00'
          : 'Nexus initial';
    fireEvent.change(firstField as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, { target: { value: initialValue } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    const savedRecord = async () => {
      const row = await db.settings.get('module-data:' + moduleId);
      return (row?.value as Array<{ id: string; values: Record<string, string> }> | undefined)?.[0];
    };
    await waitFor(async () => expect((await savedRecord())?.values).toBeDefined());

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    const editField = container.querySelector('input, textarea, select');
    const updatedValue = editField instanceof HTMLSelectElement
      ? editField.options[2]?.value ?? editField.options[1]?.value ?? ''
      : editField instanceof HTMLInputElement && editField.type === 'date'
        ? '2026-12-26'
        : editField instanceof HTMLInputElement && editField.type === 'time'
          ? '09:30'
          : 'Nexus updated';
    fireEvent.change(editField as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, { target: { value: updatedValue } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(async () => expect((await savedRecord())?.values).toEqual(expect.objectContaining({
      [(Object.keys((await savedRecord())?.values ?? {})[0])]: updatedValue,
    })));

    fireEvent.change(screen.getByPlaceholderText('Rechercher…'), { target: { value: 'Nexus updated' } });
    if (!(editField instanceof HTMLSelectElement || (editField instanceof HTMLInputElement && ['date', 'time'].includes(editField.type)))) {
      expect(screen.getByText(/Nexus updated/)).toBeTruthy();
    }
    fireEvent.change(screen.getByPlaceholderText('Rechercher…'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      const row = await db.settings.get('module-data:' + moduleId);
      expect(row?.value).toEqual([]);
    });
  });
});
