import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, Heart, MessageCircle, Send, Shirt, Sparkles, UserPlus, UserCheck } from 'lucide-react';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { toast } from '../../lib/fx';
import { waLink } from '../../lib/lien';
import {
  ateliers, atelierById, countContact, countDemande, countView, creationLink, followerCount, isFeatured, likeCount, MON_ATELIER,
  publiees, toggleFollow, toggleLike, toggleSave, useCreateurs, useMediaUrl, type AtelierPub, type Creation, type Media,
} from '../../lib/creations';
import { AtelierAvatar, AtelierName, MediaThumb } from './parts';

type View = { k: 'feed'; tab: 'pour' | 'abos' | 'saved' } | { k: 'atelier'; id: string } | { k: 'post'; id: string };

function viewFromHash(): View {
  const parts = location.hash.slice(1).replace(/^\//, '').split('/');
  if (parts[1] === 'a' && parts[2]) return { k: 'atelier', id: decodeURIComponent(parts[2]) };
  if (parts[1] === 'p' && parts[2]) return { k: 'post', id: decodeURIComponent(parts[2]) };
  if (parts[1] === 'abonnements') return { k: 'feed', tab: 'abos' };
  if (parts[1] === 'enregistres') return { k: 'feed', tab: 'saved' };
  return { k: 'feed', tab: 'pour' };
}

/**
 * Fil « Créations des ateliers », à la manière d'Instagram : stories des ateliers, publications
 * (photos et vidéos), double-tap pour aimer, abonnements, enregistrés, profil de chaque atelier.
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
  const anyExample = all.some((c) => c.exemple);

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

  const list = view.tab === 'abos' ? all.filter((c) => s.follows.includes(c.atelier))
    : view.tab === 'saved' ? all.filter((c) => s.saved.includes(c.id))
      : all;
  // Stories : ateliers suivis d'abord, puis ceux qui ont du nouveau
  const stories = [...ateliers(s)].filter((a) => all.some((c) => c.atelier === a.id))
    .sort((a, b) => Number(s.follows.includes(b.id)) - Number(s.follows.includes(a.id)));

  return (
    <section className="fil">
      <div className="hero compact">
        <p className="eyebrow">{t('cr.eyebrow')}</p>
        <h1>{t('cr.title')}</h1>
        {anyExample && <p className="fil-demo">{t('cr.demoNote')}</p>}
      </div>

      <div className="fil-stories" aria-label={t('cr.ateliers')}>
        {stories.map((a) => (
          <a key={a.id} href={`#fil/a/${encodeURIComponent(a.id)}`} className="fil-story">
            <AtelierAvatar a={a} size={62} ring={s.follows.includes(a.id) || a.id === MON_ATELIER} />
            <small>{a.nom}</small>
          </a>
        ))}
      </div>

      <nav className="fil-tabs" role="tablist">
        {([['pour', '#fil', 'cr.tabFor'], ['abos', '#fil/abonnements', 'cr.tabFollowing'], ['saved', '#fil/enregistres', 'cr.tabSaved']] as const).map(([id, href, label]) => (
          <a key={id} role="tab" aria-selected={view.tab === id} className={view.tab === id ? 'active' : ''} href={href}>{t(label)}</a>
        ))}
      </nav>

      {list.length === 0 ? (
        <p className="muted fil-empty">{t(view.tab === 'abos' ? 'cr.emptyFollowing' : 'cr.emptySaved')}</p>
      ) : (
        <div className="fil-list">{list.map((c) => <Post key={c.id} c={c} />)}</div>
      )}

      <aside className="fil-pro glass">
        <Sparkles size={18} />
        <p>{t('cr.proPitch')}</p>
        <a className="btn small" href="#atelier">{t('cr.proCta')}</a>
      </aside>
    </section>
  );
}

/* ———————————————————— Publication ———————————————————— */

function Post({ c }: { c: Creation }) {
  const { t, lang } = useT();
  const s = useCreateurs();
  const a = atelierById(c.atelier, s);
  const liked = s.likes.includes(c.id);
  const saved = s.saved.includes(c.id);
  const following = a ? s.follows.includes(a.id) : false;
  const [burst, setBurst] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const first = c.media.find((m) => m.type === 'image') ?? c.media[0];
  const shareImg = useMediaUrl(first.type === 'video' ? first.poster : first.src);

  // Une vue comptée quand la publication est bien visible
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { countView(c.id); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [c.id]);

  if (!a) return null;
  const like = () => { if (!liked) setBurst((n) => n + 1); toggleLike(c.id, true); };

  const share = async () => {
    const url = creationLink(c.id);
    const text = t('cr.shareText', { title: c.titre, name: a.nom });
    try {
      if (navigator.share) return await navigator.share({ title: c.titre, text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast(t('cr.linkCopied'));
    } catch { /* partage annulé */ }
  };
  const same = () => {
    countDemande(c.id);
    try {
      if (shareImg) sessionStorage.setItem('ov-fais-prefill', JSON.stringify({ img: shareImg, details: t('cr.sameDetails', { title: c.titre, name: a.nom }) }));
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
          <AtelierAvatar a={a} size={36} ring={isFeatured(c, s)} />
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

      <Carousel media={c.media} title={c.titre} onDouble={like} badge={c.exemple ? t('cr.example') : isFeatured(c, s) ? t('cr.featured') : ''}>
        {burst > 0 && <Heart key={burst} className="post-burst" size={96} fill="currentColor" aria-hidden />}
      </Carousel>

      <div className="post-actions">
        <button className={liked ? 'post-act liked' : 'post-act'} onClick={() => toggleLike(c.id)} aria-pressed={liked} aria-label={t('cr.like')}>
          <Heart size={24} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button className="post-act" onClick={contact} aria-label={t('cr.contact')}><MessageCircle size={24} /></button>
        <button className="post-act" onClick={share} aria-label={t('cr.share')}><Send size={23} /></button>
        <button className={saved ? 'post-act save on' : 'post-act save'} onClick={() => toggleSave(c.id)} aria-pressed={saved} aria-label={t('cr.save')}>
          <Bookmark size={24} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
      <p className="post-likes">{t('cr.likes', { n: likeCount(c, s).toLocaleString(lang) })}</p>
      <p className="post-caption">
        <strong>{a.nom}</strong> <b>{c.titre}</b> — {c.texte}
        {c.tags.length > 0 && <span className="post-tags"> {c.tags.map((x) => `#${x.replace(/\s+/g, '')}`).join(' ')}</span>}
      </p>
      <p className="post-meta">
        {c.prixDes ? <span className="post-price">{t('cr.from', { price: price(c.prixDes) })}</span> : null}
        <time dateTime={c.date}>{date}</time>
      </p>
      <div className="post-cta">
        <button className="btn small dark" onClick={same}><Shirt size={14} /> {t('cr.same')}</button>
        <button className="btn small ghost" onClick={contact}><MessageCircle size={14} /> {t('cr.contact')}</button>
      </div>
    </article>
  );
}

/** Médias d'une publication au format 4:5, à faire glisser, avec points ; double-tap = j'aime. */
function Carousel({ media, title, onDouble, badge, children }: { media: Media[]; title: string; onDouble: () => void; badge: string; children?: React.ReactNode }) {
  const [i, setI] = useState(0);
  const last = useRef(0);
  const track = useRef<HTMLDivElement>(null);
  const onTap = () => {
    const now = Date.now();
    if (now - last.current < 320) onDouble();
    last.current = now;
  };
  return (
    <div className="post-media" onClick={onTap}>
      <div
        className="post-track"
        ref={track}
        onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
      >
        {media.map((m, k) => <Slide key={k} m={m} alt={`${title} (${k + 1}/${media.length})`} active={k === i} />)}
      </div>
      {badge && <span className="cr-ex on-media">{badge}</span>}
      {media.length > 1 && (
        <>
          <span className="post-count">{i + 1}/{media.length}</span>
          <div className="post-dots" aria-hidden>{media.map((_, k) => <span key={k} className={k === i ? 'on' : ''} />)}</div>
        </>
      )}
      {children}
    </div>
  );
}

function Slide({ m, alt, active }: { m: Media; alt: string; active: boolean }) {
  const { t } = useT();
  const src = useMediaUrl(m.src);
  const poster = useMediaUrl(m.poster);
  const [play, setPlay] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (!active) video.current?.pause(); }, [active]);
  if (m.type === 'image') return <div className="post-slide">{src && <img src={src} alt={alt} loading="lazy" decoding="async" />}</div>;
  return (
    <div className="post-slide">
      {play && src ? (
        <video ref={video} src={src} poster={poster} autoPlay muted loop playsInline controls={false} onClick={(e) => { const v = e.currentTarget; if (v.paused) void v.play(); else v.pause(); }} />
      ) : (
        <button className="post-video-start" onClick={() => setPlay(true)} aria-label={t('cr.playVideo')}>
          {poster && <img src={poster} alt={alt} loading="lazy" decoding="async" />}
          <span className="cr-play big"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span>
        </button>
      )}
    </div>
  );
}

/* ———————————————————— Profil d'atelier ———————————————————— */

function Grid({ list }: { list: Creation[] }) {
  return (
    <div className="fil-grid">
      {list.map((c) => (
        <a key={c.id} href={`#fil/p/${c.id}`} aria-label={c.titre}>
          <MediaThumb m={c.media[0]} alt={c.titre} />
          {c.media.length > 1 && <span className="fil-grid-multi" aria-hidden>❐</span>}
        </a>
      ))}
    </div>
  );
}

function Profil({ id }: { id: string }) {
  const { t, lang } = useT();
  const s = useCreateurs();
  const a: AtelierPub | undefined = atelierById(id, s);
  const list = publiees(s).filter((c) => c.atelier === id);
  if (!a) return <section className="fil"><a className="btn ghost small fil-back" href="#fil"><ArrowLeft size={14} /> {t('cr.back')}</a><p className="muted fil-empty">{t('cr.notFound')}</p></section>;
  const following = s.follows.includes(a.id);
  const likes = list.reduce((n, c) => n + likeCount(c, s), 0);
  const contact = () => {
    if (!a.tel) return toast(t('cr.exampleNoContact'), undefined, 'info');
    window.open(waLink(a.tel, t('cr.contactAtelier', { name: a.nom })), '_blank', 'noopener');
  };
  return (
    <section className="fil">
      <a className="btn ghost small fil-back" href="#fil"><ArrowLeft size={14} /> {t('cr.back')}</a>
      <header className="prof">
        <AtelierAvatar a={a} size={84} ring />
        <ul className="prof-stats">
          <li><strong>{list.length}</strong><small>{t('cr.posts')}</small></li>
          <li><strong>{followerCount(a, s).toLocaleString(lang)}</strong><small>{t('cr.followers')}</small></li>
          <li><strong>{likes.toLocaleString(lang)}</strong><small>{t('cr.likesShort')}</small></li>
        </ul>
      </header>
      <div className="prof-bio">
        <AtelierName a={a} />
        <small className="muted">{[a.quartier, a.ville].filter(Boolean).join(', ')}</small>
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
        <button className="btn small ghost" onClick={contact}><MessageCircle size={14} /> {t('cr.contact')}</button>
      </div>
      {list.length ? <Grid list={list} /> : <p className="muted fil-empty">{t('cr.noPosts')}</p>}
    </section>
  );
}
