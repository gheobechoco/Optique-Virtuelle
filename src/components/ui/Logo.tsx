import { useId } from 'react';

/**
 * Symbole Tissoir « L'arche » : arche de miroir de cabine découpée d'un losange de pagne,
 * dont la moitié droite (dorée) est le reflet. Source : docs/marque/logo-maitre.svg.
 */
export default function Logo({ size = 34, className = 'brand-mark' }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} width={size} height={size} viewBox="10 8 80 84" aria-hidden focusable="false">
      <mask id={`lm${id}`}>
        <rect x="0" y="0" width="100" height="100" fill="#fff" />
        <polygon points="50,34 64,56 50,78 36,56" fill="#000" />
      </mask>
      <path d="M22 88V40a28 28 0 0 1 56 0v48z" fill="var(--logo-arch)" mask={`url(#lm${id})`} />
      <polygon points="50,34 64,56 50,78" fill="var(--logo-gem)" />
    </svg>
  );
}
