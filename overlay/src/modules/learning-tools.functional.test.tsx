// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import FlashcardsTool from './FlashcardsTool';
import QuizTool from './QuizTool';
import VocabularyTool from './VocabularyTool';
import ConjugationTool from './ConjugationTool';
import SpellcheckTool from './SpellcheckTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus learning tools — functional flows', () => {
  it('creates a flashcard, reveals its answer and schedules it as mastered', async () => {
    render(<FlashcardsTool />);
    fireEvent.click(await screen.findByRole('button', { name: 'Gérer les cartes' }));
    fireEvent.change(screen.getByPlaceholderText('Recto de la carte…'), { target: { value: 'Capitale de la France ?' } });
    fireEvent.change(screen.getByPlaceholderText('Verso de la carte…'), { target: { value: 'Paris' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter une carte' }));
    await waitFor(async () => expect((await db.settings.get('module-data:flashcards'))?.value).toMatchObject([
      expect.objectContaining({ front: 'Capitale de la France ?', back: 'Paris', box: 0 }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Mode révision' }));
    fireEvent.click(screen.getByText('Capitale de la France ?'));
    expect(screen.getByText('Paris')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Maîtrisé' }));
    await waitFor(async () => expect((await db.settings.get('module-data:flashcards'))?.value).toMatchObject([
      expect.objectContaining({ box: 1 }),
    ]));
  });

  it('creates quiz questions and scores a completed attempt', async () => {
    render(<QuizTool />);
    fireEvent.change(await screen.findByPlaceholderText('Énoncé de la question'), { target: { value: '2 + 2 ?' } });
    fireEvent.change(screen.getByPlaceholderText('Une réponse possible par ligne (minimum 2)'), { target: { value: '3\n4' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la question' }));
    await waitFor(async () => expect((await db.settings.get('module-data:quiz'))?.value).toMatchObject([
      expect.objectContaining({ question: '2 + 2 ?', correct: 1, options: ['3', '4'] }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le quiz' }));
    fireEvent.click(screen.getByRole('button', { name: '4' }));
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    expect(await screen.findByText('1 / 1')).toBeTruthy();
  });

  it('creates, searches, reveals, edits and deletes vocabulary entries', async () => {
    render(<VocabularyTool />);
    fireEvent.change(await screen.findByPlaceholderText('Mot ou expression'), { target: { value: 'apple' } });
    fireEvent.change(screen.getByPlaceholderText('Traduction'), { target: { value: 'pomme' } });
    fireEvent.change(screen.getByPlaceholderText('Exemple d’utilisation (facultatif)'), { target: { value: 'An apple' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au vocabulaire' }));
    expect(await screen.findByText('apple')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Afficher la traduction' }));
    expect(screen.getByText('pomme')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Rechercher un mot…'), { target: { value: 'apple' } });
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    fireEvent.change(screen.getByPlaceholderText('Traduction'), { target: { value: 'une pomme' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:vocabulary'))?.value).toMatchObject([
      expect.objectContaining({ word: 'apple', translation: 'une pomme' }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:vocabulary'))?.value).toEqual([]));
  });

  it('conjugates irregular and regular verbs across tenses', () => {
    render(<ConjugationTool />);
    expect(screen.getByText('je suis')).toBeTruthy();
    fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'Futur simple' } });
    expect(screen.getByText('je serai')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Ou saisir un verbe régulier…'), { target: { value: 'chanter' } });
    expect(screen.getAllByText('chante').length).toBe(2);
    expect(screen.getByText('chantons')).toBeTruthy();
  });

  it('auto-saves text and displays accurate word and character counts', async () => {
    render(<SpellcheckTool />);
    const editor = await screen.findByPlaceholderText('Collez votre texte ici. La vérification orthographique du navigateur soulignera les mots suspects…');
    fireEvent.change(editor, { target: { value: 'Bonjour Nexus\nTests locaux' } });
    expect(screen.getByText((_, element) => element?.tagName === 'SPAN' && /4\\s+mot\\(s\\)\\s+·\\s+26\\s+caractère\\(s\\)/.test(element.textContent ?? ''))).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:spellcheck'))?.value).toBe('Bonjour Nexus\nTests locaux'));
  });
});
