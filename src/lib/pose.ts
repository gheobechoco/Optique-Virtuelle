/**
 * Détecteur de posture MediaPipe partagé (miroir AR, mesures par caméra).
 * Moteur et modèle hébergés avec le site (voir scripts/copy-mediapipe.mjs) : fonctionne hors ligne.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision';

const WASM_URL = `${import.meta.env.BASE_URL}mediapipe/wasm`;
const MODEL_URL = `${import.meta.env.BASE_URL}mediapipe/pose_landmarker_lite.task`;

let landmarkerPromise: Promise<PoseLandmarker> | null = null;
export function getLandmarker(): Promise<PoseLandmarker> {
  landmarkerPromise ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const opts = (delegate: 'GPU' | 'CPU') =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        outputSegmentationMasks: true, // silhouette : bras redessinés devant le vêtement 3D
      });
    return opts('GPU').catch(() => opts('CPU'));
  })();
  landmarkerPromise.catch(() => (landmarkerPromise = null));
  return landmarkerPromise;
}
