export function d1Store(db, name) {
  async function getWithMetadata(key) {
    const row = await db.prepare('SELECT value, version FROM game_data WHERE store = ? AND key = ?')
      .bind(name, key).first();
    return row ? { data: JSON.parse(row.value), etag: row.version } : null;
  }

  return {
    getWithMetadata,
    async get(key) {
      return (await getWithMetadata(key))?.data ?? null;
    },
    async setJSON(key, data, condition) {
      const value = JSON.stringify(data);
      const statement = condition.onlyIfNew
        ? db.prepare('INSERT INTO game_data (store, key, value) VALUES (?, ?, ?) ON CONFLICT (store, key) DO NOTHING')
          .bind(name, key, value)
        : db.prepare('UPDATE game_data SET value = ?, version = version + 1 WHERE store = ? AND key = ? AND version = ?')
          .bind(value, name, key, condition.onlyIfMatch);
      const result = await statement.run();
      return { modified: result.meta.changes === 1 };
    },
  };
}
