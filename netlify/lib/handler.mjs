import { getStore } from '@netlify/blobs';

const pagesOrigin = 'https://moyutime.pages.dev';

async function forwardToPages(request) {
  const source = new URL(request.url);
  const origin = request.headers.get('origin');
  if (request.method === 'POST' && origin && origin !== source.origin) {
    return Response.json({ error: 'Invalid origin' }, {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const destination = new URL(pagesOrigin);
  destination.pathname = source.pathname;
  destination.search = source.search;
  if (destination.pathname.replace(/\/$/, '').endsWith('/onepiece-match')) {
    destination.searchParams.set('netlify-forwarded', '1');
  }
  const headers = new Headers();
  for (const name of ['authorization', 'content-type']) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  if (origin) headers.set('origin', destination.origin);

  try {
    const response = await fetch(destination, {
      method: request.method,
      headers,
      body: request.body ? await request.arrayBuffer() : null,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const forwardedHeaders = new Headers();
    for (const name of ['allow', 'cache-control', 'content-type', 'retry-after']) {
      if (response.headers.has(name)) forwardedHeaders.set(name, response.headers.get(name));
    }
    return new Response(response.body, { status: response.status, headers: forwardedHeaders });
  } catch (error) {
    console.error('Cloudflare request error', error.name);
    return Response.json({ error: 'Game service unavailable' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '2' },
    });
  }
}

export function netlifyHandler(handler) {
  return (request, context) => {
    if (process.env.MOYUTIME_FORWARD_TO_PAGES === '1') return forwardToPages(request);

    const deployContext = context?.deploy?.context;
    const preview = deployContext && deployContext !== 'production';

    const writesPaused = !preview && process.env.MOYUTIME_PAUSE_WRITES === '1';
    if (writesPaused && request.method === 'POST') {
      return Response.json({ error: 'Data migration in progress' }, {
        status: 503,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
      });
    }

    return handler(request, {
      writesPaused,
      clientCountry: context?.geo?.country?.code,
      getStore(name) {
        return getStore({
          name: preview ? name.replace(/-v1$/, '-preview-v1') : name,
          consistency: 'strong',
        });
      },
    });
  };
}
