// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../lib/db';
import { MODULE_BY_ID } from './registry';

const audioKey = 'module-data:audio';
const voiceNotesKey = 'module-data:voice-notes';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { cleanup(); await db.delete(); });

describe('Nexus audio module variant', () => {
  it('loads and deletes audio recordings in its own namespace', async () => {
    const audioRecording = {
      id: 'audio-1',
      name: 'Enregistrement Audio',
      dataUrl: 'data:audio/webm;base64,AA==',
      createdAt: '2026-12-26T10:00:00.000Z',
      duration: 12,
    };
    const voiceRecording = {
      id: 'voice-1',
      name: 'Note vocale distincte',
      dataUrl: 'data:audio/webm;base64,AQ==',
      createdAt: '2026-12-26T10:01:00.000Z',
      duration: 8,
    };
    await db.settings.put({ key: audioKey, value: [audioRecording] });
    await db.settings.put({ key: voiceNotesKey, value: [voiceRecording] });

    const AudioModule = MODULE_BY_ID.get('audio')!.component;
    render(<AudioModule moduleId="audio" />);

    expect(await screen.findByText('Enregistrement Audio')).toBeTruthy();
    expect(screen.queryByText('Note vocale distincte')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));

    await waitFor(async () => {
      expect((await db.settings.get(audioKey))?.value).toEqual([]);
      expect((await db.settings.get(voiceNotesKey))?.value).toEqual([voiceRecording]);
    });
  });
});
