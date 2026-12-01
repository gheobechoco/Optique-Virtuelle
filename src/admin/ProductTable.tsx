import { useMemo, useState } from 'react';
import { Copy, Pencil, Search, Trash2 } from 'lucide-react';
import { useT } from '../i18n';
import { useStoreCatalog } from '../state/catalog';
import { productImage, type Product } from '../data/wardrobe';
import {
  collectGarbage, getMeta, LOW_STOCK, newId, putFile, updateMeta, type AdminProduct, type StockStatus,
} from './storageService';

type Filter = 'all' | StockStatus;

/** Tableau de gestion : édition rapide du prix, de la promo, du stock et du statut. */
export default function ProductTable({ onEdit, notify }: { onEdit: (p: AdminProduct) => void; notify: (m: string) => void }) {
  const { t } = useT();
  const { allProducts } = useStoreCatalog();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return allProducts.filter((p) =>
      (filter === 'all' || (p.status ?? 'en_stock') === filter) && (!s || p.name.toLowerCase().includes(s)));
  }, [allProducts, q, filter]);

  /** Applique un changement à un article admin, ou une retouche à une pièce de la collection 3D. */
  const patch = (p: Product, change: Partial<Pick<AdminProduct, 'price' | 'promoPrice' | 'stock' | 'status'>>) => {
    if (change.status === 'rupture') change.stock = 0;
    updateMeta((m) => p.origin === 'admin'
      ? { ...m, products: m.products.map((a) => (a.id === p.id ? { ...a, ...change, updatedAt: Date.now() } : a)) }
      : { ...m, overrides: { ...m.overrides, [p.key]: { ...m.overrides[p.key], ...change, promoPrice: 'promoPrice' in change ? change.promoPrice ?? null : m.overrides[p.key]?.promoPrice } } });
    notify(t('adm.synced'));
  };

  const duplicate = async (p: Product) => {
    const now = Date.now();
    let base: AdminProduct;
    if (p.origin === 'admin') {
      base = { ...getMeta().products.find((a) => a.id === p.id)! };
    } else {
      // Pièce de la collection 3D : on reprend sa photo produit comme photo de l'article
      const blob = await (await fetch(productImage(p))).blob();
      base = {
        id: '', name: p.name, price: p.price, promoPrice: p.promoPrice, description: p.description, composition: p.composition ?? '',
        category: ({ top: 'haut', bottom: 'bas', dress: 'robe', outfit: 'robe', shoes: 'chaussures', accessory: 'accessoire' } as const)[p.category],
        gender: p.shape, sizes: ['S', 'M', 'L'], stock: p.stock ?? 5, status: 'brouillon', imageId: await putFile(blob), createdAt: now, updatedAt: now,
      };
    }
    updateMeta((m) => ({ ...m, products: [{ ...base, id: newId(), name: `${base.name} ${t('adm.copy')}`, status: 'brouillon', createdAt: now, updatedAt: now }, ...m.products] }));
    notify(t('adm.synced'));
  };

  const remove = async (p: Product) => {
    if (!confirm(t('adm.confirmDelete', { name: p.name }))) return;
    updateMeta((m) => ({
      ...m,
      products: m.products.filter((a) => a.id !== p.id),
      looks: m.looks.map((l) => ({ ...l, items: l.items.filter((k) => k !== p.key) })).filter((l) => l.items.length > 0),
    }));
    await collectGarbage(); // supprime la photo et le modèle 3D devenus orphelins
    notify(t('adm.synced'));
  };

  const numberCell = (p: Product, field: 'price' | 'promoPrice' | 'stock', value: number | undefined) => (
    <input
      key={`${p.key}-${field}-${value}`}
      className="cell-input"
      type="number"
      inputMode="numeric"
      min={0}
      step={field === 'stock' ? 1 : 500}
      defaultValue={value ?? ''}
      placeholder="—"
      aria-label={`${t(field === 'price' ? 'adm.col.price' : field === 'promoPrice' ? 'adm.col.promo' : 'adm.col.stock')} · ${p.name}`}
      onBlur={(e) => {
        const v = e.target.value === '' ? undefined : Math.max(0, Math.round(Number(e.target.value)));
        if (v !== value) patch(p, { [field]: field === 'promoPrice' && v === 0 ? undefined : v });
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );

  return (
    <div className="adm-table-wrap">
      <div className="adm-toolbar">
        <label className="adm-search glass">
          <Search size={16} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('adm.search')} />
        </label>
        <div className="chips">
          {(['all', 'en_stock', 'rupture', 'brouillon'] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? 'chip active' : 'chip'} onClick={() => setFilter(f)}>
              {f === 'all' ? t('adm.filter.all') : t(`st.${f}`)}
            </button>
          ))}
        </div>
      </div>

      <table className="adm-table">
        <thead>
          <tr>
            <th>{t('adm.col.article')}</th>
            <th>{t('adm.col.price')}</th>
            <th>{t('adm.col.promo')}</th>
            <th>{t('adm.col.stock')}</th>
            <th>{t('adm.col.status')}</th>
            <th aria-label={t('adm.col.actions')} />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const low = p.stock !== undefined && p.stock < LOW_STOCK && p.status !== 'brouillon';
            return (
              <tr key={p.key} className={p.status === 'brouillon' ? 'is-draft' : ''}>
                <td className="cell-article">
                  <img src={productImage(p)} alt="" loading="lazy" />
                  <div>
                    <strong>{p.name}</strong>
                    <small className="muted">{t(p.origin === 'admin' ? 'adm.source.admin' : 'adm.source.collection')} · {t(`gender.${p.shape}`)}</small>
                  </div>
                </td>
                <td data-label={t('adm.col.price')}>{numberCell(p, 'price', p.price)}</td>
                <td data-label={t('adm.col.promo')}>{numberCell(p, 'promoPrice', p.promoPrice)}</td>
                <td data-label={t('adm.col.stock')} className={low ? 'low' : ''}>{numberCell(p, 'stock', p.stock)}</td>
                <td data-label={t('adm.col.status')}>
                  <select className={`status-select st-${p.status ?? 'en_stock'}`} value={p.status ?? 'en_stock'} onChange={(e) => patch(p, { status: e.target.value as StockStatus })}>
                    {(['en_stock', 'rupture', 'brouillon'] as StockStatus[]).map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}
                  </select>
                </td>
                <td className="cell-actions">
                  {p.origin === 'admin' && (
                    <button className="icon-btn mini" onClick={() => onEdit(getMeta().products.find((a) => a.id === p.id)!)} aria-label={t('adm.edit')} title={t('adm.edit')}><Pencil size={14} /></button>
                  )}
                  <button className="icon-btn mini" onClick={() => duplicate(p)} aria-label={t('adm.duplicate')} title={t('adm.duplicate')}><Copy size={14} /></button>
                  {p.origin === 'admin' && (
                    <button className="icon-btn mini danger" onClick={() => remove(p)} aria-label={t('adm.delete')} title={t('adm.delete')}><Trash2 size={14} /></button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
