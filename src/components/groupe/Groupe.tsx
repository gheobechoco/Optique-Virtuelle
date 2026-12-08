import { confetti, sfx } from '../../lib/fx';
import { useState } from 'react';
import { Check, Users } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { decodeData, waLink } from '../../lib/lien';
import { loadMeasures, MEASURE_KEYS, type MeasureKey } from '../../lib/sizing';
import { participantCode, type Groupe as G, type Participant } from '../../lib/groupe';
import { WhatsAppIcon } from '../ui/Brand'

/**
 * Page d'un participant à une commande de groupe (ouverte depuis le lien partagé, sans compte) :
 * il choisit sa tenue, saisit ses mesures et renvoie sa fiche à l'organisateur par WhatsApp.
 * Il ne voit que sa propre fiche.
 */
export default function Groupe({ data }: { data: string }) {
  const { t } = useT();
  const g = decodeData<G>(data);
  const mine = loadMeasures();
  const [nom, setNom] = useState('');
  const [tel, setTel] = useState('');
  const [opt, setOpt] = useState(0);
  const [mes, setMes] = useState<Partial<Record<MeasureKey, number>>>(() =>
    Object.fromEntries(MEASURE_KEYS.filter((k) => mine[k]).map((k) => [k, mine[k]])));
  const [sent, setSent] = useState(false);

  if (!g || g.k !== 'groupe') {
    return <section className="suivi"><div className="hero"><h1>{t('sv.invalid')}</h1><p className="muted">{t('sv.invalidText')}</p></div></section>;
  }
  const p: Participant = { g: g.id, nom: nom.trim(), tel: tel.trim(), opt, mes };
  const filled = MEASURE_KEYS.filter((k) => mes[k]).length;
  const text = [
    t('gr.msgHead', { title: g.titre }),
    `${t('order.name')} : ${p.nom}`,
    `${t('gr.choice')} : ${g.options[opt]?.[0]} (${price(g.options[opt]?.[1] ?? 0)})`,
    ...MEASURE_KEYS.filter((k) => mes[k]).map((k) => `• ${t(`mb.${k}` as TKey)} : ${mes[k]}`),
    '',
    t('gr.codeNote'),
    participantCode(p),
  ].join('\n');

  return (
    <section className="suivi">
      <div className="hero">
        <p className="eyebrow"><Users size={14} /> {t('gr.eyebrow')}</p>
        <h1>{g.titre}</h1>
        <p className="muted">{t('gr.by', { org: g.org.nom })}{g.date ? ` · ${new Date(g.date).toLocaleDateString()}` : ''}</p>
      </div>
      <article className="panel glass">
        <p className="small">{g.atelier && <>{t('gr.atelier')} : <strong>{g.atelier}</strong> · </>}{g.tissu && <>{t('gr.fabric')} : <strong>{g.tissu}</strong></>}</p>
        {(g.limMes || g.limPay) && (
          <p className="small">
            {g.limMes && <>{t('gr.limMes')} <strong>{new Date(g.limMes).toLocaleDateString()}</strong>. </>}
            {g.limPay && <>{t('gr.limPay')} <strong>{new Date(g.limPay).toLocaleDateString()}</strong>.</>}
          </p>
        )}
        <div className="nt-row">
          <label><span>{t('order.name')}</span><input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" /></label>
          <label><span>{t('order.phone')}</span><input type="tel" inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} autoComplete="tel" /></label>
          <label><span>{t('gr.choice')}</span>
            <select value={opt} onChange={(e) => setOpt(+e.target.value)}>
              {g.options.map(([l, pr], i) => <option key={i} value={i}>{l} — {price(pr)}</option>)}
            </select>
          </label>
        </div>
        <h3>{t('at.measures')} <small className="muted">({filled}/{MEASURE_KEYS.length})</small></h3>
        {filled > 0 && Object.keys(mine).length > 0 && <p className="muted small">{t('gr.prefilled')}</p>}
        <div className="at-measures">
          {MEASURE_KEYS.map((k) => (
            <label key={k}>
              <span>{t(`mb.${k}` as TKey)}</span>
              <span className="size-input">
                <input type="number" inputMode="decimal" min={1} value={mes[k] ?? ''} onChange={(e) => setMes({ ...mes, [k]: +e.target.value || undefined })} />
                <small>{k === 'weight' ? 'kg' : 'cm'}</small>
              </span>
            </label>
          ))}
        </div>
        <p className="muted small">{t('gr.guide')} <a href="#espace">{t('esp.title')}</a></p>
        <div className="mb-actions">
          <a className={nom.trim() && filled >= 3 ? 'btn primary' : 'btn primary disabled'} aria-disabled={!nom.trim() || filled < 3}
            href={nom.trim() && filled >= 3 ? waLink(g.org.tel, text) : undefined} target="_blank" rel="noopener noreferrer" onClick={() => { if (!sent && nom.trim() && filled >= 3) { confetti(0.5); sfx('success'); } setSent(true); }}>
            {sent ? <Check size={15} /> : <WhatsAppIcon size={15} />} {t('gr.send', { org: g.org.nom })}
          </a>
        </div>
        {filled < 3 && <p className="muted small">{t('gr.need3')}</p>}
        <p className="fineprint">{t('gr.privacy')}</p>
      </article>
    </section>
  );
}
