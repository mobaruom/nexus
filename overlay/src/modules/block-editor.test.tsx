// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import BlockEditor from './BlockEditor';

describe('Nexus block editor', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('creates a table block and persists its cells', async () => {
    render(<BlockEditor />);
    fireEvent.click(await screen.findByRole('button', { name: '+ Bloc' }));
    fireEvent.click(screen.getAllByRole('button', { name: '/' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Tableau' }));
    fireEvent.change(screen.getByPlaceholderText(/Collez des cellules/), { target: { value: 'Nom\tValeur\nA\t10' } });
    await waitFor(async () => {
      const row = await db.settings.get('module-data:block-editor');
      expect(row?.value).toMatchObject([expect.objectContaining({ type: 'table', text: 'Nom\tValeur\nA\t10' })]);
    });
    expect(screen.getByText('Nom')).toBeTruthy();
    expect(screen.getByText('Valeur')).toBeTruthy();
  });
});
