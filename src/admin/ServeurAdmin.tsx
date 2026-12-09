import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, LogIn, LogOut, RefreshCw, Save, X } from 'lucide-react';
import { useT, type TKey } from '../i18n';
import { BOUTIQUE } from '../data/boutique';
import { price } from '../lib/format';
import { waLink } from '../lib/lien';
import { ApiError, apiGet, connexionAdmin, deconnexionAdmin, lienSuivi, rpc, sessionAdmin, type SessionAdmin } from '../lib/api';
import { WhatsAppIcon } from '../components/ui/Brand';

type Statut = 'nouvelle' | 'confirmee' | 'preparee' | 'expediee' | 'livree' | 'annulee';
interface Commande {
  id: string; reference: string; statut: Statut; cree_le: string; total: number; adresse: string; note: string;
  creneau: string; livreur_nom: string; livreur_tel: string; retrait: boolean; jeton_suivi: string;
  clients: { nom: string; telephone: string } | null;
  zones_livraison: { nom: string } | null;
  lignes_commande: { nom: string; taille: string; quantite: number }[];
}
interface AvisAttente {
  id: string; auteur: string; note: number; texte: string; ressenti: string | null; taille_portee: string | null; cree_le: string;
  produits: { nom: string } | null;
}

const ETAPES: Statut[] = ['confirmee', 'preparee', 'expediee', 'livree'];
/** Étape suivante côté serveur (le retrait en boutique passe de « préparée » à « retirée »). */
const suivante = (c: Commande): Statut | null =>
  c.statut === 'nouvelle' ? 'confirmee' : c.statut === 'confirmee' ? 'preparee'
    : c.statut === 'preparee' ? (c.retrait ? 'livree' : 'expediee') : c.statut === 'expediee' ? 'livree' : null;
/** Nom des étapes dans les textes du site (« expediee » = « en route »). */
const cle = (s: Statut, retrait: boolean) => (s === 'expediee' ? 'en_route' : s === 'livree' && retrait ? 'retiree' : s);

const COMMANDES = '/commandes?select=id,reference,statut,cree_le,total,adresse,note,creneau,livreur_nom,livreur_tel,retrait,jeton_suivi,'
  + 'clients(nom,telephone),zones_livraison(nom),lignes_commande(nom,taille,quantite)&order=cree_le.desc&limit=100';
const AVIS = '/avis?visible=is.false&motif_refus=is.null&select=id,auteur,note,texte,ressenti,taille_portee,cree_le,produits(nom)&order=cree_le.desc';

/**
 * Onglet « Serveur » (visible quand le site est branché sur l'API) : commandes enregistrées dans la base,
 * étapes de livraison, lien de suivi envoyé à la cliente, avis à modérer. Connexion par identifiant et mot de passe.
 */
export default function ServeurAdmin({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const [session, setSession] = useState<SessionAdmin | null>(sessionAdmin);
  const [ident, setIdent] = useState('');
  const [mdp, setMdp] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [cmds, setCmds] = useState<Commande[] | null>(null);
  const [avis, setAvis] = useState<AvisAttente[]>([]);
  const [edits, setEdits] = useState<Record<string, Partial<Commande>>>({});
  const [showDone, setShowDone] = useState(false);

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303')) {
      deconnexionAdmin();
      setSession(null);
      setErr(t('srv.expired'));
    } else setErr(e instanceof ApiError && e.code === 'reseau' ? t('srv.offline') : (e as Error).message);
  }, [t]);

  const load = useCallback(async () => {
    if (!session) return;
    setErr('');
    try {
      const [c, a] = await Promise.all([apiGet<Commande[]>(COMMANDES, session.jeton), apiGet<AvisAttente[]>(AVIS, session.jeton)]);
      setCmds(c);
      setAvis(a);
    } catch (e) {
      fail(e);
    }
  }, [session, fail]);
  useEffect(() => { load(); }, [load]);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      setSession(await connexionAdmin(ident, mdp));
      setMdp('');
    } catch (x) {
      const m = (x as Error).message;
      setErr(x instanceof ApiError && x.code === 'reseau' ? t('srv.offline') : /essais/.test(m) ? t('srv.tooMany') : /incorrect/.test(m) ? t('srv.badLogin') : m);
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <section className="panel glass srv-login">
        <h2><LogIn size={16} /> {t('srv.title')}</h2>
        <p className="muted small">{t('srv.loginHint')}</p>
        <form onSubmit={login} className="srv-form">
          <label>{t('srv.ident')}<input value={ident} onChange={(e) => setIdent(e.target.value)} autoComplete="username" required /></label>
          <label>{t('srv.password')}<input type="password" value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="current-password" required /></label>
          <button className="btn primary small" disabled={busy}><LogIn size={14} /> {t('srv.login')}</button>
        </form>
        {err && <p className="error small" role="alert">{err}</p>}
      </section>
    );
  }

  const tok = session.jeton;
  const run = async (f: () => Promise<unknown>, ok?: string) => {
    try {
      await f();
      if (ok) notify(ok);
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const message = (c: Commande, s: Statut) => {
    const tel = c.clients?.telephone;
    if (!tel) return;
    window.open(waLink(tel, t(`lva.msg.${cle(s, c.retrait)}` as TKey, { ref: c.reference, shop: BOUTIQUE.nom, slot: c.creneau, link: lienSuivi(c.jeton_suivi) })), '_blank', 'noopener');
  };
  const avancer = (c: Commande, s: Statut) => {
    // Onglet WhatsApp ouvert pendant le clic (sinon bloqué), le statut est enregistré juste après
    message(c, s);
    run(() => rpc('changer_statut', { p_commande: c.id, p_statut: s }, tok), t(`lv.e.${cle(s, c.retrait)}` as TKey));
  };
  const val = (c: Commande, k: 'creneau' | 'livreur_nom' | 'livreur_tel' | 'retrait') => (edits[c.id]?.[k] ?? c[k]);
  const edit = (c: Commande, p: Partial<Commande>) => setEdits((e) => ({ ...e, [c.id]: { ...e[c.id], ...p } }));
  const saveLiv = (c: Commande) => run(async () => {
    await rpc('maj_livraison', { p_commande: c.id, p: edits[c.id] ?? {} }, tok);
    setEdits((e) => { const n = { ...e }; delete n[c.id]; return n; });
  }, t('srv.saved'));

  const active = (cmds ?? []).filter((c) => c.statut !== 'livree' && c.statut !== 'annulee');
  const done = (cmds ?? []).filter((c) => c.statut === 'livree' || c.statut === 'annulee');

  const card = (c: Commande) => {
    const next = suivante(c);
    const open = c.statut !== 'livree' && c.statut !== 'annulee';
    const rang = ETAPES.indexOf(c.statut);
    return (
      <li key={c.id} className="cra-item lva-item">
        <div className="cra-body">
          <strong>{c.clients?.nom || '—'} · <small>{c.reference}</small></strong>
          <small className="muted">
            {[c.clients?.telephone, c.zones_livraison?.nom, c.adresse].filter(Boolean).join(' · ')} · {price(c.total)} · {new Date(c.cree_le).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
          </small>
          <small>{c.lignes_commande.map((l) => `${l.quantite} × ${l.nom}${l.taille !== 'unique' ? ` (${l.taille})` : ''}`).join(', ')}</small>
          {c.note && <small className="muted">{c.note}</small>}
          <div className="lva-steps" aria-label={t('sv.progress')}>
            {c.statut === 'nouvelle' && <span className="on">{t('lv.e.nouvelle')}</span>}
            {ETAPES.filter((e) => !(c.retrait && e === 'expediee')).map((e) => (
              <span key={e} className={ETAPES.indexOf(e) <= rang ? 'on' : ''}>{t(`lv.e.${cle(e, c.retrait)}` as TKey)}</span>
            ))}
            {c.statut === 'annulee' && <span className="off">{t('lv.e.annulee')}</span>}
          </div>
          {open && (
            <div className="lva-fields">
              <input placeholder={t('lva.slot')} value={val(c, 'creneau') as string} onChange={(e) => edit(c, { creneau: e.target.value })} />
              <input placeholder={t('lva.driver')} value={val(c, 'livreur_nom') as string} onChange={(e) => edit(c, { livreur_nom: e.target.value })} />
              <input placeholder={t('lva.driverTel')} value={val(c, 'livreur_tel') as string} onChange={(e) => edit(c, { livreur_tel: e.target.value })} inputMode="tel" />
              <label className="small"><input type="checkbox" checked={!!val(c, 'retrait')} onChange={(e) => edit(c, { retrait: e.target.checked })} /> {t('lva.pickup')}</label>
            </div>
          )}
          <div className="cra-actions">
            {edits[c.id] && <button className="btn small" onClick={() => saveLiv(c)}><Save size={14} /> {t('srv.save')}</button>}
            {open && next && (
              <button className="btn small primary" onClick={() => avancer(c, next)}>
                <ArrowRight size={14} /> {next === 'confirmee' ? t('srv.confirm') : t(`lva.to.${cle(next, c.retrait)}` as TKey)}
              </button>
            )}
            {c.clients?.telephone && <button className="btn small ghost" onClick={() => message(c, c.statut === 'nouvelle' ? 'confirmee' : c.statut)}><WhatsAppIcon size={14} /> {t('lva.send')}</button>}
            {c.statut === 'expediee' && c.livreur_tel && (
              <a className="btn small ghost" href={waLink(c.livreur_tel, t('lva.driverMsg', { ref: c.reference, name: c.clients?.nom ?? '', tel: c.clients?.telephone ?? '', where: [c.zones_livraison?.nom, c.adresse].filter(Boolean).join(' · '), items: c.lignes_commande.map((l) => `${l.quantite} × ${l.nom}`).join(', ') }))} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={14} /> {t('lva.toDriver')}
              </a>
            )}
            {open && <button className="btn small ghost" onClick={() => { if (confirm(t('srv.cancelQ', { ref: c.reference }))) run(() => rpc('changer_statut', { p_commande: c.id, p_statut: 'annulee' }, tok), t('lv.e.annulee')); }}><X size={14} /> {t('lva.cancel')}</button>}
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="cra">
      <section className="panel glass">
        <p className="srv-head">
          <span>{t('srv.connected', { name: session.nom })}</span>
          <button className="btn small ghost" onClick={load}><RefreshCw size={14} /> {t('srv.refresh')}</button>
          <button className="btn small ghost" onClick={() => { deconnexionAdmin(); setSession(null); setCmds(null); }}><LogOut size={14} /> {t('srv.logout')}</button>
        </p>
        {err && <p className="error small" role="alert">{err}</p>}
      </section>
      <section className="panel glass">
        <h2>{t('srv.orders')} <span className="badge-inline">{active.length}</span></h2>
        {cmds === null ? <p className="muted small">{t('sv.loading')}</p> : active.length === 0 ? <p className="muted small">{t('srv.noOrders')}</p> : <ul className="cra-list">{active.map(card)}</ul>}
      </section>
      {done.length > 0 && (
        <section className="panel glass">
          <h2><button className="btn small ghost" onClick={() => setShowDone(!showDone)}>{t('lva.done')} ({done.length})</button></h2>
          {showDone && <ul className="cra-list compact">{done.map(card)}</ul>}
        </section>
      )}
      <section className="panel glass">
        <h2>{t('srv.reviews')} <span className="badge-inline">{avis.length}</span></h2>
        {avis.length === 0 ? <p className="muted small">{t('srv.noReviews')}</p> : (
          <ul className="cra-list">
            {avis.map((a) => (
              <li key={a.id} className="cra-item">
                <div className="cra-body">
                  <strong>{a.produits?.nom ?? '—'}</strong>
                  <small>{'★'.repeat(a.note)}{'☆'.repeat(5 - a.note)} · {a.auteur}{a.taille_portee ? ` · ${t('rv.size')} ${a.taille_portee}` : ''}{a.ressenti ? ` · ${t(`rv.fit.${a.ressenti}` as TKey)}` : ''}</small>
                  {a.texte && <p className="small">{a.texte}</p>}
                  <div className="cra-actions">
                    <button className="btn small primary" onClick={() => run(() => rpc('moderer_avis', { p_avis: a.id, p_publier: true }, tok), t('srv.published'))}><Check size={14} /> {t('srv.publish')}</button>
                    <button className="btn small ghost" onClick={() => { const m = prompt(t('srv.refuseQ')); if (m?.trim()) run(() => rpc('moderer_avis', { p_avis: a.id, p_publier: false, p_motif: m.trim() }, tok), t('srv.refused')); }}><X size={14} /> {t('srv.refuse')}</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="muted small">{t('srv.limit')}</p>
    </div>
  );
}
