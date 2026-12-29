// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import KanbanTool from './KanbanTool';
import GanttTool from './GanttTool';
import NotesTool from './NotesTool';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(async () => {
  cleanup();
  await db.delete();
});

describe('Nexus — derniers modules fonctionnels', () => {
  it('Kanban crée une carte, change sa colonne et supprime la carte en persistant chaque action', async () => {
    render(<KanbanTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle carte…'), {
      target: { value: 'Valider Nexus' },
    });
    fireEvent.change(screen.getByPlaceholderText('Description (facultative)'), {
      target: { value: 'Tester le tableau Kanban' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une carte' }));

    expect(await screen.findByText('Valider Nexus')).toBeTruthy();
    await waitFor(async () => {
      expect((await db.settings.get('module-data:kanban'))?.value).toMatchObject([
        expect.objectContaining({
          title: 'Valider Nexus',
          description: 'Tester le tableau Kanban',
          status: 'todo',
        }),
      ]);
    });

    fireEvent.change(screen.getByRole('combobox', { name: 'Déplacer Valider Nexus' }), {
      target: { value: 'doing' },
    });
    await waitFor(async () => {
      expect((await db.settings.get('module-data:kanban'))?.value).toMatchObject([
        expect.objectContaining({ title: 'Valider Nexus', status: 'doing' }),
      ]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      expect((await db.settings.get('module-data:kanban'))?.value).toEqual([]);
    });
    expect(screen.queryByText('Valider Nexus')).toBeNull();
  });

  it('Gantt crée une tâche, modifie son avancement et la supprime avec persistance', async () => {
    render(<GanttTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de la tâche'), {
      target: { value: 'Livraison Nexus' },
    });
    fireEvent.change(screen.getByPlaceholderText('Responsable (facultatif)'), {
      target: { value: 'Équipe QA' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une tâche' }));

    expect(await screen.findByText('Livraison Nexus')).toBeTruthy();
    await waitFor(async () => {
      expect((await db.settings.get('module-data:gantt'))?.value).toMatchObject([
        expect.objectContaining({ name: 'Livraison Nexus', owner: 'Équipe QA', progress: 0 }),
      ]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '65' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => {
      expect((await db.settings.get('module-data:gantt'))?.value).toMatchObject([
        expect.objectContaining({ name: 'Livraison Nexus', owner: 'Équipe QA', progress: 65 }),
      ]);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      expect((await db.settings.get('module-data:gantt'))?.value).toEqual([]);
    });
    expect(screen.queryByText('Livraison Nexus')).toBeNull();
  });

  it('Notes rapides met à jour la note auto-enregistrée sans créer de doublon', async () => {
    render(<NotesTool moduleId="quick-notes" />);
    fireEvent.change(await screen.findByPlaceholderText('Titre de la note rapide'), {
      target: { value: 'Idée Nexus' },
    });
    fireEvent.change(screen.getByPlaceholderText('Écrivez librement…'), {
      target: { value: 'Première version' },
    });

    await waitFor(async () => {
      expect((await db.settings.get('module-data:quick-notes'))?.value).toMatchObject([
        expect.objectContaining({ title: 'Idée Nexus', content: 'Première version' }),
      ]);
    }, { timeout: 3000 });

    fireEvent.change(screen.getByPlaceholderText('Écrivez librement…'), {
      target: { value: 'Version mise à jour' },
    });
    await waitFor(async () => {
      const notes = (await db.settings.get('module-data:quick-notes'))?.value as Array<{ title: string; content: string }> | undefined;
      expect(notes).toHaveLength(1);
      expect(notes?.[0]).toMatchObject({ title: 'Idée Nexus', content: 'Version mise à jour' });
    }, { timeout: 3000 });
  });
});
