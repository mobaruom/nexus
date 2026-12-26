// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import AlarmTool from './AlarmTool';
import PomodoroTool from './PomodoroTool';
import StopwatchTool from './StopwatchTool';
import TimerTool from './TimerTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); vi.useRealTimers(); await db.delete(); });

describe('Nexus time tools — functional flows', () => {
  it('creates, persists and deletes an alarm', async () => {
    const { container } = render(<AlarmTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom du rappel'), { target: { value: 'Réunion Nexus' } });
    fireEvent.change(container.querySelector('input[type="time"]') as HTMLInputElement, { target: { value: '09:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’alarme' }));
    expect(await screen.findByText('Réunion Nexus')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:alarms'))?.value).toMatchObject([
      expect.objectContaining({ label: 'Réunion Nexus', triggered: false }),
    ]));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:alarms'))?.value).toEqual([]));
  });

  it('switches Pomodoro mode and applies a custom focus duration', async () => {
    render(<PomodoroTool />);
    expect(await screen.findByText('25:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByText('05:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Concentration' }));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '30' } });
    expect(screen.getByText('30:00')).toBeTruthy();
    expect(screen.getByText('0 session(s) terminée(s) enregistrée(s)')).toBeTruthy();
  });

  it('selects and resets a timer preset', () => {
    render(<TimerTool />);
    fireEvent.click(screen.getByRole('button', { name: '10 min' }));
    expect(screen.getByText('10:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(screen.getByText('10:00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeTruthy();
  });

  it('starts, records a lap, pauses and resets the stopwatch', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
    render(<StopwatchTool />);
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    vi.advanceTimersByTime(120);
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    expect(screen.getByText('Tours')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Reprendre' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser' }));
    expect(screen.queryByText('Tours')).toBeNull();
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeTruthy();
  });
});
