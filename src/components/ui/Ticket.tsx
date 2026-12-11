import { useMemo, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { qrMatrix, qrPath } from '../../lib/codeMesures';
import { price } from '../../lib/format';
import { reduced } from '../../lib/fx';
import { useT } from '../../i18n';
import Logo from './Logo';

/**
 * Reçu de commande en 3D : il tombe en place, s'incline sous le doigt et se retourne.
 * Recto : référence, nom, total. Verso : QR du suivi (commande enregistrée sur le serveur) ou détail des pièces.
 */
export default function Ticket({ reference, name, total, lines, suivi }: {
  reference: string;
  name: string;
  total: number;
  lines: string[];
  suivi?: string;
}) {
  const { t, lang } = useT();
  const [flip, setFlip] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const calm = reduced();
  const qr = useMemo(() => (suivi ? qrMatrix(suivi) : null), [suivi]);
  const date = new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  // Inclinaison qui suit le doigt ou la souris (léger, pour l'effet de matière)
  const tilt = (x: number, y: number) => {
    const el = card.current;
    if (!el || calm) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--rx', `${((y - r.top) / r.height - 0.5) * -10}deg`);
    el.style.setProperty('--ry', `${((x - r.left) / r.width - 0.5) * 14}deg`);
    el.style.setProperty('--gx', `${((x - r.left) / r.width) * 100}%`);
  };
  const rest = () => {
    card.current?.style.setProperty('--rx', '0deg');
    card.current?.style.setProperty('--ry', '0deg');
  };

  return (
    <div className={`ticket-wrap${calm ? ' calm' : ''}`}>
      <div
        ref={card}
        className={`ticket${flip ? ' flipped' : ''}`}
        onPointerMove={(e) => tilt(e.clientX, e.clientY)}
        onPointerLeave={rest}
        onClick={() => setFlip((f) => !f)}
        role="button"
        tabIndex={0}
        aria-pressed={flip}
        aria-label={t('ticket.flip')}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip((f) => !f); } }}
      >
        <div className="ticket-face ticket-front">
          <div className="ticket-top">
            <Logo size={26} />
            <span>{t('ticket.title')}</span>
          </div>
          <p className="ticket-ref">{reference}</p>
          <p className="ticket-name">{name}</p>
          <div className="ticket-perf" aria-hidden />
          <div className="ticket-row">
            <span>{date}</span>
            <strong>{price(total)}</strong>
          </div>
          <span className="ticket-shine" aria-hidden />
        </div>
        <div className="ticket-face ticket-back">
          {qr ? (
            <>
              <svg viewBox={`-2 -2 ${qr.length + 4} ${qr.length + 4}`} shapeRendering="crispEdges" role="img" aria-label={t('ticket.scan')}>
                <rect x={-2} y={-2} width={qr.length + 4} height={qr.length + 4} fill="#fff" />
                <path d={qrPath(qr)} fill="#111" />
              </svg>
              <p>{t('ticket.scan')}</p>
            </>
          ) : (
            <ul>
              {lines.map((l) => <li key={l}>{l}</li>)}
            </ul>
          )}
        </div>
      </div>
      <p className="ticket-tip muted small"><RotateCw size={12} /> {t('ticket.tip')}</p>
    </div>
  );
}
