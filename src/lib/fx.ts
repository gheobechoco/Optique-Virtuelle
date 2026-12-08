/**
 * Effets « premium » discrets : sons synthétisés (aucun fichier à télécharger), confettis,
 * éclats de cœurs, article qui vole vers le panier, petites notifications.
 * Tout est coupé si l'utilisateur a demandé moins d'animations ; le son se règle dans les préférences.
 */

const SOUND_KEY = 'ov-son';
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!soundOn()) return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Une note douce de type cloche : sinus + harmonique légère, attaque rapide, longue extinction. */
function bell(ac: AudioContext, out: AudioNode, freq: number, at: number, dur = 0.9, gain = 0.12) {
  for (const [mult, g] of [[1, 1], [2.01, 0.18], [3.98, 0.05]] as const) {
    const o = ac.createOscillator();
    const v = ac.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    v.gain.setValueAtTime(0, at);
    v.gain.linearRampToValueAtTime(gain * g, at + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, at + dur * (mult === 1 ? 1 : 0.5));
    o.connect(v).connect(out);
    o.start(at);
    o.stop(at + dur + 0.05);
  }
}

export type Sfx = 'add' | 'fav' | 'success' | 'soft';

/** Sons réservés aux moments qui comptent : ajout au panier, favori, réussite. */
export function sfx(kind: Sfx) {
  const ac = audio();
  if (!ac) return;
  const out = ac.createGain();
  out.gain.value = 0.7;
  // Léger écho pour un rendu « salle feutrée »
  const delay = ac.createDelay();
  delay.delayTime.value = 0.13;
  const fb = ac.createGain();
  fb.gain.value = 0.18;
  out.connect(ac.destination);
  out.connect(delay).connect(fb).connect(delay);
  fb.connect(ac.destination);
  const t = ac.currentTime + 0.01;
  if (kind === 'add') {
    bell(ac, out, 880, t, 0.5, 0.09);
    bell(ac, out, 1318.5, t + 0.07, 0.6, 0.07);
  } else if (kind === 'fav') {
    bell(ac, out, 1046.5, t, 0.45, 0.06);
    bell(ac, out, 1568, t + 0.06, 0.5, 0.05);
  } else if (kind === 'soft') {
    bell(ac, out, 659.3, t, 0.4, 0.05);
  } else {
    // Arpège majeur montant (do – mi – sol – do – mi)
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(ac, out, f, t + i * 0.085, 1.2, 0.09));
  }
}

/* ---------- Confettis ---------- */

const COLORS = ['#b8955a', '#e0c48c', '#1e3a5f', '#d2344a', '#1f7a3a', '#f2a541', '#ffffff'];

/** Pluie de confettis plein écran (canvas temporaire). `power` : 1 = grande fête, 0.4 = discret. */
export function confetti(power = 1, origin?: { x: number; y: number }) {
  if (reduced() || typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.className = 'fx-canvas';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth;
  const H = innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  if (!g) return c.remove();
  g.scale(dpr, dpr);
  const n = Math.round(160 * power);
  const ox = origin?.x ?? W / 2;
  const oy = origin?.y ?? H * 0.35;
  const parts = Array.from({ length: n }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const v = (6 + Math.random() * 9) * (0.7 + power * 0.3);
    return {
      x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      w: 5 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[(Math.random() * COLORS.length) | 0], round: Math.random() < 0.25,
    };
  });
  const start = performance.now();
  const LIFE = 2600;
  const frame = (now: number) => {
    const k = (now - start) / LIFE;
    g.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.32;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.max(0, k - 0.6) / 0.4);
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.color;
      if (p.round) {
        g.beginPath();
        g.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
      }
      g.restore();
    }
    if (k < 1) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Petite gerbe de cœurs autour d'un bouton (favori). */
export function heartBurst(el: Element | null) {
  if (!el || reduced()) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 7; i++) {
    const s = document.createElement('span');
    s.className = 'fx-heart';
    s.textContent = '♥';
    s.style.left = `${r.left + r.width / 2}px`;
    s.style.top = `${r.top + r.height / 2}px`;
    document.body.appendChild(s);
    const a = (i / 7) * Math.PI * 2;
    const d = 26 + Math.random() * 14;
    s.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 10}px)) scale(1)`, opacity: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(.2,.7,.3,1)' },
    ).onfinish = () => s.remove();
  }
}

/** L'image de l'article s'envole jusqu'à l'icône du panier. */
export function flyToCart(from: Element | null | undefined) {
  const cart = document.querySelector('.cart-btn');
  if (!cart) return;
  const pulse = () => cart.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  const img = from instanceof HTMLImageElement ? from : from?.querySelector('img');
  if (!img || reduced()) return void pulse();
  const a = img.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  if (!a.width) return void pulse();
  const ghost = img.cloneNode() as HTMLImageElement;
  ghost.className = 'fx-fly';
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const s = Math.max(0.08, 28 / a.width);
  ghost.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1, borderRadius: '16px' },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.35 - 60}px) scale(${(1 + s) / 2.2})`, opacity: 0.95, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.2, borderRadius: '50%' },
    ],
    { duration: 720, easing: 'cubic-bezier(.5,0,.2,1)' },
  ).onfinish = () => {
    ghost.remove();
    pulse();
  };
}

/* ---------- Notifications ---------- */

/** `text` et `action.label` sont des clés de traduction quand `i18n` est vrai. */
export interface ToastMsg { id: number; text: string; i18n?: boolean; action?: { label: string; run: () => void }; tone?: 'ok' | 'info' }
type Listener = (t: ToastMsg) => void;
const listeners = new Set<Listener>();
let nextId = 1;
export function toast(text: string, action?: ToastMsg['action'], tone: ToastMsg['tone'] = 'ok', i18n = false) {
  const msg = { id: nextId++, text, action, tone, i18n };
  listeners.forEach((l) => l(msg));
}
export function onToast(l: Listener) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Événement global « ouvrir le panier » (depuis une notification). */
export const OPEN_CART = 'ov-open-cart';
