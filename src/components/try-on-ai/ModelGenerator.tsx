import { useState } from 'react';
import { UserRoundPlus, X } from 'lucide-react';

/**
 * Génère la photo d'un mannequin réaliste (texte → image) avec FLUX.1 [schnell]
 * (licence Apache 2.0 : images utilisables commercialement), via un espace
 * Hugging Face gratuit. Le mannequin porte une tenue unie et ajustée : c'est
 * la base idéale pour l'essayage virtuel IDM-VTON qui suit.
 */

const OPTIONS = {
  gender: { label: 'Genre', choices: { woman: 'Femme', man: 'Homme' } },
  skin: {
    label: 'Carnation',
    choices: { 'deep dark skin': 'Ébène', 'dark brown skin': 'Foncée', 'medium brown skin': 'Métissée', 'light olive skin': 'Mate', 'fair skin': 'Claire' },
  },
  body: {
    label: 'Morphologie',
    choices: { 'slim': 'Mince', 'average build': 'Moyenne', 'curvy': 'Pulpeuse', 'plus-size curvy': 'Grande taille' },
  },
  hair: {
    label: 'Coiffure',
    choices: {
      'sleek low bun': 'Chignon lissé', 'long braids': 'Tresses longues', 'natural afro': 'Afro naturel',
      'short natural curls': 'Boucles courtes', 'long wavy hair': 'Longs ondulés', 'short fade haircut': 'Coupe courte dégradée',
    },
  },
  scene: {
    label: 'Décor',
    choices: {
      'plain light grey seamless studio background, soft even studio lighting': 'Studio uni',
      'warm elegant home entrance with pampas grass vase, soft natural daylight': 'Intérieur chaleureux',
      'soft pastel gradient backdrop, beauty lighting': 'Fond pastel',
    },
  },
} as const;

type Key = keyof typeof OPTIONS;
type Choice = Record<Key, string>;

const DEFAULT: Choice = {
  gender: 'woman', skin: 'dark brown skin', body: 'curvy', hair: 'sleek low bun',
  scene: 'plain light grey seamless studio background, soft even studio lighting',
};

const buildPrompt = (c: Choice) =>
  `Full body fashion photo of a ${c.body} ${c.gender} with ${c.skin} and ${c.hair}, standing straight facing the camera, ` +
  `arms relaxed slightly away from the body, gentle smile, wearing a plain fitted white crew neck t-shirt and fitted black ` +
  `leggings, white sneakers, ${c.scene}, entire body visible from head to feet, sharp focus, 50mm lens, photorealistic, ` +
  `natural skin texture, high detail`;

export default function ModelGenerator({ space, token, onClose, onGenerated }: {
  space: string;
  token: string;
  onClose: () => void;
  onGenerated: (url: string) => void;
}) {
  const [choice, setChoice] = useState<Choice>(DEFAULT);
  const [state, setState] = useState<{ busy: boolean; label?: string; error?: string }>({ busy: false });
  const [preview, setPreview] = useState<string | null>(null);

  const generate = async () => {
    setState({ busy: true, label: 'Connexion au générateur…' });
    try {
      const { Client } = await import('@gradio/client');
      const t = token.trim();
      const client = await Client.connect(space.trim(), t.startsWith('hf_') ? { token: t as `hf_${string}` } : {});
      setState({ busy: true, label: 'Création du mannequin (10 à 30 s)…' });
      const res = await client.predict('/infer', {
        prompt: buildPrompt(choice),
        seed: 0,
        randomize_seed: true,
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
    <div className="modal" role="dialog" aria-label="Générer un mannequin">
      <div className="modal-card generator">
        <button className="icon-btn close" onClick={onClose} aria-label="Fermer">
          <X size={20} />
        </button>
        <h3>Mannequin photo réaliste</h3>
        <p className="muted small">L’IA crée un mannequin en tenue unie, prêt pour l’essayage de vos pièces.</p>
        {(Object.keys(OPTIONS) as Key[]).map((k) => (
          <div key={k} className="gen-row">
            <span className="slot-label">{OPTIONS[k].label}</span>
            <div className="gen-chips">
              {Object.entries(OPTIONS[k].choices).map(([value, label]) => (
                <button key={value} className={choice[k] === value ? 'chip active' : 'chip'} onClick={() => setChoice({ ...choice, [k]: value })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
        {preview && <img className="gen-preview" src={preview} alt="Mannequin généré" />}
        {state.error && <p className="error">{state.error}</p>}
        <div className="gen-actions">
          <button className="btn ghost" onClick={generate} disabled={state.busy}>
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
