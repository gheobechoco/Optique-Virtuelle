import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

/** Bannières « Installer l'application » et « Nouvelle version disponible ». */
export default function PwaPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);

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
        <span>Nouvelle version disponible</span>
        <button className="btn tiny dark" onClick={() => updateServiceWorker(true)}>
          <RefreshCw size={14} /> Mettre à jour
        </button>
        <button className="icon-btn" onClick={() => setNeedRefresh(false)} aria-label="Ignorer">
          <X size={16} />
        </button>
      </div>
    );

  if (installEvt)
    return (
      <div className="toast">
        <span>Installer la cabine sur votre écran d’accueil</span>
        <button
          className="btn tiny dark"
          onClick={async () => {
            await installEvt.prompt();
            setInstallEvt(null);
          }}
        >
          <Download size={14} /> Installer
        </button>
        <button className="icon-btn" onClick={() => setInstallEvt(null)} aria-label="Plus tard">
          <X size={16} />
        </button>
      </div>
    );

  return null;
}
