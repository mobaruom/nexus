// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import StructuredTool from './StructuredTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus structured tools — specialized workflows', () => {
  it('routine: tracks completed steps, persists progress, edits and deletes', async () => {
    const { container } = render(<StructuredTool moduleId="routine" />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    fireEvent.change(screen.getByPlaceholderText('Matin, soir, sport…'), { target: { value: 'Routine du matin' } });
    fireEvent.change(screen.getByPlaceholderText('Une étape par ligne…'), { target: { value: 'Boire de l’eau\nFaire son lit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la routine' }));

    const routine = await screen.findByText('Routine du matin');
    const card = routine.closest('section') as HTMLElement;
    fireEvent.click(card.querySelector('input[type="checkbox"]') as HTMLInputElement);

    await waitFor(async () => {
      const row = await db.settings.get('module-data:routine');
      expect((row?.value as Array<{ completed: string[] }>)[0].completed).toEqual(['0']);
    });
    await waitFor(() => expect(screen.getByText('1/2')).toBeTruthy());

    fireEvent.click(within(card).getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Matin, soir, sport…'), { target: { value: 'Routine actualisée' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const updatedCard = (await screen.findByText('Routine actualisée')).closest('section') as HTMLElement;
    fireEvent.click(within(updatedCard).getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:routine'))?.value).toEqual([]));
  });

  it('weekly planner: creates, edits and deletes a scheduled activity', async () => {
    const { container } = render(<StructuredTool moduleId="weekly-planner" />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    fireEvent.change(screen.getByLabelText('Jour'), { target: { value: 'Mardi' } });
    fireEvent.change(screen.getByPlaceholderText('Ex. 09:00–10:00'), { target: { value: '09:00–10:00' } });
    fireEvent.change(screen.getByPlaceholderText('Activité prévue'), { target: { value: 'Réviser le BTS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au planning' }));

    const activity = await screen.findByText('Réviser le BTS');
    const card = activity.closest('article') as HTMLElement;
    await waitFor(async () => {
      const row = await db.settings.get('module-data:weekly-planner');
      expect((row?.value as Array<{ values: Record<string, string> }>)[0].values).toMatchObject({
        day: 'Mardi', time: '09:00–10:00', activity: 'Réviser le BTS',
      });
    });

    fireEvent.click(within(card).getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Activité prévue'), { target: { value: 'Réviser le management' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    const edited = await screen.findByText('Réviser le management');
    fireEvent.click(within(edited.closest('article') as HTMLElement).getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:weekly-planner'))?.value).toEqual([]));
  });

  it('wiki: creates linked pages, resolves backlinks and opens a linked page for editing', async () => {
    const { container } = render(<StructuredTool moduleId="wiki" />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    fireEvent.change(screen.getByPlaceholderText('Titre'), { target: { value: 'Page A' } });
    fireEvent.change(screen.getByPlaceholderText('Contenu de la page…'), { target: { value: 'Contenu initial' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la page' }));
    expect(await screen.findByText('Page A')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Titre'), { target: { value: 'Page B' } });
    fireEvent.change(screen.getByPlaceholderText('Liens ou références'), { target: { value: 'Page A' } });
    fireEvent.change(screen.getByPlaceholderText('Contenu de la page…'), { target: { value: 'Contenu de B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer la page' }));

    const pageB = await screen.findByText('Page B');
    const articleB = pageB.closest('article') as HTMLElement;
    expect(within(articleB).getByRole('button', { name: 'Page A' })).toBeTruthy();
    const articleA = Array.from(container.querySelectorAll('article')).find(article => article.querySelector('h3')?.textContent === 'Page A') as HTMLElement;
    expect(within(articleA).getByText('Liens entrants : Page B')).toBeTruthy();

    fireEvent.click(within(articleB).getByRole('button', { name: 'Page A' }));
    fireEvent.change(screen.getByPlaceholderText('Contenu de la page…'), { target: { value: 'Page A mise à jour' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:wiki'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows.find(row => row.values.title === 'Page A')?.values.content).toBe('Page A mise à jour');
    });
  });
  it('sleep tracker calculates an overnight duration across midnight and persists the entry', async () => {
    const { container } = render(<StructuredTool moduleId="sleep" />);
    await waitFor(() => expect(container.textContent).not.toContain('Chargement…'));

    fireEvent.change(screen.getByPlaceholderText('Heure de coucher'), { target: { value: '22:30' } });
    fireEvent.change(screen.getByPlaceholderText('Heure de lever'), { target: { value: '06:15' } });
    fireEvent.change(screen.getByLabelText('Qualité'), { target: { value: 'Bonne' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText('Durée : 7 h 45 min')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:sleep'))?.value).toMatchObject([
      expect.objectContaining({ values: { bed: '22:30', wake: '06:15', quality: 'Bonne' } }),
    ]));
  });


  it('reading tracker calculates progress and caps it at 100 percent', async () => {
    render(<StructuredTool moduleId="reading" />);
    await screen.findByPlaceholderText('Titre du livre');

    fireEvent.change(screen.getByPlaceholderText('Titre du livre'), { target: { value: 'Le Petit Prince' } });
    fireEvent.change(screen.getByPlaceholderText('Pages lues'), { target: { value: '15' } });
    fireEvent.change(screen.getByPlaceholderText('Nombre total de pages'), { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('15/30 pages · 50%')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText('Titre du livre'), { target: { value: 'Livre terminé' } });
    fireEvent.change(screen.getByPlaceholderText('Pages lues'), { target: { value: '350' } });
    fireEvent.change(screen.getByPlaceholderText('Nombre total de pages'), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('350/300 pages · 100%')).toBeTruthy();

    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:reading'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows).toHaveLength(2);
      expect(rows.find(row => row.values.book === 'Le Petit Prince')?.values).toMatchObject({ pages: '15', totalPages: '30' });
    });
  });

  it('mood tracker renders the correct chart levels for persisted daily entries', async () => {
    render(<StructuredTool moduleId="mood" />);
    await screen.findByPlaceholderText('Date');

    fireEvent.change(screen.getByPlaceholderText('Date'), { target: { value: '2026-12-25' } });
    fireEvent.change(screen.getByLabelText('Humeur'), { target: { value: '2 — Basse' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    fireEvent.change(screen.getByPlaceholderText('Date'), { target: { value: '2026-12-26' } });
    fireEvent.change(screen.getByLabelText('Humeur'), { target: { value: '5 — Très bonne' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:mood'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows).toHaveLength(2);
      expect(rows.map(row => row.values.mood)).toEqual(['5 — Très bonne', '2 — Basse']);
    });

    const chart = screen.getByText('Humeur récente').parentElement as HTMLElement;
    const barHeights = Array.from(chart.querySelectorAll('div[style*="height"]')).map(bar => (bar as HTMLElement).style.height);
    expect(barHeights).toEqual(['40%', '100%']);
  });

  it('does not persist a blank structured record', async () => {
    render(<StructuredTool moduleId="sport" />);
    await screen.findByPlaceholderText('Musculation, course…');
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect((await db.settings.get('module-data:sport'))?.value).toBeUndefined();
  });


  it('sport log stores numeric training details and filters entries by search', async () => {
    render(<StructuredTool moduleId="sport" />);
    await screen.findByPlaceholderText('Musculation, course…');

    fireEvent.change(screen.getByPlaceholderText('Musculation, course…'), { target: { value: 'Musculation' } });
    fireEvent.change(screen.getByPlaceholderText('Minutes'), { target: { value: '45' } });
    fireEvent.change(screen.getByPlaceholderText('Calories (facultatif)'), { target: { value: '320' } });
    fireEvent.change(screen.getByPlaceholderText('Exercices, ressenti…'), { target: { value: 'Séance haut du corps' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText('Musculation')).toBeTruthy();
    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:sport'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows[0].values).toMatchObject({ type: 'Musculation', duration: '45', calories: '320', note: 'Séance haut du corps' });
    });

    fireEvent.change(screen.getByPlaceholderText('Rechercher…'), { target: { value: 'natation' } });
    expect(await screen.findByText('Aucun élément enregistré.')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Rechercher…'), { target: { value: 'haut du corps' } });
    expect(await screen.findByText('Séance haut du corps')).toBeTruthy();
  });

  it('food diary stores a selected meal and its details independently', async () => {
    render(<StructuredTool moduleId="food" />);
    await screen.findByPlaceholderText('Aliments consommés');

    fireEvent.change(screen.getByLabelText('Repas'), { target: { value: 'Déjeuner' } });
    fireEvent.change(screen.getByPlaceholderText('Aliments consommés'), { target: { value: 'Riz, légumes et poulet' } });
    fireEvent.change(screen.getByPlaceholderText('Calories estimées'), { target: { value: '650' } });
    fireEvent.change(screen.getByPlaceholderText('Notes'), { target: { value: 'Repas maison' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText('Riz, légumes et poulet')).toBeTruthy();
    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:food'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows).toHaveLength(1);
      expect(rows[0].values).toMatchObject({ meal: 'Déjeuner', food: 'Riz, légumes et poulet', calories: '650', note: 'Repas maison' });
    });
  });

  it('study plan saves a revision session and supports updating its objective', async () => {
    render(<StructuredTool moduleId="study-plan" />);
    await screen.findByPlaceholderText('Matière');

    fireEvent.change(screen.getByPlaceholderText('Matière'), { target: { value: 'Management' } });
    fireEvent.change(screen.getByPlaceholderText('Date de révision'), { target: { value: '2027-01-12' } });
    fireEvent.change(screen.getByPlaceholderText('Durée'), { target: { value: '60' } });
    fireEvent.change(screen.getByPlaceholderText('Ce que je dois réviser…'), { target: { value: 'Relire le chapitre 3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByText('Relire le chapitre 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Ce que je dois réviser…'), { target: { value: 'Faire les exercices du chapitre 3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(async () => {
      const rows = (await db.settings.get('module-data:study-plan'))?.value as Array<{ values: Record<string, string> }>;
      expect(rows).toHaveLength(1);
      expect(rows[0].values).toMatchObject({ subject: 'Management', date: '2027-01-12', duration: '60', goal: 'Faire les exercices du chapitre 3' });
    });
  });

  it('gratitude journal persists dated positive notes and supports search', async () => {
    render(<StructuredTool moduleId="gratitude" />);
    await screen.findByPlaceholderText('Date');
    fireEvent.change(screen.getByPlaceholderText('Date'), { target: { value: '2026-12-29' } });
    fireEvent.change(screen.getByPlaceholderText('Trois choses positives aujourd’hui…'), { target: { value: 'Famille, santé, réussite' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText('Famille, santé, réussite')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Rechercher…'), { target: { value: 'santé' } });
    expect(screen.getByText('Famille, santé, réussite')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:gratitude'))?.value).toMatchObject([
      expect.objectContaining({ values: { date: '2026-12-29', positive: 'Famille, santé, réussite' } }),
    ]));
  });

  it('library catalog edits a book status and deletes the record', async () => {
    render(<StructuredTool moduleId="library" />);
    await screen.findByPlaceholderText('Titre du livre');
    fireEvent.change(screen.getByPlaceholderText('Titre du livre'), { target: { value: 'Les Misérables' } });
    fireEvent.change(screen.getByPlaceholderText('Auteur'), { target: { value: 'Victor Hugo' } });
    fireEvent.change(screen.getByLabelText('Statut'), { target: { value: 'En cours' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText(/Les Misérables/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByLabelText('Statut'), { target: { value: 'Terminé' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:library'))?.value).toMatchObject([
      expect.objectContaining({ values: { title: 'Les Misérables', author: 'Victor Hugo', status: 'Terminé' } }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:library'))?.value).toEqual([]));
  });

  it('progress tracker updates a skill level and preserves its evidence', async () => {
    render(<StructuredTool moduleId="progress" />);
    await screen.findByPlaceholderText('Compétence à développer');
    fireEvent.change(screen.getByPlaceholderText('Compétence à développer'), { target: { value: 'Prise de parole' } });
    fireEvent.change(screen.getByLabelText('Niveau'), { target: { value: 'En progression' } });
    fireEvent.change(screen.getByPlaceholderText('Exemple concret…'), { target: { value: 'Présentation en classe' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByText(/Prise de parole/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByLabelText('Niveau'), { target: { value: 'Maîtrisé' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:progress'))?.value).toMatchObject([
      expect.objectContaining({ values: { skill: 'Prise de parole', level: 'Maîtrisé', proof: 'Présentation en classe' } }),
    ]));
  });

});
