import { useEffect, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { useT } from '../../i18n';
import { getLandmarker } from '../../lib/pose';
import type { Measures } from '../../lib/sizing';

/**
 * Mesures par la caméra (estimation, sur l'appareil) : la personne se place en entier devant la
 * caméra ; à partir de sa taille saisie, les « world landmarks » MediaPipe donnent la largeur
 * des épaules et des hanches, converties en tours de poitrine, taille et hanches par des rapports
 * moyens (calibrés sur des photos réalistes en pied). Précision de l'ordre d'une taille : les champs restent modifiables.
 */
const K = {
  female: { chest: 2.8, hips: 4.4, waist: (m: { chest: number; hips: number }) => m.hips * 0.74 },
  male: { chest: 2.7, hips: 4.0, waist: (m: { chest: number; hips: number }) => m.chest * 0.86 },
};
const clamp = (v: number, a: number, b: number) => Math.round(Math.min(b, Math.max(a, v)));

export default function BodyScan({ gender, height, onResult, onClose }: {
  gender: 'female' | 'male';
  height: number;
  onResult: (m: Partial<Measures>) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'counting' | 'measuring' | 'done' | 'error'>('loading');
  const [full, setFull] = useState(false);
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<Partial<Measures> | null>(null);
  const samples = useRef<{ sh: number; hip: number }[]>([]);
  const phase = useRef(status);
  phase.current = status;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    (async () => {
      try {
        const [s, lmk] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }),
          getLandmarker(),
        ]);
        stream = s;
        if (stopped) return;
        const v = video.current!;
        v.srcObject = s;
        await v.play();
        setStatus('ready');
        let last = -1;
        const loop = () => {
          if (stopped) return;
          const ts = performance.now();
          if (v.readyState >= 2 && ts > last) {
            last = ts;
            const res = lmk.detectForVideo(v, ts);
            res.segmentationMasks?.forEach((m) => m.close());
            const lm = res.landmarks[0], w = res.worldLandmarks[0];
            const ok = !!lm && [0, 11, 12, 23, 24, 27, 28, 29, 30].every((i) => (lm[i]?.visibility ?? 0) > 0.6);
            setFull(ok);
            if (ok && w && phase.current === 'measuring') {
              const d = (a: number, b: number) => Math.hypot(w[a].x - w[b].x, w[a].y - w[b].y, w[a].z - w[b].z);
              const heel = { x: (w[29].x + w[30].x) / 2, y: (w[29].y + w[30].y) / 2, z: (w[29].z + w[30].z) / 2 };
              const bodyLen = Math.hypot(w[0].x - heel.x, w[0].y - heel.y, w[0].z - heel.z);
              const scale = ((height / 100) * 0.935) / bodyLen; // nez ≈ 93,5 % de la taille au-dessus des talons
              samples.current.push({ sh: d(11, 12) * scale, hip: d(23, 24) * scale });
              if (samples.current.length >= 20) {
                const avg = (k: 'sh' | 'hip') => samples.current.reduce((n, s) => n + s[k], 0) / samples.current.length;
                const k = K[gender];
                const chest = avg('sh') * 100 * k.chest, hips = avg('hip') * 100 * k.hips;
                setResult({ chest: clamp(chest, 60, 160), hips: clamp(hips, 60, 170), waist: clamp(k.waist({ chest, hips }), 50, 160) });
                setStatus('done');
              }
            }
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      } catch {
        setStatus('error');
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [gender, height]);

  useEffect(() => {
    if (status !== 'counting') return;
    if (count === 0) {
      samples.current = [];
      setStatus('measuring');
      return;
    }
    const id = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [status, count]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('scan.title')}>
      <div className="modal-card body-scan">
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close><X size={20} /></button>
        <h3><Camera size={18} /> {t('scan.title')}</h3>
        {status === 'error' ? (
          <p className="error">{t('ai.camError')}</p>
        ) : (
          <>
            <div className={full ? 'scan-video ok' : 'scan-video'}>
              <video ref={video} playsInline muted />
              {status === 'counting' && <span className="countdown">{count}</span>}
              <span className="scan-badge">{status === 'loading' ? t('ar.loading') : full ? t('scan.full') : t('scan.notFull')}</span>
            </div>
            <p className="muted small">{t('scan.hint')}</p>
            {status === 'done' && result ? (
              <div className="size-result">
                <div><span>{t('size.chest')}</span><strong>{result.chest} cm</strong></div>
                <div><span>{t('size.waist')}</span><strong>{result.waist} cm</strong></div>
                <div><span>{t('size.hips')}</span><strong>{result.hips} cm</strong></div>
                <p className="muted small">{t('scan.estimate')}</p>
              </div>
            ) : null}
            {status === 'done' && result ? (
              <button className="btn primary wide" onClick={() => { onResult(result); onClose(); }}><Check size={16} /> {t('scan.use')}</button>
            ) : (
              <button className="btn primary wide" disabled={!full || status !== 'ready'} onClick={() => { setCount(3); setStatus('counting'); }}>
                {status === 'measuring' ? t('scan.measuring') : t('scan.start')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
