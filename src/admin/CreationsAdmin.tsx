import { useState } from 'react';
import { Check, Eye, EyeOff, Star, X } from 'lucide-react';
import { useT } from '../i18n';
import { price } from '../lib/format';
import {
  aValider, atelierById, decider, isFeatured, likeCount, setFeatured, setHidden, statsOf, statsParAtelier, statutOf, toutes, useCreateurs,
} from '../lib/creations';
import { MediaThumb } from '../components/createurs/parts';

/**
 * Onglet « Créations » de l'admin : valider ou refuser les créations déposées par les ateliers,
 * mettre « À la une » (bannière), retirer du fil, et statistiques par atelier
 * (base d'une future mise en avant payante).
 */
export default function CreationsAdmin({ notify }: { notify: (m: string) => void }) {
  const { t, lang } = useT();
  const s = useCreateurs();
  const [motifs, setMotifs] = useState<Record<string, string>>({});
  const pending = aValider(s);
  const others = toutes(s).filter((c) => statutOf(c, s) !== 'attente');
  const rows = statsParAtelier(s).sort((a, b) => b.vues + b.demandes * 10 - (a.vues + a.demandes * 10));

  return (
    <div className="cra">
      <p className="fil-demo">{t('cra.demo')}</p>

      <section className="panel glass">
        <h2>{t('cra.pending')} <span className="badge-inline">{pending.length}</span></h2>
        {pending.length === 0 ? <p className="muted small">{t('cra.nonePending')}</p> : (
          <ul className="cra-list">
            {pending.map((c) => (
              <li key={c.id} className="cra-item">
                <div className="cra-media">{c.media.map((m, i) => <MediaThumb key={i} m={m} />)}</div>
                <div className="cra-body">
                  <strong>{c.titre}</strong>
                  <small className="muted">{atelierById(c.atelier, s)?.nom} · {c.date}{c.prixDes ? ` · ${price(c.prixDes)}` : ''}</small>
                  {c.texte && <p className="small">{c.texte}</p>}
                  <input placeholder={t('cra.reasonPh')} value={motifs[c.id] ?? ''} onChange={(e) => setMotifs({ ...motifs, [c.id]: e.target.value })} />
                  <div className="cra-actions">
                    <button className="btn small primary" onClick={() => { decider(c.id, 'publiee'); notify(t('cra.approved')); }}><Check size={14} /> {t('cra.approve')}</button>
                    <button className="btn small ghost" onClick={() => { decider(c.id, 'refusee', motifs[c.id]?.trim() || t('cra.defaultReason')); notify(t('cra.refused')); }}><X size={14} /> {t('cra.refuse')}</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">{t('cra.rules')}</p>
      </section>

      <section className="panel glass">
        <h2>{t('cra.published')}</h2>
        <ul className="cra-list compact">
          {others.map((c) => {
            const st = statutOf(c, s);
            const hidden = s.hidden.includes(c.id);
            const feat = isFeatured(c, s);
            return (
              <li key={c.id} className={hidden || st === 'refusee' ? 'cra-item off' : 'cra-item'}>
                <div className="cra-media one"><MediaThumb m={c.media[0]} /></div>
                <div className="cra-body">
                  <strong>{c.titre} {c.exemple && <span className="cr-ex">{t('cr.example')}</span>}</strong>
                  <small className="muted">
                    {atelierById(c.atelier, s)?.nom} · {st === 'refusee' ? t('mc.st.refusee') : hidden ? t('cra.hidden') : t('mc.st.publiee')}
                    {' · '}{t('cra.line', { v: statsOf(c.id, s).vues, l: likeCount(c, s), d: statsOf(c.id, s).demandes })}
                  </small>
                </div>
                {st === 'publiee' ? (
                  <div className="cra-toggles">
                    <button className={feat ? 'chip on' : 'chip'} aria-pressed={feat} onClick={() => setFeatured(c.id, !feat)} title={t('cra.featureHint')}>
                      <Star size={13} fill={feat ? 'currentColor' : 'none'} /> {t('cr.featured')}
                    </button>
                    <button className="chip" onClick={() => setHidden(c.id, !hidden)}>
                      {hidden ? <><Eye size={13} /> {t('cra.show')}</> : <><EyeOff size={13} /> {t('cra.hide')}</>}
                    </button>
                  </div>
                ) : (
                  <button className="chip" onClick={() => decider(c.id, 'publiee')}><Check size={13} /> {t('cra.approve')}</button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel glass">
        <h2>{t('cra.stats')}</h2>
        <div className="cra-table-wrap">
          <table className="cra-table">
            <thead>
              <tr><th>{t('cra.atelier')}</th><th>{t('cr.posts')}</th><th>{t('cr.followers')}</th><th>{t('mc.views')}</th><th>{t('cr.likesShort')}</th><th>{t('mc.requests')}</th><th>{t('mc.contacts')}</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.atelier.id}>
                  <td>{r.atelier.nom}{r.atelier.exemple && <> <span className="cr-ex">{t('cr.example')}</span></>}{r.attente > 0 && <small className="muted"> · {t('cra.waiting', { n: r.attente })}</small>}</td>
                  <td>{r.creations}</td>
                  <td>{r.abonnes.toLocaleString(lang)}</td>
                  <td>{r.vues}</td>
                  <td>{r.likes}</td>
                  <td>{r.demandes}</td>
                  <td>{r.contacts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">{t('cra.statsNote')}</p>
      </section>
    </div>
  );
}
