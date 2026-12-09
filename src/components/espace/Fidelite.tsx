import { Star } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { balance, FID, useFidelite } from '../../lib/fidelite';

/** Carte « Mes points » de Mon espace : solde, points en attente, derniers mouvements. */
export default function Fidelite() {
  const { t } = useT();
  const list = useFidelite();
  const cfg = FID();
  if (!cfg?.actif) return null;
  const b = balance(list);
  const vars = { per: price(cfg.fcfaParPoint), min: cfg.minimum, val: price(cfg.minimum * cfg.valeurPoint), days: cfg.delaiJours, avis: cfg.bonusAvis, carnet: cfg.bonusCarnet, cap: cfg.plafond };
  return (
    <article className="panel glass fid" id="points">
      <h2><Star size={18} /> {t('fid.title')} <Hint>{t('fid.hint', vars)}</Hint></h2>
      <div className="fid-row">
        <div className="ref-code"><small className="muted">{t('fid.balance')}</small><strong>{b.dispo}</strong><small>= {price(b.dispo * cfg.valeurPoint)}</small></div>
        {b.attente > 0 && <div className="ref-code wait"><small className="muted">{t('fid.waiting')}</small><strong>{b.attente}</strong><small>{t('fid.after', { days: cfg.delaiJours })}</small></div>}
      </div>
      <p className="small muted">{b.dispo >= cfg.minimum ? t('fid.ready') : t('fid.lead', vars)}</p>
      {list.length > 0 && (
        <ul className="fid-list small">
          {[...list].reverse().slice(0, 6).map((m) => (
            <li key={m.id}>
              <span>{t(`fid.r.${m.raison}`)}{m.ref && m.raison !== 'avis' ? <small className="muted"> · {m.ref}</small> : null}</span>
              <b className={m.points < 0 ? 'neg' : ''}>{m.points > 0 ? '+' : ''}{m.points}</b>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
