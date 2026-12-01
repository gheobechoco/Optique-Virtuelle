import { Languages, Monitor, Moon, Sun } from 'lucide-react';
import { useT } from '../../i18n';
import { useTheme } from '../../theme';

/** Réglages rapides de l'en-tête : langue et thème. */
export default function Prefs() {
  const { lang, setLang, t } = useT();
  const { pref, cycle } = useTheme();
  const label = t(pref === 'system' ? 'pref.theme.system' : pref === 'light' ? 'pref.theme.light' : 'pref.theme.dark');
  return (
    <div className="prefs">
      <button className="icon-btn" onClick={cycle} aria-label={`${t('pref.theme')} : ${label}`} title={`${t('pref.theme')} : ${label}`}>
        {pref === 'system' ? <Monitor size={18} /> : pref === 'light' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <button className="icon-btn lang-btn" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} aria-label={t('pref.lang')} title={t('pref.lang')}>
        <Languages size={14} />
        <span>{lang.toUpperCase()}</span>
      </button>
    </div>
  );
}
