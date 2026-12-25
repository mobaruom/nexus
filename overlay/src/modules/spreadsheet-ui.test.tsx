// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import SpreadsheetTool from './SpreadsheetTool';

describe('Nexus spreadsheet interface', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('edits cells and calculates a French formula in the real grid', async () => {
    render(<SpreadsheetTool />);
    const first = await screen.findByLabelText('Cellule A1');
    fireEvent.change(first, { target: { value: '10' } });
    const second = screen.getByLabelText('Cellule A2');
    fireEvent.focus(second);
    fireEvent.change(second, { target: { value: '15' } });
    const third = screen.getByLabelText('Cellule A3');
    fireEvent.focus(third);
    fireEvent.change(third, { target: { value: '=SOMME(A1:A2)' } });
    await waitFor(() => expect(screen.getByText('25', { selector: 'span.text-emerald-300' })).toBeTruthy(), { timeout: 15000 });
    await waitFor(async () => {
      const row = await db.settings.get('module-data:spreadsheet');
      expect(row?.value).toMatchObject({
        sheets: [expect.objectContaining({ cells: expect.objectContaining({ '0,0': '10', '1,0': '15', '2,0': '=SOMME(A1:A2)' }) })],
      });
    });
  }, 20000);
});
