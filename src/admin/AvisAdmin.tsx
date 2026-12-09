import { useState, type FormEvent } from 'react';
import { Check, Download, Plus, Trash2, X } from 'lucide-react';
import { useT } from '../i18n';
import { useStoreCatalog } from '../state/catalog';
import { addAvis, allAvis, decide, exportPublished, removeAvis, useAvisLocal, type Ressenti } from '../lib/avisArticles';
import { Stars } from '../components/catalog/Reviews';

/**
 * Onglet « Avis » de l'admin. Les avis arrivent par WhatsApp : la boutique les ajoute ici,
 * les publie ou les refuse, puis télécharge `avis-articles.json` à déposer dans `src/data/`.
 */
export default function AvisAdmin({ notify }: { notify: (m: string) => void }) {
  const { t } = useT();
  const local = useAvisLocal();
  const { products } = useStoreCatalog();
  const nameOf = (k: string) => products.find((p) => p.key === k)?.name ?? k;
  const all = allAvis(local);
  const pending = all.filter((a) => a.statut === 'attente');
  const pub = all.filter((a) => a.statut === 'publie');
  const [motifs, setMotifs] = useState<Record<string, string>>({});
  const [f, setF] = useState({ product: '', note: 5, taille: '' as Ressenti | '', texte: '', prenom: '', verifie: true });

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!f.product) return;
    addAvis({ product: f.product, note: f.note, taille: f.taille || undefined, texte: f.texte.trim(), prenom: f.prenom.trim(), verifie: f.verifie, statut: 'publie' });
    setF({ ...f, texte: '', prenom: '' });
    notify(t('rva.added'));
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportPublished()], { type: 'application/json' }));
    a.download = 'avis-articles.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const row = (a: (typeof all)[number]) => (
    <div className="cra-body">
      <strong>{nameOf(a.product)}</strong>
      <small className="muted"><Stars note={a.note} size={12} /> · {a.prenom || t('rv.anon')} · {new Date(a.date).toLocaleDateString()}{a.verifie ? ` · ${t('rv.verified')}` : ''}{a.taille ? ` · ${t(`rv.fit.${a.taille}`)}` : ''}</small>
      {a.texte && <p className="small">{a.texte}</p>}
    </div>
  );

  return (
    <div className="cra">
      <section className="panel glass">
        <h2>{t('rva.pending')} <span className="badge-inline">{pending.length}</span></h2>
        {pending.length === 0 ? <p className="muted small">{t('rva.nonePending')}</p> : (
          <ul className="cra-list">
            {pending.map((a) => (
              <li key={a.id} className="cra-item">
                {row(a)}
                <input placeholder={t('cra.reasonPh')} value={motifs[a.id] ?? ''} onChange={(e) => setMotifs({ ...motifs, [a.id]: e.target.value })} />
                <div className="cra-actions">
                  <button className="btn small primary" onClick={() => { decide(a, 'publie'); notify(t('cra.approved')); }}><Check size={14} /> {t('cra.approve')}</button>
                  <button className="btn small ghost" onClick={() => { decide(a, 'refuse', motifs[a.id]?.trim() || undefined); notify(t('cra.refused')); }}><X size={14} /> {t('cra.refuse')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel glass">
        <h2><Plus size={16} /> {t('rva.add')}</h2>
        <form className="rva-form" onSubmit={add}>
          <select value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} required aria-label={t('rva.product')}>
            <option value="">{t('rva.product')}</option>
            {products.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
          <select value={f.note} onChange={(e) => setF({ ...f, note: +e.target.value })} aria-label={t('rv.note')}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
          </select>
          <select value={f.taille} onChange={(e) => setF({ ...f, taille: e.target.value as Ressenti | '' })} aria-label={t('rv.size')}>
            <option value="">{t('rv.size')} —</option>
            {(['petit', 'juste', 'grand'] as Ressenti[]).map((r) => <option key={r} value={r}>{t(`rv.fit.${r}`)}</option>)}
          </select>
          <input value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} placeholder={t('rv.namePh')} maxLength={30} />
          <textarea rows={2} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} placeholder={t('rv.textPh')} maxLength={500} />
          <label className="small"><input type="checkbox" checked={f.verifie} onChange={(e) => setF({ ...f, verifie: e.target.checked })} /> {t('rva.verified')}</label>
          <button className="btn small primary" type="submit" disabled={!f.product}><Plus size={14} /> {t('rva.addBtn')}</button>
        </form>
      </section>

      <section className="panel glass">
        <h2>{t('rva.published')} <span className="badge-inline">{pub.length}</span></h2>
        {pub.length === 0 ? <p className="muted small">{t('rv.none')}</p> : (
          <ul className="cra-list compact">
            {pub.map((a) => (
              <li key={a.id} className="cra-item">
                {row(a)}
                <button className="icon-btn" onClick={() => removeAvis(a.id)} aria-label={t('rva.remove')}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
        <p className="fineprint-row">
          <button className="btn small primary" onClick={download}><Download size={15} /> {t('rva.download')}</button>
        </p>
        <p className="muted small">{t('rva.publishHow')}</p>
      </section>
    </div>
  );
}
