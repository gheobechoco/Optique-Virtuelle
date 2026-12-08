import { useState } from 'react';
import { Check, Copy, Gift} from 'lucide-react';
import Hint from '../ui/Hint';
import { useT } from '../../i18n';
import { BOUTIQUE } from '../../data/boutique';
import { price } from '../../lib/format';
import { myCode, PARRAINAGE, referralLink } from '../../lib/parrainage';
import { WhatsAppIcon } from '../ui/Brand'

/** Carte « Parrainage » de Mon espace : mon code, mon lien, invitation WhatsApp en un geste. */
export default function Parrainage() {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  if (!PARRAINAGE) return null;
  const code = myCode();
  const link = referralLink(code);
  const vars = { gift: price(PARRAINAGE.filleul), reward: price(PARRAINAGE.parrain), min: price(PARRAINAGE.minimum), shop: BOUTIQUE.nom, link };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };
  return (
    <article className="panel glass parrainage" id="parrainage">
      <h2><Gift size={18} /> {t('ref.title')} <Hint>{t('ref.hint', vars)}</Hint></h2>
      <p>{t('ref.lead', vars)}</p>
      <div className="ref-code">
        <small className="muted">{t('ref.code')}</small>
        <strong>{code}</strong>
      </div>
      <div className="mb-actions">
        <a className="btn primary" href={`https://wa.me/?text=${encodeURIComponent(t('ref.shareText', vars))}`} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={15} /> {t('ref.share')}
        </a>
        <button className="btn ghost" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t('ref.copied') : t('ref.copy')}</button>
      </div>
    </article>
  );
}
