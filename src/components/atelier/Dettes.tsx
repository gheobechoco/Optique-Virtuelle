import { useState } from 'react';
import { Clock, Wallet } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT, type T, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { waLink } from '../../lib/lien';
import { dettes, relanceRecente, totauxDettes, type Bon, type Dette } from '../../lib/surmesure';
import { WhatsAppIcon } from '../ui/Brand'

const JOUR = 86_400_000;

/** Message de relance WhatsApp, adapté à la raison de la dette. */
export function messageRelance(d: Dette, t: T) {
  const b = d.bon;
  return t(`dm.msg.${d.motif}` as TKey, {
    name: b.cl.nom.split(' ')[0] || b.cl.nom,
    shop: b.at.nom,
    n: b.n,
    amount: price(d.montant),
    date: new Date(d.depuis).toLocaleDateString(),
  });
}

/**
 * « Qui me doit quoi » : le total de l'argent dû à l'atelier et la liste des clientes à relancer,
 * les plus urgentes d'abord. Un bouton ouvre WhatsApp avec le message déjà écrit.
 */
export default function Dettes({ bons, onOpen, onRelance }: { bons: Bon[]; onOpen: (id: string) => void; onRelance: (b: Bon) => void }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const list = dettes(bons);
  const { tout, urgent, clientes } = totauxDettes(list);
  const enCours = list.filter((d) => d.motif === 'encours').length;
  const shown = all ? list : list.filter((d) => d.motif !== 'encours');
  const when = (iso: string) => {
    const n = Math.floor((Date.now() - Date.parse(iso)) / JOUR);
    return n <= 0 ? t('dm.remindedToday') : t('dm.reminded', { when: t('dm.remindedDays', { n }) });
  };

  return (
    <article className="panel glass dettes" data-tour="dettes">
      <h2><Wallet size={18} /> {t('dm.title')} <Hint>{t('dm.hint')}</Hint></h2>
      {list.length === 0 ? <p className="muted small">{t('dm.none')}</p> : (
        <>
          <div className="dm-totals">
            <div className="dm-total">
              <small>{t('dm.total')}</small>
              <strong>{price(tout)}</strong>
              <small className="muted">{t('dm.clients', { n: clientes })}</small>
            </div>
            <div className={urgent > 0 ? 'dm-total urgent' : 'dm-total'}>
              <small>{t('dm.urgent')}</small>
              <strong>{price(urgent)}</strong>
            </div>
          </div>
          <ul className="dm-list">
            {shown.map((d) => {
              const b = d.bon;
              const recent = relanceRecente(b);
              return (
                <li key={b.id} className={`dm-item m-${d.motif}`}>
                  <button className="dm-main" onClick={() => onOpen(b.id)} aria-label={`${t('dm.open')} n° ${b.n}`}>
                    <span className="dm-who"><strong>{b.cl.nom}</strong> <small className="muted">n° {b.n}</small></span>
                    <small className="muted dm-mod">{b.mod.slice(0, 50)}</small>
                    <span className="dm-why">
                      <span className={`dm-tag m-${d.motif}`}>{t(`dm.m.${d.motif}` as TKey)}</span>
                      <small className="muted"><Clock size={12} /> {d.jours > 0 ? t('dm.days', { n: d.jours }) : t('dm.today')}</small>
                    </span>
                  </button>
                  <div className="dm-side">
                    <strong className="dm-amount">{price(d.montant)}</strong>
                    {b.cl.tel ? (
                      <a className={recent ? 'btn tiny ghost' : 'btn tiny primary'} href={waLink(b.cl.tel, messageRelance(d, t))} target="_blank" rel="noopener noreferrer"
                        onClick={() => onRelance(b)}>
                        <WhatsAppIcon size={14} /> {t('dm.remind')}
                      </a>
                    ) : <small className="muted">{t('dm.noPhone')}</small>}
                    {b.relance && <small className="muted dm-last">{when(b.relance)}</small>}
                  </div>
                </li>
              );
            })}
          </ul>
          {enCours > 0 && (
            <button className="btn tiny ghost" onClick={() => setAll((a) => !a)} aria-expanded={all}>
              {all ? t('dm.hideAll') : t('dm.showAll', { n: enCours })}
            </button>
          )}
        </>
      )}
    </article>
  );
}
