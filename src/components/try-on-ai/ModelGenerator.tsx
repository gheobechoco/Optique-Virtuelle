import { useState } from 'react';
import { UserRoundPlus, X } from 'lucide-react';
import { useT } from '../../i18n';

/**
 * Génère la photo d'un mannequin (texte → image) avec FLUX.1 [schnell]
 * (licence Apache 2.0 : images utilisables commercialement), via un espace
 * Hugging Face gratuit. Le mannequin porte une tenue de base unie et ajustée :
 * c'est la base idéale pour l'essayage virtuel qui suit.
 *
 * Les mannequins maison (Amara, Kofi) ont une description et une graine fixes :
 * le même visage revient d'une génération à l'autre, comme un mannequin
 * attitré qui porte tous les looks de la collection.
 */

interface Preset {
  label: string;
  person: string;
  basewear: string;
  seed: number;
}

const HOUSE: Record<string, Preset> = {
  amara: {
    label: 'Amara',
    person: 'young Black woman with medium brown skin, sleek straight black chin-length bob haircut with a side part, ' +
      'soft youthful face, large brown eyes, full lips, slim feminine figure with soft curves',
    basewear: 'a charcoal ribbed knit square-neck sports bra and matching charcoal ribbed bike shorts, barefoot',
    seed: 2026,
  },
  kofi: {
    label: 'Kofi',
    person: 'young Black man with dark brown skin, short curly black hair with a low fade, short neatly trimmed full beard, ' +
      'athletic muscular build, thin gold chain necklace',
    basewear: 'a heather grey cotton tank top and charcoal grey boxer briefs, barefoot',
    seed: 1960,
  },
};

const CUSTOM = {
  gender: { label: 'Genre', choices: { woman: 'Femme', man: 'Homme' } },
  skin: {
    label: 'Carnation',
    choices: { 'deep dark skin': 'Ébène', 'dark brown skin': 'Foncée', 'medium brown skin': 'Métissée', 'light olive skin': 'Mate', 'fair skin': 'Claire' },
  },
  body: {
    label: 'Morphologie',
    choices: { slim: 'Mince', 'average build': 'Moyenne', curvy: 'Pulpeuse', 'plus-size curvy': 'Grande taille' },
  },
  hair: {
    label: 'Coiffure',
    choices: {
      'sleek black bob': 'Carré lissé', 'sleek low bun': 'Chignon lissé', 'long braids': 'Tresses longues',
      'natural afro': 'Afro naturel', 'short natural curls': 'Boucles courtes', 'short fade haircut': 'Coupe courte dégradée',
    },
  },
} as const;
type CustomKey = keyof typeof CUSTOM;

const STYLES = {
  photo: {
    label: 'Photo réaliste',
    prompt: (who: string, wear: string, scene: string) =>
      `Full body fashion photo of a ${who}, fully clothed, wearing ${wear}, standing straight facing the camera, arms relaxed slightly ` +
      `away from the body, ${scene}, entire body visible from head to feet, sharp focus, 50mm lens, photorealistic, natural skin texture`,
  },
  render: {
    label: 'Rendu 3D (avatar)',
    prompt: (who: string, wear: string) =>
      `Stylized realistic 3D character render of a ${who}, fully clothed, wearing ${wear}, full body front view in a relaxed A-pose, ` +
      `standing on a subtle grid floor, neutral light grey studio background, soft global illumination, subsurface ` +
      `scattering skin, Blender Cycles render, high quality character model, entire body visible`,
  },
} as const;
type Style = keyof typeof STYLES;

const SCENES = {
  'plain light grey seamless studio background, soft even studio lighting': 'Studio uni',
  'warm elegant home entrance with pampas grass vase, soft natural daylight': 'Intérieur chaleureux',
  'soft pastel gradient backdrop, beauty lighting': 'Fond pastel',
} as const;

export default function ModelGenerator({ space, token, onClose, onGenerated }: {
  space: string;
  token: string;
  onClose: () => void;
  onGenerated: (url: string) => void;
}) {
  const { t } = useT();
  const [who, setWho] = useState<keyof typeof HOUSE | 'custom'>('amara');
  const [custom, setCustom] = useState<Record<CustomKey, string>>({
    gender: 'woman', skin: 'dark brown skin', body: 'curvy', hair: 'sleek black bob',
  });
  const [style, setStyle] = useState<Style>('photo');
  const [scene, setScene] = useState<string>(Object.keys(SCENES)[0]);
  const [state, setState] = useState<{ busy: boolean; label?: string; error?: string }>({ busy: false });
  const [preview, setPreview] = useState<string | null>(null);
  const [variant, setVariant] = useState(0);

  const prompt = () => {
    const house = who !== 'custom' ? HOUSE[who] : null;
    const person = house?.person ?? `${custom.body} ${custom.gender} with ${custom.skin} and ${custom.hair}`;
    const wear = house?.basewear ?? 'a plain fitted white crew neck t-shirt and fitted black leggings, white sneakers';
    return STYLES[style].prompt(person, wear, scene);
  };

  const generate = async (next = false) => {
    setState({ busy: true, label: 'Connexion au générateur…' });
    try {
      const { Client } = await import('@gradio/client');
      const t = token.trim();
      const client = await Client.connect(space.trim(), t.startsWith('hf_') ? { token: t as `hf_${string}` } : {});
      setState({ busy: true, label: 'Création du mannequin (10 à 30 s)…' });
      const v = next ? variant + 1 : variant;
      setVariant(v);
      const house = who !== 'custom' ? HOUSE[who] : null;
      const res = await client.predict('/infer', {
        prompt: prompt(),
        // Mannequin maison : graine fixe (même visage) ; « Autre proposition » la décale
        seed: house ? house.seed + v : 0,
        randomize_seed: !house,
        width: 768,
        height: 1152,
        num_inference_steps: 4,
      });
      const out = (res.data as Array<{ url?: string } | string>)[0];
      const url = typeof out === 'string' ? out : out?.url;
      if (!url) throw new Error('réponse inattendue');
      setPreview(url);
      setState({ busy: false });
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err);
      setState({
        busy: false,
        error: /quota|gpu|exceeded/i.test(msg)
          ? 'Quota GPU gratuit épuisé : réessayez plus tard ou ajoutez un jeton Hugging Face dans les réglages.'
          : `Générateur indisponible (${msg}). Vérifiez le nom de l’espace dans les réglages.`,
      });
    }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={t('gen.dialog')}>
      <div className="modal-card generator">
        <button className="icon-btn close" onClick={onClose} aria-label={t('common.close')} data-close>
          <X size={20} />
        </button>
        <h3>Mannequin IA</h3>
        <p className="muted small">Amara et Kofi gardent le même visage d’une génération à l’autre, pour porter tous vos looks.</p>

        <Row label="Mannequin">
          {Object.entries(HOUSE).map(([id, p]) => (
            <Chip key={id} on={who === id} onClick={() => setWho(id)}>{p.label}</Chip>
          ))}
          <Chip on={who === 'custom'} onClick={() => setWho('custom')}>Personnalisé</Chip>
        </Row>

        {who === 'custom' &&
          (Object.keys(CUSTOM) as CustomKey[]).map((k) => (
            <Row key={k} label={CUSTOM[k].label}>
              {Object.entries(CUSTOM[k].choices).map(([value, label]) => (
                <Chip key={value} on={custom[k] === value} onClick={() => setCustom({ ...custom, [k]: value })}>{label}</Chip>
              ))}
            </Row>
          ))}

        <Row label="Style">
          {(Object.keys(STYLES) as Style[]).map((s) => (
            <Chip key={s} on={style === s} onClick={() => setStyle(s)}>{STYLES[s].label}</Chip>
          ))}
        </Row>
        {style === 'photo' && (
          <Row label="Décor">
            {Object.entries(SCENES).map(([value, label]) => (
              <Chip key={value} on={scene === value} onClick={() => setScene(value)}>{label}</Chip>
            ))}
          </Row>
        )}

        {preview && <img loading="lazy" decoding="async" className="gen-preview" src={preview} alt="Mannequin généré" />}
        {state.error && <p className="error">{state.error}</p>}
        <div className="gen-actions">
          <button className="btn ghost" onClick={() => generate(!!preview)} disabled={state.busy}>
            <UserRoundPlus size={18} /> {state.busy ? state.label : preview ? 'Autre proposition' : 'Générer'}
          </button>
          {preview && (
            <button className="btn primary" onClick={() => onGenerated(preview)}>
              Utiliser ce mannequin
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="gen-row">
      <span className="slot-label">{label}</span>
      <div className="gen-chips">{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className={on ? 'chip active' : 'chip'} onClick={onClick}>
      {children}
    </button>
  );
}
