import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

// Run the production D1 queries against an isolated, ephemeral SQLite database.
export function localDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../cloudflare/migrations/0001_game_data.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        bind: (...args) => ({
          first: () => statement.get(...args),
          run: () => ({ meta: statement.run(...args) }),
        }),
      };
    },
    close: () => db.close(),
  };
}
