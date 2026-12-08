import Hint from '../ui/Hint';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Camera, Palette as PaletteIcon, Share2, X } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { useStoreCatalog } from '../../state/catalog';
import { productImage, type Product } from '../../data/wardrobe';
import { useArmoire, type ArmItem } from '../../lib/armoire';
import { price } from '../../lib/format';
import { shareImage } from '../../lib/share';
import {
  classify, composeCouleurs, garmentColors, hexRgb, matchScore, paletteFor, sampleSkin, toLab, type Teint,
} from '../../lib/couleurs';

const KEY = 'ov-couleurs';
const load = (): Teint | null => {
  try { const h = localStorage.getItem(KEY); return h ? classify(h) : null; } catch { return null; }
};

/** Bannière du Styliste qui ouvre le conseil couleurs. */
export function CouleursBanner() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const saved = load();
  return (
    <>
      <button type="button" className="fm-banner col-banner" onClick={() => setOpen(true)}>
        {saved ? <span className="col-dot" style={{ background: saved.hex }} /> : <PaletteIcon size={20} />}
        <span><strong>{t('col.banner')}</strong><small>{t(saved ? 'col.bannerSeen' : 'col.bannerText')}</small></span>
      </button>
      {open && <MesCouleurs onClose={() => setOpen(false)} />}
    </>
  );
}

export default function MesCouleurs({ onClose }: { onClose: () => void }) {
  const { t, lang } = useT();
  const { products } = useStoreCatalog();
  const { items } = useArmoire();
  const [teint, setTeint] = useState<Teint | null>(load);
  const [photo, setPhoto] = useState<string>('');
  const [picks, setPicks] = useState<Product[]>([]);
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pal = teint ? paletteFor(teint) : null;

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const keep = (tn: Teint | null) => {
    setTeint(tn);
    try { if (tn) localStorage.setItem(KEY, tn.hex); } catch { /* stockage indisponible */ }
  };

  // Photo → canvas, puis échantillon automatique sur la joue (visage centré dans un selfie).
  const onFile = (f: File | undefined) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    setPhoto(url);
    const im = new Image();
    im.onload = () => {
      const c = cv.current;
      if (!c) return;
      const s = Math.min(1, 720 / Math.max(im.width, im.height));
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      const r = Math.round(c.width * 0.04);
      const tries = [[0.4, 0.5], [0.6, 0.5], [0.5, 0.42], [0.5, 0.6]];
      const found = tries.map(([x, y]) => sampleSkin(c, c.width * x, c.height * y, r)).filter(Boolean) as Teint[];
      if (found.length) {
        found.sort((a, b) => a.L - b.L);
        keep(found[Math.floor(found.length / 2)]);
        setMiss(false);
      } else setMiss(true);
    };
    im.src = url;
  };

  const onTouch = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = cv.current;
    if (!c) return;
    const b = c.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * c.width, y = ((e.clientY - b.top) / b.height) * c.height;
    const tn = sampleSkin(c, x, y, Math.round(c.width * 0.025));
    if (tn) { keep(tn); setMiss(false); } else setMiss(true);
  };

  // Articles de la boutique dans la palette.
  useEffect(() => {
    if (!pal) return;
    let live = true;
    const list = products.filter((p) => p.category !== 'shoes' && p.category !== 'accessory');
    Promise.all(list.map(async (p) => ({ p, s: matchScore(await garmentColors(productImage(p)), pal) })))
      .then((r) => { if (live) setPicks(r.filter((x) => x.s > 0.35).sort((a, b) => b.s - a.s).slice(0, 6).map((x) => x.p)); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teint?.hex, products]);

  const mine: ArmItem[] = pal
    ? items.map((it) => ({ it, s: matchScore([toLab(...hexRgb(it.color))], pal) })).filter((x) => x.s > 0.4)
      .sort((a, b) => b.s - a.s).slice(0, 6).map((x) => x.it)
    : [];

  const share = async () => {
    if (!teint || !pal) return;
    setBusy(true);
    try {
      const blob = await composeCouleurs(teint, pal, {
        lang, title: t('col.shareTitle'),
        tone: `${t(`col.depth.${teint.depth}` as TKey)} · ${t(`col.tone.${teint.tone}` as TKey)}`,
        best: t('col.best'), avoid: t('col.avoid'), footer: t('col.footer'), host: location.host + location.pathname,
      });
      await shareImage(blob, 'tissoir-mes-couleurs.jpg', t('col.shareText', { url: location.origin + location.pathname }));
    } finally { setBusy(false); }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('col.title')} onClick={onClose}>
      <div className="modal-card col-card" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close><X size={20} /></button>
        <h2>{t('col.title')} <Hint>{t('col.lead')}</Hint></h2>

        <input ref={fileRef} type="file" accept="image/*" capture="user" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <div className={`col-photo${photo ? '' : ' empty'}`}>
          <canvas ref={cv} onPointerDown={onTouch} aria-label={t('col.touch')} />
          {!photo && (
            <button className="btn primary" onClick={() => fileRef.current?.click()}><Camera size={18} /> {t('col.selfie')}</button>
          )}
        </div>
        {photo && (
          <p className={`small ${miss ? 'col-miss' : 'muted'}`}>{t(miss ? 'col.miss' : 'col.touch')} · <button className="col-link" onClick={() => fileRef.current?.click()}>{t('col.again')}</button></p>
        )}

        {teint && pal && (
          <>
            <div className="col-teint">
              <span className="col-dot big" style={{ background: teint.hex }} />
              <span><strong>{t(`col.depth.${teint.depth}` as TKey)} · {t(`col.tone.${teint.tone}` as TKey)}</strong>
                <small>{t(`col.why.${teint.tone}` as TKey)}</small></span>
            </div>
            <h3>{t('col.best')}</h3>
            <ul className="col-swatches">
              {pal.best.map((s) => <li key={s.hex}><span style={{ background: s.hex }} />{lang === 'en' ? s.en : s.name}</li>)}
            </ul>
            <h3>{t('col.avoid')}</h3>
            <ul className="col-swatches avoid">
              {pal.avoid.map((s) => <li key={s.hex}><span style={{ background: s.hex }} />{lang === 'en' ? s.en : s.name}</li>)}
            </ul>

            {picks.length > 0 && (
              <>
                <h3>{t('col.shop')}</h3>
                <div className="col-picks">
                  {picks.map((p) => (
                    <a key={p.key} href={`#p/${p.key}`} onClick={onClose}>
                      <img src={productImage(p)} alt="" loading="lazy" />
                      <small>{p.name}</small><b>{price(p.price)}</b>
                    </a>
                  ))}
                </div>
              </>
            )}
            {mine.length > 0 && (
              <>
                <h3>{t('col.mine')}</h3>
                <ul className="col-swatches">
                  {mine.map((it) => <li key={it.id}><span style={{ background: it.color }} />{it.name}</li>)}
                </ul>
              </>
            )}
            <p className="fineprint-row">{t('ux.more')} <Hint>{t('col.disclaimer')}</Hint></p>
            <button className="btn dark wide" onClick={share} disabled={busy}><Share2 size={18} /> {t('col.share')}</button>
          </>
        )}
      </div>
    </div>
  );
}
