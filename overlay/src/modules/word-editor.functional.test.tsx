// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import TextEditor from './TextEditor';

describe('Nexus Word editor — functional flow', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  afterEach(async () => { cleanup(); await db.delete(); });

  it('edits rich text, updates counters and auto-saves the document', async () => {
    const { container } = render(<TextEditor />);
    const editor = await waitFor(() => {
      const element = container.querySelector('[contenteditable="true"]');
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });

    fireEvent.input(editor, { target: { innerHTML: '<p>Bonjour Nexus</p>' } });

    await waitFor(async () => {
      const saved = await db.settings.get('module-data:word');
      expect(saved?.value).toContain('Bonjour Nexus');
    });
    expect(screen.getByText(/mot\(s\)/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'DOCX' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'PDF' })).toBeTruthy();
  });
});
