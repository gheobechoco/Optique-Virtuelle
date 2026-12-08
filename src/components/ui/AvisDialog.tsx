import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, MessageSquareHeart, ThumbsUp, X } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { BOUTIQUE } from '../../data/boutique';
import {
  AVIS_TYPES, context, destination, IDEAS, OPEN_AVIS, remember, stored, type AvisType, type Idea,
} from '../../lib/avis';
import { toast } from '../../lib/fx';
import { WhatsAppIcon } from './Brand'

const FACES = ['😞', '😕', '😐', '🙂', '😍'];

/**
 * « Votre avis compte » : note de 1 à 5, type d'avis, message, votes pour les prochaines idées.
 * Monté une fois dans l'application, ouvert par l'événement OPEN_AVIS (pied de page, préférences, commande).
 */
export default function AvisDialog() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(0);
  const [type, setType] = useState<AvisType>('idee');
  const [text, setText] = useState('');
  const [votes, setVotes] = useState<Idea[]>([]);
  const [done, setDone] = useState<'' | 'sent' | 'copied'>('');
  const area = useRef<HTMLTextAreaElement>(null);
  const voted = stored().votes;

  useEffect(() => {
    const on = (e: Event) => {
      const topic = (e as CustomEvent<AvisType | undefined>).detail;
      setType(topic ?? 'idee');
      setNote(0); setText(''); setVotes([]); setDone('');
      setOpen(true);
    };
    window.addEventListener(OPEN_AVIS, on);
    return () => window.removeEventListener(OPEN_AVIS, on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;

  const dest = destination();
  const ready = note > 0 || text.trim().length > 2 || votes.length > 0;
  const message = [
    t('avis.msgHead', { shop: BOUTIQUE.nom }),
    '',
    ...(note ? [`${t('avis.note')} : ${'★'.repeat(note)}${'☆'.repeat(5 - note)} (${note}/5)`] : []),
    `${t('avis.type')} : ${t(`avis.t.${type}` as TKey)}`,
    ...(text.trim() ? ['', text.trim()] : []),
    ...(votes.length ? ['', `${t('avis.votesHead')} :`, ...votes.map((v) => `• ${t(`idea.${v}` as TKey)}`)] : []),
    '',
    `(${context()})`,
  ].join('\n');

  const send = async () => {
    if (!ready) return;
    remember(note, type, votes);
    if (dest.kind === 'copy') {
      try { await navigator.clipboard.writeText(message); } catch { /* ignore */ }
      setDone('copied');
      return;
    }
    window.open(dest.href(message, t('avis.subject', { shop: BOUTIQUE.nom })), '_blank', 'noopener');
    setDone('sent');
    toast(t('avis.thanks'));
  };
  const toggleVote = (i: Idea) => setVotes((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i]));

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('avis.title')} onClick={() => setOpen(false)}>
      <div className="modal-card avis-card" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={() => setOpen(false)} aria-label={t('common.close')} data-close><X size={20} /></button>
        {done ? (
          <div className="avis-done">
            <MessageSquareHeart size={40} />
            <h2>{t('avis.thanksTitle')}</h2>
            <p className="muted">{done === 'copied' ? t('avis.copied') : t('avis.thanksText')}</p>
            {done === 'copied' && <textarea readOnly rows={6} value={message} onFocus={(e) => e.target.select()} />}
            <button className="btn primary" onClick={() => setOpen(false)}>{t('common.close')}</button>
          </div>
        ) : (
          <>
            <h2><MessageSquareHeart size={22} /> {t('avis.title')}</h2>
            <p className="small muted">{t('avis.lead')}</p>

            <fieldset className="avis-faces">
              <legend>{t('avis.q')}</legend>
              {FACES.map((f, i) => (
                <button key={i} type="button" className={note === i + 1 ? 'on' : ''} aria-pressed={note === i + 1} aria-label={`${i + 1}/5`} onClick={() => setNote(i + 1)}>{f}</button>
              ))}
            </fieldset>

            <div className="avis-types" role="radiogroup" aria-label={t('avis.type')}>
              {AVIS_TYPES.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={type === k} className={type === k ? 'chip active' : 'chip'} onClick={() => { setType(k); area.current?.focus(); }}>
                  {t(`avis.t.${k}` as TKey)}
                </button>
              ))}
            </div>
            <label className="avis-text">
              <span className="sr-only">{t('avis.message')}</span>
              <textarea ref={area} rows={4} maxLength={1200} value={text} onChange={(e) => setText(e.target.value)} placeholder={t(`avis.ph.${type}` as TKey)} />
            </label>

            <div className="avis-ideas">
              <p className="small"><strong>{t('avis.votesTitle')}</strong> <span className="muted">{t('avis.votesHint')}</span></p>
              <div>
                {IDEAS.map((i) => {
                  const on = votes.includes(i);
                  const before = voted.includes(i);
                  return (
                    <button key={i} type="button" className={on ? 'avis-idea on' : 'avis-idea'} aria-pressed={on} onClick={() => toggleVote(i)}>
                      <ThumbsUp size={14} /> <span>{t(`idea.${i}` as TKey)}</span>
                      {before && !on && <small className="muted">{t('avis.already')}</small>}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="fineprint">{t('avis.privacy')}</p>
            <button className="btn primary wide" onClick={send} disabled={!ready}>
              {dest.kind === 'whatsapp' ? <WhatsAppIcon size={18} /> : dest.kind === 'email' ? <Mail size={18} /> : <Copy size={18} />}
              {t(dest.kind === 'whatsapp' ? 'avis.sendWa' : dest.kind === 'email' ? 'avis.sendMail' : 'avis.copy')}
            </button>
            {!ready && <p className="small muted avis-need"><Check size={13} /> {t('avis.need')}</p>}
          </>
        )}
      </div>
    </div>
  );
}
