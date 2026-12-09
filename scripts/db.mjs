// Base PostgreSQL de Tissoir en local.
//   npm run db:install   → (re)crée le schéma « boutique », charge les migrations puis le catalogue (seed)
//   npm run db:test      → lance les tests SQL (tout est annulé à la fin)
// Connexion : variable DATABASE_URL, sinon postgres://postgres:tissoir@localhost:5432/tissoir
// (celle du conteneur de db/docker-compose.yml). Nécessite psql (fourni avec PostgreSQL).
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const URL_DB = process.env.DATABASE_URL || 'postgres://postgres:tissoir@localhost:5432/tissoir';
const action = process.argv[2];

function psql(args) {
  const r = spawnSync('psql', [URL_DB, '-v', 'ON_ERROR_STOP=1', '-q', ...args], { cwd: ROOT, stdio: 'inherit' });
  if (r.error) {
    console.error(r.error.code === 'ENOENT' ? 'psql introuvable : installez PostgreSQL (ou ses outils clients).' : r.error.message);
    process.exit(1);
  }
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (action === 'install') {
  const migrations = readdirSync(ROOT + 'db/migrations').filter((f) => f.endsWith('.sql')).sort();
  // Repartir de zéro : seul le schéma « boutique » est supprimé, le reste de la base n'est pas touché.
  psql(['-c', 'drop schema if exists boutique cascade']);
  for (const f of [...migrations.map((m) => `db/migrations/${m}`), 'db/seed.sql']) {
    console.log(`→ ${f}`);
    psql(['-f', f]);
  }
  console.log('Base prête. Tests : npm run db:test');
} else if (action === 'test') {
  psql(['-f', 'db/tests.sql']);
} else {
  console.log('Usage : node scripts/db.mjs install | test');
  process.exit(1);
}
