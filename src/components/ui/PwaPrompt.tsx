import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useT } from '../../i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/** Bannières « Installer l'application » et « Nouvelle version disponible ». */
export default function PwaPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const { t } = useT();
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

  if (installEvt)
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
        <button className="icon-btn" onClick={() => setInstallEvt(null)} aria-label={t('pwa.later')}>
          <X size={16} />
        </button>
      </div>
    );

  if (iosHint)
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
