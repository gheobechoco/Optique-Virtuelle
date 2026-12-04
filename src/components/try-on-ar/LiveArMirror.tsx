import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Camera, CameraOff, Download, Bone, Image as ImageIcon, SwitchCamera } from 'lucide-react';
import type { PoseLandmarker as PoseLandmarkerT, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { dressing, equip, tryOnImage, type Product } from '../../data/wardrobe';
import { Mirror3D } from './mirror3d';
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
  const { tryOn: selected, outfit } = useShop();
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
  // Miroir 3D : vêtements articulés animés par le suivi corporel ; sinon photo à plat (2D)
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [loading3d, setLoading3d] = useState(false);
  const engine = useRef<Mirror3D | null>(null);
  // Tenue en 3D : la pièce sélectionnée + le reste de la tenue de la cabine (hors chaussures)
  const pieces3d = selected.arModel
    ? equip(outfit.filter((p) => p.shape === selected.shape), selected).filter((p) => p.arModel && p.category !== 'shoes')
    : [];
  const use3d = mode === '3d' && pieces3d.length > 0;
  const urls3d = pieces3d.map((p) => dressing(p.arModel!)).join('|');
  const fabrics3d = pieces3d.map((p) => p.fabricPhoto);
  const fabricsKey = fabrics3d.map((f) => (f ? `${f.url}#${f.repeat}` : '')).join('|');
  const fabricsRef = useRef(fabrics3d);
  fabricsRef.current = fabrics3d;
  const shape3d = selected.shape;
  const use3dRef = useRef(use3d);
  // Valeurs lues par la boucle d'animation (hors cycle de rendu React)
  const skeletonRef = useRef(skeleton);
  const facingRef = useRef(facing);
  const selectedRef = useRef(selected);
  useEffect(() => {
    skeletonRef.current = skeleton;
    facingRef.current = facing;
    selectedRef.current = selected;
    use3dRef.current = use3d;
  }, [skeleton, facing, selected, use3d]);

  useEffect(() => {
    if (!use3d) return;
    let cancelled = false;
    engine.current ??= new Mirror3D();
    setLoading3d(true);
    engine.current
      .setGarments(urls3d.split('|'), shape3d, fabricsRef.current)
      .catch((e) => console.error(e))
      .finally(() => !cancelled && setLoading3d(false));
    return () => {
      cancelled = true;
    };
  }, [use3d, urls3d, shape3d, fabricsKey]);
  useEffect(() => () => engine.current?.dispose(), []);

  const garmentSrc = tryOnImage(selected);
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
    engine.current?.reset();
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
          const raw = res.landmarks[0];
          let lm = raw;
          if (lm && !mirror) lm = lm.map((p) => ({ ...p, x: 1 - p.x })); // caméra arrière : pas de miroir
          const g = selectedRef.current;
          const eng = engine.current;
          const in3d = use3dRef.current && !!eng?.ready;
          const targets = lm && !in3d ? bodyTargets(g, lm, w, h) : null;
          const img = garmentImg.current;
          let isTracked = !!(targets && img);

          if (in3d && eng) {
            // Rendu 3D dans le repère de la vidéo brute, puis affiché avec le même effet miroir que l'image
            isTracked = eng.render(raw, res.worldLandmarks?.[0], w, h);
            ctx.save();
            if (mirror) {
              ctx.translate(w, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(eng.canvas, 0, 0, w, h);
            ctx.restore();
          }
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

      <div className="ar-mode" role="radiogroup" aria-label={t('ar.mode')}>
        <button role="radio" aria-checked={mode === '3d'} className={mode === '3d' ? 'chip active' : 'chip'} onClick={() => setMode('3d')}>
          <Box size={14} /> {t('ar.mode3d')}
        </button>
        <button role="radio" aria-checked={mode === '2d'} className={mode === '2d' ? 'chip active' : 'chip'} onClick={() => setMode('2d')}>
          <ImageIcon size={14} /> {t('ar.mode2d')}
        </button>
        <span className="muted small">
          {mode === '3d' && !selected.arModel ? t('ar.no3d')
            : use3d ? t('ar.outfit3d', { names: pieces3d.map((p) => p.name).join(' + ') }) : ''}
        </span>
      </div>

      <div className="mirror">
        <video ref={videoRef} playsInline muted hidden />
        <canvas ref={canvasRef} className={status === 'running' ? '' : 'hidden'} />
        {status !== 'running' && (
          <div className="mirror-placeholder">
            <img src={tryOnImage(selected)} alt="" />
            {status === 'loading' && <p>{t('ar.loading')}</p>}
            {status === 'idle' && use3d && <p className="small">{t('ar.tip3d')}</p>}
            {status === 'error' && <p className="error">{error}</p>}
          </div>
        )}
        {status === 'running' && use3d && loading3d && <div className="hint">{t('ar.loading3d')}</div>}
        {status === 'running' && !tracked && !(use3d && loading3d) && <div className="hint">{t(selected.category === 'bottom' ? 'ar.hintHips' : 'ar.hintShoulders')}</div>}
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
