import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Download, ImagePlus, Settings2, Sparkles, UserRoundPlus, X } from 'lucide-react';
import ModelGenerator from './ModelGenerator';
import { AVATARS, dressing } from '../../data/wardrobe';

/** Mannequins proposés : portraits en pied des avatars 3D (ajoutez vos photos dans public/ si besoin). */
const MANNEQUINS = AVATARS.map((a) => ({ id: a.id, name: a.name, image: dressing(a.portrait) }));
import { useShop } from '../../state/shop';
import { captureVideoFrame, toPngBlob } from '../../lib/image';

const SETTINGS_KEY = 'ov-ai-settings';
const DEFAULT_SPACE = 'yisol/IDM-VTON';
/** Génération de mannequins : FLUX.1 [schnell] (Apache 2.0, usage commercial autorisé). */
const DEFAULT_GEN_SPACE = 'black-forest-labs/FLUX.1-schnell';

interface AiSettings {
  space: string;
  genSpace: string;
  token: string;
  steps: number;
  seed: number;
}

const loadSettings = (): AiSettings => {
  const base = { space: DEFAULT_SPACE, genSpace: DEFAULT_GEN_SPACE, token: '', steps: 30, seed: 42 };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
  } catch {
    return base;
  }
};

type Phase = { kind: 'idle' } | { kind: 'running'; label: string } | { kind: 'error'; message: string };

export default function AiTryOnStudio() {
  const { tryOn: selected } = useShop();
  const [person, setPerson] = useState<string | null>(MANNEQUINS[0]?.image ?? null);
  const [custom, setCustom] = useState<{ id: string; url: string } | null>(null);
  const [results, setResults] = useState<{ url: string; garment: string }[]>([]);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [settings, setSettings] = useState<AiSettings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);

  const garmentSrc = custom?.id === selected.id ? custom.url : dressing(selected.thumb);
  const setCustomGarment = (url: string) => setCustom({ id: selected.id, url });

  const onFile = (setter: (url: string) => void) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setter(URL.createObjectURL(file));
    e.target.value = '';
  };

  const generate = async () => {
    if (!person) return;
    setPhase({ kind: 'running', label: 'Préparation des images…' });
    try {
      const [{ Client, handle_file }, humanBlob, garmentBlob] = await Promise.all([
        import('@gradio/client'),
        toPngBlob(person),
        toPngBlob(garmentSrc),
      ]);

      setPhase({ kind: 'running', label: 'Connexion au serveur IA gratuit…' });
      const token = settings.token.trim();
      const client = await Client.connect(settings.space.trim() || DEFAULT_SPACE, {
        ...(token.startsWith('hf_') ? { token: token as `hf_${string}` } : {}),
      });

      const job = client.submit('/tryon', {
        dict: { background: handle_file(humanBlob), layers: [], composite: null },
        garm_img: handle_file(garmentBlob),
        garment_des: selected.aiPrompt,
        is_checked: true, // masque automatique
        is_checked_crop: false,
        denoise_steps: settings.steps,
        seed: settings.seed,
      });

      for await (const ev of job) {
        if (ev.type === 'status') {
          if (ev.stage === 'error')
            throw new Error(typeof ev.message === 'string' && ev.message ? ev.message : 'Erreur côté serveur IA');
          if (ev.stage === 'pending') {
            const pos = typeof ev.position === 'number' ? ` — position ${ev.position + 1} dans la file` : '';
            setPhase({ kind: 'running', label: `En file d'attente${pos}…` });
          } else if (ev.stage === 'generating') {
            setPhase({ kind: 'running', label: 'Génération de l’essayage (15 à 60 s)…' });
          }
        } else if (ev.type === 'data') {
          const out = (ev.data as Array<{ url?: string } | string>)[0];
          const url = typeof out === 'string' ? out : out?.url;
          if (!url) throw new Error('Réponse IA inattendue');
          setResults((r) => [{ url, garment: selected.name }, ...r]);
          setPhase({ kind: 'idle' });
          return;
        }
      }
      throw new Error('La connexion au serveur IA a été interrompue');
    } catch (err) {
      console.error(err);
      const raw = err instanceof Error ? err.message : String(err);
      const quota = /quota|gpu|zerogpu|exceeded/i.test(raw);
      setPhase({
        kind: 'error',
        message: quota
          ? 'Quota GPU gratuit épuisé pour le moment. Réessayez plus tard ou ajoutez un jeton Hugging Face dans les réglages.'
          : `Le serveur IA public est indisponible ou saturé (${raw}). Réessayez dans quelques instants.`,
      });
    }
  };

  const running = phase.kind === 'running';

  return (
    <section className="studio">
      <header className="studio-head">
        <div>
          <p className="eyebrow">Module A · IA générative</p>
          <h2>Essayage photo réaliste</h2>
          <p className="muted">
            Choisissez une photo en pied, face caméra : l’IA <strong>IDM-VTON</strong> habille la personne avec{' '}
            <strong>{selected.name}</strong>.
          </p>
          {selected.category !== 'top' && (
            <p className="muted small">L’espace IA gratuit est optimisé pour les hauts : pour une robe ou un bas, le rendu peut varier.</p>
          )}
        </div>
        <button className="icon-btn" onClick={() => setShowSettings((s) => !s)} aria-label="Réglages IA">
          <Settings2 size={20} />
        </button>
      </header>

      {showSettings && (
        <div className="panel settings">
          <label>
            Espace d’essayage (Hugging Face)
            <input value={settings.space} onChange={(e) => setSettings({ ...settings, space: e.target.value })} />
          </label>
          <label>
            Espace de génération de mannequins
            <input value={settings.genSpace} onChange={(e) => setSettings({ ...settings, genSpace: e.target.value })} />
          </label>
          <label>
            Jeton Hugging Face (optionnel, reste dans ce navigateur)
            <input
              type="password"
              placeholder="hf_…"
              value={settings.token}
              onChange={(e) => setSettings({ ...settings, token: e.target.value })}
            />
          </label>
          <div className="row">
            <label>
              Étapes ({settings.steps})
              <input
                type="range"
                min={20}
                max={40}
                value={settings.steps}
                onChange={(e) => setSettings({ ...settings, steps: +e.target.value })}
              />
            </label>
            <label>
              Graine
              <input
                type="number"
                value={settings.seed}
                onChange={(e) => setSettings({ ...settings, seed: +e.target.value || 0 })}
              />
            </label>
          </div>
        </div>
      )}

      <div className="tryon-grid">
        <div className="slot">
          <span className="slot-label">Mannequin</span>
          {person ? (
            <img src={person} alt="Personne à habiller" />
          ) : (
            <div className="slot-empty">
              <ImagePlus size={32} />
              <span>Importez une photo en pied</span>
            </div>
          )}
          <div className="slot-actions">
            <label className="btn ghost small">
              <ImagePlus size={16} /> Photo
              <input type="file" accept="image/*" hidden onChange={onFile(setPerson)} />
            </label>
            <button className="btn ghost small" onClick={() => setCameraOpen(true)}>
              <Camera size={16} /> Selfie
            </button>
            <button className="btn ghost small" onClick={() => setGenOpen(true)}>
              <UserRoundPlus size={16} /> Mannequin IA
            </button>
          </div>
          {MANNEQUINS.length > 0 && (
            <div className="thumbs">
              {MANNEQUINS.map((m) => (
                <button key={m.id} onClick={() => setPerson(m.image)} title={m.name}>
                  <img src={m.image} alt={m.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="slot">
          <span className="slot-label">Vêtement</span>
          <img src={garmentSrc} alt={selected.name} className="garment-img" />
          <div className="slot-actions">
            <label className="btn ghost small">
              <ImagePlus size={16} /> Autre visuel
              <input type="file" accept="image/*" hidden onChange={onFile(setCustomGarment)} />
            </label>
          </div>
        </div>
      </div>

      <button className="btn primary wide" disabled={!person || running} onClick={generate}>
        <Sparkles size={18} />
        {running ? phase.label : person ? 'Essayer cette tenue' : 'Ajoutez d’abord une photo'}
      </button>
      {running && <div className="progress" aria-hidden />}
      {phase.kind === 'error' && <p className="error">{phase.message}</p>}

      {results.length > 0 && (
        <div className="results">
          <h3>Vos essayages</h3>
          <div className="results-grid">
            {results.map((r, i) => (
              <figure key={r.url + i}>
                <img src={r.url} alt={`Essayage ${r.garment}`} />
                <figcaption>
                  {r.garment}
                  <a href={r.url} download={`essayage-${i + 1}.png`} target="_blank" rel="noreferrer" aria-label="Télécharger">
                    <Download size={16} />
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      <p className="fineprint">
        Service gratuit fourni par un espace public Hugging Face : temps d’attente et quotas variables. Les photos sont
        envoyées à ce service uniquement au clic sur « Essayer ».
      </p>

      {genOpen && (
        <ModelGenerator
          space={settings.genSpace || DEFAULT_GEN_SPACE}
          token={settings.token}
          onClose={() => setGenOpen(false)}
          onGenerated={(url) => {
            setPerson(url);
            setGenOpen(false);
          }}
        />
      )}

      {cameraOpen && (
        <SelfieCapture
          onClose={() => setCameraOpen(false)}
          onCapture={(url) => {
            setPerson(url);
            setCameraOpen(false);
          }}
        />
      )}
    </section>
  );
}

function SelfieCapture({ onClose, onCapture }: { onClose: () => void; onCapture: (url: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then((s) => {
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => setError('Caméra inaccessible : autorisez-la dans votre navigateur (HTTPS requis).'));
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      if (videoRef.current) onCapture(captureVideoFrame(videoRef.current));
      return;
    }
    const t = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(t);
  }, [count, onCapture]);

  return (
    <div className="modal" role="dialog" aria-label="Prendre une photo">
      <div className="modal-card">
        <button className="icon-btn close" onClick={onClose} aria-label="Fermer">
          <X size={20} />
        </button>
        {error ? (
          <p className="error">{error}</p>
        ) : (
          <>
            <div className="selfie">
              <video ref={videoRef} autoPlay playsInline muted />
              {count !== null && count > 0 && <span className="countdown">{count}</span>}
            </div>
            <p className="muted">Reculez pour être visible de la tête aux hanches au minimum.</p>
            <button className="btn primary wide" onClick={() => setCount(3)} disabled={count !== null}>
              <Camera size={18} /> Photo dans 3 s
            </button>
          </>
        )}
      </div>
    </div>
  );
}
