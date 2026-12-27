// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../lib/db';
import FileVaultTool from './FileVaultTool';
import CaptureTool from './CaptureTool';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Nexus storage and capture — extended workflows', () => {
  it('creates a folder, stores a file inside it and keeps root and folder views isolated', async () => {
    render(<FileVaultTool moduleId="files" />);

    fireEvent.change(await screen.findByPlaceholderText('Nom du nouveau dossier'), { target: { value: 'Cours BTS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer un dossier' }));
    expect(await screen.findByRole('button', { name: 'Cours BTS (0)' })).toBeTruthy();

    const file = new File(['contenu du cours'], 'management.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText(/Importer des fichiers/), { target: { files: [file] } });
    expect(await screen.findByText('management.txt')).toBeTruthy();

    await waitFor(async () => {
      const row = await db.settings.get('module-data:files');
      expect(row?.value).toMatchObject([expect.objectContaining({
        name: 'management.txt',
        folder: 'Cours BTS',
        dataUrl: 'data:text/plain;base64,Y29udGVudSBkdSBjb3Vycw==',
      })]);
    });

    fireEvent.click(screen.getByRole('button', { name: /Racine/ }));
    expect(screen.queryByText('management.txt')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Cours BTS/ }));
    expect(await screen.findByText('management.txt')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await waitFor(async () => expect((await db.settings.get('module-data:files'))?.value).toEqual([]));
    expect((await db.settings.get('module-data:files-folders'))?.value).toEqual(['Cours BTS']);
  });

  it('rejects non-image and oversized photo files, then stores a valid image', async () => {
    render(<FileVaultTool moduleId="photos" />);
    const picker = await screen.findByLabelText(/Ajouter des photos/) as HTMLInputElement;

    fireEvent.change(picker, { target: { files: [new File(['not an image'], 'notes.txt', { type: 'text/plain' })] } });
    expect(await screen.findByText('Sélectionnez une image.')).toBeTruthy();
    expect((await db.settings.get('module-data:photos'))?.value).toBeUndefined();

    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
    fireEvent.change(picker, { target: { files: [oversized] } });
    expect(await screen.findByText('Fichier trop volumineux : maximum 5 Mo.')).toBeTruthy();
    expect((await db.settings.get('module-data:photos'))?.value).toBeUndefined();

    fireEvent.change(picker, { target: { files: [new File(['png-data'], 'photo.png', { type: 'image/png' })] } });
    expect(await screen.findByAltText('photo.png')).toBeTruthy();
    await waitFor(async () => expect((await db.settings.get('module-data:photos'))?.value).toMatchObject([
      expect.objectContaining({ name: 'photo.png', type: 'image/png' }),
    ]));
  });

  it('captures only after user action, saves the image to Capture and Photos, and stops the stream', async () => {
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
    const getDisplayMedia = vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getDisplayMedia },
    });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 320 });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 200 });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,bmV4dXM=');

    render(<CaptureTool />);
    expect(getDisplayMedia).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Capturer un écran ou une fenêtre' }));

    await waitFor(() => expect(getDisplayMedia).toHaveBeenCalledWith({ video: true }));
    expect(await screen.findByAltText(/Capture/)).toBeTruthy();
    await waitFor(async () => {
      const captures = (await db.settings.get('module-data:capture'))?.value as Array<{ dataUrl: string }>;
      const photos = (await db.settings.get('module-data:photos'))?.value as Array<{ dataUrl: string; type: string }>;
      expect(captures).toHaveLength(1);
      expect(captures[0].dataUrl).toBe('data:image/png;base64,bmV4dXM=');
      expect(photos).toHaveLength(1);
      expect(photos[0]).toMatchObject({ dataUrl: captures[0].dataUrl, type: 'image/png' });
    });
    expect(stop).toHaveBeenCalledTimes(1);
    expect((screen.getByRole('button', { name: 'Capturer un écran ou une fenêtre' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
