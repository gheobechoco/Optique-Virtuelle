import { useRef, useState, type ChangeEvent } from 'react';
import { AlertTriangle, Download, FlaskConical, Layers, Package, Plus, RotateCcw, Shirt, Trash2, Upload, Wallet } from 'lucide-react';
import { useT } from '../i18n';
import { useStoreCatalog } from '../state/catalog';
import { effectivePrice, productImage, type Product } from '../data/wardrobe';
import { price } from '../lib/format';
import PosterButton from '../components/ui/PosterButton';
import { sourcedLink } from '../lib/affiche';
import { BOUTIQUE } from '../data/boutique';
import {
  collectGarbage, exportBackup, importBackup, loadDemo, LOW_STOCK, newId, putFile, resetAll, updateMeta,
} from './storageService';

/* ------------------------------------------------------------------ tableau de bord */
export function DashboardHome() {
  const { t } = useT();
  const { allProducts, tries, productByKey } = useStoreCatalog();
  const active = allProducts.filter((p) => p.status !== 'brouillon');
  const low = active.filter((p) => p.stock !== undefined && p.stock < LOW_STOCK);
  const drafts = allProducts.filter((p) => p.status === 'brouillon').length;
  const value = active.reduce((n, p) => n + (p.stock ?? 0) * effectivePrice(p), 0);
  const top = Object.entries(tries)
    .map(([k, n]) => ({ p: productByKey(k), n }))
    .filter((x): x is { p: Product; n: number } => !!x.p)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  const max = top[0]?.n ?? 1;

  const kpis = [
    { icon: Package, label: t('adm.kpi.active'), value: active.length },
    { icon: AlertTriangle, label: t('adm.kpi.low'), value: low.length, warn: low.length > 0 },
    { icon: Layers, label: t('adm.kpi.drafts'), value: drafts },
    { icon: Wallet, label: t('adm.kpi.value'), value: price(value) },
  ];

  return (
    <div className="adm-dash">
      <div className="kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className={`kpi glass${k.warn ? ' warn' : ''}`}>
            <k.icon size={20} />
            <strong>{k.value}</strong>
            <span>{k.label}</span>
          </div>
        ))}
      </div>
      <section className="panel glass adm-poster">
        <div>
          <h3>{t('poster.title')}</h3>
          <p className="muted small">{t('poster.hint')}</p>
        </div>
        <PosterButton title={t('poster.shopTitle')} subtitle={t('poster.shopSub')} steps={t('poster.shopSteps').split('|')}
          link={sourcedLink('shop', 'affiche')} shop={BOUTIQUE.nom} contact={[BOUTIQUE.adresse, BOUTIQUE.telephone].filter(Boolean).join(' · ')} file="affiche-boutique.png" />
      </section>
      <div className="dash-cols">
        <section className="panel glass">
          <h3>{t('adm.top')}</h3>
          {top.length === 0 ? <p className="muted small">{t('adm.noTries')}</p> : (
            <ol className="top-list">
              {top.map(({ p, n }) => (
                <li key={p.key}>
                  <img loading="lazy" decoding="async" src={productImage(p)} alt="" />
                  <div>
                    <span>{p.name}</span>
                    <div className="bar"><i style={{ width: `${(n / max) * 100}%` }} /></div>
                  </div>
                  <small>{t('adm.tries', { n })}</small>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="panel glass">
          <h3>{t('adm.lowList')}</h3>
          {low.length === 0 ? <p className="muted small">{t('adm.allGood')}</p> : (
            <ul className="low-list">
              {low.map((p) => (
                <li key={p.key}>
                  <img loading="lazy" decoding="async" src={productImage(p)} alt="" />
                  <span>{p.name}</span>
                  <strong className="low">{p.stock}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ looks */
export function LooksBuilder({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const { products, looks } = useStoreCatalog();
  const [gender, setGender] = useState<'female' | 'male'>('female');
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const choices = products.filter((p) => p.shape === gender);
  const total = picked.reduce((n, k) => n + effectivePrice(products.find((p) => p.key === k) ?? { price: 0 }), 0);

  const create = () => {
    if (!name.trim() || picked.length < 2) return;
    updateMeta((m) => ({ ...m, looks: [{ id: newId(), name: name.trim(), items: picked, createdAt: Date.now() }, ...m.looks] }));
    setName('');
    setPicked([]);
    notify(t('adm.synced'));
  };

  return (
    <div className="adm-looks">
      <section className="panel glass">
        <div className="look-builder-head">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('adm.lookName')} />
          <div className="chips">
            {(['female', 'male'] as const).map((g) => (
              <button key={g} className={gender === g ? 'chip active' : 'chip'} onClick={() => { setGender(g); setPicked([]); }}>{t(`gender.${g}`)}</button>
            ))}
          </div>
          <button className="btn primary" disabled={!name.trim() || picked.length < 2} onClick={create}>
            <Plus size={16} /> {t('adm.lookCreate')} · {price(total)}
          </button>
        </div>
        <p className="muted small">{t('adm.lookPick')}</p>
        <div className="pick-grid">
          {choices.map((p) => {
            const on = picked.includes(p.key);
            return (
              <button key={p.key} className={on ? 'pick on' : 'pick'} aria-pressed={on} onClick={() => setPicked((x) => (on ? x.filter((k) => k !== p.key) : [...x, p.key]))}>
                <img src={productImage(p)} alt="" loading="lazy" />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section className="look-cards">
        {looks.length === 0 && <p className="muted">{t('adm.lookEmpty')}</p>}
        {looks.map((l) => (
          <article key={l.id} className="look-card glass">
            <div className="look-collage">{l.products.slice(0, 4).map((p) => <img loading="lazy" decoding="async" key={p.key} src={productImage(p)} alt="" />)}</div>
            <div className="look-card-info">
              <strong>{l.name}</strong>
              <small className="muted">{t('common.pieces', { n: l.products.length })} · {price(l.products.reduce((n, p) => n + effectivePrice(p), 0))}</small>
            </div>
            <button className="icon-btn mini danger" aria-label={t('adm.delete')} onClick={() => { updateMeta((m) => ({ ...m, looks: m.looks.filter((x) => x.id !== l.id) })); notify(t('adm.synced')); }}>
              <Trash2 size={14} />
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ mannequins */
export function MannequinsPanel({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const { meta, urls } = useStoreCatalog();
  const [name, setName] = useState('');
  const [morphology, setMorphology] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const add = async () => {
    if (!name.trim() || !file) return;
    const id = await putFile(file);
    const isGlb = /\.(glb|gltf)$/i.test(file.name);
    updateMeta((m) => ({ ...m, mannequins: [{ id: newId(), name: name.trim(), morphology, ...(isGlb ? { glbId: id } : { imageId: id }) }, ...m.mannequins] }));
    setName('');
    setMorphology('');
    setFile(null);
    notify(t('adm.synced'));
  };

  return (
    <div className="adm-mannequins">
      <section className="panel glass mannequin-form">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('adm.mannequinName')} />
        <input value={morphology} onChange={(e) => setMorphology(e.target.value)} placeholder={`${t('adm.morphology')} · Femme, 1,72 m, taille M`} />
        <label className="adm-upload">
          <Upload size={16} /> <span>{file?.name ?? t('adm.mannequinFile')}</span>
          <input type="file" accept="image/*,.glb,.gltf" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <button className="btn primary" disabled={!name.trim() || !file} onClick={add}><Plus size={16} /> {t('adm.mannequinAdd')}</button>
      </section>
      <div className="mannequin-grid">
        {meta.mannequins.length === 0 && <p className="muted">{t('adm.mannequinEmpty')}</p>}
        {meta.mannequins.map((m) => (
          <article key={m.id} className="mannequin-card glass">
            {m.imageId && urls[m.imageId] ? <img loading="lazy" decoding="async" src={urls[m.imageId]} alt={m.name} /> : <div className="glb-badge"><Shirt size={28} /> .glb</div>}
            <strong>{m.name}</strong>
            <small className="muted">{m.morphology}</small>
            <button className="icon-btn mini danger" aria-label={t('adm.delete')} onClick={async () => { updateMeta((x) => ({ ...x, mannequins: x.mannequins.filter((y) => y.id !== m.id) })); await collectGarbage(); notify(t('adm.synced')); }}>
              <Trash2 size={14} />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ sauvegarde */
export function BackupPanel({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      notify(msg);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel glass backup">
      <p className="muted">{t('adm.backupNote')}</p>
      <div className="backup-actions">
        <button className="btn primary" disabled={busy} onClick={() => run(async () => {
          const blob = await exportBackup();
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `boutique-optique-virtuelle-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        }, t('adm.exported'))}>
          <Download size={16} /> {t('adm.export')}
        </button>
        <button className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> {t('adm.import')}
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) run(() => importBackup(f), t('adm.imported'));
          e.target.value = '';
        }} />
        <button className="btn" disabled={busy} onClick={() => run(() => loadDemo(import.meta.env.BASE_URL), t('adm.demoLoaded'))}>
          <FlaskConical size={16} /> {t('adm.demo')}
        </button>
        <button className="btn ghost danger-text" disabled={busy} onClick={() => confirm(t('adm.confirmReset')) && run(resetAll, t('adm.synced'))}>
          <RotateCcw size={16} /> {t('adm.reset')}
        </button>
      </div>
    </section>
  );
}
