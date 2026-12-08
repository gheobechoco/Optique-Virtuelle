import { useEffect, useRef, useState } from 'react';
import { openAvis } from '../../lib/avis';
import { Globe, Lightbulb, MessageSquareHeart, Monitor, Moon, Store, Sun, Volume2, VolumeX, Wifi, WifiLow } from 'lucide-react';
import { setEco, useEco } from '../../lib/eco';
import { useT } from '../../i18n';
import { useTheme, type ThemePref } from '../../theme';
import { setSoundOn, sfx, soundOn } from '../../lib/fx';
import { resetTours } from './Tour';
import Segmented from './Segmented';

/**
 * Préférences de l'en-tête : un seul bouton (langue affichée) qui ouvre un petit panneau
 * avec la langue, le thème, le son, les astuces et l'accès à l'espace boutique.
 */
export default function Prefs({ onAdmin }: { onAdmin?: () => void }) {
  const { lang, setLang, t } = useT();
  const { pref, setPref } = useTheme();
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const eco = useEco();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="prefs" ref={ref}>
      <button className={open ? 'pref-btn open' : 'pref-btn'} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label={t('pref.title')} title={t('pref.title')}>
        <Globe size={15} />
        <span>{lang.toUpperCase()}</span>
      </button>
      {open && (
        <div className="pref-pop" role="dialog" aria-label={t('pref.title')}>
          <div className="pref-row">
            <span>{t('pref.lang')}</span>
            <Segmented size="sm" label={t('pref.lang')} value={lang} onChange={setLang}
              options={[{ id: 'fr', label: 'Français' }, { id: 'en', label: 'English' }]} />
          </div>
          <div className="pref-row">
            <span>{t('pref.theme')}</span>
            <Segmented<ThemePref> size="sm" label={t('pref.theme')} value={pref} onChange={setPref}
              options={[
                { id: 'system', label: t('pref.theme.system'), icon: <Monitor size={13} /> },
                { id: 'light', label: t('pref.theme.light'), icon: <Sun size={13} /> },
                { id: 'dark', label: t('pref.theme.dark'), icon: <Moon size={13} /> },
              ]} />
          </div>
          <button className="pref-switch" role="switch" aria-checked={sound} onClick={() => { const v = !sound; setSound(v); setSoundOn(v); if (v) sfx('soft'); }}>
            {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span>{t('pref.sound')}</span>
            <i aria-hidden />
          </button>
          <button className="pref-switch" role="switch" aria-checked={eco.on} onClick={() => setEco(!eco.on)} title={t('eco.hint')}>
            {eco.on ? <WifiLow size={16} /> : <Wifi size={16} />}
            <span>{t('eco.label')}</span>
            <i aria-hidden />
          </button>
          <div className="pref-links">
            <button onClick={() => { resetTours(); setOpen(false); }}><Lightbulb size={15} /> {t('pref.tips')}</button>
            <button onClick={() => { setOpen(false); openAvis(); }}><MessageSquareHeart size={15} /> {t('avis.link')}</button>
            {onAdmin && <button onClick={() => { setOpen(false); onAdmin(); }}><Store size={15} /> {t('nav.admin')}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
