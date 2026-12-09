import { useMemo, useState } from 'react';
import { BadgeCheck, LocateFixed, MapPin, Navigation, Ruler, Scissors, Shirt } from 'lucide-react';
import Hint from '../ui/Hint';
import { WhatsAppIcon } from '../ui/Brand';
import { useT, type TKey } from '../../i18n';
import { ateliers, useCreateurs } from '../../lib/creations';
import { byDistance, formatKm, type Point } from '../../lib/proximite';
import { CITIES } from '../../lib/weather';
import { filledCount, loadMeasures } from '../../lib/sizing';
import { measuresText } from '../../lib/mesuresTexte';
import { waLink } from '../../lib/lien';
import { AtelierAvatar } from './parts';

const GABON = CITIES.slice(0, 4);
const SERVICES = ['surmesure', 'retouches', 'mesures', 'domicile'] as const;
type Service = (typeof SERVICES)[number];

/**
 * « Trouver un couturier près de chez moi » : les ateliers inscrits, triés du plus proche au plus loin.
 * La position vient du téléphone (ou d'une ville choisie) et n'est envoyée nulle part.
 */
export default function Couturiers() {
  const { t, lang } = useT();
  const s = useCreateurs();
  const [from, setFrom] = useState<(Point & { label: string }) | null>(null);
  const [msg, setMsg] = useState('');
  const [service, setService] = useState<Service | null>(null);
  const hasMes = filledCount(loadMeasures()) > 0;

  const list = useMemo(() => {
    const all = ateliers(s).filter((a) => !service || a.services?.includes(service));
    return byDistance(all, from);
  }, [s, from, service]);
  const allExamples = list.length > 0 && list.every((a) => a.exemple);

  const locate = () => {
    if (!navigator.geolocation) return setMsg(t('ct.geoNo'));
    setMsg(t('pa.geoWait'));
    navigator.geolocation.getCurrentPosition(
      (p) => { setFrom({ lat: p.coords.latitude, lng: p.coords.longitude, label: t('ct.here') }); setMsg(''); },
      () => setMsg(t('ct.geoNo')),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };

  return (
    <section className="couturiers">
      <div className="hero compact">
        <p className="eyebrow"><Scissors size={14} /> {t('ct.eyebrow')}</p>
        <h1>{t('ct.title')} <Hint>{t('ct.hint')}</Hint></h1>
      </div>

      <div className="ct-where panel glass">
        <button className="btn primary" onClick={locate}><LocateFixed size={16} /> {t('ct.locate')}</button>
        <select aria-label={t('ct.city')} value={from && from.label !== t('ct.here') ? from.label : ''} onChange={(e) => {
          const c = GABON.find((x) => x.name === e.target.value);
          setFrom(c ? { lat: c.lat, lng: c.lon, label: c.name } : null);
        }}>
          <option value="">{t('ct.city')}</option>
          {GABON.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
        {msg && <p className="small muted">{msg}</p>}
        {from && <p className="small muted"><MapPin size={13} /> {t('ct.from', { where: from.label })}</p>}
        <div className="chips ct-chips" role="group" aria-label={t('ct.service')}>
          {SERVICES.map((k) => (
            <button key={k} className={service === k ? 'chip on' : 'chip'} aria-pressed={service === k} onClick={() => setService(service === k ? null : k)}>{t(`ct.s.${k}` as TKey)}</button>
          ))}
        </div>
      </div>

      {allExamples && <p className="fil-demo">{t('ct.demo')}</p>}
      {list.length === 0 && <p className="muted">{t('ct.none')}</p>}

      <ul className="ct-list">
        {list.map((a) => {
          const hello = t('ct.helloMsg', { name: a.nom });
          return (
            <li key={a.id} className="panel glass ct-item">
              <div className="ct-head">
                <AtelierAvatar a={a} size={48} />
                <div>
                  <strong>{a.nom} {a.verifie && <BadgeCheck size={15} className="ct-verified" aria-label={t('ct.verified')} />}</strong>
                  <small className="muted">{[a.quartier, a.ville].filter(Boolean).join(', ')}</small>
                  {a.exemple && <span className="rv-badge wait">{t('ct.example')}</span>}
                </div>
                {a.km != null && <b className="ct-km">{formatKm(a.km, lang)}</b>}
              </div>
              {(a.specialites.length > 0 || a.services?.length) && (
                <p className="ps-tags">
                  {a.services?.map((k) => <span key={k}>{t(`ct.s.${k}` as TKey)}</span>)}
                  {a.specialites.map((x) => <span key={x}>{x}</span>)}
                </p>
              )}
              <div className="ct-actions">
                {a.tel && <a className="btn small primary" href={waLink(a.tel, hello)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={14} /> {t('ct.contact')}</a>}
                {a.tel && hasMes && (
                  <a className="btn small" href={waLink(a.tel, `${hello}\n\n${measuresText(loadMeasures(), t)}`)} target="_blank" rel="noopener noreferrer"><Ruler size={14} /> {t('ct.sendMes')}</a>
                )}
                {a.lat != null && (
                  <a className="btn small ghost" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`} target="_blank" rel="noopener noreferrer"><Navigation size={14} /> {t('ct.route')}</a>
                )}
                <a className="btn small ghost" href={`#fil/a/${encodeURIComponent(a.id)}`}><Shirt size={14} /> {t('ct.works')}</a>
              </div>
              {!a.tel && <small className="muted">{t('ct.noTel')}</small>}
            </li>
          );
        })}
      </ul>

      <aside className="fil-pro glass">
        <Scissors size={18} />
        <span>{t('ct.pro')}</span>
        <a className="btn small" href="#partenaire">{t('pa.link')}</a>
      </aside>
    </section>
  );
}
