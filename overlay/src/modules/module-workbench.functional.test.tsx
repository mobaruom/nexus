// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { Tool } from './ModuleWorkbench';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

const enter = (placeholder: string, value: string) => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Nexus utility tools — functional interactions', () => {
  it('counts words, characters, sentences and paragraphs', () => {
    render(<Tool id="word-counter" />);
    enter('Saisissez votre texte…', 'Bonjour tout le monde.\n\nDeuxième phrase !');
    expect(Array.from(document.querySelectorAll('.text-xl')).map(node => node.textContent)).toEqual(['6', '41', '2', '2', '1 min']);
  });

  it('converts text case', () => {
    render(<Tool id="case-converter" />);
    enter('Texte à transformer…', 'bonjour nexus');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'uppercase' } });
    click('Transformer');
    expect(screen.getByText('BONJOUR NEXUS')).toBeTruthy();
  });

  it('generates a password with the selected length', () => {
    render(<Tool id="passwords" />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '24' } });
    click('Générer');
    const output = document.querySelector('.whitespace-pre-wrap');
    expect(output?.textContent).toHaveLength(24);
  });

  it('calculates and records arithmetic', async () => {
    render(<Tool id="calculator" />);
    enter('Premier nombre', '12');
    enter('Deuxième nombre', '3');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '+' } });
    click('Calculer');
    expect(screen.getByText('15')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:utility-history:calculator'))?.value).toContain('12 + 3 = 15'));
  });

  it('calculates BMI from kilograms and centimetres', () => {
    render(<Tool id="bmi" />);
    enter('Poids en kg', '65');
    enter('Taille en cm', '185');
    click('Calculer mon IMC');
    expect(document.body.textContent).toContain('IMC 19.0');
  });

  it('calculates a loan payment and amortization schedule', () => {
    render(<Tool id="loan" />);
    enter('Capital emprunté (€)', '10000');
    enter('Taux annuel (%)', '0');
    enter('Durée en années', '2');
    click('Calculer le prêt');
    expect(document.body.textContent).toContain('Mensualité');
    expect(document.body.textContent).toContain('M1');
    expect(document.body.textContent).toContain('500');
  });

  it('calculates compound interest with monthly contributions', () => {
    render(<Tool id="interest" />);
    enter('Capital initial (€)', '1000');
    enter('Taux annuel (%)', '0');
    enter('Durée en années', '1');
    enter('Versement mensuel (€)', '100');
    click('Calculer');
    expect(document.body.textContent).toContain('Capital final');
    expect(document.body.textContent).toMatch(/2.{0,2}200/);
  });

  it('converts kilometres to miles', () => {
    render(<Tool id="converter" />);
    enter('Valeur à convertir', '10');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'km-mi' } });
    click('Convertir');
    expect(document.body.textContent).toContain('6,2137');
  });

  it('generates unique random numbers within the requested bounds', () => {
    render(<Tool id="random" />);
    enter('Minimum', '2');
    enter('Maximum', '8');
    enter('Quantité sans doublon', '4');
    click('Générer sans doublon');
    const values = (document.querySelector('.whitespace-pre-wrap')?.textContent ?? '').split(' | ')[0].split(' · ').map(Number);
    expect(values).toHaveLength(4);
    expect(new Set(values).size).toBe(4);
    expect(values.every(value => value >= 2 && value <= 8)).toBe(true);
  });

  it('rolls the requested number of dice', () => {
    render(<Tool id="dice" />);
    enter('Nombre de dés', '3');
    enter('Nombre de faces', '6');
    click('Lancer les dés');
    const values = (document.querySelector('.whitespace-pre-wrap')?.textContent ?? '').split(' | ')[0].split(' · ').map(Number);
    expect(values).toHaveLength(3);
    expect(values.every(value => value >= 1 && value <= 6)).toBe(true);
  });

  it('draws winners without replacement', () => {
    render(<Tool id="draw" />);
    enter('Une option par ligne…', 'Alice\nBob\nChloé');
    enter('Nombre de gagnants', '2');
    click('Tirer sans doublon');
    const winners = (document.querySelector('.whitespace-pre-wrap')?.textContent ?? '').split('\n');
    expect(winners).toHaveLength(2);
    expect(new Set(winners).size).toBe(2);
    expect(winners.every(value => ['Alice', 'Bob', 'Chloé'].includes(value))).toBe(true);
  });

  it('increments, decrements and persists the counter', async () => {
    render(<Tool id="counter" />);
    await screen.findByText('0');
    click('+');
    await waitFor(async () => expect((await db.settings.get('module-data:counter'))?.value).toBe(1));
    click('−');
    await waitFor(async () => expect((await db.settings.get('module-data:counter'))?.value).toBe(0));
    click('Réinitialiser');
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('generates the requested amount of Lorem content', () => {
    render(<Tool id="lorem" />);
    enter('Quantité à générer', '2');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'words' } });
    click('Générer');
    expect(document.querySelector('.whitespace-pre-wrap')?.textContent?.split(' ')).toHaveLength(2);
  });

  it('detects removed and added text', () => {
    render(<Tool id="text-diff" />);
    enter('Texte original…', 'alpha\nbeta');
    enter('Nouveau texte…', 'alpha\ngamma');
    expect(document.body.textContent).toContain('beta');
    expect(document.body.textContent).toContain('gamma');
    expect(document.body.textContent).toContain('−');
    expect(document.body.textContent).toContain('+');
  });

  it('generates the requested number of names', () => {
    render(<Tool id="name-generator" />);
    enter('Nombre de noms (1 à 20)', '4');
    click('Générer des noms');
    expect(document.querySelector('.whitespace-pre-wrap')?.textContent?.split('\n')).toHaveLength(4);
  });

  it('saves and removes a quote favorite', async () => {
    render(<Tool id="quotes" />);
    click('Une citation au hasard');
    const quote = document.querySelector('.whitespace-pre-wrap')?.textContent ?? '';
    expect(quote.length).toBeGreaterThan(10);
    await waitFor(() => expect((screen.getByRole('button', { name: 'Ajouter aux favoris' }) as HTMLButtonElement).disabled).toBe(false));
    click('Ajouter aux favoris');
    await waitFor(async () => expect((await db.settings.get('module-data:quote-favorites'))?.value).toContain(quote));
    await screen.findByRole('button', { name: 'Retirer' });
    click('Retirer');
    await waitFor(async () => expect((await db.settings.get('module-data:quote-favorites'))?.value).not.toContain(quote));
  });

  it('creates five valid hexadecimal palette colors', () => {
    render(<Tool id="palette" />);
    click('Créer une palette');
    const swatches = Array.from(document.querySelectorAll('button[title]')).map(button => button.getAttribute('title') ?? '');
    expect(swatches).toHaveLength(5);
    expect(swatches.every(color => /^#[0-9a-f]{6}$/i.test(color))).toBe(true);
  });

  it('asks a multiplication question and scores a correct answer', () => {
    render(<Tool id="multiplication" />);
    click('Nouvelle question');
    const match = document.body.textContent?.match(/(\d+) × (\d+)/);
    expect(match).not.toBeNull();
    enter('Votre réponse', String(Number(match?.[1]) * Number(match?.[2])));
    click('Vérifier');
    expect(document.body.textContent).toContain('Bonne réponse !');
    expect(document.body.textContent).toContain('Score : 1/1');
  });

  it('generates a project name from the supplied keyword', () => {
    render(<Tool id="project-names" />);
    enter('Mot-clé ou thème', 'Nexus');
    click('Générer');
    expect(document.querySelector('.whitespace-pre-wrap')?.textContent).toContain('Nexus');
  });

  it('generates a slogan from the supplied keyword', () => {
    render(<Tool id="slogans" />);
    enter('Mot-clé ou thème', 'Nexus');
    click('Générer');
    expect(document.querySelector('.whitespace-pre-wrap')?.textContent).toContain('Nexus');
  });
});
