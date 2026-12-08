import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CalendarDays, Camera, Check, ChevronLeft, ChevronRight, CloudSun, Layers, Lightbulb, Plus, RefreshCw, Shirt, ShoppingBag, Sparkles, ThumbsDown, Trash2, X,
} from 'lucide-react';
import Hint from '../ui/Hint';
import Segmented from '../ui/Segmented';
import { useT, type TKey } from '../../i18n';
import {
  ARM_CATS, FORGOTTEN_DAYS, addItem, cutout, dislike, ideas, needFor, photoUrl, removeItem, removeLook, saveLook, stats, today, updateItem, useArmoire, wearToday,
  type ArmCat, type ArmItem, type Cutout, type Idea,
} from '../../lib/armoire';
import { OCCASIONS, type Occasion } from '../../lib/style';
import { cachedForecast } from '../../lib/weather';
import { price } from '../../lib/format';
import { productImage, type Category, type Product } from '../../data/wardrobe';
import { useStoreCatalog } from '../../state/catalog';
import { useShop } from '../../state/shop';
import { toast } from '../../lib/fx';
import { tryOnMe, TRYABLE } from '../../lib/moi';

type Tab = 'pieces' | 'idees' | 'composer' | 'planning';

/**
 * « Mon armoire » : la cliente photographie ses propres vêtements ; l'application les détoure,
 * les range, propose des tenues avec (et complète avec la boutique), aide à planifier ses tenues
 * et montre ce qu'elle porte vraiment.
 */
export default function Armoire() {
  const { t } = useT();
  const [tab, setTab] = useState<Tab>(() => (['idees', 'composer', 'planning'] as Tab[]).find((x) => location.hash.endsWith(`/${x}`)) ?? 'pieces');
  const { items } = useArmoire();
  return (
    <section className="armoire">
      <div className="hero">
        <p className="eyebrow"><a href="#espace"><ChevronLeft size={14} /> {t('esp.title')}</a></p>
        <h1>{t('arm.title')} <Hint>{t('arm.hint')}</Hint></h1>
        <p className="muted">{t('arm.lead', { n: items.length })}</p>
      </div>
      <Segmented<Tab> value={tab} onChange={setTab} label={t('arm.title')} options={[
        { id: 'pieces', label: t('arm.tab.pieces'), icon: <Shirt size={14} /> },
        { id: 'idees', label: t('arm.tab.idees'), icon: <Lightbulb size={14} /> },
        { id: 'composer', label: t('arm.tab.composer'), icon: <Layers size={14} /> },
        { id: 'planning', label: t('arm.tab.planning'), icon: <CalendarDays size={14} /> },
      ]} />
      {tab === 'pieces' && <Pieces />}
      {tab === 'idees' && <Idees />}
      {tab === 'composer' && <Composer />}
      {tab === 'planning' && <Planning />}
    </section>
  );
}

/* ———————————————————— Photo d'une pièce ———————————————————— */

export function Photo({ id, alt = '' }: { id: string; alt?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let on = true;
    photoUrl(id).then((u) => on && setSrc(u));
    return () => { on = false; };
  }, [id]);
  return src ? <img src={src} alt={alt} loading="lazy" /> : <span className="arm-ph" aria-hidden />;
}

/* ———————————————————— Pièces ———————————————————— */

function Pieces() {
  const { t } = useT();
  const { items } = useArmoire();
  const [filter, setFilter] = useState<ArmCat | 'all'>('all');
  const [adding, setAdding] = useState<File | null>(null);
  const [open, setOpen] = useState<ArmItem | null>(null);
  const shown = items.filter((i) => filter === 'all' || i.cat === filter);
  const present = ARM_CATS.filter((c) => items.some((i) => i.cat === c));
  return (
    <>
      <div className="arm-add">
        <label className="btn primary">
          <Camera size={16} /> {t('arm.add')}
          <input type="file" accept="image/*" hidden onChange={(e) => { setAdding(e.target.files?.[0] ?? null); e.target.value = ''; }} />
        </label>
        <small className="muted">{t('arm.addTip')}</small>
      </div>
      {items.length > 0 && (
        <div className="chips arm-filter">
          <button className={filter === 'all' ? 'chip active' : 'chip'} onClick={() => setFilter('all')}>{t('arm.all')} <small>{items.length}</small></button>
          {present.map((c) => (
            <button key={c} className={filter === c ? 'chip active' : 'chip'} onClick={() => setFilter(c)}>
              {t(`arm.cat.${c}` as TKey)} <small>{items.filter((i) => i.cat === c).length}</small>
            </button>
          ))}
        </div>
      )}
      {items.length === 0 ? (
        <article className="panel glass arm-empty">
          <Shirt size={30} />
          <p>{t('arm.empty')}</p>
        </article>
      ) : (
        <ul className="arm-grid">
          {shown.map((i) => (
            <li key={i.id}>
              <button onClick={() => setOpen(i)} title={i.name}>
                <Photo id={i.id} alt={i.name} />
                <span className="arm-dot" style={{ background: i.colorName === 'multicolore' ? 'conic-gradient(#e33,#fc3,#3a3,#39f,#c3c,#e33)' : i.color }} />
              </button>
              <small>{i.name}</small>
              {i.worn.length > 0 && <small className="muted">{t('arm.wornN', { n: i.worn.length })}</small>}
            </li>
          ))}
        </ul>
      )}
      {adding && <AddSheet key={`${adding.name}-${adding.lastModified}-${adding.size}`} file={adding} onClose={() => setAdding(null)} />}
      {open && <ItemSheet item={items.find((i) => i.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="arm-sheet-bg" onClick={onClose}>
      <div className="arm-sheet panel glass" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header><h3>{title}</h3><button className="icon-btn mini" onClick={onClose} aria-label={t('common.close')} data-close><X size={15} /></button></header>
        {children}
      </div>
    </div>
  );
}

function CatChips({ value, onChange }: { value: ArmCat; onChange: (c: ArmCat) => void }) {
  const { t } = useT();
  return (
    <div className="chips">
      {ARM_CATS.map((c) => (
        <button key={c} type="button" className={value === c ? 'chip active' : 'chip'} onClick={() => onChange(c)}>{t(`arm.cat.${c}` as TKey)}</button>
      ))}
    </div>
  );
}

function OccChips({ value, onChange }: { value: Occasion[]; onChange: (o: Occasion[]) => void }) {
  const { t } = useT();
  return (
    <div className="chips">
      {OCCASIONS.map((o) => (
        <button key={o} type="button" className={value.includes(o) ? 'chip active' : 'chip'}
          onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{t(`occ.${o}` as TKey)}</button>
      ))}
    </div>
  );
}

function AddSheet({ file, onClose }: { file: File; onClose: () => void }) {
  const { t } = useT();
  const [keepBg, setKeepBg] = useState(false);
  const [cut, setCut] = useState<Cutout | null>(null);
  const [cat, setCat] = useState<ArmCat | null>(null);
  const [name, setName] = useState('');
  const [occ, setOcc] = useState<Occasion[]>([]);
  const [prix, setPrix] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    cutout(file, keepBg).then((c) => {
      if (!on) return;
      setCut((old) => { if (old) URL.revokeObjectURL(old.url); return c; });
      setCat((x) => x ?? c.guess);
    }).catch(() => toast(t('arm.readError')));
    return () => { on = false; };
  }, [file, keepBg, t]);
  const c = cat ?? 'haut';
  const autoName = cut ? `${t(`arm.cat.${c}` as TKey)} ${t(`arm.col.${cut.colorName}` as TKey).toLowerCase()}` : '';
  const save = async () => {
    if (!cut) return;
    setBusy(true);
    await addItem({ cat: c, name: name.trim() || autoName, color: cut.color, colorName: cut.colorName, occasions: occ, price: Number(prix) || undefined }, cut.blob);
    toast(t('arm.added'));
    onClose();
  };
  return (
    <Sheet title={t('arm.newPiece')} onClose={onClose}>
      <div className="arm-preview">
        {cut ? <img loading="lazy" decoding="async" src={cut.url} alt="" /> : <span className="arm-ph" />}
        {cut && !cut.removed && !keepBg && <small className="muted">{t('arm.bgKept')}</small>}
      </div>
      <label className="check"><input type="checkbox" checked={keepBg} onChange={(e) => setKeepBg(e.target.checked)} /> {t('arm.keepBg')}</label>
      <p className="sil-label">{t('arm.category')}</p>
      <CatChips value={c} onChange={setCat} />
      {cut && <p className="small muted">{t('arm.colorFound')} <span className="arm-dot inline" style={{ background: cut.color }} /> {t(`arm.col.${cut.colorName}` as TKey)}</p>}
      <label><span>{t('arm.name')}</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder={autoName} maxLength={40} /></label>
      <p className="sil-label">{t('arm.occasions')}</p>
      <OccChips value={occ} onChange={setOcc} />
      <label><span>{t('arm.price')} <small className="muted">({t('order.optional')})</small></span>
        <input type="number" inputMode="numeric" min={0} step={500} value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="15000" />
      </label>
      <button className="btn primary" disabled={!cut || busy} onClick={save}><Check size={15} /> {t('arm.save')}</button>
    </Sheet>
  );
}

function ItemSheet({ item, onClose }: { item: ArmItem; onClose: () => void }) {
  const { t } = useT();
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="arm-preview"><Photo id={item.id} alt={item.name} /></div>
      <label><span>{t('arm.name')}</span><input value={item.name} maxLength={40} onChange={(e) => updateItem(item.id, { name: e.target.value })} /></label>
      <p className="sil-label">{t('arm.category')}</p>
      <CatChips value={item.cat} onChange={(cat) => updateItem(item.id, { cat })} />
      <p className="sil-label">{t('arm.occasions')}</p>
      <OccChips value={item.occasions} onChange={(occasions) => updateItem(item.id, { occasions })} />
      <label><span>{t('arm.price')}</span>
        <input type="number" inputMode="numeric" min={0} step={500} value={item.price ?? ''} onChange={(e) => updateItem(item.id, { price: Number(e.target.value) || undefined })} />
      </label>
      <p className="small muted">
        {item.worn.length ? t('arm.wornLast', { n: item.worn.length, date: new Date(item.worn[item.worn.length - 1]).toLocaleDateString() }) : t('arm.neverWorn')}
        {item.price && item.worn.length ? ` · ${t('arm.cpw', { p: price(item.price / item.worn.length) })}` : ''}
      </p>
      <div className="mb-actions">
        {TRYABLE.includes(item.cat) && (
          <button className="btn primary small" onClick={() => tryOnMe(item)}><Sparkles size={14} /> {t('arm.tryOnMe')}</button>
        )}
        {item.cat === 'tissu' && (
          <a className="btn primary small" href="#cabine" onClick={() => sessionStorage.setItem('ov-tissu', item.id)}><Sparkles size={14} /> {t('arm.onAvatar')}</a>
        )}
        <button className="btn small ghost" onClick={() => { wearToday([item.id]); toast(t('arm.wornToday')); }}><Check size={14} /> {t('arm.wearToday')}</button>
        <button className="btn small ghost danger" onClick={() => { if (confirm(t('arm.confirmDelete'))) { removeItem(item.id); onClose(); } }}>
          <Trash2 size={14} /> {t('arm.delete')}
        </button>
      </div>
    </Sheet>
  );
}

/* ———————————————————— Idées de tenues (façon « styliste ») ———————————————————— */

function Collage({ items, extra }: { items: ArmItem[]; extra?: Product[] }) {
  return (
    <div className={`arm-collage n${Math.min(5, items.length + (extra?.length ?? 0))}`}>
      {items.map((i) => <figure key={i.id}><Photo id={i.id} alt={i.name} /></figure>)}
      {extra?.map((p) => <figure key={p.key} className="shop"><img loading="lazy" decoding="async" src={productImage(p)} alt={p.name} /></figure>)}
    </div>
  );
}

function Idees() {
  const { t } = useT();
  const { items, disliked } = useArmoire();
  const { products } = useStoreCatalog();
  const { avatar } = useShop();
  const fc = cachedForecast();
  const tomorrow = fc?.days[1] ?? fc?.days[0];
  const [occasion, setOccasion] = useState<Occasion | ''>('');
  const [seed, setSeed] = useState(1);
  const list = useMemo(() => ideas(items, { occasion: occasion || undefined, need: needFor(tomorrow?.tmax), disliked, seed, max: 6 }), [items, occasion, tomorrow?.tmax, disliked, seed]);
  // Ce qui manque le plus souvent : proposé dans la boutique
  const missing: Category | null = !items.some((i) => i.cat === 'chaussures') ? 'shoes' : !items.some((i) => i.cat === 'bas') ? 'bottom' : !items.some((i) => i.cat === 'haut') ? 'top' : null;
  const suggestions = missing ? products.filter((p) => p.category === missing && p.shape === avatar.shape).slice(0, 2) : [];

  if (list.length === 0) {
    return <article className="panel glass arm-empty"><Lightbulb size={28} /><p>{t('arm.ideasEmpty')}</p></article>;
  }
  return (
    <>
      <article className="panel glass arm-weather">
        {tomorrow ? (
          <p><CloudSun size={16} /> <strong>{Math.round(tomorrow.tmin)}°C / {Math.round(tomorrow.tmax)}°C</strong> · {fc!.place.name} · {t(`arm.need.${needFor(tomorrow.tmax)}` as TKey)}</p>
        ) : (
          <p className="muted"><CloudSun size={16} /> {t('arm.noWeather')} <a href="#coach">{t('nav.coach')}</a></p>
        )}
        <select value={occasion} onChange={(e) => setOccasion(e.target.value as Occasion | '')} aria-label={t('fm.occasion')}>
          <option value="">{t('arm.anyOccasion')}</option>
          {OCCASIONS.map((o) => <option key={o} value={o}>{t(`occ.${o}` as TKey)}</option>)}
        </select>
      </article>
      <div className="arm-ideas">
        {list.map((idea, n) => <IdeaCard key={idea.key} idea={idea} extra={n === 0 ? suggestions : undefined} occasion={occasion || undefined} />)}
      </div>
      <button className="btn ghost" onClick={() => setSeed((s) => s + 1)}><RefreshCw size={15} /> {t('arm.moreIdeas')}</button>
    </>
  );
}

function IdeaCard({ idea, extra, occasion }: { idea: Idea; extra?: Product[]; occasion?: Occasion }) {
  const { t } = useT();
  const { addToCart } = useShop();
  const ids = idea.items.map((i) => i.id);
  return (
    <article className="panel glass arm-idea">
      <Collage items={idea.items} extra={extra} />
      {extra && extra.length > 0 && (
        <p className="small arm-shop-note"><ShoppingBag size={13} /> {t('arm.completeShop')} {extra.map((p) => (
          <button key={p.key} className="link" onClick={() => { addToCart(p.key); toast(t('arm.addedCart', { name: p.name })); }}>{p.name} ({price(p.price)})</button>
        ))}</p>
      )}
      <div className="arm-idea-actions">
        <button className="icon-btn mini" onClick={() => { dislike(ids); toast(t('arm.noted')); }} aria-label={t('arm.dislike')} title={t('arm.dislike')}><ThumbsDown size={15} /></button>
        <button className="btn small ghost" onClick={() => { wearToday(ids); toast(t('arm.wornToday')); }}>{t('arm.wearToday')}</button>
        <button className="btn small primary" onClick={() => { saveLook(ids, undefined, occasion); toast(t('arm.lookSaved')); }}>{t('arm.saveLook')}</button>
      </div>
    </article>
  );
}

/* ———————————————————— Composer (balayer chaque zone) ———————————————————— */

interface Slot { id: string; own?: ArmItem; shop?: Product }

function Row({ label, slots, onPick }: { label: string; slots: Slot[]; onPick: (s: Slot | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth, behavior: 'smooth' });
  // On démarre sur la première pièce (la case vide reste accessible en balayant vers la gauche).
  useEffect(() => {
    const el = ref.current;
    if (!el || !slots.length) return;
    el.scrollLeft = el.clientWidth;
    onPick(slots[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onScroll = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.round(el.scrollLeft / el.clientWidth);
      onPick(i === 0 ? null : slots[i - 1] ?? null);
    }, 120);
  };
  return (
    <div className="arm-row" data-label={label}>
      <button className="icon-btn mini" onClick={() => go(-1)} aria-label="‹"><ChevronLeft size={15} /></button>
      <div className="arm-strip" ref={ref} onScroll={onScroll} aria-label={label}>
        <div className="arm-cell none"><span>{label}</span><small>—</small></div>
        {slots.map((s) => (
          <div key={s.id} className={s.shop ? 'arm-cell shop' : 'arm-cell'}>
            {s.own ? <Photo id={s.own.id} alt={s.own.name} /> : <img loading="lazy" decoding="async" src={productImage(s.shop!)} alt={s.shop!.name} />}
            {s.shop && <em>{price(s.shop.price)}</em>}
          </div>
        ))}
      </div>
      <button className="icon-btn mini" onClick={() => go(1)} aria-label="›"><ChevronRight size={15} /></button>
    </div>
  );
}

function Composer() {
  const { t } = useT();
  const { items } = useArmoire();
  const { products } = useStoreCatalog();
  const { avatar, addToCart } = useShop();
  const [mode, setMode] = useState<'duo' | 'robe'>('duo');
  const [withShop, setWithShop] = useState(true);
  const [picked, setPicked] = useState<Record<string, Slot | null>>({});
  const zone = (own: ArmCat[], shop: Category[]): Slot[] => [
    ...items.filter((i) => own.includes(i.cat)).map((i) => ({ id: i.id, own: i })),
    ...(withShop ? products.filter((p) => shop.includes(p.category) && p.shape === avatar.shape).slice(0, 8).map((p) => ({ id: p.key, shop: p })) : []),
  ];
  const rows: { key: string; label: string; slots: Slot[] }[] = mode === 'duo'
    ? [
      { key: 'veste', label: t('arm.cat.veste'), slots: zone(['veste'], []) },
      { key: 'haut', label: t('arm.cat.haut'), slots: zone(['haut'], ['top']) },
      { key: 'bas', label: t('arm.cat.bas'), slots: zone(['bas'], ['bottom']) },
      { key: 'chaussures', label: t('arm.cat.chaussures'), slots: zone(['chaussures'], ['shoes']) },
    ]
    : [
      { key: 'veste', label: t('arm.cat.veste'), slots: zone(['veste'], []) },
      { key: 'robe', label: t('arm.cat.robe'), slots: zone(['robe', 'ensemble'], ['dress', 'outfit']) },
      { key: 'chaussures', label: t('arm.cat.chaussures'), slots: zone(['chaussures'], ['shoes']) },
      { key: 'sac', label: t('arm.cat.sac'), slots: zone(['sac', 'accessoire'], ['accessory']) },
    ];
  const chosen = rows.map((r) => picked[`${mode}-${r.key}`]).filter((s): s is Slot => !!s);
  const own = chosen.flatMap((s) => (s.own ? [s.own.id] : []));
  const shop = chosen.flatMap((s) => (s.shop ? [s.shop] : []));
  return (
    <>
      <div className="arm-compose-top">
        <Segmented value={mode} onChange={setMode} size="sm" label={t('arm.tab.composer')} options={[{ id: 'duo', label: t('arm.duo') }, { id: 'robe', label: t('arm.dress') }]} />
        <label className="check"><input type="checkbox" checked={withShop} onChange={(e) => setWithShop(e.target.checked)} /> {t('arm.withShop')}</label>
      </div>
      <p className="fineprint-row">{t('ux.more')} <Hint>{t('arm.swipeTip')}</Hint></p>
      <div className="arm-doll">
        {rows.map((r) => (
          <Row key={`${mode}-${r.key}-${withShop}`} label={r.label} slots={r.slots} onPick={(s) => setPicked((p) => ({ ...p, [`${mode}-${r.key}`]: s }))} />
        ))}
      </div>
      <div className="mb-actions">
        <button className="btn primary small" disabled={own.length < 1} onClick={() => { saveLook(own); toast(t('arm.lookSaved')); }}><Check size={14} /> {t('arm.saveLook')}</button>
        {shop.length > 0 && (
          <button className="btn small" onClick={() => { shop.forEach((p) => addToCart(p.key)); toast(t('arm.addedCart', { name: shop.map((p) => p.name).join(', ') })); }}>
            <ShoppingBag size={14} /> {t('arm.addShop', { p: price(shop.reduce((n, p) => n + p.price, 0)) })}
          </button>
        )}
      </div>
    </>
  );
}

/* ———————————————————— Planning et statistiques ———————————————————— */

function Planning() {
  const { t } = useT();
  const { items, looks } = useArmoire();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [day, setDay] = useState(today());
  const byId = new Map(items.map((i) => [i.id, i]));
  const s = stats(items);
  const first = (month.getDay() + 6) % 7; // lundi en premier
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => today(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  const planned = looks.filter((l) => l.date === day);
  const free = looks.filter((l) => !l.date);
  const prefix = today(month).slice(0, 7);
  const wornMonth = new Set(items.flatMap((i) => i.worn.filter((d) => d.startsWith(prefix)))).size;
  const weekday = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  return (
    <>
      <article className="panel glass arm-cal">
        <header>
          <button className="icon-btn mini" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="‹"><ChevronLeft size={15} /></button>
          <strong>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong>
          <button className="icon-btn mini" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="›"><ChevronRight size={15} /></button>
        </header>
        <div className="arm-cal-grid">
          {weekday.map((w, i) => <small key={i} className="muted">{w}</small>)}
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const l = looks.find((x) => x.date === d);
            return (
              <button key={d} className={`${d === day ? 'sel ' : ''}${d === today() ? 'today ' : ''}${l ? 'has' : ''}`} onClick={() => setDay(d)}>
                <span>{Number(d.slice(8))}</span>
                {l && <i><Photo id={l.items[0]} /></i>}
              </button>
            );
          })}
        </div>
      </article>

      <article className="panel glass">
        <h3>{new Date(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        {planned.map((l) => (
          <div key={l.id} className="arm-planned">
            <Collage items={l.items.map((id) => byId.get(id)).filter((x): x is ArmItem => !!x)} />
            <div className="mb-actions">
              {day === today() && <button className="btn small primary" onClick={() => { wearToday(l.items); toast(t('arm.wornToday')); }}>{t('arm.wearToday')}</button>}
              <button className="btn small ghost" onClick={() => removeLook(l.id)}><X size={14} /> {t('arm.unplan')}</button>
            </div>
          </div>
        ))}
        {free.length > 0 ? (
          <>
            <p className="sil-label">{t('arm.planPick')}</p>
            <div className="arm-pick">
              {free.map((l) => (
                <button key={l.id} onClick={() => { saveLook(l.items, day, l.occasion); toast(t('arm.planned')); }} title={t('arm.plan')}>
                  <Collage items={l.items.map((id) => byId.get(id)).filter((x): x is ArmItem => !!x)} />
                  <Plus size={14} />
                </button>
              ))}
            </div>
          </>
        ) : !planned.length && <p className="muted small">{t('arm.planEmpty')}</p>}
      </article>

      <div className="arm-stats">
        <article className="panel glass"><small className="muted">{t('arm.st.month')}</small><strong>{wornMonth}</strong></article>
        <article className="panel glass">
          <small className="muted">{t('arm.st.top')}</small>
          {s.top[0] ? <div className="arm-mini"><Photo id={s.top[0].id} /><small>{t('arm.wornN', { n: s.top[0].worn.length })}</small></div> : <strong>—</strong>}
        </article>
        <article className="panel glass"><small className="muted">{t('arm.st.value')}</small><strong>{s.value ? price(s.value) : '—'}</strong></article>
        <article className="panel glass">
          <small className="muted">{t('arm.st.never')}</small><strong>{s.never.length}</strong>
          {s.never.length > 0 && <button className="link small" onClick={() => toast(t('arm.neverTip'))}>{t('arm.why')}</button>}
        </article>
      </div>
      {s.forgotten.length > 0 && (
        <article className="panel glass arm-forgot">
          <h3>{t('arm.forgot.title')}</h3>
          <p className="small muted">{t('arm.forgot.lead', { n: FORGOTTEN_DAYS })}</p>
          <ul>
            {s.forgotten.slice(0, 4).map(({ item, last }) => (
              <li key={item.id}>
                <Photo id={item.id} />
                <span><strong>{item.name}</strong><small className="muted">{t('arm.forgot.last', { date: new Date(last).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) })}</small></span>
                <button className="btn small ghost" onClick={() => { wearToday([item.id]); toast(t('arm.wornToday')); }}><Check size={14} /> {t('arm.wearToday')}</button>
              </li>
            ))}
          </ul>
        </article>
      )}
      {s.cpw.length > 0 && (
        <p className="small muted">{t('arm.cpwBest', { name: s.cpw[0].item.name, p: price(s.cpw[0].cost) })}</p>
      )}
    </>
  );
}
