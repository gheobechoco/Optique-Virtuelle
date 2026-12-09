// Base PostgreSQL de Tissoir en local.
//   npm run db:install           → (re)crée le schéma « boutique », charge les migrations puis le catalogue (seed),
//                                  crée db/.env (secrets locaux) et .env.development.local (adresse de l'API pour le site)
//   npm run db:test              → lance les tests SQL (tout est annulé à la fin)
//   npm run db:admin -- gerante "Nom affiché"   → crée ou change un compte admin (mot de passe demandé)
// Connexion : variable DATABASE_URL, sinon postgres://postgres:tissoir@localhost:5432/tissoir
// (celle du conteneur de db/docker-compose.yml). Utilise psql s'il est installé, sinon celui du conteneur Docker.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const URL_DB = process.env.DATABASE_URL || 'postgres://postgres:tissoir@localhost:5432/tissoir';
const ENV_DB = ROOT + 'db/.env';
const ENV_SITE = ROOT + '.env.development.local'; // lu par « npm run dev » seulement, jamais par le build publié
const [action, ...args] = process.argv.slice(2);

// Sans psql sur l'ordinateur (cas courant sous Windows), on passe par le psql du conteneur Docker « tissoir-postgres ».
let viaDocker = false;
function psql(extra, input) {
  if (!viaDocker) {
    const r = spawnSync('psql', [URL_DB, '-v', 'ON_ERROR_STOP=1', '-q', ...extra], {
      cwd: ROOT, stdio: input === undefined ? 'inherit' : ['pipe', 'inherit', 'inherit'], input,
    });
    if (!r.error) {
      if (r.status !== 0) process.exit(r.status ?? 1);
      return;
    }
    if (r.error.code !== 'ENOENT' || process.env.DATABASE_URL) {
      console.error(r.error.code === 'ENOENT' ? 'psql introuvable : installez PostgreSQL (ou ses outils clients).' : r.error.message);
      process.exit(1);
    }
    viaDocker = true;
  }
  // Les fichiers (-f) sont envoyés par l'entrée standard : le conteneur ne voit pas le dossier du projet.
  const rest = [];
  let stdin = input;
  for (let i = 0; i < extra.length; i++) {
    if (extra[i] === '-f') stdin = readFileSync(ROOT + extra[++i], 'utf8');
    else rest.push(extra[i]);
  }
  const r = spawnSync('docker', ['exec', '-i', 'tissoir-postgres', 'psql', '-U', 'postgres', '-d', 'tissoir', '-v', 'ON_ERROR_STOP=1', '-q', ...rest], {
    cwd: ROOT, stdio: stdin === undefined ? 'inherit' : ['pipe', 'inherit', 'inherit'], input: stdin,
  });
  if (r.error) {
    console.error(r.error.code === 'ENOENT'
      ? 'Ni psql ni Docker trouvés : installez Docker Desktop, puis lancez « docker compose -f db/docker-compose.yml up -d postgres ».'
      : r.error.message);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error('Échec. La base Docker est-elle lancée ? « docker compose -f db/docker-compose.yml up -d postgres »');
    process.exit(r.status ?? 1);
  }
}
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** Secrets locaux (jamais commités) : lus dans db/.env, créés au premier lancement. */
function secrets() {
  const env = existsSync(ENV_DB)
    ? Object.fromEntries(readFileSync(ENV_DB, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
    : {};
  if (!env.PGRST_JWT_SECRET || !env.AUTHENTICATOR_PASSWORD) {
    env.AUTHENTICATOR_PASSWORD ||= randomBytes(18).toString('base64url');
    env.PGRST_JWT_SECRET ||= randomBytes(36).toString('base64url');
    writeFileSync(ENV_DB, [
      '# Secrets de la base locale de Tissoir (générés par npm run db:install). Ne pas partager ni commiter.',
      `AUTHENTICATOR_PASSWORD=${env.AUTHENTICATOR_PASSWORD}`,
      `PGRST_JWT_SECRET=${env.PGRST_JWT_SECRET}`,
      '',
    ].join('\n'));
    console.log('→ db/.env créé (secrets locaux)');
  }
  return env;
}

if (action === 'install') {
  const env = secrets();
  const migrations = readdirSync(ROOT + 'db/migrations').filter((f) => f.endsWith('.sql')).sort();
  // Repartir de zéro : seuls les schémas « boutique » et « prive » sont supprimés, le reste de la base n'est pas touché.
  psql(['-c', 'drop schema if exists boutique cascade', '-c', 'drop schema if exists prive cascade']);
  for (const f of [...migrations.map((m) => `db/migrations/${m}`), 'db/seed.sql']) {
    console.log(`→ ${f}`);
    psql(['-f', f]);
  }
  // Secrets passés par l'entrée standard : ils n'apparaissent pas dans la liste des processus
  psql([], `alter role authenticator with password ${lit(env.AUTHENTICATOR_PASSWORD)};\n` +
    `insert into prive.reglages (cle, valeur) values ('jwt_secret', ${lit(env.PGRST_JWT_SECRET)});\n`);
  if (!existsSync(ENV_SITE)) {
    writeFileSync(ENV_SITE, '# Site branché sur l\'API locale (npm run dev). Supprimer cette ligne pour revenir au mode sans serveur.\nVITE_API_URL=http://localhost:3000\n');
    console.log('→ .env.development.local créé (VITE_API_URL=http://localhost:3000)');
  }
  console.log('Base prête. Ensuite : npm run db:admin -- gerante "Votre nom", puis docker compose -f db/docker-compose.yml up -d api');
} else if (action === 'test') {
  psql(['-f', 'db/tests.sql']);
} else if (action === 'admin') {
  const [identifiant, nom = 'Gérante'] = args;
  if (!identifiant) {
    console.log('Usage : npm run db:admin -- <identifiant> "Nom affiché"');
    process.exit(1);
  }
  let mdp = process.env.ADMIN_PASSWORD;
  if (!mdp) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    mdp = await rl.question('Mot de passe (10 caractères minimum) : ');
    rl.close();
  }
  psql([], `select prive.ajouter_admin(${lit(identifiant)}, ${lit(nom)}, ${lit(mdp)});\n`);
  console.log(`Compte admin « ${identifiant.toLowerCase()} » prêt : connectez-vous dans Admin › Serveur.`);
} else {
  console.log('Usage : node scripts/db.mjs install | test | admin <identifiant> "Nom"');
  process.exit(1);
}
