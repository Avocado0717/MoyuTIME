export async function playerId(token) {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function updateBlob(store, key, initialValue, apply, attempts = 8) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const current = await store.getWithMetadata(key, { type: 'json' });
    const previous = current ? current.data : initialValue;
    const next = apply(previous);
    if (next === previous) return previous;

    const condition = current ? { onlyIfMatch: current.etag } : { onlyIfNew: true };
    const { modified } = await store.setJSON(key, next, condition);
    if (modified) return next;
    await new Promise(resolve => setTimeout(resolve, 15 * (attempt + 1) + Math.random() * 25));
  }
  throw new Error('Concurrent writes did not settle');
}
