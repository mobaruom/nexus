// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import CalendarTool from './CalendarTool';

const today = () => { const date = new Date(); return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'); };

describe('Nexus calendar views', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates an event and shows it in week and day views', async () => {
    render(<CalendarTool />);
    fireEvent.change(await screen.findByPlaceholderText('Nom de l’événement'), { target: { value: 'Rendez-vous' } });
    fireEvent.change(screen.getByDisplayValue(today()), { target: { value: today() } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter l’événement' }));
    expect(await screen.findByText('Rendez-vous')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Semaine' }));
    expect(screen.getAllByText('Rendez-vous').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Jour' }));
    expect(screen.getAllByText('Rendez-vous').length).toBeGreaterThan(0);
    await waitFor(async () => {
      const row = await db.settings.get('module-data:calendar');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'Rendez-vous', date: today() })]);
    });
  });
});
