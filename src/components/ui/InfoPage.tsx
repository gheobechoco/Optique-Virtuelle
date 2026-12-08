import { Clock, FileText, Mail, MapPin, MessageCircle, Phone, Scissors, ShieldCheck, Truck, Undo2, Wallet } from 'lucide-react';
import { BOUTIQUE, paymentLogo, whatsappNumber } from '../../data/boutique';
import { asset } from '../../data/wardrobe';
import { price } from '../../lib/format';
import { useT } from '../../i18n';
import { SocialIcon, WhatsAppIcon, mapsLink } from './Brand'

/**
 * Informations pratiques et légales de la boutique (contact, livraison, paiement, retours,
 * conditions de vente, confidentialité). Contenu tiré de src/data/boutique.json.
 * Modèle à faire relire : il ne remplace pas un conseil juridique adapté à votre pays.
 */
export default function InfoPage() {
  const { t } = useT();
  const b = BOUTIQUE;
  const todo = <em className="todo">{t('info.todo')}</em>;
  return (
    <section className="info-page">
      <header>
        <p className="eyebrow">{b.nom}</p>
        <h1>{t('info.title')}</h1>
      </header>

      <div className="info-grid">
        <article className="panel glass" id="contact">
          <h2><MessageCircle size={18} /> {t('info.contact')}</h2>
          <ul className="info-list">
            <li><WhatsAppIcon size={15} /> {whatsappNumber ? <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">WhatsApp +{whatsappNumber}</a> : todo}</li>
            <li><Phone size={15} /> {b.telephone ? <a href={`tel:${b.telephone.replace(/\s/g, '')}`}>{b.telephone}</a> : todo}</li>
            <li><Mail size={15} /> {b.email ? <a href={`mailto:${b.email}`}>{b.email}</a> : todo}</li>
            <li>{b.adresse ? <SocialIcon name="google-maps" size={15} /> : <MapPin size={15} />} {b.adresse || b.ville ? [b.adresse, b.ville].filter(Boolean).join(', ') : todo}
              {b.adresse && <> · <a href={mapsLink([b.adresse, b.ville].filter(Boolean).join(', '))} target="_blank" rel="noopener noreferrer">{t('info.maps')}</a></>}</li>
            <li><Clock size={15} /> {b.horaires || todo}</li>
          </ul>
        </article>

        <article className="panel glass" id="livraison">
          <h2><Truck size={18} /> {t('info.delivery')}</h2>
          <table className="info-table">
            <thead><tr><th>{t('order.zone')}</th><th>{t('info.fee')}</th><th>{t('info.delay')}</th></tr></thead>
            <tbody>
              {b.livraison.map((z) => (
                <tr key={z.zone}><td>{z.zone}</td><td>{z.frais ? price(z.frais) : t('order.free')}</td><td>{z.delai}</td></tr>
              ))}
            </tbody>
          </table>
          {b.livraisonGratuiteDes > 0 && <p className="small">{t('info.freeFrom', { n: price(b.livraisonGratuiteDes) })}</p>}
        </article>

        <article className="panel glass" id="paiement">
          <h2><Wallet size={18} /> {t('info.payment')}</h2>
          <ul className="pay-logos">
            {b.paiements.map((p) => {
              const logo = paymentLogo(p);
              return <li key={p}>{logo && <img loading="lazy" decoding="async" src={asset(logo)} alt="" width={80} height={32} />}<span>{p}</span></li>;
            })}
          </ul>
          <p className="muted small">{t('info.paymentNote')}</p>
        </article>

        <article className="panel glass" id="retours">
          <h2><Undo2 size={18} /> {t('info.returns')}</h2>
          <p>{b.retours}</p>
        </article>

        <article className="panel glass wide" id="cgv">
          <h2>{t('info.cgv')}</h2>
          <ol className="info-cgv">
            <li>{t('cgv.1', { shop: b.nom })}</li>
            <li>{t('cgv.2')}</li>
            <li>{t('cgv.3')}</li>
            <li>{t('cgv.4')}</li>
            <li>{t('cgv.5')}</li>
            <li>{t('cgv.6')}</li>
          </ol>
          <p className="muted small">{t('info.legalNote')}</p>
        </article>

        <article className="panel glass wide" id="regles">
          <h2><Scissors size={18} /> {t('regle.title')}</h2>
          <p className="muted small">{t('regle.intro')}</p>
          <ol className="info-cgv">
            {(['1', '2', '3', '4', '5', '6', '7', '8'] as const).map((n) => <li key={n}>{t(`regle.${n}`)}</li>)}
          </ol>
        </article>

        <article className="panel glass wide" id="cgu">
          <h2><FileText size={18} /> {t('cgu.title')}</h2>
          <p className="todo-banner small">{t('cgu.draft')}</p>
          <ol className="info-cgv">
            {(['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const).map((n) => <li key={n}>{t(`cgu.${n}`)}</li>)}
          </ol>
        </article>

        <article className="panel glass wide" id="confidentialite">
          <h2><ShieldCheck size={18} /> {t('info.privacy')}</h2>
          <ul className="info-list bullets">
            <li>{t('privacy.1')}</li>
            <li>{t('privacy.2')}</li>
            <li>{t('privacy.3')}</li>
            <li>{t('privacy.4')}</li>
            <li>{t('privacy.5')}</li>
            <li>{t('privacy.6')}</li>
            <li>{t('privacy.7')}</li>
            <li>{t('privacy.8')}</li>
          </ul>
        </article>
      </div>
    </section>
  );
}
