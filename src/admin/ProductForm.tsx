import type { Coupe } from '../lib/sizing';
import { lazy, Suspense, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Box, ImagePlus, Save, X } from 'lucide-react';
import { useT } from '../i18n';
import { FABRICS, OCCASIONS, type Fabric, type Occasion } from '../lib/style';
import { price } from '../lib/format';
import { dressing, GARMENTS, type Category } from '../data/wardrobe';
import {
  KID_SIZES, newId, putFile, SIZE_CODES, updateMeta, type AdminCategory, type AdminProduct, type SizeCode, type StockStatus,
} from './storageService';

const GlbPreview = lazy(() => import('./GlbPreview'));
const CATEGORIES: AdminCategory[] = ['haut', 'bas', 'robe', 'chaussures', 'accessoire'];
const STATUSES: StockStatus[] = ['en_stock', 'rupture', 'brouillon'];
/** Patrons 3D compatibles avec chaque catégorie de l'admin. */
const PATTERNS: Record<AdminCategory, Category[]> = { haut: ['top'], bas: ['bottom'], robe: ['dress', 'outfit'], chaussures: [], accessoire: [] };
const ESSENTIALS = /brassiere-cotelee|shorty-cotele|tee-chine-homme|short-jersey-homme/;

/** Réduit une photo trop lourde (côté max 1600 px, WebP) avant stockage dans IndexedDB. */
async function compressImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 1.5e6) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/webp', 0.88));
}

type Draft = Omit<AdminProduct, 'id' | 'createdAt' | 'updatedAt'>;

const empty: Draft = {
  name: '', price: 0, description: '', composition: '', category: 'haut', gender: 'female',
  sizes: ['S', 'M', 'L'], stock: 1, status: 'en_stock',
};

export default function ProductForm({ initial, imageUrl, glbUrl, fabricUrl, onDone }: {
  initial?: AdminProduct;
  imageUrl?: string;
  glbUrl?: string;
  fabricUrl?: string;
  onDone: (msg?: string) => void;
}) {
  const { t } = useT();
  const [d, setD] = useState<Draft>(initial ?? empty);
  const [image, setImage] = useState<Blob | null>(null);
  const [glb, setGlb] = useState<Blob | null>(null);
  const [fabric, setFabric] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const localImage = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  const localGlb = useMemo(() => (glb ? URL.createObjectURL(glb) : null), [glb]);
  useEffect(() => () => { if (localImage) URL.revokeObjectURL(localImage); }, [localImage]);
  useEffect(() => () => { if (localGlb) URL.revokeObjectURL(localGlb); }, [localGlb]);
  const shownImage = localImage ?? imageUrl;
  const shownGlb = localGlb ?? glbUrl;
  const localFabric = useMemo(() => (fabric ? URL.createObjectURL(fabric) : null), [fabric]);
  useEffect(() => () => { if (localFabric) URL.revokeObjectURL(localFabric); }, [localFabric]);
  // Essayage 3D : patrons de la collection compatibles (rayon + catégorie), hors tenue de base
  const patterns = GARMENTS.filter((p) => p.shape === d.gender && PATTERNS[d.category].includes(p.category) && p.arModel && !ESSENTIALS.test(p.id));
  const base = patterns.find((p) => p.key === d.baseKey);
  const shownFabric = localFabric ?? fabricUrl ?? shownImage;
  const fabricPreview = useMemo(() => (shownFabric ? { url: shownFabric, repeat: d.fabricScale ?? 3 } : undefined), [shownFabric, d.fabricScale]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.round(Number(v) || 0)));
  const sizeList: SizeCode[] = d.enfant ? KID_SIZES : SIZE_CODES;
  const toggleSize = (s: SizeCode) =>
    set('sizes', d.sizes.includes(s) ? d.sizes.filter((x) => x !== s) : sizeList.filter((x) => x === s || d.sizes.includes(x)));
  // Article enfant : tailles par âge, pas de patron 3D (les mannequins sont adultes)
  const setKids = (on: boolean) => setD((x) => ({ ...x, enfant: on || undefined, sizes: on ? ['4A', '6A', '8A'] : ['S', 'M', 'L'], baseKey: on ? undefined : x.baseKey }));

  const onImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setImage(await compressImage(f));
  };
  const onFabric = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFabric(await compressImage(f));
  };
  const onGlb = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setGlb(f);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!d.name.trim() || d.price <= 0 || (!shownImage && !image)) {
      setError(t('adm.required'));
      return;
    }
    setSaving(true);
    const imageId = image ? await putFile(image) : initial?.imageId;
    const glbId = glb ? await putFile(glb) : initial?.glbId;
    const fabricId = fabric ? await putFile(fabric) : initial?.fabricId;
    const baseKey = base ? base.key : undefined; // patron incompatible après changement de rayon : retiré
    const now = Date.now();
    const promo = d.promoPrice && d.promoPrice > 0 && d.promoPrice < d.price ? d.promoPrice : undefined;
    const stock = d.status === 'rupture' ? 0 : d.stock;
    updateMeta((m) => {
      const product: AdminProduct = { ...d, promoPrice: promo, stock, imageId, glbId, fabricId, baseKey, id: initial?.id ?? newId(), createdAt: initial?.createdAt ?? now, updatedAt: now };
      return {
        ...m,
        products: initial ? m.products.map((p) => (p.id === initial.id ? product : p)) : [product, ...m.products],
      };
    });
    setSaving(false);
    onDone(t('adm.synced'));
  };

  const promoOk = d.promoPrice && d.promoPrice > 0 && d.promoPrice < d.price;

  return (
    <form className="adm-form" onSubmit={submit}>
      <div className="adm-form-fields">
        <h3>{initial ? t('adm.edit') : t('adm.new')}</h3>
        <label className="adm-field full">
          <span>{t('adm.name')}</span>
          <input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="Boubou Brodé Dakar" required />
        </label>
        <label className="adm-field">
          <span>{t('adm.price')}</span>
          <input type="number" inputMode="numeric" min={0} step={500} value={d.price || ''} onChange={(e) => set('price', num(e.target.value))} required />
        </label>
        <label className="adm-field">
          <span>{t('adm.promo')}</span>
          <input type="number" inputMode="numeric" min={0} step={500} value={d.promoPrice || ''} onChange={(e) => set('promoPrice', num(e.target.value) || undefined)} />
        </label>
        <label className="adm-field">
          <span>{t('adm.category')}</span>
          <select value={d.category} onChange={(e) => set('category', e.target.value as AdminCategory)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{t(`acat.${c}`)}</option>)}
          </select>
        </label>
        <label className="adm-field">
          <span>{t('adm.gender')}</span>
          <select value={d.gender} onChange={(e) => set('gender', e.target.value as 'female' | 'male')}>
            <option value="female">{t('gender.female')}</option>
            <option value="male">{t('gender.male')}</option>
          </select>
        </label>
        <label className="adm-field full adm-kids">
          <span><input type="checkbox" checked={!!d.enfant} onChange={(e) => setKids(e.target.checked)} /> {t('kid.adm')}</span>
          <small className="muted">{t('kid.admNote')}</small>
        </label>
        <label className="adm-field full">
          <span>{t('adm.description')}</span>
          <textarea rows={2} value={d.description} onChange={(e) => set('description', e.target.value)} />
        </label>
        <label className="adm-field full">
          <span>{t('adm.composition')}</span>
          <input value={d.composition} onChange={(e) => set('composition', e.target.value)} placeholder="100 % coton wax" />
        </label>
        <label className="adm-field">
          <span>{t('coupe.label')}</span>
          <select value={d.coupe ?? 'normal'} onChange={(e) => set('coupe', e.target.value === 'normal' ? undefined : e.target.value as Coupe)}>
            {(['normal', 'petit', 'grand'] as const).map((c) => <option key={c} value={c}>{t(`coupe.${c}`)}</option>)}
          </select>
        </label>
        <label className="adm-field">
          <span>{t('adm.fabric')}</span>
          <select value={d.fabric ?? ''} onChange={(e) => set('fabric', (e.target.value || undefined) as Fabric | undefined)}>
            <option value="">{t('adm.fabricAuto')}</option>
            {FABRICS.map((f) => <option key={f} value={f}>{t(`fab.${f}`)}</option>)}
          </select>
        </label>
        <div className="adm-field full">
          <span>{t('adm.occasions')}</span>
          <div className="adm-sizes">
            {OCCASIONS.map((o) => {
              const on = d.occasions?.includes(o) ?? false;
              return (
                <button type="button" key={o} className={on ? 'chip active' : 'chip'} aria-pressed={on}
                  onClick={() => set('occasions', on ? d.occasions!.filter((x) => x !== o) : [...(d.occasions ?? []), o] as Occasion[])}>
                  {t(`occ.${o}`)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="adm-field full">
          <span>{t('adm.sizes')}</span>
          <div className="adm-sizes">
            {sizeList.map((s) => (
              <button type="button" key={s} className={d.sizes.includes(s) ? 'chip active' : 'chip'} onClick={() => toggleSize(s)} aria-pressed={d.sizes.includes(s)}>{s}</button>
            ))}
          </div>
        </div>
        <label className="adm-field">
          <span>{t('adm.stock')}</span>
          <input type="number" inputMode="numeric" min={0} value={d.stock} onChange={(e) => set('stock', num(e.target.value))} />
        </label>
        <label className="adm-field">
          <span>{t('adm.status')}</span>
          <select value={d.status} onChange={(e) => set('status', e.target.value as StockStatus)}>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}
          </select>
        </label>
        <label className="adm-upload">
          <ImagePlus size={18} />
          <span>{t('adm.photo')}</span>
          <input type="file" accept="image/*" hidden onChange={onImage} />
        </label>
        <label className="adm-upload">
          <Box size={18} />
          <span>{t('adm.glb')}</span>
          <input type="file" accept=".glb,.gltf,model/gltf-binary" hidden onChange={onGlb} />
        </label>
        {!d.enfant && <fieldset className="adm-3d full">
          <legend><Box size={16} /> {t('adm.try3d')}</legend>
          <p className="muted small">{t('adm.try3dNote')}</p>
          <label className="adm-field">
            <span>{t('adm.pattern')}</span>
            <select value={base?.key ?? ''} onChange={(e) => set('baseKey', e.target.value || undefined)} disabled={!patterns.length}>
              <option value="">{patterns.length ? t('adm.patternNone') : t('adm.patternNa')}</option>
              {patterns.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
            </select>
          </label>
          {base && (
            <>
              <label className="adm-upload">
                <ImagePlus size={18} />
                <span>{fabric ? t('adm.fabricSet') : t('adm.fabricPhoto')}</span>
                <input type="file" accept="image/*" hidden onChange={onFabric} />
              </label>
              <label className="adm-field">
                <span>{t('adm.fabricScale')} ({d.fabricScale ?? 3})</span>
                <input type="range" min={1} max={8} step={0.5} value={d.fabricScale ?? 3} onChange={(e) => set('fabricScale', +e.target.value)} />
              </label>
            </>
          )}
        </fieldset>}
        {error && <p className="error full">{error}</p>}
        <div className="adm-actions full">
          <button type="button" className="btn ghost" onClick={() => onDone()}><X size={16} /> {t('adm.cancel')}</button>
          <button type="submit" className="btn primary" disabled={saving}><Save size={16} /> {t('adm.save')}</button>
        </div>
      </div>

      {/* Aperçu en direct de la fiche, tel qu'en vitrine */}
      <aside className="adm-preview glass">
        <p className="eyebrow">{t('adm.preview')}</p>
        <article className="card">
          <div className="card-media">
            {shownImage ? <img loading="lazy" decoding="async" src={shownImage} alt="" /> : <ImagePlus size={42} className="muted" />}
            {d.status === 'rupture' && <span className="badge-status out">{t('common.outOfStock')}</span>}
            {promoOk && d.status !== 'rupture' && <span className="badge-status promo">{t('common.promo')}</span>}
          </div>
          <div className="card-body">
            <div className="card-title">
              <h3>{d.name || '—'}</h3>
              <span className="price-tag">
                {promoOk ? <><s>{price(d.price)}</s> {price(d.promoPrice!)}</> : d.price ? price(d.price) : ''}
              </span>
            </div>
            <p className="muted small">{d.description}</p>
            {d.composition && <p className="small">{d.composition}</p>}
            <div className="size-chips">{d.sizes.map((s) => <span key={s}>{s}</span>)}</div>
          </div>
        </article>
        {base && fabricPreview && (
          <>
            <p className="eyebrow">{t('adm.preview3dFabric')}</p>
            <Suspense fallback={<div className="glb-preview" />}>
              <GlbPreview url={dressing(base.model)} fabric={fabricPreview} />
            </Suspense>
          </>
        )}
        {shownGlb && (
          <>
            <p className="eyebrow">{t('adm.preview3d')}</p>
            <Suspense fallback={<div className="glb-preview" />}>
              <GlbPreview url={shownGlb} />
            </Suspense>
          </>
        )}
      </aside>
    </form>
  );
}
