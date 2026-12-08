import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useT } from '../../i18n';

/** Bouton discret « Haut de page », visible seulement après avoir bien défilé. */
export default function BackToTop() {
  const { t } = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 900);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <button className={show ? 'to-top show' : 'to-top'} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label={t('ux.top')} title={t('ux.top')} tabIndex={show ? 0 : -1}>
      <ArrowUp size={18} />
    </button>
  );
}
