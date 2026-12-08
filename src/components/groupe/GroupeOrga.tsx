import { useState } from 'react';
import { BellRing, Copy, Check, ClipboardPaste, Plus, Share2, Trash2 } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { price } from '../../lib/format';
import { dataLink, shortId, waLink } from '../../lib/lien';
import { MEASURE_KEYS } from '../../lib/sizing';
import { loadGroupes, merge, parseParticipants, saveGroupes, type Groupe, type GroupeOrga as GO } from '../../lib/groupe';
import { WhatsAppIcon } from '../ui/Brand'

const blank = (): Groupe => ({ k: 'groupe', id: shortId(), titre: '', atelier: '', tissu: '', options: [['', 0]], org: { nom: '', tel: '' } });

/**
 * Commandes de groupe côté organisateur (dans « Mon espace ») : créer le groupe, partager le lien,
 * coller les fiches reçues, cocher qui a payé, relancer les retardataires, envoyer le récapitulatif à l'atelier.
 */
export default function GroupeOrga() {
  const { t } = useT();
  const [list, setList] = useState<GO[]>(loadGroupes);
  const [draft, setDraft] = useState<Groupe | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const persist = (l: GO[]) => { setList(l); saveGroupes(l); };
  const cur = list.find((x) => x.groupe.id === open);

  if (draft) {
    const set = (p: Partial<Groupe>) => setDraft({ ...draft, ...p });
    const setOpt = (i: number, j: 0 | 1, v: string) =>
      set({ options: draft.options.map((o, k) => (k === i ? (j === 0 ? [v, o[1]] : [o[0], +v || 0]) : o)) as Groupe['options'] });
    const ok = draft.titre && draft.org.nom && draft.org.tel && draft.options.some(([l]) => l);
    return (
      <div className="groupe-form">
        <div className="nt-row">
          <label><span>{t('gr.title')}</span><input value={draft.titre} onChange={(e) => set({ titre: e.target.value })} placeholder={t('gr.titlePh')} /></label>
          <label><span>{t('gr.date')}</span><input type="date" value={draft.date ?? ''} onChange={(e) => set({ date: e.target.value || undefined })} /></label>
          <label><span>{t('gr.atelier')}</span><input value={draft.atelier} onChange={(e) => set({ atelier: e.target.value })} /></label>
          <label><span>{t('gr.fabric')}</span><input value={draft.tissu} onChange={(e) => set({ tissu: e.target.value })} placeholder={t('gr.fabricPh')} /></label>
          <label><span>{t('gr.orgName')}</span><input value={draft.org.nom} onChange={(e) => set({ org: { ...draft.org, nom: e.target.value } })} /></label>
          <label><span>{t('at.whatsapp')}</span><input type="tel" inputMode="tel" value={draft.org.tel} onChange={(e) => set({ org: { ...draft.org, tel: e.target.value } })} /></label>
          <label><span>{t('gr.limMesL')}</span><input type="date" value={draft.limMes ?? ''} onChange={(e) => set({ limMes: e.target.value || undefined })} /></label>
          <label><span>{t('gr.limPayL')}</span><input type="date" value={draft.limPay ?? ''} onChange={(e) => set({ limPay: e.target.value || undefined })} /></label>
        </div>
        <h4>{t('gr.options')}</h4>
        {draft.options.map(([l, p], i) => (
          <div key={i} className="at-line">
            <input value={l} onChange={(e) => setOpt(i, 0, e.target.value)} placeholder={t('gr.optionPh')} aria-label={t('gr.options')} />
            <input type="number" min={0} step={500} value={p || ''} onChange={(e) => setOpt(i, 1, e.target.value)} aria-label={t('at.lineAmount')} />
            <button className="icon-btn mini" onClick={() => set({ options: draft.options.filter((_, k) => k !== i) })} aria-label={t('at.removeLine')}><Trash2 size={14} /></button>
          </div>
        ))}
        <button className="btn small ghost" onClick={() => set({ options: [...draft.options, ['', 0]] })}><Plus size={14} /> {t('gr.addOption')}</button>
        <div className="mb-actions">
          <button className="btn primary" disabled={!ok} onClick={() => {
            const g = { ...draft, options: draft.options.filter(([l]) => l) };
            persist([{ groupe: g, participants: [] }, ...list]);
            setOpen(g.id);
            setDraft(null);
          }}>{t('at.save')}</button>
          <button className="btn ghost" onClick={() => setDraft(null)}>{t('esp.cancel')}</button>
        </div>
      </div>
    );
  }

  const update = (go: GO) => persist(list.map((x) => (x.groupe.id === go.groupe.id ? go : x)));

  return (
    <div className="groupe-orga">
      <p className="muted small">{t('gr.intro')}</p>
      <button className="btn small" onClick={() => setDraft(blank())}><Plus size={14} /> {t('gr.new')}</button>
      {list.length > 0 && (
        <div className="chips">
          {list.map((x) => (
            <button key={x.groupe.id} className={open === x.groupe.id ? 'chip active' : 'chip'} onClick={() => { setOpen(open === x.groupe.id ? null : x.groupe.id); setMsg(''); }}>
              {x.groupe.titre} ({x.participants.length})
            </button>
          ))}
        </div>
      )}
      {cur && (() => {
        const g = cur.groupe;
        const link = dataLink('groupe', g);
        const ps = cur.participants;
        const paid = ps.filter((p) => p.paye);
        const totalDu = ps.reduce((s, p) => s + (g.options[p.opt]?.[1] ?? 0), 0);
        const encaisse = paid.reduce((s, p) => s + (g.options[p.opt]?.[1] ?? 0), 0);
        const recap = [
          t('gr.recapHead', { title: g.titre }),
          ...ps.map((p) => `• ${p.nom} — ${g.options[p.opt]?.[0]} — ${MEASURE_KEYS.filter((k) => p.mes[k]).map((k) => `${t(`mb.${k}` as TKey)} ${p.mes[k]}`).join(', ')}${p.paye ? ' ✔' : ''}`),
          '',
          t('gr.recapMoney', { paid: price(encaisse), total: price(totalDu) }),
        ].join('\n');
        return (
          <div className="groupe-detail">
            <div className="mb-actions">
              <a className="btn primary small" href={waLink('', t('gr.shareMsg', { title: g.titre, link }))} target="_blank" rel="noopener noreferrer"><Share2 size={14} /> {t('gr.share')}</a>
              <button className="btn small ghost" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* */ } }}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {t('gr.copyLink')}
              </button>
            </div>
            <label className="gr-paste">
              <span>{t('gr.paste')}</span>
              <textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="OVG:…" />
            </label>
            <button className="btn small" disabled={!paste.trim()} onClick={() => {
              const found = parseParticipants(paste).filter((p) => p.g === g.id);
              update({ ...cur, participants: merge(ps, found) });
              setMsg(found.length ? t('gr.added', { n: found.length }) : t('gr.noneFound'));
              setPaste('');
            }}><ClipboardPaste size={14} /> {t('gr.addPasted')}</button>
            {msg && <p className="small at-notice">{msg}</p>}
            <p className="small"><strong>{t('gr.status', { n: ps.length, paid: paid.length })}</strong> · {t('gr.recapMoney', { paid: price(encaisse), total: price(totalDu) })}</p>
            {ps.length > 0 && (
              <table className="gr-table">
                <thead><tr><th>{t('order.name')}</th><th>{t('gr.choice')}</th><th>{t('at.measures')}</th><th>{t('gr.paid')}</th><th /></tr></thead>
                <tbody>
                  {ps.map((p, i) => (
                    <tr key={`${p.nom}${i}`}>
                      <td>{p.nom}</td>
                      <td>{g.options[p.opt]?.[0]}</td>
                      <td>{MEASURE_KEYS.filter((k) => p.mes[k]).length}</td>
                      <td><input type="checkbox" checked={!!p.paye} onChange={(e) => update({ ...cur, participants: ps.map((x, k) => (k === i ? { ...x, paye: e.target.checked } : x)) })} aria-label={t('gr.paid')} /></td>
                      <td>{!p.paye && p.tel && <a className="btn tiny ghost" href={waLink(p.tel, t('gr.remind', { name: p.nom, title: g.titre, amount: price(g.options[p.opt]?.[1] ?? 0) }))} target="_blank" rel="noopener noreferrer" title={t('gr.remindBtn')}><BellRing size={12} /></a>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mb-actions">
              <a className="btn small" href={waLink('', recap)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={14} /> {t('gr.sendAtelier')}</a>
              <button className="btn small ghost danger-text" onClick={() => { persist(list.filter((x) => x.groupe.id !== g.id)); setOpen(null); }}><Trash2 size={14} /> {t('gr.delete')}</button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
