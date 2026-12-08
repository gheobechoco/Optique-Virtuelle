import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, QrCode, Share2 } from 'lucide-react';
import Hint from '../ui/Hint';
import { useT } from '../../i18n';
import { codeLink, drawCard, hasMeasures, qrMatrix, qrPath } from '../../lib/codeMesures';
import { loadJson, saveJson } from '../../lib/lien';
import { filledCount, type Measures } from '../../lib/sizing';

const NOM = 'ov-mes-nom';

/**
 * « Mon code mesures » : un QR code (et un lien) qui porte tout le carnet de mesures.
 * La cliente le montre à n'importe quel tailleur ; il le scanne et voit les mesures sans tout reprendre.
 */
export default function MeasureCode({ m }: { m: Measures }) {
  const { t } = useT();
  const [nom, setNom] = useState(() => loadJson<string>(NOM, ''));
  const [copied, setCopied] = useState(false);
  useEffect(() => saveJson(NOM, nom), [nom]);

  const ok = hasMeasures(m);
  const link = useMemo(() => (ok ? codeLink(m, nom) : ''), [m, nom, ok]);
  const mat = useMemo(() => (link ? qrMatrix(link) : null), [link]);
  if (!ok || !mat) return <p className="muted small">{t('mc.empty')}</p>;

  const card = () => drawCard(mat, {
    title: nom.trim() ? t('mc.cardTitle', { name: nom.trim() }) : t('mc.cardTitleAnon'),
    sub: [m.by && t('mc.cardBy', { by: m.by }), m.date && new Date(m.date).toLocaleDateString(), t('mc.cardCount', { n: filledCount(m) })].filter(Boolean).join(' · '),
    scan: t('mc.cardScan'),
  });
  const fileName = `mesures${nom.trim() ? '-' + nom.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') : ''}.png`;
  const download = () => {
    const a = document.createElement('a');
    a.href = card().toDataURL('image/png');
    a.download = fileName;
    a.click();
  };
  // Partage natif (WhatsApp, etc.) avec l'image ; sinon lien WhatsApp avec le lien du code
  const share = async () => {
    const text = `${t('mc.shareText')}\n${link}`;
    try {
      const blob = await new Promise<Blob | null>((r) => card().toBlob(r, 'image/png'));
      const file = blob && new File([blob], fileName, { type: 'image/png' });
      if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  const n = mat.length + 8;
  return (
    <div className="mc">
      <h4><QrCode size={16} /> {t('mc.title')} <Hint>{t('mc.hint')}</Hint></h4>
      <div className="mc-body">
        <svg className="mc-qr" viewBox={`-4 -4 ${n} ${n}`} role="img" aria-label={t('mc.title')} shapeRendering="crispEdges">
          <rect x={-4} y={-4} width={n} height={n} fill="#fff" />
          <path d={qrPath(mat)} fill="#000" />
        </svg>
        <div className="mc-side">
          <label>
            <span>{t('mc.name')}</span>
            <input value={nom} maxLength={30} onChange={(e) => setNom(e.target.value)} placeholder="Rachelle" />
          </label>
          <div className="mb-actions">
            <button className="btn small primary" onClick={share}><Share2 size={14} /> {t('mc.share')}</button>
            <button className="btn small" onClick={download}><Download size={14} /> {t('mc.download')}</button>
            <button className="btn small ghost" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t('mc.copied') : t('mc.copyLink')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
