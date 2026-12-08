/** Logos de marques : WhatsApp dessiné à la main, réseaux sociaux en images (public/icones/). */
export function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="brand-ico" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path fill="#25D366" d="M16 2.5C8.5 2.5 2.5 8.5 2.5 16c0 2.5.7 4.9 1.9 6.9L2.5 29.5l6.8-1.8c2 1.1 4.3 1.8 6.7 1.8 7.5 0 13.5-6 13.5-13.5S23.5 2.5 16 2.5z" />
      <path fill="#fff" d="M11.6 9.2c-.3-.7-.6-.7-.9-.7h-.8c-.3 0-.7.1-1.1.5-.4.4-1.4 1.4-1.4 3.4s1.5 3.9 1.7 4.2c.2.3 2.8 4.5 7 6.1 3.5 1.4 4.2 1.1 4.9 1 .8-.1 2.4-1 2.8-1.9.3-.9.3-1.7.2-1.9-.1-.2-.4-.3-.8-.5s-2.4-1.2-2.7-1.3c-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.3 1.6-.2.3-.5.3-.9.1-.4-.2-1.7-.6-3.2-2-1.2-1-2-2.3-2.2-2.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.3-.4.4-.7.1-.3.1-.5 0-.7-.1-.2-.8-2.1-1.2-2.8z" />
    </svg>
  )
}

export type Reseau = 'facebook' | 'instagram' | 'tiktok' | 'linkedin' | 'google-maps'

const NOMS: Record<Reseau, string> = {
  facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn', 'google-maps': 'Google Maps',
}

export function SocialIcon({ name, size = 20 }: { name: Reseau; size?: number }) {
  return (
    <img className="brand-ico" src={`${import.meta.env.BASE_URL}icones/${name}.webp`} width={size} height={size}
      alt={NOMS[name]} loading="lazy" decoding="async" />
  )
}

/** Lien « Voir sur Google Maps » pour une adresse en texte. */
export function mapsLink(adresse: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`
}
