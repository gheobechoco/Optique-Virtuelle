import type { MeasureKey } from '../../lib/sizing';

/** Repères numérotés du schéma (même ordre que la fiche de mesures). */
export const GUIDE_NUM: Partial<Record<MeasureKey, number>> = {
  chest: 1, waist: 2, hips: 3, neck: 4, shoulders: 5, armRound: 6, arm: 7, bodice: 8, waistToFloor: 9, inseam: 10,
};

/**
 * Schéma d'une silhouette avec l'emplacement de chaque mesure. Le repère actif est mis en avant
 * pour accompagner l'explication du champ en cours de saisie.
 */
export default function MeasureGuide({ active, animate }: { active?: MeasureKey | null; animate?: boolean }) {
  // En mode animé, le trait actif se dessine (longueur normalisée à 1 pour l'animation CSS).
  const on = (k: MeasureKey) => (active === k ? (animate ? 'mg-line on draw' : 'mg-line on') : 'mg-line');
  const len = (k: MeasureKey) => (active === k && animate ? { pathLength: 1 } : {});
  const tag = (k: MeasureKey, x: number, y: number) => (
    <g className={active === k ? 'mg-tag on' : 'mg-tag'}>
      <circle cx={x} cy={y} r="8" />
      <text x={x} y={y + 3.5} textAnchor="middle">{GUIDE_NUM[k]}</text>
    </g>
  );
  return (
    <svg className="measure-guide" viewBox="0 0 220 400" role="img" aria-label="Schéma des mesures">
      {/* silhouette */}
      <g className="mg-body">
        <circle cx="110" cy="38" r="22" />
        <path d="M100 58 h20 v10 l34 8 q10 3 12 14 l14 110 q1 8 -7 9 q-7 1 -9 -7 l-14 -92 -6 40 q8 30 6 62 l-4 140 q-1 10 -11 10 q-9 0 -10 -10 l-6 -125 h-2 l-6 125 q-1 10 -10 10 q-10 0 -11 -10 l-4 -140 q-2 -32 6 -62 l-6 -40 -14 92 q-2 8 -9 7 q-8 -1 -7 -9 l14 -110 q2 -11 12 -14 l34 -8z" />
      </g>
      {/* tours (ellipses) */}
      <ellipse className={on('neck')} {...len('neck')} cx="110" cy="64" rx="13" ry="4" />
      <ellipse className={on('chest')} {...len('chest')} cx="110" cy="102" rx="38" ry="7" />
      <ellipse className={on('waist')} {...len('waist')} cx="110" cy="140" rx="30" ry="6" />
      <ellipse className={on('hips')} {...len('hips')} cx="110" cy="176" rx="40" ry="7" />
      <ellipse className={on('armRound')} {...len('armRound')} cx="160" cy="105" rx="9" ry="4" transform="rotate(-80 160 105)" />
      {/* longueurs */}
      <line className={on('shoulders')} {...len('shoulders')} x1="78" y1="78" x2="142" y2="78" />
      <line className={on('arm')} {...len('arm')} x1="150" y1="80" x2="178" y2="208" />
      <line className={on('bodice')} {...len('bodice')} x1="94" y1="72" x2="94" y2="140" />
      <line className={on('waistToFloor')} {...len('waistToFloor')} x1="140" y1="140" x2="140" y2="382" />
      <line className={on('inseam')} {...len('inseam')} x1="108" y1="200" x2="102" y2="382" />
      {tag('neck', 132, 60)}
      {tag('shoulders', 110, 72)}
      {tag('chest', 62, 102)}
      {tag('waist', 70, 140)}
      {tag('hips', 58, 176)}
      {tag('armRound', 182, 100)}
      {tag('arm', 196, 160)}
      {tag('bodice', 82, 118)}
      {tag('waistToFloor', 156, 300)}
      {tag('inseam', 88, 300)}
    </svg>
  );
}
