import { useState } from 'react';
import { Check, Printer } from 'lucide-react';
import { useT } from '../../i18n';
import { posterA4 } from '../../lib/affiche';

/** Télécharge une affiche A4 avec un grand QR code (boutique, atelier, stand de marché). */
export default function PosterButton({ title, subtitle, steps, link, shop, contact, file = 'affiche-qr.png', className = 'btn small' }: {
  title: string; subtitle: string; steps: string[]; link: string; shop: string; contact?: string; file?: string; className?: string;
}) {
  const { t } = useT();
  const [done, setDone] = useState(false);
  const make = async () => {
    const blob = await posterA4({ title, subtitle, steps, link, shop, contact });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <button className={className} onClick={make}>
      {done ? <Check size={14} /> : <Printer size={14} />} {t('poster.download')}
    </button>
  );
}
