import Hint from '../ui/Hint';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, Share2, Shirt, Sparkles, UserCheck, UserPlus, MapPin } from 'lucide-react';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { toast } from '../../lib/fx';
import { waLink } from '../../lib/lien';
import {
  atelierById, countContact, countDemande, countView, creationLink, isFeatured, MON_ATELIER,
  publiees, toggleFollow, toggleLike, useCreateurs, useMediaUrl, type AtelierPub, type Creation, type Media,
} from '../../lib/creations';
import { AtelierAvatar, AtelierName, MediaThumb } from './parts';
import { WhatsAppIcon } from '../ui/Brand'

type View = { k: 'feed'; tab: 'tout' | 'abos' } | { k: 'atelier'; id: string } | { k: 'post'; id: string };

function viewFromHash(): View {
  const parts = location.hash.slice(1).replace(/^\//, '').split('/');
  if (parts[1] === 'a' && parts[2]) return { k: 'atelier', id: decodeURIComponent(parts[2]) };
  if (parts[1] === 'p' && parts[2]) return { k: 'post', id: decodeURIComponent(parts[2]) };
  if (parts[1] === 'abonnements') return { k: 'feed', tab: 'abos' };
  return { k: 'feed', tab: 'tout' };
}

/**
 * « Créations des ateliers » : la vitrine des tailleurs, en photos.
 * Volontairement simple (pas de vidéos, pas de stories) : léger pour les forfaits data,
 * et chaque création mène à une commande : « Je veux le même » ou « Contacter l'atelier ».
 */
export default function Fil() {
  const { t } = useT();
  const s = useCreateurs();
  const [view, setView] = useState<View>(viewFromHash);
  useEffect(() => {
    const on = () => { setView(viewFromHash()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const all = publiees(s);

  if (view.k === 'atelier') return <Profil id={view.id} />;
  if (view.k === 'post') {
    const c = all.find((x) => x.id === view.id);
    const more = c ? all.filter((x) => x.atelier === c.atelier && x.id !== c.id) : [];
    return (
      <section className="fil">
        <a className="btn ghost small fil-back" href="#fil"><ArrowLeft size={14} /> {t('cr.back')}</a>
        {c ? <Post c={c} /> : <p className="muted fil-empty">{t('cr.notFound')}</p>}
        {more.length > 0 && (
          <>
            <h3 className="fil-more">{t('cr.moreFrom', { name: atelierById(c!.atelier, s)?.nom ?? '' })}</h3>
            <Grid list={more} />
          </>
        )}
      </section>
    );
  }

  const list = view.tab === 'abos' ? all.filter((c) => s.follows.includes(c.atelier)) : all;
  return (
    <section className="fil">
      <div className="hero compact">
        <p className="eyebrow">{t('cr.eyebrow')}</p>
        <h1>{t('cr.title')}</h1>
        {all.some((c) => c.exemple) && <p className="fineprint-row">{t('cr.example')} <Hint>{t('cr.demoNote')}</Hint></p>}
        <a className="btn small ghost ct-link" href="#couturiers"><MapPin size={14} /> {t('ct.entry')}</a>
      </div>

      <nav className="fil-tabs" role="tablist">
        {([['tout', '#fil', 'cr.tabFor'], ['abos', '#fil/abonnements', 'cr.tabFollowing']] as const).map(([id, href, label]) => (
          <a key={id} role="tab" aria-selected={view.tab === id} className={view.tab === id ? 'active' : ''} href={href}>{t(label)}</a>
        ))}
      </nav>

      {list.length === 0
        ? <p className="muted fil-empty">{t('cr.emptyFollowing')}</p>
        : <div className="fil-list">{list.map((c) => <Post key={c.id} c={c} />)}</div>}

      <aside className="fil-pro glass">
        <Sparkles size={18} />
        <p>{t('cr.proPitch')}</p>
        <a className="btn small" href="#atelier">{t('cr.proCta')}</a>
      </aside>
    </section>
  );
}

/* ———————————————————— Une création ———————————————————— */

function Post({ c }: { c: Creation }) {
  const { t, lang } = useT();
  const s = useCreateurs();
  const a = atelierById(c.atelier, s);
  const liked = s.likes.includes(c.id);
  const following = a ? s.follows.includes(a.id) : false;
  const ref = useRef<HTMLElement>(null);
  const cover = useMediaUrl(c.media[0]?.src);

  // Une vue comptée quand la création est bien visible (statistiques de l'atelier)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { countView(c.id); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [c.id]);

  if (!a) return null;
  const share = async () => {
    const url = creationLink(c.id);
    const text = t('cr.shareText', { title: c.titre, name: a.nom });
    try {
      if (navigator.share) return await navigator.share({ title: c.titre, text, url });
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener');
    } catch { /* partage annulé */ }
  };
  const same = () => {
    countDemande(c.id);
    try {
      if (cover) sessionStorage.setItem('ov-fais-prefill', JSON.stringify({ img: cover, details: t('cr.sameDetails', { title: c.titre, name: a.nom }) }));
    } catch { /* stockage plein : on ouvre quand même le formulaire */ }
    location.hash = 'fais';
  };
  const contact = () => {
    if (!a.tel) return toast(t('cr.exampleNoContact'), undefined, 'info');
    countContact(c.id);
    window.open(waLink(a.tel, t('cr.contactMsg', { title: c.titre, link: creationLink(c.id) })), '_blank', 'noopener');
  };
  const date = new Date(c.date).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });

  return (
    <article className="post" ref={ref}>
      <header className="post-head">
        <a href={`#fil/a/${encodeURIComponent(a.id)}`} className="post-who">
          <AtelierAvatar a={a} size={36} />
          <span>
            <AtelierName a={a} />
            <small className="muted">{[a.quartier, a.ville].filter(Boolean).join(', ')}</small>
          </span>
        </a>
        {a.id !== MON_ATELIER && (
          <button className={following ? 'btn tiny ghost' : 'btn tiny primary'} onClick={() => toggleFollow(a.id)}>
            {following ? t('cr.following') : t('cr.follow')}
          </button>
        )}
      </header>

      <Photos media={c.media} title={c.titre} badge={isFeatured(c, s) ? t('cr.featured') : ''} />

      <div className="post-body">
        <h3>{c.titre}</h3>
        {c.prixDes ? <span className="post-price">{t('cr.from', { price: price(c.prixDes) })}</span> : null}
        <p className="post-caption">{c.texte}</p>
        <p className="post-meta">
          {c.tags.map((x) => <span key={x} className="chip">{x}</span>)}
          <time dateTime={c.date}>{date}</time>
        </p>
      </div>
      <div className="post-cta">
        <button className="btn small dark" onClick={same}><Shirt size={14} /> {t('cr.same')}</button>
        <button className="btn small ghost" onClick={contact}><WhatsAppIcon size={14} /> {t('cr.contact')}</button>
        <button className={liked ? 'icon-btn post-like on' : 'icon-btn post-like'} onClick={() => toggleLike(c.id)} aria-pressed={liked} aria-label={t('cr.like')} title={t('cr.like')}>
          <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button className="icon-btn" onClick={share} aria-label={t('cr.share')} title={t('cr.share')}><Share2 size={17} /></button>
      </div>
    </article>
  );
}

/** Photos de la création (face, dos, détail) à faire glisser, avec des points. */
function Photos({ media, title, badge }: { media: Media[]; title: string; badge: string }) {
  const [i, setI] = useState(0);
  return (
    <div className="post-media">
      <div className="post-track" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {media.map((m, k) => <Photo key={k} m={m} alt={`${title} (${k + 1}/${media.length})`} />)}
      </div>
      {badge && <span className="cr-ex on-media">{badge}</span>}
      {media.length > 1 && <div className="post-dots" aria-hidden>{media.map((_, k) => <span key={k} className={k === i ? 'on' : ''} />)}</div>}
    </div>
  );
}

function Photo({ m, alt }: { m: Media; alt: string }) {
  const src = useMediaUrl(m.src);
  return <div className="post-slide">{src && <img src={src} alt={alt} loading="lazy" decoding="async" />}</div>;
}

/* ———————————————————— Vitrine d'un atelier ———————————————————— */

function Grid({ list }: { list: Creation[] }) {
  return (
    <div className="fil-grid">
      {list.map((c) => (
        <a key={c.id} href={`#fil/p/${c.id}`} aria-label={c.titre}><MediaThumb m={c.media[0]} alt={c.titre} /></a>
      ))}
    </div>
  );
}

function Profil({ id }: { id: string }) {
  const { t } = useT();
  const s = useCreateurs();
  const a: AtelierPub | undefined = atelierById(id, s);
  const list = publiees(s).filter((c) => c.atelier === id);
  const back = <a className="btn ghost small fil-back" href="#fil"><ArrowLeft size={14} /> {t('cr.back')}</a>;
  if (!a) return <section className="fil">{back}<p className="muted fil-empty">{t('cr.notFound')}</p></section>;
  const following = s.follows.includes(a.id);
  const contact = () => {
    if (!a.tel) return toast(t('cr.exampleNoContact'), undefined, 'info');
    window.open(waLink(a.tel, t('cr.contactAtelier', { name: a.nom })), '_blank', 'noopener');
  };
  return (
    <section className="fil">
      {back}
      <header className="prof">
        <AtelierAvatar a={a} size={72} />
        <div className="prof-bio">
          <AtelierName a={a} />
          <small className="muted">{[a.quartier, a.ville].filter(Boolean).join(', ')} · {t('cr.nPosts', { n: list.length })}</small>
        </div>
      </header>
      <div className="prof-bio">
        {a.bio && <p>{a.bio}</p>}
        {a.specialites.length > 0 && <p className="prof-tags">{a.specialites.map((x) => <span key={x} className="chip">{x}</span>)}</p>}
        {a.exemple && <p className="fil-demo">{t('cr.exampleAtelier')}</p>}
      </div>
      <div className="prof-actions">
        {a.id !== MON_ATELIER && (
          <button className={following ? 'btn small ghost' : 'btn small primary'} onClick={() => toggleFollow(a.id)}>
            {following ? <><UserCheck size={14} /> {t('cr.following')}</> : <><UserPlus size={14} /> {t('cr.follow')}</>}
          </button>
        )}
        <button className="btn small ghost" onClick={contact}><WhatsAppIcon size={14} /> {t('cr.contact')}</button>
      </div>
      {list.length ? <Grid list={list} /> : <p className="muted fil-empty">{t('cr.noPosts')}</p>}
    </section>
  );
}
