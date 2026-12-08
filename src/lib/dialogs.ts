/**
 * Accessibilité des fenêtres, pour tout le site, sans toucher à chaque composant :
 *  - Échap ferme la fenêtre du dessus (clic sur son bouton marqué `data-close`) ;
 *  - une fenêtre `aria-modal="true"` reçoit le focus à l'ouverture, le garde (Tab / Maj+Tab tournent
 *    à l'intérieur) et le rend à l'élément d'origine à la fermeture.
 */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const visible = (el: Element) => !!(el as HTMLElement).offsetParent || getComputedStyle(el).position === 'fixed';
const top = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].filter(visible).pop();

export function installDialogA11y() {
  const opener = new WeakMap<HTMLElement, Element | null>();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      const dlg = top('[role="dialog"]');
      const close = dlg?.querySelector<HTMLElement>('[data-close]');
      if (close) {
        e.preventDefault();
        close.click();
      }
      return;
    }
    if (e.key !== 'Tab') return;
    const modal = top('[aria-modal="true"]');
    if (!modal) return;
    const items = [...modal.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const inside = modal.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  });

  new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        const modal = n.matches('[aria-modal="true"]') ? n : n.querySelector<HTMLElement>('[aria-modal="true"]');
        if (!modal || opener.has(modal)) return;
        opener.set(modal, document.activeElement);
        requestAnimationFrame(() => {
          if (modal.contains(document.activeElement)) return; // le composant a déjà placé le focus
          const target = modal.querySelector<HTMLElement>('[autofocus]') ?? modal.querySelector<HTMLElement>('[data-close]') ?? modal.querySelector<HTMLElement>(FOCUSABLE);
          target?.focus({ preventScroll: true });
        });
      });
      r.removedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        const modal = n.matches('[aria-modal="true"]') ? n : n.querySelector<HTMLElement>('[aria-modal="true"]');
        const back = modal && opener.get(modal);
        if (back instanceof HTMLElement && document.contains(back)) back.focus({ preventScroll: true });
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
