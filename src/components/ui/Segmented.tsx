import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Sélecteur segmenté avec un curseur qui glisse sous l'option choisie
 * (Femme / Homme, langue, thème…). Remplace les rangées de puces quand il n'y a que 2 à 4 choix.
 */
export default function Segmented<T extends string>({
  value, options, onChange, label, size = 'md',
}: {
  value: T;
  options: { id: T; label: ReactNode; icon?: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  size?: 'sm' | 'md';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
      if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ref.current) ro?.observe(ref.current);
    return () => ro?.disconnect();
  }, [value, options.length]);
  return (
    <div className={`seg seg-${size}`} role="radiogroup" aria-label={label} ref={ref}>
      {thumb && <span className="seg-thumb" style={{ transform: `translateX(${thumb.x}px)`, width: thumb.w }} aria-hidden />}
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className={o.id === value ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.icon}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
