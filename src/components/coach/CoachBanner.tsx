import { ChevronRight, CloudSun } from 'lucide-react';
import { useT, type TKey } from '../../i18n';
import { cachedForecast, isoDay } from '../../lib/weather';
import { climateOf } from '../../lib/style';

/** Bandeau « tenue du jour » : réutilise la dernière météo connue (aucune requête ni géolocalisation ici). */
export default function CoachBanner({ onOpen }: { onOpen: () => void }) {
  const { t } = useT();
  const f = cachedForecast();
  const d = f?.days.find((x) => x.date === isoDay());
  return (
    <button className="coach-banner glass" onClick={onOpen}>
      <CloudSun size={22} />
      <span>
        {f && d
          ? t('coach.banner', { city: f.place.name || '📍', temp: f.current.temp, tip: t(`coach.tip.${climateOf({ ...d, humidity: d.humidity ?? f.current.humidity })}` as TKey).split(':')[0] })
          : t('coach.eyebrow')}
      </span>
      <b>{t('coach.bannerCta')} <ChevronRight size={16} /></b>
    </button>
  );
}
