// Génère db/seed.sql à partir du catalogue actuel du site (src/data/wardrobe.ts, looks.json,
// boutique.json, manifeste 3D) : produits, tailles et stock initial, looks, zones, codes promo.
// Usage : node scripts/db-seed.mjs [stock initial par taille, défaut 5]
import { readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname;
const STOCK = Number(process.argv[2] ?? 5);
const src = readFileSync(ROOT + 'src/data/wardrobe.ts', 'utf8');
const manifest = JSON.parse(readFileSync(ROOT + 'public/dressing/manifest.json', 'utf8'));
const looks = JSON.parse(readFileSync(ROOT + 'src/data/looks.json', 'utf8'));
const boutique = JSON.parse(readFileSync(ROOT + 'src/data/boutique.json', 'utf8'));

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replaceAll("'", "''")}'`);
const block = (name) => src.slice(src.indexOf(`const ${name}: Def[] = [`), src.indexOf('];', src.indexOf(`const ${name}: Def[] = [`)));
const defs = (name) => [...block(name).matchAll(/\['([^']+)', '(\w+)', '((?:[^'\\]|\\.)*)', (\d+), '((?:[^'\\]|\\.)*)'/g)]
  .map((m) => ({ id: m[1], categorie: m[2], nom: m[3], prix: +m[4], description: m[5] }));
const photos = new Map([...src.matchAll(/'(female|male)\/([^']+)': '(collection\/[^']+)'/g)].map((m) => [`${m[1]}/${m[2]}`, m[3]]));
const ESSENTIELS = new Set(['brassiere-cotelee', 'shorty-cotele', 'tee-chine-homme', 'short-jersey-homme']);
const TAILLES = { vetement: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], female: ['36', '37', '38', '39', '40', '41'], male: ['40', '41', '42', '43', '44', '45'] };

const out = [
  '-- Généré par scripts/db-seed.mjs à partir du catalogue du site. Ne pas modifier à la main.',
  'set search_path = boutique, public;',
  'begin;',
];
let ordre = 0;
for (const rayon of ['female', 'male']) {
  for (const d of defs(rayon === 'female' ? 'FEMALE' : 'MALE')) {
    const g = manifest.garments.find((x) => x.id === d.id && x.shape === rayon);
    if (!g) continue;
    const cle = `${rayon}/${d.id}`;
    const rang = ESSENTIELS.has(d.id) ? 2 : g.print ? 0 : 1;
    out.push(`insert into produits (cle, nom, description, rayon, categorie, prix, imprime, modele_3d, modele_ar, photo_url, ordre) values (` +
      [q(cle), q(d.nom.replaceAll("\\'", "'")), q(d.description.replaceAll("\\'", "'")), q(rayon), q(d.categorie), d.prix, q(g.print ?? null),
        q(`dressing/${g.file}`), q(g.ar ? `dressing/${g.ar}` : null), q(photos.get(cle) ?? `dressing/${g.thumb}`), rang * 1000 + ordre++].join(', ') + ');');
    const tailles = d.categorie === 'shoes' ? TAILLES[rayon] : d.categorie === 'accessory' ? ['unique'] : TAILLES.vetement;
    out.push(`insert into variantes (produit_id, taille, stock, ordre) select id, t.taille, ${STOCK}, t.n from produits, ` +
      `unnest(array[${tailles.map(q).join(', ')}]) with ordinality as t(taille, n) where cle = ${q(cle)};`);
  }
}
// Articles photo de la vitrine (PHOTO_DEFS : photos libres, sans modèle 3D)
const photoBlock = src.slice(src.indexOf('const PHOTO_DEFS'), src.indexOf('];', src.indexOf('const PHOTO_DEFS')));
for (const m of photoBlock.matchAll(/\['(female|male)', '([^']+)', '(\w+)', '((?:[^'\\]|\\.)*)', (\d+), '((?:[^'\\]|\\.)*)'/g)) {
  const [, rayon, id, categorie, nom, prix, description] = m;
  const cle = `${rayon}/${id}`;
  out.push(`insert into produits (cle, nom, description, rayon, categorie, prix, photo_url, ordre) values (` +
    [q(cle), q(nom.replaceAll("\\'", "'")), q(description.replaceAll("\\'", "'")), q(rayon), q(categorie), +prix, q(`collection/libres/${id}.jpg`), ordre++].join(', ') + ');');
  out.push(`insert into variantes (produit_id, taille, stock, ordre) select id, t.taille, ${STOCK}, t.n from produits, ` +
    `unnest(array[${TAILLES.vetement.map(q).join(', ')}]) with ordinality as t(taille, n) where cle = ${q(cle)};`);
}
for (const [i, l] of looks.entries()) {
  out.push(`insert into looks (cle, nom, rayon, avatar, photo_url, ordre) values (${[q(l.id), q(l.name), q(l.shape), q(l.avatar),
    q(l.photo ?? `dressing/looks/${l.id}.webp`), i].join(', ')});`);
  out.push(`insert into looks_produits (look_id, produit_id, ordre) select l.id, p.id, x.n from looks l, ` +
    `unnest(array[${l.items.map((it) => q(`${l.shape}/${it}`)).join(', ')}]) with ordinality as x(cle, n) join produits p on p.cle = x.cle where l.cle = ${q(l.id)};`);
}
for (const [i, z] of boutique.livraison.entries()) {
  out.push(`insert into zones_livraison (nom, frais, delai, ordre) values (${[q(z.zone), z.frais, q(z.delai), i].join(', ')});`);
}
out.push(`insert into parametres (cle, valeur) values ('livraison_gratuite_des', '${boutique.livraisonGratuiteDes}'), ` +
  `('boutique', ${q(JSON.stringify({ nom: boutique.nom, whatsapp: boutique.whatsapp, paiements: boutique.paiements, retours: boutique.retours }))}::jsonb)` +
  (boutique.fidelite ? `, ('fidelite', ${q(JSON.stringify(boutique.fidelite))}::jsonb)` : '') + ';');
for (const c of boutique.codesPromo ?? []) {
  out.push(`insert into codes_promo (code, type, valeur, minimum, description) values (${[q(c.code.toUpperCase()), q(c.type), c.valeur, c.minimum, q(c.description)].join(', ')});`);
}
out.push('commit;', '');
writeFileSync(ROOT + 'db/seed.sql', out.join('\n'));
console.log(`db/seed.sql : ${ordre} produits, ${looks.length} looks, ${boutique.livraison.length} zones, ${(boutique.codesPromo ?? []).length} codes promo`);
