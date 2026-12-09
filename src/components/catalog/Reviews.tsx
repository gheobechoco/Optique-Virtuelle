import { useMemo, useState, type FormEvent } from 'react';
import { BadgeCheck, MessageSquareText, Star } from 'lucide-react';
import { useT } from '../../i18n';
import { whatsappNumber } from '../../data/boutique';
import { useOwned } from '../../lib/garderobe';
import { bonus } from '../../lib/fidelite';
import {
  addAvis, alreadyReviewed, canReview, sizeOrdered, summary, useAvisLocal, visibleFor, type Ressenti,
} from '../../lib/avisArticles';
import Hint from '../ui/Hint';

/** Étoiles en lecture seule. */
export function Stars({ note, size = 14 }: { note: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${note}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(note) ? 'on' : ''} />)}
    </span>
  );
}

/** Résumé près du prix : ★ 4,6 (12) · taille plutôt juste. */
export function ReviewSummary({ product }: { product: string }) {
  const { t } = useT();
  const local = useAvisLocal();
  const s = useMemo(() => summary(visibleFor(product, local)), [product, local]);
  if (!s) return null;
  return (
    <a className="rv-sum small" href="#avis-article" onClick={(e) => { e.preventDefault(); document.getElementById('avis-article')?.scrollIntoView({ behavior: 'smooth' }); }}>
      <Stars note={s.avg} /> <b>{s.avg.toLocaleString()}</b> ({s.n}){s.taille && <> · {t(`rv.fit.${s.taille}`)}</>}
    </a>
  );
}

/** Section « Avis » de la fiche : derniers avis + formulaire (réservé à qui a commandé ou possède l'article). */
export default function Reviews({ product, name }: { product: string; name: string }) {
  const { t } = useT();
  const local = useAvisLocal();
  const owned = useOwned().has(product);
  const list = useMemo(() => visibleFor(product, local), [product, local]);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(0);
  const [taille, setTaille] = useState<Ressenti | undefined>();
  const [texte, setTexte] = useState('');
  const [prenom, setPrenom] = useState('');
  const [sent, setSent] = useState<number | null>(null);
  const can = canReview(product, owned);
  const done = alreadyReviewed(product, local);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!note) return;
    const size = sizeOrdered(product);
    addAvis({ product, note, taille, tailleCommandee: size, texte: texte.trim(), prenom: prenom.trim(), verifie: can.verifie, statut: 'attente', mien: true });
    const pts = bonus('avis', product);
    if (whatsappNumber) {
      const msg = [
        t('rv.waHead', { name }),
        `${'★'.repeat(note)}${'☆'.repeat(5 - note)}`,
        ...(taille ? [`${t('rv.size')} : ${t(`rv.fit.${taille}`)}${size ? ` (${size})` : ''}`] : []),
        ...(texte.trim() ? [texte.trim()] : []),
        ...(prenom.trim() ? [`— ${prenom.trim()}`] : []),
        ...(can.verifie ? [t('rv.verified')] : []),
      ].join('\n');
      window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    }
    setSent(pts);
    setOpen(false);
  };

  const shown = all ? list : list.slice(0, 3);
  return (
    <details className="ps-real rv" id="avis-article" open={list.length > 0 || undefined}>
      <summary><MessageSquareText size={15} /> {t('rv.title')} {list.length > 0 && <span className="badge-inline">{list.length}</span>}</summary>
      {list.length === 0 && <p className="muted small">{t('rv.none')}</p>}
      <ul className="rv-list">
        {shown.map((a) => (
          <li key={a.id}>
            <div className="rv-head">
              <Stars note={a.note} />
              <strong>{a.prenom || t('rv.anon')}</strong>
              {a.verifie && <span className="rv-badge"><BadgeCheck size={13} /> {t('rv.verified')}</span>}
              {a.statut === 'attente' && <span className="rv-badge wait">{t('rv.pending')}</span>}
            </div>
            {a.taille && <small className="muted">{t('rv.size')} : {t(`rv.fit.${a.taille}`)}{a.tailleCommandee ? ` · ${t('rv.ordered', { s: a.tailleCommandee })}` : ''}</small>}
            {a.texte && <p className="small">{a.texte}</p>}
            <small className="muted">{new Date(a.date).toLocaleDateString()}</small>
          </li>
        ))}
      </ul>
      {list.length > 3 && !all && <button className="btn small ghost" onClick={() => setAll(true)}>{t('rv.all', { n: list.length })}</button>}

      {sent !== null && <p className="rv-thanks small">{t('rv.thanks')}{sent > 0 ? ` ${t('rv.bonus', { n: sent })}` : ''}</p>}
      {!done && sent === null && (can.ok ? (
        open ? (
          <form className="rv-form" onSubmit={submit}>
            <div className="rv-pick" role="radiogroup" aria-label={t('rv.note')}>
              {[1, 2, 3, 4, 5].map((i) => (
                <button type="button" key={i} role="radio" aria-checked={note === i} aria-label={`${i}/5`} className={i <= note ? 'on' : ''} onClick={() => setNote(i)}>
                  <Star size={24} />
                </button>
              ))}
            </div>
            <div className="chips" role="radiogroup" aria-label={t('rv.size')}>
              <span className="muted small">{t('rv.size')}</span>
              {(['petit', 'juste', 'grand'] as Ressenti[]).map((r) => (
                <button type="button" key={r} role="radio" aria-checked={taille === r} className={taille === r ? 'chip on' : 'chip'} onClick={() => setTaille(taille === r ? undefined : r)}>
                  {t(`rv.chip.${r}`)}
                </button>
              ))}
            </div>
            <textarea rows={3} maxLength={500} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={t('rv.textPh')} />
            <input maxLength={30} value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder={t('rv.namePh')} autoComplete="given-name" />
            <div className="mb-actions">
              <button className="btn small primary" type="submit" disabled={!note}>{whatsappNumber ? t('rv.send') : t('rv.save')}</button>
              <button className="btn small ghost" type="button" onClick={() => setOpen(false)}>{t('adm.cancel')}</button>
            </div>
          </form>
        ) : (
          <p className="fineprint-row">
            <button className="btn small" onClick={() => setOpen(true)}><Star size={15} /> {t('rv.give')}</button>
            <Hint>{t('rv.hint')}</Hint>
          </p>
        )
      ) : <p className="muted small">{t('rv.onlyBuyers')}</p>)}
    </details>
  );
}
