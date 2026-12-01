/** Retour haptique léger (Android/Chrome). Ignoré si non pris en charge ou si l'utilisateur réduit les animations. */
export function haptic(pattern: number | number[] = 15) {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
