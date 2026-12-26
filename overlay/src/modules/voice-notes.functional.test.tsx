// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import VoiceNotesTool from './VoiceNotesTool';

const key = 'module-data:voice-notes';
let originalMediaRecorder: PropertyDescriptor | undefined;
let originalMediaDevices: PropertyDescriptor | undefined;

class FakeMediaRecorder {
  state: 'inactive' | 'recording' = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((event: BlobEvent) => void) | null = null;
  onstop: (() => void) | null = null;

  start() {
    this.state = 'recording';
  }

  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['Nexus audio'], { type: 'audio/webm' }) } as BlobEvent);
    this.onstop?.();
  }
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  originalMediaRecorder = Object.getOwnPropertyDescriptor(window, 'MediaRecorder');
  originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
});

afterEach(async () => {
  cleanup();
  if (originalMediaRecorder) Object.defineProperty(window, 'MediaRecorder', originalMediaRecorder);
  else Reflect.deleteProperty(window, 'MediaRecorder');
  if (originalMediaDevices) Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices);
  else Reflect.deleteProperty(navigator, 'mediaDevices');
  await db.delete();
});

describe('Nexus voice notes — recording lifecycle', () => {
  it('requests microphone access only after a click, records, persists and deletes audio', async () => {
    const stopTrack = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: stopTrack }],
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });
    Object.defineProperty(window, 'MediaRecorder', {
      configurable: true,
      value: FakeMediaRecorder as unknown as typeof MediaRecorder,
    });

    const { container } = render(<VoiceNotesTool />);
    const start = await screen.findByRole('button', { name: 'Commencer à enregistrer' });
    expect(getUserMedia).not.toHaveBeenCalled();

    fireEvent.click(start);
    expect(await screen.findByText('Enregistrement en cours…')).toBeTruthy();
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });

    fireEvent.click(screen.getByRole('button', { name: 'Arrêter l’enregistrement' }));
    await waitFor(async () => {
      const saved = await db.settings.get(key);
      expect(saved?.value).toMatchObject([
        expect.objectContaining({
          name: expect.stringContaining('Note vocale'),
          dataUrl: expect.stringContaining('data:audio/webm;base64,'),
          duration: expect.any(Number),
        }),
      ]);
    });

    expect(container.querySelector('audio')?.getAttribute('src')).toContain('data:audio/webm;base64,');
    expect(stopTrack).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get(key))?.value).toEqual([]));
  });
});
