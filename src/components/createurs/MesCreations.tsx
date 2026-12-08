import { useRef, useState } from 'react';
import { Camera, Eye, Heart, ImagePlus, MessageCircle, Save, Shirt, Trash2, Upload, X } from 'lucide-react';
import { useT } from '../../i18n';
import { price } from '../../lib/format';
import { toast } from '../../lib/fx';
import {
  compressImage, deposer, likeCount, motifOf, monAtelier, probeVideo, putMedia, saveMonProfil, statsOf, statutOf, supprimer,
  useCreateurs, VIDEO_MAX_MB, VIDEO_MAX_S, type Media,
} from '../../lib/creations';
import { MediaThumb } from './parts';

interface Pending { file: File; kind: 'image' | 'video'; preview: string }
const MAX_MEDIA = 4;

/**
 * « Mes créations » dans l'espace atelier : le tailleur publie ses photos et vidéos (≤ 30 s),
 * qui passent par la validation de la boutique avant d'apparaître dans le fil.
 * Démonstration sans serveur : tout reste sur ce téléphone.
 */
export default function MesCreations({ hasProfile }: { hasProfile: boolean }) {
  const { t } = useT();
  const s = useCreateurs();
  const [profil, setProfil] = useState(s.profil);
  const [files, setFiles] = useState<Pending[]>([]);
  const [titre, setTitre] = useState('');
  const [texte, setTexte] = useState('');
  const [prix, setPrix] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    setErr('');
    const next = [...files];
    for (const f of Array.from(list ?? [])) {
      if (next.length >= MAX_MEDIA) { setErr(t('mc.tooMany', { n: MAX_MEDIA })); break; }
      const kind = f.type.startsWith('video/') ? 'video' : f.type.startsWith('image/') ? 'image' : null;
      if (!kind) continue;
      if (kind === 'video' && f.size > VIDEO_MAX_MB * 1024 * 1024) { setErr(t('mc.videoBig', { mb: VIDEO_MAX_MB })); continue; }
      next.push({ file: f, kind, preview: URL.createObjectURL(f) });
    }
    setFiles(next);
  };
  const remove = (i: number) => { URL.revokeObjectURL(files[i].preview); setFiles(files.filter((_, k) => k !== i)); };

  const submit = async () => {
    if (!files.length || !titre.trim() || !ok) return setErr(t('mc.need'));
    setBusy(true);
    setErr('');
    try {
      const media: Media[] = [];
      for (const f of files) {
        if (f.kind === 'image') {
          media.push({ type: 'image', src: await putMedia(await compressImage(f.file)) });
        } else {
          const { duration, poster } = await probeVideo(f.file);
          if (duration > VIDEO_MAX_S + 0.5) throw new Error(t('mc.videoLong', { s: VIDEO_MAX_S }));
          media.push({ type: 'video', src: await putMedia(f.file), poster: poster ? await putMedia(poster) : undefined });
        }
      }
      const tags = (texte.match(/#[\p{L}\d-]+/gu) ?? []).map((x) => x.slice(1).toLowerCase());
      deposer({ titre: titre.trim(), texte: texte.replace(/#[\p{L}\d-]+/gu, '').trim(), prixDes: +prix || undefined, media, tags });
      files.forEach((f) => URL.revokeObjectURL(f.preview));
      setFiles([]); setTitre(''); setTexte(''); setPrix(''); setOk(false);
      toast(t('mc.sent'));
    } catch (e) {
      setErr(e instanceof Error && e.message !== 'video' ? e.message : t('mc.fail'));
    } finally {
      setBusy(false);
    }
  };

  const setAvatar = async (f?: File) => {
    if (!f) return;
    try {
      const src = await putMedia(await compressImage(f, 320));
      const next = { ...profil, avatar: src };
      setProfil(next);
      saveMonProfil(next);
    } catch { setErr(t('mc.fail')); }
  };

  const me = monAtelier(s);
  return (
    <article className="panel glass mc">
      <h2><Camera size={18} /> {t('mc.title')}</h2>
      <p className="muted small">{t('mc.intro')}</p>

      <details className="mc-profile" open={!s.profil.quartier}>
        <summary>{t('mc.profile')}</summary>
        <div className="mc-avatar-row">
          <button type="button" className="mc-avatar" onClick={() => avatarInput.current?.click()} aria-label={t('mc.avatar')}>
            <MediaThumb m={{ type: 'image', src: profil.avatar ?? '' }} />
            <ImagePlus size={16} />
          </button>
          <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => setAvatar(e.target.files?.[0])} />
          <small className="muted">{t('mc.avatar')}</small>
        </div>
        <div className="nt-row">
          <label><span>{t('mc.city')}</span><input value={profil.ville} onChange={(e) => setProfil({ ...profil, ville: e.target.value })} /></label>
          <label><span>{t('mc.district')}</span><input value={profil.quartier} onChange={(e) => setProfil({ ...profil, quartier: e.target.value })} placeholder="Nzeng-Ayong" /></label>
        </div>
        <label><span>{t('mc.bio')}</span><textarea rows={2} maxLength={160} value={profil.bio} onChange={(e) => setProfil({ ...profil, bio: e.target.value })} placeholder={t('mc.bioPh')} /></label>
        <label><span>{t('mc.specialties')}</span><input value={profil.specialites} onChange={(e) => setProfil({ ...profil, specialites: e.target.value })} placeholder={t('mc.specialtiesPh')} /></label>
        <button className="btn small" onClick={() => { saveMonProfil(profil); toast(t('mc.profileSaved')); }}><Save size={14} /> {t('at.save')}</button>
      </details>

      {!hasProfile ? (
        <p className="error small">{t('mc.needProfile')}</p>
      ) : (
        <div className="mc-form">
          <h3>{t('mc.new')}</h3>
          <div className="mc-files">
            {files.map((f, i) => (
              <span key={f.preview} className="mc-file">
                {f.kind === 'image' ? <img src={f.preview} alt="" /> : <video src={f.preview} muted playsInline />}
                {f.kind === 'video' && <span className="cr-play">▶</span>}
                <button type="button" onClick={() => remove(i)} aria-label={t('mc.removeFile')}><X size={14} /></button>
              </span>
            ))}
            {files.length < MAX_MEDIA && (
              <button type="button" className="mc-add" onClick={() => input.current?.click()}>
                <Upload size={20} /><small>{t('mc.addMedia')}</small>
              </button>
            )}
            <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          </div>
          <p className="muted small">{t('mc.mediaHint', { n: MAX_MEDIA, s: VIDEO_MAX_S })}</p>
          <label><span>{t('mc.titleField')}</span><input value={titre} maxLength={60} onChange={(e) => setTitre(e.target.value)} placeholder={t('mc.titlePh')} /></label>
          <label><span>{t('mc.text')}</span><textarea rows={3} maxLength={400} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={t('mc.textPh')} /></label>
          <label><span>{t('mc.price')}</span><input type="number" inputMode="numeric" min={0} step={500} value={prix} onChange={(e) => setPrix(e.target.value)} placeholder="25000" /></label>
          <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> <span>{t('mc.consent')}</span></label>
          {err && <p className="error small">{err}</p>}
          <button className="btn primary" onClick={submit} disabled={busy}><Upload size={15} /> {busy ? t('mc.sending') : t('mc.submit')}</button>
        </div>
      )}

      {s.mine.length > 0 && (
        <>
          <h3>{t('mc.mine')}</h3>
          <ul className="mc-list">
            {s.mine.map((c) => {
              const st = statutOf(c, s);
              const n = statsOf(c.id, s);
              return (
                <li key={c.id}>
                  <a href={st === 'publiee' ? `#fil/p/${c.id}` : undefined}><MediaThumb m={c.media[0]} alt={c.titre} /></a>
                  <div>
                    <strong>{c.titre}</strong>
                    {c.prixDes ? <small className="muted"> · {price(c.prixDes)}</small> : null}
                    <span className={`mc-status ${st}`}>{t(`mc.st.${st}`)}</span>
                    {st === 'refusee' && motifOf(c, s) && <small className="muted">{t('mc.reason', { r: motifOf(c, s)! })}</small>}
                    {st === 'publiee' && (
                      <span className="mc-stats">
                        <span title={t('mc.views')}><Eye size={13} /> {n.vues}</span>
                        <span title={t('cr.likesShort')}><Heart size={13} /> {likeCount(c, s)}</span>
                        <span title={t('mc.requests')}><Shirt size={13} /> {n.demandes}</span>
                        <span title={t('mc.contacts')}><MessageCircle size={13} /> {n.contacts}</span>
                      </span>
                    )}
                  </div>
                  <button className="icon-btn" onClick={() => { if (confirm(t('mc.confirmDelete'))) void supprimer(c.id); }} aria-label={t('mc.delete')}><Trash2 size={16} /></button>
                </li>
              );
            })}
          </ul>
          <a className="btn small ghost" href={`#fil/a/${me.id}`}>{t('mc.seeProfile')}</a>
        </>
      )}
      <p className="fineprint-row muted small">{t('mc.demo')}</p>
    </article>
  );
}
