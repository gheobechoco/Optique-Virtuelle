import { EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

/** Post-traitement haut de gamme (grand écran uniquement) : chargé à part pour alléger la cabine sur téléphone. */
export default function Effects3D() {
  return (
    <EffectComposer multisampling={0}>
      <N8AO halfRes aoRadius={0.18} distanceFalloff={0.6} intensity={2.2} color="#2b2118" />
      <SMAA />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.32} darkness={0.32} />
    </EffectComposer>
  );
}
