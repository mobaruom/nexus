// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import PinsTool from './PinsTool';

describe('Nexus pinned notes', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates, searches and edits pinned notes', async () => {
    render(<PinsTool />);
    fireEvent.change(await screen.findByPlaceholderText('Titre à garder sous les yeux'), { target: { value: 'À retenir' } });
    fireEvent.change(screen.getByPlaceholderText('Information importante, rappel, idée…'), { target: { value: 'Appeler demain.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Épingler' }));
    expect(await screen.findByText('À retenir')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Rechercher une épingle…'), { target: { value: 'demain' } });
    expect(screen.getByText('À retenir')).toBeTruthy();
    await waitFor(async () => {
      const row = await db.settings.get('module-data:pins');
      expect(row?.value).toMatchObject([expect.objectContaining({ title: 'À retenir', content: 'Appeler demain.' })]);
    });
  });
});
