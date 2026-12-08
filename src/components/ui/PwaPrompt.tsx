import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useT } from '../../i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

// Proposer l'installation seulement à une cliente déjà engagée (2e visite, ou un article ajouté au panier),
// et jamais dans les 25 premières secondes : à la 1re visite, la bannière cachait le bouton principal.
const VISITS = 'ov-visits';
const LATER = 'ov-install-later';
function engaged(): boolean {
  try {
    if (Number(localStorage.getItem(LATER) ?? 0) > Date.now()) return false;
    const cart = JSON.parse(localStorage.getItem('ov-cart-v2') ?? '[]') as unknown[];
    return Number(localStorage.getItem(VISITS) ?? 0) >= 2 || cart.length > 0;
  } catch {
    return false;
  }
}
try {
  if (!sessionStorage.getItem(VISITS)) {
    sessionStorage.setItem(VISITS, '1');
    localStorage.setItem(VISITS, String(Number(localStorage.getItem(VISITS) ?? 0) + 1));
  }
} catch {
  /* stockage indisponible */
}
const later = () => {
  try {
    localStorage.setItem(LATER, String(Date.now() + 7 * 86_400_000)); // « Plus tard » : on ne redemande pas avant 7 jours
  } catch {
    /* ignore */
  }
};

/** Bannières « Installer l'application » et « Nouvelle version disponible ». */
export default function PwaPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const { t } = useT();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const check = () => setReady(engaged());
    const timer = window.setTimeout(check, 25_000);
    const iv = window.setInterval(() => ready || check(), 30_000);
    return () => {
      clearTimeout(timer);
      clearInterval(iv);
    };
  }, [ready]);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  // iPhone / iPad : pas de bouton d'installation automatique ; sans installation, pas de notifications.
  const [iosHint, setIosHint] = useState(() => {
    try {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      return ios && !standalone && !localStorage.getItem('ov-ios-hint');
    } catch {
      return false;
    }
  });
  const closeIos = () => {
    setIosHint(false);
    try {
      localStorage.setItem('ov-ios-hint', '1');
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (needRefresh)
    return (
      <div className="toast">
        <span>{t('pwa.update')}</span>
        <button className="btn tiny dark" onClick={() => updateServiceWorker(true)}>
          <RefreshCw size={14} /> {t('pwa.updateBtn')}
        </button>
        <button className="icon-btn" onClick={() => setNeedRefresh(false)} aria-label={t('pwa.ignore')}>
          <X size={16} />
        </button>
      </div>
    );

  if (installEvt && ready)
    return (
      <div className="toast">
        <span>{t('pwa.install')}</span>
        <button
          className="btn tiny dark"
          onClick={async () => {
            await installEvt.prompt();
            setInstallEvt(null);
          }}
        >
          <Download size={14} /> {t('pwa.installBtn')}
        </button>
        <button className="icon-btn" onClick={() => { later(); setInstallEvt(null); }} aria-label={t('pwa.later')}>
          <X size={16} />
        </button>
      </div>
    );

  if (iosHint && ready)
    return (
      <div className="toast">
        <span>{t('pwa.ios')}</span>
        <button className="icon-btn" onClick={closeIos} aria-label={t('pwa.later')}>
          <X size={16} />
        </button>
      </div>
    );

  return null;
}
