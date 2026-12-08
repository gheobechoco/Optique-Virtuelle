import Hint from '../ui/Hint';
import { CalendarHeart, ShoppingBag } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { orderBefore, upcoming } from '../../lib/fetes';

/** Calendrier des fêtes : date, « commandez avant le… » et accès aux tenues disponibles à temps. */
export default function FetesCalendar({ onShop }: { onShop: () => void }) {
  const { t } = useT();
  const today = new Date().toISOString().slice(0, 10);
  const list = upcoming().slice(0, 6);
  const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  return (
    <section className="panel glass sc-fetes">
      <h3><CalendarHeart size={18} /> {t('fete.title')}</h3>
      <ul>
        {list.map((f) => {
          const ob = orderBefore(f.date);
          const late = ob.surMesure < today;
          return (
            <li key={`${f.id}${f.date}`}>
              <div>
                <strong>{t(`fete.${f.id}` as TKey)}</strong>
                <small className="muted">{fmt(f.date)}{f.approx ? ` (${t('fete.approx')})` : ''}</small>
                <small className={late ? 'fete-late' : 'fete-ok'}>
                  {late ? t('fete.lateSm') : t('fete.beforeSm', { date: fmt(ob.surMesure) })} · {t('fete.beforePret', { date: fmt(ob.pret) })}
                </small>
              </div>
              <button className="btn tiny" onClick={() => { try { sessionStorage.setItem('ov-event-date', f.date); } catch { /* */ } onShop(); }} title={t('fete.see')}>
                <ShoppingBag size={13} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="fineprint-row">{t('ux.more')} <Hint>{t('fete.note')}</Hint></p>
    </section>
  );
}
