import { useEffect, useState } from 'react';
import { Share2, Trash2, Vote, X } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { composePoll, clearPoll, removeFromPoll, usePoll } from '../../lib/sondage';
import { shareImage } from '../../lib/share';
import { sourcedLink } from '../../lib/affiche';
import { toast } from '../../lib/fx';

const QUESTIONS = ['default', 'mariage', 'dot', 'bureau', 'fete'] as const;
type Q = (typeof QUESTIONS)[number];

/** Plateau « 1, 2 ou 3 ? » de la cabine : looks mis de côté, puis image numérotée à partager. */
export default function PollTray() {
  const { t } = useT();
  const looks = usePoll();
  const [open, setOpen] = useState(false);
  if (!looks.length) return null;
  return (
    <>
      <div className="poll-tray" role="group" aria-label={t('poll.tray')}>
        <span className="poll-tray-title"><Vote size={15} aria-hidden /> {t('poll.tray')}</span>
        <ol>
          {looks.map((l, i) => (
            <li key={l.id}>
              <img src={l.img} alt={l.title} />
              <b aria-hidden>{i + 1}</b>
              <button className="poll-x" onClick={() => removeFromPoll(l.id)} aria-label={t('poll.remove', { n: i + 1 })}><X size={12} /></button>
            </li>
          ))}
        </ol>
        <button className="btn tiny dark" disabled={looks.length < 2} onClick={() => setOpen(true)} title={looks.length < 2 ? t('poll.needTwo') : undefined}>
          {looks.length < 2 ? t('poll.needTwo') : t('poll.ask')}
        </button>
      </div>
      {open && <PollDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function PollDialog({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const looks = usePoll();
  const [q, setQ] = useState<Q>('default');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const question = t(`poll.q.${q}` as TKey);
  const answer = t(looks.length === 3 ? 'poll.answer3' : 'poll.answer2');
  const tried = t('poll.tried'), scan = t('poll.scan'), errMsg = t('poll.error');

  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    setBlob(null);
    composePoll(looks, { question, answer, tried, scan }).then((b) => {
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    }).catch(() => toast(errMsg, undefined, 'info'));
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [looks, question, answer, tried, scan, errMsg]);

  useEffect(() => { if (looks.length < 2) onClose(); }, [looks.length, onClose]);

  const share = async () => {
    if (!blob) return;
    const res = await shareImage(blob, 'tissoir-1-2-3.jpg', t('poll.shareText', { q: question, url: sourcedLink('cabine', 'sondage') }));
    if (res === 'downloaded') toast(t('poll.saved'));
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('poll.title')} onClick={onClose}>
      <div className="modal-card poll-card" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close><X size={20} /></button>
        <h2>{t('poll.title')}</h2>
        <p className="muted small">{t('poll.lead')}</p>
        <div className="poll-qs" role="radiogroup" aria-label={t('poll.question')}>
          {QUESTIONS.map((k) => (
            <button key={k} role="radio" aria-checked={q === k} className={q === k ? 'chip active' : 'chip'} onClick={() => setQ(k)}>{t(`poll.c.${k}` as TKey)}</button>
          ))}
        </div>
        <div className="poll-preview">
          {url ? <img src={url} alt={t('poll.preview')} /> : <span className="muted small">{t('poll.preparing')}</span>}
        </div>
        <div className="poll-actions">
          <button className="btn ghost small" onClick={() => { clearPoll(); onClose(); }}><Trash2 size={15} /> {t('poll.clear')}</button>
          <button className="btn primary" disabled={!blob} onClick={share}><Share2 size={16} /> {t('poll.share')}</button>
        </div>
      </div>
    </div>
  );
}
