import { writeFile } from 'node:fs/promises';
import { getStore, listStores } from '@netlify/blobs';

const [output, mode, ...extra] = process.argv.slice(2);
const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!output || !siteID || !token || (mode && mode !== '--upsert') || extra.length) {
  throw new Error('Usage: set NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN, then run node scripts/export-netlify-blobs.mjs <new-output.sql> [--upsert]');
}

const credentials = { siteID, token };
const productionStores = /^(?:(?:bubble|daily-eyeball|flight|paper-race|paper-timed|snake)-leaderboard|odd-color-leaderboard-\d+s|game-play-counts|daily-undercover)-v1$/;
const quote = value => `'${value.replaceAll("'", "''")}'`;
const statements = [];
const conflictClause = mode === '--upsert'
  ? ' ON CONFLICT (store, key) DO UPDATE SET value = excluded.value, version = game_data.version + 1'
  : '';
const counts = new Map();

for await (const { stores } of listStores({ ...credentials, paginate: true })) {
  for (const name of stores.filter(name => productionStores.test(name))) {
    if (counts.has(name)) continue;
    const store = getStore({ ...credentials, name, consistency: 'strong' });
    counts.set(name, 0);
    for await (const { blobs } of store.list({ paginate: true })) {
      for (let index = 0; index < blobs.length; index += 12) {
        const batch = blobs.slice(index, index + 12);
        const inserts = await Promise.all(batch.map(async ({ key }) => {
          const blob = await store.getWithMetadata(key, { type: 'json' });
          if (!blob) throw new Error(`A blob disappeared during export from ${name}`);
          const values = [name, key, JSON.stringify(blob.data)].map(quote).join(', ');
          return `INSERT INTO game_data (store, key, value) VALUES (${values})${conflictClause};`;
        }));
        statements.push(...inserts);
        counts.set(name, counts.get(name) + inserts.length);
      }
    }
  }
}

if (!counts.get('game-play-counts-v1')) {
  throw new Error('The production play counts store is empty or missing. Check that this is the live site.');
}

await writeFile(output, `${statements.join('\n')}\n`, { mode: 0o600, flag: 'wx' });
for (const [name, count] of counts) console.log(`${name}\t${count}`);
