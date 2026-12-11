import { useRef, useState, type ReactNode } from 'react';
import { cine, reduced } from '../../lib/fx';
import { haptic } from '../../lib/haptics';
import { useT } from '../../i18n';

/** Temps à maintenir avant de pouvoir relâcher (assez court pour ne pas agacer). */
const HOLD_MS = 750;

/**
 * Bouton « maintenir pour envoyer » : on appuie, la jauge se remplit, on relâche → le formulaire part.
 * L'envoi se fait au relâchement (geste de l'utilisatrice) pour que le navigateur laisse s'ouvrir WhatsApp.
 * Clavier, lecteur d'écran et « moins d'animations » : un simple clic suffit.
 */
export default function HoldButton({ form, disabled, className = '', children }: {
  form: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const [state, setState] = useState<'idle' | 'holding' | 'ready' | 'short'>('idle');
  const timer = useRef<number | null>(null);
  const calm = reduced();

  const submit = () => (document.getElementById(form) as HTMLFormElement | null)?.requestSubmit();
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  return (
    <button
      type={calm ? 'submit' : 'button'}
      form={form}
      disabled={disabled}
      className={`${className} hold hold-${state}`}
      style={{ '--hold': `${HOLD_MS}ms` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (calm || disabled || e.button !== 0) return;
        // Formulaire incomplet : on montre tout de suite ce qui manque, inutile de faire maintenir
        const f = document.getElementById(form) as HTMLFormElement | null;
        if (f && !f.checkValidity()) return void f.reportValidity();
        e.currentTarget.setPointerCapture(e.pointerId);
        setState('holding');
        cine('hold');
        haptic(10);
        timer.current = window.setTimeout(() => {
          setState('ready');
          haptic([20, 40, 20]);
        }, HOLD_MS);
      }}
      onPointerUp={() => {
        if (calm) return;
        if (state === 'ready') {
          setState('idle');
          submit();
        } else if (state === 'holding') {
          stop();
          setState('short');
        }
      }}
      onPointerCancel={() => { stop(); setState('idle'); }}
      onClick={(e) => {
        // Clavier (Entrée / Espace) ou assistance : pas de pointeur, envoi direct
        if (!calm && e.detail === 0) submit();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="hold-fill" aria-hidden />
      <span className="hold-label">{children}</span>
      {!calm && (
        <span className="hold-hint" aria-live="polite">
          {state === 'ready' ? t('hold.release') : state === 'short' ? t('hold.keep') : state === 'holding' ? t('hold.holding') : t('hold.how')}
        </span>
      )}
    </button>
  );
}
