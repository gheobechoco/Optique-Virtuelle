import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Download, Bone, SwitchCamera } from 'lucide-react';
import type { PoseLandmarker as PoseLandmarkerT, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { productImage, type Product } from '../../data/wardrobe';
import { useT } from '../../i18n';
import { useShop } from '../../state/shop';
import { affineFrom3Points, lerpPt, type Pt } from '../../lib/affine';
import { loadImage } from '../../lib/image';

// Moteur et modèle hébergés avec le site (voir scripts/copy-mediapipe.mjs)
const WASM_URL = `${import.meta.env.BASE_URL}mediapipe/wasm`;
const MODEL_URL = `${import.meta.env.BASE_URL}mediapipe/pose_landmarker_lite.task`;

// Indices MediaPipe Pose
const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;

let landmarkerPromise: Promise<PoseLandmarkerT> | null = null;
function getLandmarker() {
  landmarkerPromise ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const opts = (delegate: 'GPU' | 'CPU') =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
      });
    return opts('GPU').catch(() => opts('CPU'));
  })();
  landmarkerPromise.catch(() => (landmarkerPromise = null));
  return landmarkerPromise;
}

type Status = 'idle' | 'loading' | 'running' | 'error';

const HIP_WIDTH_RATIO = 0.72;
const midPt = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/**
 * Ancrages dans la photo produit, issus du squelette de l'avatar (pipeline Blender).
 * L'épaule gauche du vêtement (à droite sur la photo) est associée à l'épaule gauche
 * détectée (à gauche dans la vue miroir) : le vêtement est inversé comme dans un vrai miroir.
 */
function garmentAnchors(p: Product, img: HTMLImageElement): [Pt, Pt, Pt] {
  // Ancrages définis dans un repère 480 × 600 (photos produit 3D) : mis à l'échelle de l'image réelle
  const sx = (img.naturalWidth || 480) / 480, sy = (img.naturalHeight || 600) / 600;
  const P = Object.fromEntries(Object.entries(p.points).map(([k, [x, y]]) => [k, [x * sx, y * sy] as Pt])) as Record<string, Pt>;
  if (p.category !== 'bottom') return [P.shoulderL, P.shoulderR, midPt(P.hipL, P.hipR)];
  // Les hanches MediaPipe sont plus rapprochées que les têtes de fémur du squelette
  // MakeHuman : on resserre les ancrages pour que le bas garde sa largeur réelle.
  const m = midPt(P.hipL, P.hipR);
  const k = HIP_WIDTH_RATIO;
  const squeeze = (q: Pt): Pt => [m[0] + (q[0] - m[0]) * k, q[1]];
  return [squeeze(P.hipL), squeeze(P.hipR), midPt(P.kneeL, P.kneeR)];
}

/** Points d'accroche du corps (en pixels écran, vue miroir) selon le type de vêtement. */
function bodyTargets(g: Product, lm: NormalizedLandmark[], w: number, h: number): [Pt, Pt, Pt] | null {
  const P = (i: number): Pt => [(1 - lm[i].x) * w, lm[i].y * h]; // x inversé : affichage miroir
  const vis = (...ids: number[]) => ids.every((i) => (lm[i]?.visibility ?? 0) > 0.5);
  const mid = (p: Pt, q: Pt): Pt => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

  if (g.category === 'bottom') {
    if (!vis(L_HIP, R_HIP)) return null;
    const hipL = P(L_HIP), hipR = P(R_HIP);
    let knees: Pt;
    if (vis(L_KNEE, R_KNEE)) knees = mid(P(L_KNEE), P(R_KNEE));
    else {
      // genoux hors champ : estimation à partir de la longueur du buste
      const hm = mid(hipL, hipR);
      const torso = vis(L_SHOULDER, R_SHOULDER) ? Math.hypot(...sub(hm, mid(P(L_SHOULDER), P(R_SHOULDER)))) : h * 0.3;
      knees = [hm[0], hm[1] + torso * 0.95];
    }
    return [hipL, hipR, knees];
  }

  if (!vis(L_SHOULDER, R_SHOULDER)) return null;
  const shL = P(L_SHOULDER), shR = P(R_SHOULDER);
  let hips: Pt;
  if (vis(L_HIP, R_HIP)) hips = mid(P(L_HIP), P(R_HIP));
  else {
    // hanches hors champ : proportion moyenne buste / largeur d'épaules
    const sm = mid(shL, shR);
    const width = Math.hypot(...sub(shL, shR));
    const n: Pt = [-(shR[1] - shL[1]) / width, (shR[0] - shL[0]) / width];
    const dir = n[1] < 0 ? -1 : 1; // perpendiculaire orientée vers le bas
    hips = [sm[0] + dir * n[0] * width * 1.55, sm[1] + dir * n[1] * width * 1.55];
  }
  return [shL, shR, hips];
}
const sub = (p: Pt, q: Pt): [number, number] => [p[0] - q[0], p[1] - q[1]];

export default function LiveArMirror() {
  const { tryOn: selected } = useShop();
  const { t } = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const garmentImg = useRef<HTMLImageElement | null>(null);
  const smooth = useRef<[Pt | null, Pt | null, Pt | null]>([null, null, null]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  // Valeurs lues par la boucle d'animation (hors cycle de rendu React)
  const skeletonRef = useRef(skeleton);
  const facingRef = useRef(facing);
  const selectedRef = useRef(selected);
  useEffect(() => {
    skeletonRef.current = skeleton;
    facingRef.current = facing;
    selectedRef.current = selected;
  }, [skeleton, facing, selected]);

  const garmentSrc = productImage(selected);
  useEffect(() => {
    let cancelled = false;
    loadImage(garmentSrc).then((img) => {
      if (!cancelled) garmentImg.current = img;
    });
    smooth.current = [null, null, null];
    return () => {
      cancelled = true;
    };
  }, [garmentSrc]);

  const stop = useCallback(() => {
    const v = videoRef.current;
    (v?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    if (v) v.srcObject = null;
    setStatus('idle');
    setTracked(false);
  }, []);

  const loop = (landmarker: PoseLandmarkerT) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d')!;
    let lastTs = -1;
    let lastTracked = false;

    const frame = () => {
      if (!video.srcObject) return;
      if (video.readyState >= 2) {
        const w = (canvas.width = video.videoWidth);
        const h = (canvas.height = video.videoHeight);
        const mirror = facingRef.current === 'user';

        ctx.save();
        if (mirror) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, w, h);
        ctx.restore();

        const ts = performance.now();
        if (ts > lastTs) {
          lastTs = ts;
          const res = landmarker.detectForVideo(video, ts);
          let lm = res.landmarks[0];
          if (lm && !mirror) lm = lm.map((p) => ({ ...p, x: 1 - p.x })); // caméra arrière : pas de miroir
          const g = selectedRef.current;
          const targets = lm ? bodyTargets(g, lm, w, h) : null;
          const img = garmentImg.current;
          const isTracked = !!(targets && img);
          if (isTracked !== lastTracked) setTracked((lastTracked = isTracked));

          if (targets && img) {
            const s = smooth.current;
            const k = 0.45;
            const pts = targets.map((tg, i) => (s[i] = lerpPt(s[i], tg, k))) as [Pt, Pt, Pt];
            
            const m = affineFrom3Points(garmentAnchors(g, img), pts);
            if (m) {
              ctx.save();
              ctx.setTransform(...m);
              ctx.globalAlpha = 0.96;
              ctx.shadowColor = 'rgba(0,0,0,0.25)';
              ctx.shadowBlur = 12;
              ctx.drawImage(img, 0, 0);
              ctx.restore();
            }
          }

          if (skeletonRef.current && lm) {
            ctx.fillStyle = '#c9a96e';
            for (const i of [L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_KNEE, R_KNEE]) {
              if ((lm[i].visibility ?? 0) < 0.5) continue;
              ctx.beginPath();
              ctx.arc((1 - lm[i].x) * w, lm[i].y * h, 6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  const start = useCallback(
    async (mode: 'user' | 'environment' = facingRef.current) => {
      setError('');
      setStatus('loading');
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error(t('ar.https'));
        const [stream, landmarker] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: mode, width: { ideal: 960 }, height: { ideal: 720 } }, audio: false }),
          getLandmarker(),
        ]);
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setStatus('running');
        loop(landmarker);
      } catch (e) {
        console.error(e);
        stop();
        setStatus('error');
        setError(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? t('ar.denied')
            : e instanceof DOMException && e.name === 'NotFoundError'
              ? t('ar.noCamera')
              : e instanceof Error
                ? e.message
                : t('ar.failed'),
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stop],
  );

  useEffect(() => stop, [stop]);

  const flip = () => {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    if (status === 'running') {
      stop();
      start(next);
    }
  };

  const snapshot = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/jpeg', 0.92);
    a.download = `miroir-${selected.id}.jpg`;
    a.click();
  };

  return (
    <section className="studio">
      <header className="studio-head">
        <div>
          <p className="eyebrow">{t('ar.eyebrow')}</p>
          <h2>{t('ar.title')}</h2>
          <p className="muted">
            {t('ar.intro', { name: selected.name })}
          </p>
        </div>
      </header>

      <div className="mirror">
        <video ref={videoRef} playsInline muted hidden />
        <canvas ref={canvasRef} className={status === 'running' ? '' : 'hidden'} />
        {status !== 'running' && (
          <div className="mirror-placeholder">
            <img src={productImage(selected)} alt="" />
            {status === 'loading' && <p>{t('ar.loading')}</p>}
            {status === 'error' && <p className="error">{error}</p>}
          </div>
        )}
        {status === 'running' && !tracked && <div className="hint">{t(selected.category === 'bottom' ? 'ar.hintHips' : 'ar.hintShoulders')}</div>}
      </div>

      <div className="mirror-actions">
        {status === 'running' ? (
          <>
            <button className="btn primary" onClick={snapshot}>
              <Download size={18} /> {t('ar.photo')}
            </button>
            <button className="icon-btn" onClick={() => setSkeleton((s) => !s)} aria-pressed={skeleton} aria-label={t('ar.skeleton')}>
              <Bone size={18} />
            </button>
            <button className="icon-btn" onClick={flip} aria-label={t('ar.flip')}>
              <SwitchCamera size={18} />
            </button>
            <button className="btn ghost" onClick={stop}>
              <CameraOff size={18} /> {t('ar.stop')}
            </button>
          </>
        ) : (
          <button className="btn primary wide" onClick={() => start()} disabled={status === 'loading'}>
            <Camera size={18} /> {status === 'loading' ? t('ar.starting') : t('ar.start')}
          </button>
        )}
      </div>
    </section>
  );
}
