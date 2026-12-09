import Logo from '../components/ui/Logo';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, LayoutDashboard, LogOut, Package, Plus, Save, MessageSquareText, Scissors, Truck, Settings, Sparkles, Users, Database } from 'lucide-react';
import { useT, type TKey } from '../i18n';
import { useStoreCatalog } from '../state/catalog';
import ProductForm from './ProductForm';
import ProductTable from './ProductTable';
import { BackupPanel, DashboardHome, LooksBuilder, MannequinsPanel } from './AdminPanels';
import type { AdminProduct } from './storageService';
import Prefs from '../components/ui/Prefs';
import SettingsPanel from './SettingsPanel';
import CreationsAdmin from './CreationsAdmin';
import AvisAdmin from './AvisAdmin';
import LivraisonsAdmin from './LivraisonsAdmin';
import ServeurAdmin from './ServeurAdmin';
import { apiOn } from '../lib/api';

/**
 * Code PIN de l'espace administrateur (secret ADMIN_PIN au build, sinon « 2026 ») : seule son empreinte est publiée.
 * Protection locale simple : le code est lisible dans le site publié et les données
 * restent sur l'appareil. Pour une boutique à plusieurs administrateurs, il faudra
 * un vrai serveur d'authentification.
 */
declare const __ADMIN_PIN_HASH__: string;
declare const __ADMIN_PIN_DEFAULT__: boolean;

async function pinMatches(pin: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`optique-virtuelle/admin:${pin}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('') === __ADMIN_PIN_HASH__;
}

// 5 essais ratés : accès bloqué 5 minutes sur cet appareil (ralentit qui tente des codes au hasard)
const LOCK = 'ov-admin-lock';
const MAX_TRIES = 5;
const LOCK_MS = 5 * 60_000;
const readLock = (): { n: number; until: number } => {
  try {
    return JSON.parse(localStorage.getItem(LOCK) ?? '') as { n: number; until: number };
  } catch {
    return { n: 0, until: 0 };
  }
};
const writeLock = (l: { n: number; until: number }) => {
  try {
    localStorage.setItem(LOCK, JSON.stringify(l));
  } catch {
    /* stockage indisponible */
  }
};
const SESSION_KEY = 'ov-admin-session';

type Tab = 'dashboard' | 'serveur' | 'products' | 'looks' | 'mannequins' | 'creations' | 'livraisons' | 'avis' | 'settings' | 'backup';
const TABS: { id: Tab; label: TKey; Icon: typeof Package }[] = [
  { id: 'dashboard', label: 'adm.tab.dashboard', Icon: LayoutDashboard },
  // Visible seulement quand le site est branché sur l'API (VITE_API_URL)
  ...(apiOn ? [{ id: 'serveur' as const, label: 'adm.tab.serveur' as const, Icon: Database }] : []),
  { id: 'products', label: 'adm.tab.products', Icon: Package },
  { id: 'looks', label: 'adm.tab.looks', Icon: Sparkles },
  { id: 'mannequins', label: 'adm.tab.mannequins', Icon: Users },
  { id: 'creations', label: 'adm.tab.creations', Icon: Scissors },
  { id: 'livraisons', label: 'adm.tab.livraisons', Icon: Truck },
  { id: 'avis', label: 'adm.tab.avis', Icon: MessageSquareText },
  { id: 'settings', label: 'adm.tab.settings', Icon: Settings },
  { id: 'backup', label: 'adm.tab.backup', Icon: Save },
];

export default function AdminDashboard({ onExit }: { onExit: () => void }) {
  const { t } = useT();
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(SESSION_KEY) === '1');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { urls } = useStoreCatalog();

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2000);
  };

  if (!authed) return <Login onOk={() => { sessionStorage.setItem(SESSION_KEY, '1'); setAuthed(true); }} onExit={onExit} />;

  return (
    <div className="admin">
      <header className="adm-head glass">
        <button className="btn ghost small" onClick={onExit} aria-label={t('adm.back')}><ArrowLeft size={16} /> <span>{t('adm.back')}</span></button>
        <h1>{t('adm.title')}</h1>
        <Prefs />
        <button className="icon-btn" onClick={() => { sessionStorage.removeItem(SESSION_KEY); setAuthed(false); }} aria-label={t('adm.logout')} title={t('adm.logout')}>
          <LogOut size={18} />
        </button>
      </header>

      <nav className="adm-tabs" aria-label={t('adm.title')}>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setEditing(null); }}>
            <Icon size={16} /> <span>{t(label)}</span>
          </button>
        ))}
      </nav>

      <main className="adm-main">
        <p className="adm-live muted small">{t('adm.liveHint')}</p>
        {tab === 'dashboard' && <DashboardHome />}
        {tab === 'products' && (
          editing ? (
            <ProductForm
              key={editing === 'new' ? 'new' : editing.id}
              initial={editing === 'new' ? undefined : editing}
              imageUrl={editing !== 'new' && editing.imageId ? urls[editing.imageId] : undefined}
              glbUrl={editing !== 'new' && editing.glbId ? urls[editing.glbId] : undefined}
              fabricUrl={editing !== 'new' && editing.fabricId ? urls[editing.fabricId] : undefined}
              onDone={(m) => { setEditing(null); if (m) notify(m); }}
            />
          ) : (
            <>
              <button className="btn primary adm-new" onClick={() => setEditing('new')}><Plus size={16} /> {t('adm.new')}</button>
              <ProductTable onEdit={setEditing} notify={notify} />
            </>
          )
        )}
        {tab === 'looks' && <LooksBuilder notify={notify} />}
        {tab === 'mannequins' && <MannequinsPanel notify={notify} />}
        {tab === 'creations' && <CreationsAdmin notify={notify} />}
        {tab === 'serveur' && <ServeurAdmin notify={notify} />}
        {tab === 'livraisons' && <LivraisonsAdmin notify={notify} />}
        {tab === 'avis' && <AvisAdmin notify={notify} />}
        {tab === 'settings' && <SettingsPanel notify={notify} />}
        {tab === 'backup' && <BackupPanel notify={notify} />}
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Login({ onOk, onExit }: { onOk: () => void; onExit: () => void }) {
  const { t } = useT();
  const [pin, setPin] = useState('');
  const [bad, setBad] = useState(false);
  const [locked, setLocked] = useState(() => readLock().until > Date.now());
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const l = readLock();
    if (l.until > Date.now()) return setLocked(true);
    if (await pinMatches(pin)) {
      writeLock({ n: 0, until: 0 });
      onOk();
      return;
    }
    const n = l.n + 1;
    writeLock(n >= MAX_TRIES ? { n: 0, until: Date.now() + LOCK_MS } : { n, until: 0 });
    setLocked(n >= MAX_TRIES);
    setBad(true);
    setPin('');
  };
  return (
    <div className="adm-login">
      <form className="glass adm-login-card" onSubmit={submit}>
        <Logo size={56} />
        <h1>{t('adm.title')}</h1>
        <label>
          <span><KeyRound size={14} /> {t('adm.pin')}</span>
          <input type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={(e) => { setPin(e.target.value); setBad(false); }} autoFocus />
        </label>
        {locked ? <p className="error">{t('adm.locked')}</p> : bad && <p className="error">{t('adm.badPin')}</p>}
        {__ADMIN_PIN_DEFAULT__ && <p className="error small">{t('adm.defaultPin')}</p>}
        <button className="btn primary wide" type="submit" disabled={locked}>{t('adm.enter')}</button>
        <p className="muted small">{t('adm.pinNote')}</p>
        <button type="button" className="btn ghost small" onClick={onExit}><ArrowLeft size={14} /> {t('adm.back')}</button>
      </form>
    </div>
  );
}
