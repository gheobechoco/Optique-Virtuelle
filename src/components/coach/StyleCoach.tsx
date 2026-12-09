import { useOwned } from '../../lib/garderobe';
import { useArmoire } from '../../lib/armoire';
import Hint from '../ui/Hint';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bell, BellRing, BookHeart, CalendarHeart, Check, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun,
  Droplets, LocateFixed, Plus, RefreshCw, Shirt, ShoppingBag, Shuffle, Sparkles, Sun, Trash2, Wind, X,
} from 'lucide-react';
import FetesCalendar from './FetesCalendar';
import { CouleursBanner } from './MesCouleurs';
import { useT, type TKey } from '../../i18n';
import { useShop } from '../../state/shop';
import { useStoreCatalog } from '../../state/catalog';
import { coachId, useCoach, type CoachEvent } from '../../state/coach';
import { AVATARS, effectivePrice, productImage, type Product, type Shape } from '../../data/wardrobe';
import { price } from '../../lib/format';
import { haptic } from '../../lib/haptics';
import { countTry } from '../../admin/storageService';
import {
  adviceFor, fabricOf, OCCASIONS, scoreProduct, suggestOutfits, type Occasion,
} from '../../lib/style';
import {
  CITIES, fetchForecast, isoDay, locate, nearestCity, skyOf, type DayWeather, type Forecast, type Sky,
} from '../../lib/weather';
import type { Mode } from '../../App';

const SKY_ICON: Record<Sky, typeof Sun> = {
  clear: Sun, partly: CloudSun, cloudy: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, snow: CloudSnow, storm: CloudLightning,
};

/** Journée type quand la météo est indisponible (ni réseau ni cache). */
const TYPICAL: Omit<DayWeather, 'date'> = { tmax: 28, tmin: 23, rainProb: 20, code: 2, humidity: 70, wind: 12 };

const STORIES: { id: string; Icon: typeof Sun; occasion?: Occasion }[] = [
  { id: 'heat', Icon: Sun },
  { id: 'rain', Icon: CloudRain },
  { id: 'layers', Icon: CloudSun },
  { id: 'office', Icon: Shirt, occasion: 'bureau' },
  { id: 'ceremony', Icon: Sparkles, occasion: 'ceremonie' },
  { id: 'colors', Icon: Droplets },
  { id: 'winter', Icon: CloudSnow },
];

const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);

type Status = 'loading' | 'ok' | 'offline' | 'error';

export default function StyleCoach({ onGo }: { onGo: (m: Mode) => void }) {
  const { t, lang } = useT();
  const { avatar, setAvatar, setOutfit, addToCart } = useShop();
  const owned = useOwned();
  const armoire = useArmoire().items.length;
  const { products: catalog } = useStoreCatalog();
  // Le Styliste habille l'adulte : la collection enfants n'entre pas dans ses tenues
  const products = useMemo(() => catalog.filter((p) => !p.enfant), [catalog]);
  const [coach, update] = useCoach();
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [geoMsg, setGeoMsg] = useState('');
  const today = isoDay();
  const [day, setDay] = useState(today);
  const [shape, setShape] = useState<Shape>(avatar.shape);
  const [occasion, setOccasion] = useState<Occasion>('quotidien');
  const [idea, setIdea] = useState(0);
  const [toast, setToast] = useState('');
  const [story, setStory] = useState<number | null>(null);
  const outfitRef = useRef<HTMLElement>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(parseDay(s));
  const dayLabel = (s: string) => (s === today ? t('coach.today') : daysBetween(today, s) === 1 ? t('coach.tomorrow') : fmt(s, { weekday: 'long', day: 'numeric', month: 'long' }));
  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2200);
  };

  // Météo du lieu choisi
  const load = (force = false) => {
    setStatus('loading');
    fetchForecast(coach.place, force)
      .then((f) => {
        setForecast(f);
        setStatus(Date.now() - f.fetchedAt > 2 * 3600 * 1000 ? 'offline' : 'ok');
      })
      .catch(() => setStatus('error'));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => load(), [coach.place.lat, coach.place.lon]);

  const eventsOf = (d: string) => coach.events.filter((e) => e.date === d);
  const dayWeather = (d: string): DayWeather | null => {
    const w = forecast?.days.find((x) => x.date === d);
    if (!w) return null;
    // Humidité et vent du jour : valeurs actuelles si la prévision quotidienne ne les donne pas
    return d === forecast!.days[0].date ? { ...w, humidity: w.humidity ?? forecast!.current.humidity, wind: w.wind ?? forecast!.current.wind } : w;
  };
  const weather = dayWeather(day) ?? { ...TYPICAL, date: day };
  const typical = !dayWeather(day);

  // Événement du jour choisi : son occasion devient le programme
  const dayEvent = eventsOf(day)[0];
  useEffect(() => {
    if (dayEvent) setOccasion(dayEvent.occasion);
    setIdea(0);
  }, [day, dayEvent]);

  const ctx = { weather, occasion };
  // Pièces de ma garde-robe en priorité (si elles conviennent à la météo et à l'occasion)
  const ideas = useMemo(() => suggestOutfits(products, shape, ctx, 6, true, (p) => (owned.has(p.key) && scoreProduct(p, ctx) > 0 ? 2.5 : 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, shape, occasion, weather.tmax, weather.tmin, weather.rainProb, weather.code, weather.humidity, owned]);
  const current = ideas.length ? ideas[idea % ideas.length].items : [];
  const shopExtras = useMemo(() => products
    .filter((p) => p.origin === 'admin' && p.shape === shape && p.category !== 'shoes' && p.status !== 'rupture')
    .map((p) => ({ p, s: scoreProduct(p, ctx) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 4)
    .map((x) => x.p),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [products, shape, occasion, weather.tmax, weather.rainProb]);
  const tips = adviceFor(weather, occasion);

  // Même tenue déjà portée pour la même occasion ?
  const main = (keys: string[]) => keys.filter((k) => !products.find((p) => p.key === k && p.category === 'shoes')).sort().join('|');
  const repeat = current.length
    ? coach.journal.find((j) => j.occasion === occasion && main(j.items) === main(current.map((p) => p.key)))
    : undefined;

  const see3d = (items: Product[]) => {
    if (!items.length) return;
    if (avatar.shape !== items[0].shape) setAvatar(AVATARS.find((a) => a.shape === items[0].shape)!.id);
    setOutfit(items);
    items.forEach((p) => countTry(p.key));
    haptic(20);
    onGo('cabine');
  };
  const wear = () => {
    update((d) => ({ ...d, journal: [{ id: coachId(), date: day, occasion, items: current.map((p) => p.key) }, ...d.journal].slice(0, 200) }));
    haptic();
    notify(t('coach.logged'));
  };
  const keepFor = (e: CoachEvent) => {
    update((d) => ({ ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, outfit: current.map((p) => p.key) } : x)) }));
    notify(t('coach.kept', { title: e.title }));
  };

  const useLocation = async () => {
    setGeoMsg(t('coach.locating'));
    try {
      const p = await locate();
      const near = nearestCity(p.lat, p.lon);
      const close = Math.hypot(near.lat - p.lat, near.lon - p.lon) < 0.6;
      update((d) => ({ ...d, place: { name: close ? near.name : `${p.lat.toFixed(2)}, ${p.lon.toFixed(2)}`, lat: p.lat, lon: p.lon } }));
      setGeoMsg('');
    } catch {
      setGeoMsg(t('coach.geoDenied'));
    }
  };

  const toggleReminders = async () => {
    if (coach.reminders) return update((d) => ({ ...d, reminders: false }));
    if (typeof Notification === 'undefined') return notify(t('coach.remindersDenied'));
    const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (perm !== 'granted') return notify(t('coach.remindersDenied'));
    update((d) => ({ ...d, reminders: true }));
  };

  const prepare = (e: CoachEvent) => {
    setDay(e.date);
    setOccasion(e.occasion);
    if (e.outfit?.length) {
      const items = e.outfit.map((k) => products.find((p) => p.key === k)).filter((p): p is Product => !!p);
      if (items.length) setShape(items[0].shape);
    }
    outfitRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const SkyNow = forecast ? SKY_ICON[skyOf(forecast.current.code)] : CloudSun;
  const toBuy = current.filter((p) => !owned.has(p.key));
  const total = toBuy.reduce((n, p) => n + effectivePrice(p), 0);

  // Pièce la plus portée (journal)
  const worn = new Map<string, number>();
  coach.journal.forEach((j) => j.items.forEach((k) => worn.set(k, (worn.get(k) ?? 0) + 1)));
  const top = [...worn.entries()].sort((a, b) => b[1] - a[1])[0];
  const topProduct = top && products.find((p) => p.key === top[0]);

  return (
    <section className="coach">
      {/* Météo du moment */}
      <header className="sc-hero">
        <div className="sc-hero-top">
          <p className="eyebrow">{t('coach.eyebrow')}</p>
          <div className="sc-place">
            <select aria-label={t('coach.city')} value={CITIES.some((c) => c.name === coach.place.name) ? coach.place.name : ''}
              onChange={(e) => { const c = CITIES.find((x) => x.name === e.target.value); if (c) update((d) => ({ ...d, place: c })); }}>
              {!CITIES.some((c) => c.name === coach.place.name) && <option value="">{coach.place.name || '—'}</option>}
              {CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <button className="icon-btn mini" onClick={useLocation} aria-label={t('coach.locate')} title={t('coach.locate')}><LocateFixed size={16} /></button>
            <button className="icon-btn mini" onClick={() => load(true)} aria-label={t('coach.refresh')} title={t('coach.refresh')}>
              <RefreshCw size={16} className={status === 'loading' ? 'spin' : ''} />
            </button>
          </div>
        </div>
        <h1 className="sc-title">{t('coach.title')}</h1>
        <div className="sc-now">
          <SkyNow size={44} strokeWidth={1.5} />
          <div>
            <strong className="sc-temp">{forecast ? `${forecast.current.temp}°` : '—'}</strong>
            <span>{forecast ? t(`sky.${skyOf(forecast.current.code)}` as TKey) : ''}</span>
          </div>
          {forecast && (
            <ul className="sc-metrics">
              <li><Droplets size={14} /> {t('coach.humidity', { n: forecast.current.humidity })}</li>
              <li><Wind size={14} /> {t('coach.wind', { n: forecast.current.wind })}</li>
              <li><CloudRain size={14} /> {t('coach.rain', { n: forecast.days[0].rainProb })}</li>
            </ul>
          )}
        </div>
        {geoMsg && <p className="small">{geoMsg}</p>}
        {status === 'offline' && forecast && <p className="small sc-note">{t('coach.offline', { date: new Date(forecast.fetchedAt).toLocaleString(locale) })}</p>}
        {status === 'error' && <p className="small sc-note">{t('coach.error')}</p>}
      </header>

      {/* Idées avec les vêtements de la cliente (Mon armoire) */}
      <a className="fm-banner arm-banner" href={armoire ? '#armoire/idees' : '#armoire'}>
        <Shirt size={20} />
        <span><strong>{t('sc.armoire')}</strong><small>{armoire ? t('sc.armoireText', { n: armoire }) : t('sc.armoireEmpty')}</small></span>
      </a>
      <CouleursBanner />

      {/* Conseils express façon « stories » */}
      <div className="sc-stories" aria-label={t('coach.stories')}>
        {STORIES.map((s, i) => (
          <button key={s.id} className="sc-story" onClick={() => setStory(i)}>
            <span className="sc-story-ring"><s.Icon size={22} /></span>
            <small>{t(`story.${s.id}.t` as TKey)}</small>
          </button>
        ))}
      </div>

      {/* Semaine */}
      <div className="sc-days" role="listbox" aria-label={t('coach.events')}>
        {(forecast?.days ?? [{ ...TYPICAL, date: today }]).map((d) => {
          const Icon = SKY_ICON[skyOf(d.code)];
          const ev = eventsOf(d.date).length > 0;
          return (
            <button key={d.date} role="option" aria-selected={d.date === day} className={d.date === day ? 'sc-day active' : 'sc-day'} onClick={() => setDay(d.date)}>
              <small>{d.date === today ? t('coach.today') : fmt(d.date, { weekday: 'short' })}</small>
              <b>{fmt(d.date, { day: 'numeric' })}</b>
              <Icon size={20} />
              <span>{d.tmax}° <i>{d.tmin}°</i></span>
              {ev && <em className="sc-dot" aria-hidden />}
            </button>
          );
        })}
      </div>

      <div className="sc-grid">
        {/* Tenue du jour */}
        <section className="sc-outfit glass" ref={outfitRef}>
          <div className="sc-outfit-head">
            <div>
              <p className="eyebrow">{t('coach.outfitFor', { day: dayLabel(day) })}</p>
              <h2>{dayEvent ? dayEvent.title : `${weather.tmax}° / ${weather.tmin}° · ${t(`sky.${skyOf(weather.code)}` as TKey)}`}</h2>
              {typical && <p className="small muted">{forecast ? t('coach.noForecast') : t('coach.error')}</p>}
            </div>
            <div className="chips tight">
              {(['female', 'male'] as const).map((g) => (
                <button key={g} className={shape === g ? 'chip active' : 'chip'} onClick={() => { setShape(g); setIdea(0); }}>{t(`gender.${g}`)}</button>
              ))}
            </div>
          </div>

          <p className="sc-label">{t('coach.program')}</p>
          <div className="sc-occasions">
            {OCCASIONS.map((o) => (
              <button key={o} className={occasion === o ? 'chip active' : 'chip'} onClick={() => { setOccasion(o); setIdea(0); }}>{t(`occ.${o}`)}</button>
            ))}
          </div>

          <ul className="sc-tips">
            {tips.slice(0, 3).map((k) => <li key={k}><Sparkles size={14} /> {t(k)}</li>)}
          </ul>

          {current.length === 0 ? <p className="muted">{t('coach.noOutfit')}</p> : (
            <>
              <div className="sc-pieces">
                {current.map((p) => (
                  <figure key={p.key} className={owned.has(p.key) ? 'owned' : undefined}>
                    <img src={productImage(p)} alt="" loading="lazy" />
                    {owned.has(p.key) && <span className="own-badge"><Check size={12} /> {t('gr.have')}</span>}
                    <figcaption>
                      <span>{p.name}</span>
                      <small>{t(`fab.${fabricOf(p)}`)} · {price(effectivePrice(p))}</small>
                    </figcaption>
                  </figure>
                ))}
              </div>
              {repeat && <p className="sc-warn small">{t('coach.wornBefore', { date: fmt(repeat.date, { day: 'numeric', month: 'long' }), occ: t(`occ.${repeat.occasion}`) })}</p>}
              <div className="sc-actions">
                <button className="btn primary" onClick={() => see3d(current)}><Shirt size={16} /> {t('coach.see3d')}</button>
                <button className="btn" onClick={() => { setIdea((i) => i + 1); haptic(10); }} disabled={ideas.length < 2}><Shuffle size={16} /> {t('coach.another')}</button>
                {toBuy.length > 0 && <button className="btn ghost" onClick={() => toBuy.forEach((p) => addToCart(p.key))}><ShoppingBag size={16} /> {toBuy.length < current.length ? t('gr.complete') : t('coach.addAll')} · {price(total)}</button>}
                <button className="btn ghost" onClick={wear}><BookHeart size={16} /> {t('coach.wear')}</button>
                {dayEvent && <button className="btn ghost" onClick={() => keepFor(dayEvent)}><CalendarHeart size={16} /> {t('coach.keep', { title: dayEvent.title })}</button>}
              </div>
            </>
          )}

          {shopExtras.length > 0 && (
            <>
              <p className="sc-label">{t('coach.alsoShop')}</p>
              <div className="sc-extras">
                {shopExtras.map((p) => (
                  <button key={p.key} onClick={() => addToCart(p.key)} title={t('common.addToCart', { name: p.name })}>
                    <img src={productImage(p)} alt="" loading="lazy" />
                    <span>{p.name}</span>
                    <small>{price(effectivePrice(p))} <Plus size={12} /></small>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        <aside className="sc-side">
          <EventsPanel events={coach.events} today={today} fmt={fmt} dayWeather={dayWeather} onPrepare={prepare}
            onAdd={(e) => { const list = Array.isArray(e) ? e : [e]; update((d) => ({ ...d, events: [...d.events, ...list].sort((a, b) => a.date.localeCompare(b.date)) })); prepare(list[0]); }}
            onDelete={(id) => update((d) => ({ ...d, events: d.events.filter((x) => x.id !== id) }))}
            products={products} reminders={coach.reminders} onReminders={toggleReminders} />

          <FetesCalendar onShop={() => onGo('shop')} />

          <section className="panel glass sc-journal">
            <h3><BookHeart size={18} /> {t('coach.journal')}</h3>
            {coach.journal.length === 0 ? <p className="muted small">{t('coach.journalEmpty')}</p> : (
              <>
                {topProduct && <p className="small muted">{t('coach.mostWorn', { name: topProduct.name, n: top[1] })}</p>}
                <ul>
                  {coach.journal.slice(0, 8).map((j) => (
                    <li key={j.id}>
                      <div className="sc-thumbs">
                        {j.items.map((k) => products.find((p) => p.key === k)).filter((p): p is Product => !!p).slice(0, 3)
                          .map((p) => <img loading="lazy" decoding="async" key={p.key} src={productImage(p)} alt={p.name} />)}
                      </div>
                      <div>
                        <strong>{fmt(j.date, { day: 'numeric', month: 'short' })}</strong>
                        <small className="muted">{t(`occ.${j.occasion}`)}</small>
                      </div>
                      <button className="icon-btn mini" aria-label={t('coach.deleteEntry')} onClick={() => update((d) => ({ ...d, journal: d.journal.filter((x) => x.id !== j.id) }))}><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>

      <p className="fineprint-row">{t('ux.more')} <Hint>{t('coach.fineprint')}</Hint></p>

      {story !== null && (
        <StoryViewer index={story} onIndex={setStory} onClose={() => setStory(null)}
          onCta={(s) => { if (s.occasion) setOccasion(s.occasion); setDay(today); setStory(null); setTimeout(() => outfitRef.current?.scrollIntoView({ behavior: 'smooth' }), 50); }} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </section>
  );
}

function EventsPanel({ events, today, fmt, dayWeather, onPrepare, onAdd, onDelete, products, reminders, onReminders }: {
  events: CoachEvent[];
  today: string;
  fmt: (s: string, o: Intl.DateTimeFormatOptions) => string;
  dayWeather: (d: string) => DayWeather | null;
  onPrepare: (e: CoachEvent) => void;
  onAdd: (e: CoachEvent | CoachEvent[]) => void;
  onDelete: (id: string) => void;
  products: Product[];
  reminders: boolean;
  onReminders: () => void;
}) {
  const { t } = useT();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [occasion, setOccasion] = useState<Occasion>('ceremonie');
  const [jours, setJours] = useState(1);
  const upcoming = events.filter((e) => e.date >= today);
  const past = events.filter((e) => e.date < today).slice(-3).reverse();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    if (jours <= 1) onAdd({ id: coachId(), title: title.trim(), date, occasion });
    else {
      // Programme sur plusieurs jours : un moment par jour, chacun avec sa tenue
      const groupe = { id: coachId(), titre: title.trim() };
      const moments: [TKey, Occasion][] = jours === 2
        ? [['prog.m.jour', occasion], ['prog.m.lendemain', 'quotidien']]
        : [['prog.m.veille', 'soiree'], ['prog.m.jour', occasion], ['prog.m.lendemain', 'quotidien']];
      onAdd(moments.map(([label, occ], i) => {
        const d = parseDay(date);
        d.setDate(d.getDate() + i);
        return { id: coachId(), title: t(label), date: isoDay(d), occasion: occ, groupe };
      }));
    }
    setTitle('');
    setJours(1);
  };

  const row = (e: CoachEvent, isPast = false) => {
    const w = dayWeather(e.date);
    const Icon = w ? SKY_ICON[skyOf(w.code)] : CalendarHeart;
    const n = daysBetween(today, e.date);
    const ready = e.outfit?.map((k) => products.find((p) => p.key === k)).filter((p): p is Product => !!p) ?? [];
    return (
      <li key={e.id} className={isPast ? 'past' : ''}>
        <div className="sc-ev-date">
          <b>{fmt(e.date, { day: 'numeric' })}</b>
          <small>{fmt(e.date, { month: 'short' })}</small>
        </div>
        <div className="sc-ev-body">
          <strong>{e.title}</strong>
          <small className="muted">
            {t(`occ.${e.occasion}`)} · {isPast ? t('coach.past') : n === 0 ? t('coach.today') : t('coach.inDays', { n })}
          </small>
          <small className="sc-ev-w">{w ? <><Icon size={14} /> {w.tmax}° / {w.tmin}°</> : !isPast && t('coach.noForecast')}</small>
          {ready.length > 0 && (
            <div className="sc-thumbs">{ready.slice(0, 4).map((p) => <img loading="lazy" decoding="async" key={p.key} src={productImage(p)} alt={p.name} />)}<small>{t('coach.ready')}</small></div>
          )}
        </div>
        <div className="sc-ev-actions">
          {!isPast && <button className="btn tiny" onClick={() => onPrepare(e)}>{t('coach.prepare')}</button>}
          <button className="icon-btn mini" aria-label={t('coach.deleteEvent')} onClick={() => onDelete(e.id)}><Trash2 size={14} /></button>
        </div>
      </li>
    );
  };

  // Regroupe les moments d'un même programme sous un en-tête (tenues prêtes, date limite de commande)
  const groupHeads = (list: CoachEvent[]) => {
    const out: ({ e: CoachEvent } | { head: CoachEvent['groupe'] & object; items: CoachEvent[] })[] = [];
    const done = new Set<string>();
    for (const e of list) {
      if (!e.groupe) { out.push({ e }); continue; }
      if (done.has(e.groupe.id)) continue;
      done.add(e.groupe.id);
      out.push({ head: e.groupe, items: list.filter((x) => x.groupe?.id === e.groupe!.id) });
    }
    return out;
  };
  const progHead = (g: { id: string; titre: string }, items: CoachEvent[]) => {
    const ready = items.filter((e) => e.outfit?.length).length;
    const first = items[0].date;
    const limit = parseDay(first);
    limit.setDate(limit.getDate() - 14); // délai d'un atelier pour du sur-mesure
    const lim = isoDay(limit);
    return (
      <li key={g.id} className="sc-prog">
        <div className="sc-prog-head">
          <strong>{g.titre}</strong>
          <small className="muted">{fmt(first, { day: 'numeric', month: 'short' })} → {fmt(items[items.length - 1].date, { day: 'numeric', month: 'short' })} · {t('prog.ready', { n: ready, total: items.length })}</small>
          {ready < items.length && lim >= today && <small className="sc-prog-limit">{t('prog.limit', { date: fmt(lim, { day: 'numeric', month: 'long' }) })}</small>}
          {ready < items.length && lim < today && <small className="sc-prog-limit late">{t('prog.late')}</small>}
          <div className="sc-prog-bar" aria-hidden><i style={{ width: `${(ready / items.length) * 100}%` }} /></div>
        </div>
        <button className="icon-btn mini" aria-label={t('coach.deleteEvent')} onClick={() => items.forEach((e) => onDelete(e.id))}><Trash2 size={14} /></button>
        <ul className="sc-ev-list sc-moments">{items.map((e) => row(e))}</ul>
      </li>
    );
  };

  return (
    <section className="panel glass sc-events">
      <div className="sc-events-head">
        <h3><CalendarHeart size={18} /> {t('coach.events')}</h3>
        <button className={reminders ? 'chip active' : 'chip'} onClick={onReminders} title={t('coach.remindersNote')}>
          {reminders ? <BellRing size={14} /> : <Bell size={14} />} {reminders ? t('coach.remindersOn') : t('coach.reminders')}
        </button>
      </div>
      <form className="sc-ev-form" onSubmit={submit}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('coach.eventPlaceholder')} aria-label={t('coach.eventTitle')} />
        <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        <select value={occasion} onChange={(e) => setOccasion(e.target.value as Occasion)} aria-label={t('coach.program')}>
          {OCCASIONS.map((o) => <option key={o} value={o}>{t(`occ.${o}`)}</option>)}
        </select>
        <select value={jours} onChange={(e) => setJours(+e.target.value)} aria-label={t('prog.days')}>
          {[1, 2, 3].map((n) => <option key={n} value={n}>{t('prog.nDays', { n })}</option>)}
        </select>
        <button className="btn primary small" type="submit" disabled={!title.trim()}><Plus size={14} /> {t('coach.addEvent')}</button>
      </form>
      {upcoming.length === 0 && past.length === 0 ? <p className="muted small">{t('coach.noEvents')}</p> : (
        <ul className="sc-ev-list">
          {groupHeads(upcoming).map((x) => ('head' in x ? progHead(x.head, x.items) : row(x.e)))}
          {past.map((e) => row(e, true))}
        </ul>
      )}
    </section>
  );
}

/** Visionneuse plein écran des conseils (avance seule toutes les 7 s, touchez à droite / à gauche). */
function StoryViewer({ index, onIndex, onClose, onCta }: {
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  onCta: (s: (typeof STORIES)[number]) => void;
}) {
  const { t } = useT();
  const s = STORIES[index];
  useEffect(() => {
    const id = setTimeout(() => (index + 1 < STORIES.length ? onIndex(index + 1) : onClose()), 7000);
    return () => clearTimeout(id);
  }, [index, onIndex, onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && index + 1 < STORIES.length) onIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [index, onIndex, onClose]);

  return (
    <div className="sc-story-view" role="dialog" aria-modal="true" aria-label={t(`story.${s.id}.t` as TKey)}>
      <div className="sc-story-card">
        <div className="sc-bars">
          {STORIES.map((x, i) => <i key={x.id} className={i < index ? 'done' : i === index ? 'run' : ''} />)}
        </div>
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')}><X size={18} /></button>
        <button className="sc-tap left" aria-label="←" onClick={() => index > 0 && onIndex(index - 1)} />
        <button className="sc-tap right" aria-label={t('coach.storyNext')} onClick={() => (index + 1 < STORIES.length ? onIndex(index + 1) : onClose())} />
        <s.Icon size={56} strokeWidth={1.2} className="sc-story-icon" />
        <h2>{t(`story.${s.id}.t` as TKey)}</h2>
        <p>{t(`story.${s.id}.b` as TKey)}</p>
        <button className="btn primary" onClick={() => onCta(s)}><Sparkles size={16} /> {t('coach.storyCta')}</button>
      </div>
    </div>
  );
}
