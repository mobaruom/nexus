// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import TaskTool from './TaskTool';
import KanbanTool from './KanbanTool';
import GanttTool from './GanttTool';
import GoalTool from './GoalTool';
import WaterTool from './WaterTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus productivity and tracking tools — functional flows', () => {
  it('creates, changes status, searches and deletes a task', async () => {
    render(<TaskTool />);
    fireEvent.change(await screen.findByLabelText('Titre de la tâche'), { target: { value: 'Préparer Nexus' } });
    fireEvent.change(screen.getByPlaceholderText('Description (facultative)'), { target: { value: 'Vérifier les modules' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la tâche' }));
    const status = await screen.findByLabelText('Statut de Préparer Nexus');
    fireEvent.change(status, { target: { value: 'doing' } });
    await waitFor(async () => expect((await db.settings.get('module-data:tasks'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Préparer Nexus', status: 'doing', description: 'Vérifier les modules' }),
    ]));
    fireEvent.change(screen.getByPlaceholderText('Rechercher une tâche…'), { target: { value: 'Préparer' } });
    expect(screen.getByText('Préparer Nexus')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer Préparer Nexus' }));
    await waitFor(async () => expect((await db.settings.get('module-data:tasks'))?.value).toEqual([]));
  });

  it('creates a Kanban card, moves it and deletes it', async () => {
    render(<KanbanTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nouvelle carte…'), { target: { value: 'Carte test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une carte' }));
    const status = await screen.findByRole('combobox', { name: 'Déplacer Carte test' });
    fireEvent.change(status, { target: { value: 'done' } });
    await waitFor(async () => expect((await db.settings.get('module-data:kanban'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Carte test', status: 'done' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:kanban'))?.value).toEqual([]));
  });

  it('validates dates, creates, edits and deletes a Gantt task with persisted progress', async () => {
    render(<GanttTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de la tâche'), { target: { value: 'Livrer la version' } });
    const dates = screen.getAllByLabelText(/Début|Fin/);
    fireEvent.change(dates[0], { target: { value: '2027-03-10' } });
    fireEvent.change(dates[1], { target: { value: '2027-03-01' } });
    expect(screen.getByRole('button', { name: 'Ajouter une tâche' })).toHaveProperty('disabled', true);
    expect((await db.settings.get('module-data:gantt'))?.value).toBeUndefined();

    fireEvent.change(dates[1], { target: { value: '2027-03-20' } });
    fireEvent.change(screen.getByPlaceholderText('Responsable (facultatif)'), { target: { value: 'Équipe Nexus' } });
    fireEvent.change(screen.getByLabelText(/Avancement/), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une tâche' }));
    expect(await screen.findByText('Livrer la version')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:gantt'))?.value).toMatchObject([
      expect.objectContaining({ name: 'Livrer la version', start: '2027-03-10', end: '2027-03-20', owner: 'Équipe Nexus', progress: 45 }),
    ]));

    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Nom de la tâche'), { target: { value: 'Livrer Nexus' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:gantt'))?.value).toMatchObject([
      expect.objectContaining({ name: 'Livrer Nexus', progress: 45 }),
    ]));

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:gantt'))?.value).toEqual([]));
  });

  it('creates a goal, increments and decrements progress, then deletes it', async () => {
    render(<GoalTool moduleId="goals" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’objectif'), { target: { value: 'Lire 10 livres' } });
    fireEvent.change(screen.getByPlaceholderText('Cible à atteindre'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’objectif' }));
    expect(await screen.findByText('Lire 10 livres')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+' }));
    await waitFor(async () => expect((await db.settings.get('module-data:goals'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Lire 10 livres', current: 1, target: 10 }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: '−' }));
    await waitFor(async () => expect((await db.settings.get('module-data:goals'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Lire 10 livres', current: 0 }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:goals'))?.value).toEqual([]));
  });

  it('tracks daily water intake and persists goal changes', async () => {
    render(<WaterTool />);
    fireEvent.click(await screen.findByRole('button', { name: '+ Ajouter un verre' }));
    await waitFor(async () => {
      const value = (await db.settings.get('module-data:water'))?.value as { goal: number; days: Array<{ count: number }> };
      expect(value.days[0]?.count).toBe(1);
      expect(value.goal).toBe(8);
    });
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '10' } });
    await waitFor(async () => expect((await db.settings.get('module-data:water'))?.value).toMatchObject({ goal: 10 }));
  });

  it('persists task priority, deadline and tags, then filters by metadata and status', async () => {
    render(<TaskTool />);
    fireEvent.change(await screen.findByLabelText('Titre de la tâche'), { target: { value: 'Préparer la livraison' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'haute' } });
    fireEvent.change(screen.getByLabelText('Échéance'), { target: { value: '2027-04-15' } });
    fireEvent.change(screen.getByPlaceholderText('Tags séparés par des virgules'), { target: { value: 'release, urgent' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la tâche' }));

    await waitFor(async () => expect((await db.settings.get('module-data:tasks'))?.value).toMatchObject([
      expect.objectContaining({
        title: 'Préparer la livraison',
        priority: 'haute',
        dueDate: '2027-04-15',
        tags: ['release', 'urgent'],
      }),
    ]));
    fireEvent.change(screen.getByPlaceholderText('Rechercher une tâche…'), { target: { value: 'urgent' } });
    expect(screen.getByText('Préparer la livraison')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Statut de Préparer la livraison'), { target: { value: 'done' } });
    fireEvent.change(screen.getByRole('combobox', { name: '' }), { target: { value: 'todo' } });
    expect(screen.getByText('Aucune tâche pour ces critères.')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: '' }), { target: { value: 'done' } });
    expect(screen.getByText('Préparer la livraison')).toBeTruthy();
  });

  it('keeps goal progress within its target and water intake within zero and goal limits', async () => {
    render(<GoalTool moduleId="goals" />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’objectif'), { target: { value: 'Une seule étape' } });
    fireEvent.change(screen.getByPlaceholderText('Cible à atteindre'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’objectif' }));
    fireEvent.click(await screen.findByRole('button', { name: '+' }));
    fireEvent.click(screen.getByRole('button', { name: '+' }));
    await waitFor(async () => expect((await db.settings.get('module-data:goals'))?.value).toMatchObject([
      expect.objectContaining({ title: 'Une seule étape', current: 1, target: 1 }),
    ]));

    cleanup();
    await db.delete();
    await db.open();
    render(<WaterTool />);
    fireEvent.click(await screen.findByRole('button', { name: '−' }));
    await waitFor(async () => expect((await db.settings.get('module-data:water'))?.value).toMatchObject({
      days: [expect.objectContaining({ count: 0 })],
    }));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '99' } });
    await waitFor(async () => expect((await db.settings.get('module-data:water'))?.value).toMatchObject({ goal: 30 }));
  });

});
