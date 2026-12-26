import { useEffect, useRef, useState } from 'react';
import { db } from '../lib/db';

type Recording = {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: string;
  duration: number;
};

type VoiceNotesToolProps = { moduleId?: string };

const uid = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(36).slice(2);
const fmt = (n: number) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');

export default function VoiceNotesTool({ moduleId = 'voice-notes' }: VoiceNotesToolProps) {
  const key = 'module-data:' + moduleId;
  const [items, setItems] = useState<Recording[]>([]);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);

  useEffect(() => {
    let alive = true;
    setReady(false);
    db.settings.get(key).then(row => {
      if (alive) {
        setItems(Array.isArray(row?.value) ? row.value as Recording[] : []);
        setReady(true);
      }
    }).catch(() => setReady(true));
    return () => {
      alive = false;
      recorder.current?.stop();
      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, [key]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started.current) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  const persist = async (next: Recording[]) => {
    setItems(next);
    await db.settings.put({ key, value: next });
  };

  const start = async () => {
    try {
      setError('');
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        setError('L’enregistrement audio n’est pas pris en charge par ce navigateur.');
        return;
      }
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      chunks.current = [];
      const rec = new MediaRecorder(media);
      recorder.current = rec;
      started.current = Date.now();
      setSeconds(0);
      rec.ondataavailable = event => {
        if (event.data.size) chunks.current.push(event.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            const item: Recording = {
              id: uid(),
              name: 'Note vocale ' + new Date().toLocaleString('fr-FR'),
              dataUrl: reader.result,
              createdAt: new Date().toISOString(),
              duration: Math.floor((Date.now() - started.current) / 1000),
            };
            void persist([item, ...items]);
          }
        };
        reader.readAsDataURL(blob);
        media.getTracks().forEach(track => track.stop());
        stream.current = null;
      };
      rec.start();
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible d’accéder au microphone.');
    }
  };

  const stop = () => {
    if (recorder.current?.state === 'recording') {
      recorder.current.stop();
      setRecording(false);
    }
  };

  if (!ready) return <p className="text-sm text-slate-500">Chargement…</p>;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/[.03] p-5 text-center">
        <p className="text-3xl font-semibold tabular-nums">{fmt(seconds)}</p>
        <p className="mb-4 text-xs text-slate-500">{recording ? 'Enregistrement en cours…' : 'Prêt à enregistrer'}</p>
        {recording
          ? <button className="rounded-xl bg-rose-500 px-5 py-2 text-sm text-white" onClick={stop}>Arrêter l’enregistrement</button>
          : <button className="rounded-xl bg-indigo-500 px-5 py-2 text-sm text-white" onClick={() => void start()}>Commencer à enregistrer</button>}
      </div>
      {error && <p className="rounded-lg bg-rose-400/10 p-3 text-xs text-rose-300">{error}</p>}
      {items.length === 0
        ? <p className="text-center text-xs text-slate-500">Aucune note vocale enregistrée.</p>
        : <ul className="space-y-2">{items.map(item => (
          <li key={item.id} className="space-y-2 rounded-xl border border-white/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <div><p className="text-sm font-medium">{item.name}</p><p className="text-[10px] text-slate-500">{fmt(item.duration)}</p></div>
              <button className="text-xs text-rose-300" onClick={() => void persist(items.filter(x => x.id !== item.id))}>Supprimer</button>
            </div>
            <audio className="w-full" controls src={item.dataUrl} />
          </li>
        ))}</ul>}
      <p className="text-[11px] text-slate-600">Le microphone est utilisé uniquement après votre action. Les enregistrements sont conservés localement.</p>
    </div>
  );
}
