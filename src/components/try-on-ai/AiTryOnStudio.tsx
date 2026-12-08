import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Download, ImagePlus, Save, Settings2, ShieldCheck, Sparkles, UserRound, UserRoundPlus, X } from 'lucide-react';
import ModelGenerator from './ModelGenerator';
import { AVATARS, asset, dressing, productImage } from '../../data/wardrobe';
import { REAL_MANNEQUINS } from '../dressing-room/RealStage';
import { useStoreCatalog } from '../../state/catalog';
import { useT } from '../../i18n';

/** Mannequins proposés : portraits en pied des avatars 3D (ajoutez vos photos dans public/ si besoin). */
const AVATAR_MANNEQUINS = [
  // Personnes réalistes de la boutique d'abord (photos), puis les portraits des avatars 3D
  ...REAL_MANNEQUINS.map((m) => ({ id: `real-${m.id}`, name: m.name, image: asset(m.src) })),
  ...AVATARS.map((a) => ({ id: a.id, name: a.name, image: dressing(a.portrait) })),
];
import { useShop } from '../../state/shop';
import { captureVideoFrame, toPngBlob } from '../../lib/image';
import { photoUrl } from '../../lib/armoire';
import { aiDescription, hasConsent, myPhoto, saveMyPhoto, setConsent, takePrefill } from '../../lib/moi';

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
  const { meta, urls } = useStoreCatalog();
  const { t } = useT();
  // Mannequins de l'espace admin (photos) puis portraits des avatars 3D
  const MANNEQUINS = [
    ...meta.mannequins.filter((m) => m.imageId && urls[m.imageId]).map((m) => ({ id: m.id, name: m.name, image: urls[m.imageId!] })),
    ...AVATAR_MANNEQUINS,
  ];
  const [person, setPersonUrl] = useState<string | null>(AVATAR_MANNEQUINS[0]?.image ?? null);
  // Photo de la cliente (import, selfie, « Moi ») : envoyée au service d'IA seulement avec son accord
  const [personal, setPersonal] = useState(false);
  const setPerson = (url: string | null, mine = true) => { setPersonUrl(url); setPersonal(!!url && mine); };
  const [me, setMe] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const [agree, setAgree] = useState(false);
  const [consent, setConsentState] = useState(hasConsent);
  // Pièce de « Mon armoire » à essayer (ouverte depuis l'armoire)
  const [own, setOwn] = useState<{ url: string; name: string; desc: string } | null>(null);
  useEffect(() => {
    let on = true;
    const pre = takePrefill();
    myPhoto().then((m) => {
      if (!on) return;
      setMe(m);
      if (pre && m) setPerson(m);
    });
    if (pre) photoUrl(pre.armId).then((url) => on && url && setOwn({ url, name: pre.name, desc: aiDescription(pre.cat, pre.color) }));
    return () => { on = false; };
  }, []);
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

  const garmentSrc = own?.url ?? (custom?.id === selected.id ? custom.url : productImage(selected));
  const garmentName = own?.name ?? selected.name;
  const setCustomGarment = (url: string) => { setOwn(null); setCustom({ id: selected.id, url }); };

  const onFile = (setter: (url: string) => void) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setter(URL.createObjectURL(file));
    e.target.value = '';
  };

  const generate = async () => {
    if (!person) return;
    if (personal && !hasConsent()) {
      setAsk(true);
      return;
    }
    setPhase({ kind: 'running', label: t('ai.prep') });
    try {
      const [{ Client, handle_file }, humanBlob, garmentBlob] = await Promise.all([
        import('@gradio/client'),
        toPngBlob(person),
        toPngBlob(garmentSrc),
      ]);

      setPhase({ kind: 'running', label: t('ai.connect') });
      const token = settings.token.trim();
      const client = await Client.connect(settings.space.trim() || DEFAULT_SPACE, {
        ...(token.startsWith('hf_') ? { token: token as `hf_${string}` } : {}),
      });

      const job = client.submit('/tryon', {
        dict: { background: handle_file(humanBlob), layers: [], composite: null },
        garm_img: handle_file(garmentBlob),
        garment_des: own?.desc ?? selected.aiPrompt,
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
            const pos = typeof ev.position === 'number' ? t('ai.queuePos', { n: ev.position + 1 }) : '';
            setPhase({ kind: 'running', label: t('ai.queue', { pos }) });
          } else if (ev.stage === 'generating') {
            setPhase({ kind: 'running', label: t('ai.generating') });
          }
        } else if (ev.type === 'data') {
          const out = (ev.data as Array<{ url?: string } | string>)[0];
          const url = typeof out === 'string' ? out : out?.url;
          if (!url) throw new Error('Réponse IA inattendue');
          setResults((r) => [{ url, garment: garmentName }, ...r]);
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
          ? t('ai.quota')
          : t('ai.unavailable', { raw }),
      });
    }
  };

  const running = phase.kind === 'running';

  return (
    <section className="studio">
      <header className="studio-head">
        <div>
          <p className="eyebrow">{t('ai.eyebrow')}</p>
          <h2>{t('ai.title')}</h2>
          <p className="muted">
            {t('ai.intro', { name: garmentName })}
          </p>
          {selected.category !== 'top' && (
            <p className="muted small">{t('ai.topsOnly')}</p>
          )}
        </div>
        <button className="icon-btn" onClick={() => setShowSettings((s) => !s)} aria-label={t('ai.settings')}>
          <Settings2 size={20} />
        </button>
      </header>

      {showSettings && (
        <div className="panel settings">
          <label>
            {t('ai.setSpace')}
            <input value={settings.space} onChange={(e) => setSettings({ ...settings, space: e.target.value })} />
          </label>
          <label>
            {t('ai.setGen')}
            <input value={settings.genSpace} onChange={(e) => setSettings({ ...settings, genSpace: e.target.value })} />
          </label>
          <label>
            {t('ai.setToken')}
            <input
              type="password"
              placeholder="hf_…"
              value={settings.token}
              onChange={(e) => setSettings({ ...settings, token: e.target.value })}
            />
          </label>
          <div className="row">
            <label>
              {t('ai.setSteps')} ({settings.steps})
              <input
                type="range"
                min={20}
                max={40}
                value={settings.steps}
                onChange={(e) => setSettings({ ...settings, steps: +e.target.value })}
              />
            </label>
            <label>
              {t('ai.setSeed')}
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
          <span className="slot-label">{t('ai.model')}</span>
          {person ? (
            <img loading="lazy" decoding="async" src={person} alt={t('ai.person')} />
          ) : (
            <div className="slot-empty">
              <ImagePlus size={32} />
              <span>{t('ai.uploadFull')}</span>
            </div>
          )}
          <div className="slot-actions">
            <label className="btn ghost small">
              <ImagePlus size={16} /> {t('ai.photo')}
              <input type="file" accept="image/*" hidden onChange={onFile(setPerson)} />
            </label>
            <button className="btn ghost small" onClick={() => setCameraOpen(true)}>
              <Camera size={16} /> {t('ai.selfie')}
            </button>
            <button className="btn ghost small" onClick={() => setGenOpen(true)}>
              <UserRoundPlus size={16} /> {t('ai.aiModel')}
            </button>
          </div>
          {person && personal && person !== me && (
            <button className="btn ghost small" onClick={async () => { await saveMyPhoto(person); setMe(await myPhoto()); }}>
              <Save size={14} /> {t('moi.save')}
            </button>
          )}
          {MANNEQUINS.length > 0 && (
            <div className="thumbs">
              {me && (
                <button onClick={() => setPerson(me)} title={t('moi.me')} className="me-thumb">
                  <img loading="lazy" decoding="async" src={me} alt={t('moi.me')} /><span><UserRound size={11} /> {t('moi.me')}</span>
                </button>
              )}
              {MANNEQUINS.map((m) => (
                <button key={m.id} onClick={() => setPerson(m.image, false)} title={m.name}>
                  <img loading="lazy" decoding="async" src={m.image} alt={m.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="slot">
          <span className="slot-label">{t('ai.garment')}</span>
          <img loading="lazy" decoding="async" src={garmentSrc} alt={garmentName} className="garment-img" />
          {own && <p className="small muted">{t('moi.fromArmoire', { name: own.name })} <button className="link" onClick={() => setOwn(null)}>{t('moi.backShop')}</button></p>}
          <div className="slot-actions">
            <label className="btn ghost small">
              <ImagePlus size={16} /> {t('ai.otherVisual')}
              <input type="file" accept="image/*" hidden onChange={onFile(setCustomGarment)} />
            </label>
          </div>
        </div>
      </div>

      <button className="btn primary wide" disabled={!person || running} onClick={generate}>
        <Sparkles size={18} />
        {running ? phase.label : person ? t('ai.try') : t('ai.needPhoto')}
      </button>
      {running && <div className="progress" aria-hidden />}
      {phase.kind === 'error' && <p className="error">{phase.message}</p>}
      {ask && (
        <div className="panel glass consent">
          <p><ShieldCheck size={16} /> <strong>{t('moi.consentTitle')}</strong></p>
          <p className="small">{t('moi.consentText')}</p>
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> {t('moi.consentAgree')}</label>
          <div className="mb-actions">
            <button className="btn primary small" disabled={!agree} onClick={() => { setConsent(true); setConsentState(true); setAsk(false); setTimeout(generate, 0); }}>{t('moi.consentGo')}</button>
            <button className="btn ghost small" onClick={() => setAsk(false)}>{t('moi.consentNo')}</button>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="results">
          <h3>{t('ai.results')}</h3>
          <div className="results-grid">
            {results.map((r, i) => (
              <figure key={r.url + i}>
                <img loading="lazy" decoding="async" src={r.url} alt={t('ai.tryOnOf', { name: r.garment })} />
                <figcaption>
                  {r.garment}
                  <a href={r.url} download={`essayage-${i + 1}.png`} target="_blank" rel="noreferrer" aria-label={t('ai.download')}>
                    <Download size={16} />
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      <p className="fineprint">
        {t('ai.fineprint')}
        {consent && <> <button className="link" onClick={() => { setConsent(false); setConsentState(false); }}>{t('moi.revoke')}</button></>}
      </p>

      {genOpen && (
        <ModelGenerator
          space={settings.genSpace || DEFAULT_GEN_SPACE}
          token={settings.token}
          onClose={() => setGenOpen(false)}
          onGenerated={(url) => {
            setPerson(url, false);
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
  const { t } = useT();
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
      .catch(() => setError('camera'));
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
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('ai.selfieTitle')}>
      <div className="modal-card">
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close>
          <X size={20} />
        </button>
        {error ? (
          <p className="error">{t('ai.camError')}</p>
        ) : (
          <>
            <div className="selfie">
              <video ref={videoRef} autoPlay playsInline muted />
              {count !== null && count > 0 && <span className="countdown">{count}</span>}
            </div>
            <p className="muted">{t('ai.selfieHint')}</p>
            <button className="btn primary wide" onClick={() => setCount(3)} disabled={count !== null}>
              <Camera size={18} /> {t('ai.selfieBtn')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
