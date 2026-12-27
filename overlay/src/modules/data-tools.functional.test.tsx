// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import FormsTool from './FormsTool';
import PollTool from './PollTool';
import CsvTool from './CsvTool';
import FilterTool from './FilterTool';
import PivotTool from './PivotTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus data tools — functional flows', () => {
  it('builds a required form, validates it and stores a response', async () => {
    render(<FormsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du champ'), { target: { value: 'Nom complet' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remplir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText(/Champ obligatoire/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Nom complet/), { target: { value: 'Ada Lovelace' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    await waitFor(async () => {
      const saved = (await db.settings.get('module-data:forms'))?.value as { fields: Array<{ id: string; name: string }>; submissions: Array<{ values: Record<string, string> }> };
      expect(saved.fields).toHaveLength(1);
      expect(saved.fields[0].name).toBe('Nom complet');
      expect(saved.submissions).toHaveLength(1);
      expect(saved.submissions[0].values[saved.fields[0].id]).toBe('Ada Lovelace');
    });
    expect(await screen.findByText(/Ada Lovelace/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Construire' }));
    fireEvent.change(screen.getByPlaceholderText('Nom du champ'), { target: { value: 'E-mail' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));
    await waitFor(async () => expect((await db.settings.get('module-data:forms'))?.value).toMatchObject({
      fields: [expect.objectContaining({ name: 'Nom complet' }), expect.objectContaining({ name: 'E-mail', type: 'email' })],
      submissions: [expect.objectContaining({ values: expect.any(Object) })],
    }));
  });

  it('creates a poll, records a vote and deletes it', async () => {
    render(<PollTool />);
    fireEvent.change(await screen.findByPlaceholderText('Question du sondage'), { target: { value: 'Choix du projet ?' } });
    fireEvent.change(screen.getByPlaceholderText('Une option par ligne (minimum 2)'), { target: { value: 'Option A\nOption B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le sondage' }));
    expect(await screen.findByText('Choix du projet ?')).toBeTruthy();
    const option = screen.getByLabelText('Option A');
    fireEvent.click(option);
    fireEvent.click(screen.getByRole('button', { name: 'Voter' }));
    await waitFor(async () => expect((await db.settings.get('module-data:polls'))?.value).toMatchObject([
      expect.objectContaining({ question: 'Choix du projet ?', options: expect.arrayContaining([expect.objectContaining({ label: 'Option A', votes: 1 })]) }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:polls'))?.value).toEqual([]));
  });

  it('imports CSV rows and persists headers and values', async () => {
    render(<CsvTool moduleId="csv-import" />);
    const file = new File(['Nom;Montant\nAlice;12\nBob;8'], 'donnees.csv', { type: 'text/csv' });
    fireEvent.change(await screen.findByLabelText(/Importer un fichier CSV/) as HTMLInputElement, { target: { files: [file] } });
    await waitFor(async () => expect((await db.settings.get('module-data:csv-import'))?.value).toMatchObject({
      headers: ['Nom', 'Montant'],
      rows: [expect.objectContaining({ Nom: 'Alice', Montant: '12' }), expect.objectContaining({ Nom: 'Bob', Montant: '8' })],
    }));
    expect(await screen.findByText('Alice')).toBeTruthy();
  });

  it('filters imported rows and sorts the visible results', async () => {
    await db.settings.put({ key: 'module-data:csv-import', value: { headers: ['Nom', 'Ville'], rows: [{ Nom: 'Alice', Ville: 'Marseille' }, { Nom: 'Bob', Ville: 'Paris' }, { Nom: 'Chloé', Ville: 'Marseille' }] } });
    render(<FilterTool />);
    const search = await screen.findByPlaceholderText('Valeur à rechercher…');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Ville' } });
    fireEvent.change(search, { target: { value: 'marseille' } });
    expect(screen.getByText((_, element) => element?.tagName === 'P' && (element.textContent ?? '').includes('2 / 3 ligne(s)'))).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
    expect(screen.queryByText('Bob')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Trier A → Z' }));
    expect(screen.getByText('Chloé')).toBeTruthy();
  });

  it('aggregates imported numeric values by category', async () => {
    await db.settings.put({ key: 'module-data:csv-import', value: { headers: ['Catégorie', 'Montant'], rows: [{ Catégorie: 'A', Montant: '10' }, { Catégorie: 'A', Montant: '20' }, { Catégorie: 'B', Montant: '5' }] } });
    render(<PivotTool />);
    fireEvent.change(await screen.findByLabelText('Calcul'), { target: { value: 'sum' } });
    expect(screen.getByText('30')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Calcul'), { target: { value: 'average' } });
    expect(screen.getByText('15')).toBeTruthy();
  });
  it('validates numeric and required checkbox fields before storing a response', async () => {
    render(<FormsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du champ'), { target: { value: 'Montant' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'number' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));

    fireEvent.change(screen.getByPlaceholderText('Nom du champ'), { target: { value: 'Confirmation' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'checkbox' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remplir' }));

    fireEvent.change(screen.getByLabelText(/Montant/), { target: { value: 'pas un nombre' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText('Nombre invalide')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Montant/), { target: { value: '42.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText('Case obligatoire')).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    await waitFor(async () => {
      const saved = (await db.settings.get('module-data:forms'))?.value as {
        fields: Array<{ id: string; name: string }>;
        submissions: Array<{ values: Record<string, string> }>;
      };
      expect(saved.submissions).toHaveLength(1);
      const amount = saved.fields.find(field => field.name === 'Montant');
      const confirmation = saved.fields.find(field => field.name === 'Confirmation');
      expect(saved.submissions[0].values[amount!.id]).toBe('42.5');
      expect(saved.submissions[0].values[confirmation!.id]).toBe('true');
    });
  });

  it('validates email fields before accepting a form response', async () => {
    render(<FormsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du champ'), { target: { value: 'E-mail' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remplir' }));

    fireEvent.change(screen.getByLabelText(/E-mail/), { target: { value: 'pas-une-adresse' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    expect(await screen.findByText('Adresse e-mail invalide')).toBeTruthy();
    expect((await db.settings.get('module-data:forms'))?.value).toMatchObject({ submissions: [] });

    fireEvent.change(screen.getByLabelText(/E-mail/), { target: { value: 'ada@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
    await waitFor(async () => expect((await db.settings.get('module-data:forms'))?.value).toMatchObject({
      submissions: [expect.objectContaining({ values: expect.any(Object) })],
    }));
  });

  it('parses quoted CSV delimiters, commas and escaped quotes without corrupting values', async () => {
    render(<CsvTool moduleId="csv-import" />);
    const file = new File([
      'Nom;Note\n"Doe, Jane";"A; B"\n"Alex ""Ace""";"ligne 2"',
    ], 'valeurs.csv', { type: 'text/csv' });
    fireEvent.change(await screen.findByLabelText(/Importer un fichier CSV/) as HTMLInputElement, { target: { files: [file] } });

    await waitFor(async () => expect((await db.settings.get('module-data:csv-import'))?.value).toMatchObject({
      headers: ['Nom', 'Note'],
      rows: [
        { Nom: 'Doe, Jane', Note: 'A; B' },
        { Nom: 'Alex "Ace"', Note: 'ligne 2' },
      ],
    }));
    expect(await screen.findByText('Doe, Jane')).toBeTruthy();
    expect(screen.getByText('Alex "Ace"')).toBeTruthy();
  });

  it('keeps votes isolated between polls and deletes only the selected poll', async () => {
    render(<PollTool />);
    fireEvent.change(await screen.findByPlaceholderText('Question du sondage'), { target: { value: 'Premier choix ?' } });
    fireEvent.change(screen.getByPlaceholderText('Une option par ligne (minimum 2)'), { target: { value: 'A\nB' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le sondage' }));

    fireEvent.change(screen.getByPlaceholderText('Question du sondage'), { target: { value: 'Second choix ?' } });
    fireEvent.change(screen.getByPlaceholderText('Une option par ligne (minimum 2)'), { target: { value: 'Oui\nNon' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le sondage' }));

    const first = (await screen.findByText('Premier choix ?')).closest('li') as HTMLElement;
    const second = (await screen.findByText('Second choix ?')).closest('li') as HTMLElement;
    fireEvent.click(within(first).getByLabelText('A'));
    fireEvent.click(within(first).getByRole('button', { name: 'Voter' }));

    await waitFor(async () => {
      const polls = (await db.settings.get('module-data:polls'))?.value as Array<{ question: string; options: Array<{ label: string; votes: number }> }>;
      expect(polls.find(poll => poll.question === 'Premier choix ?')?.options).toMatchObject([
        expect.objectContaining({ label: 'A', votes: 1 }),
        expect.objectContaining({ label: 'B', votes: 0 }),
      ]);
      expect(polls.find(poll => poll.question === 'Second choix ?')?.options).toMatchObject([
        expect.objectContaining({ label: 'Oui', votes: 0 }),
        expect.objectContaining({ label: 'Non', votes: 0 }),
      ]);
    });

    fireEvent.click(within(first).getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => {
      const polls = (await db.settings.get('module-data:polls'))?.value as Array<{ question: string }>;
      expect(polls.map(poll => poll.question)).toEqual(['Second choix ?']);
    });
    expect(within(second).getByText('Second choix ?')).toBeTruthy();
  });

  it('exports form responses as escaped CSV', async () => {
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:test-form-export') as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as typeof URL.revokeObjectURL;
    const click = HTMLAnchorElement.prototype.click;
    const clicked = vi.fn();
    HTMLAnchorElement.prototype.click = clicked;
    try {
      render(<FormsTool />);
      fireEvent.change(await screen.findByPlaceholderText('Nom du champ'), { target: { value: 'Commentaire' } });
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter le champ' }));
      fireEvent.click(screen.getByRole('button', { name: 'Remplir' }));
      fireEvent.change(await screen.findByLabelText(/Commentaire/), { target: { value: 'Texte avec; séparateur et "guillemets"' } });
      fireEvent.click(screen.getByRole('button', { name: 'Envoyer la réponse' }));
      fireEvent.click(screen.getByRole('button', { name: /Réponses/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Exporter CSV' }));
      expect(clicked).toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: 'text/csv;charset=utf-8' }));
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });

});
