import { resolveLanguage } from '../lib/locale.mjs';

export default async function locale(request, { clientCountry } = {}) {
  if (request.method !== 'GET') {
    return Response.json(
      { error: 'Method not allowed' },
      { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } },
    );
  }

  const result = resolveLanguage({
    country: clientCountry,
    acceptLanguage: request.headers.get('accept-language'),
  });

  const headers = new Headers({
    'Cache-Control': 'no-store',
    Vary: 'Accept-Language',
  });
  if (result.source === 'ip') {
    headers.append('Set-Cookie', `moyutime_lang=${result.language}; Path=/; SameSite=Lax; Max-Age=600`);
  }

  return Response.json(result, { status: 200, headers });
}
