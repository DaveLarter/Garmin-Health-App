const BASE = 'https://personal.connectapi.garmin.com/';
let cache = { t: null, exp: 0 };

async function getToken(env) {
  if (cache.t && Date.now() < cache.exp) return cache.t;
  const r = await fetch(BASE + 'personalapitoken-service/personal-api/personal-api-key/token', {
    method: 'POST',
    headers: { Authorization: 'ApiKey ' + env.GARMIN_API_KEY },
  });
  if (!r.ok) throw new Error('Garmin token request failed: HTTP ' + r.status);
  const raw = (await r.text()).trim();
  let t = raw;
  try {
    const j = JSON.parse(raw);
    t = j.access_token || j.accessToken || j.token;
  } catch (e) {}
  if (!t) throw new Error('No token found in Garmin response');
  cache = { t, exp: Date.now() + 20 * 3600 * 1000 };
  return t;
}

const FIELDS = 'product_name,brands,nutriments,serving_quantity,code';
const CANDS = {
  days: ['usersummary-service/v2/dailysummaries', 'v2/dailysummaries'],
  sleep: ['sleep-service/sleep/dailySleepSummariesByDate', 'sleep/dailySleepSummariesByDate'],
  hrv: ['hrv-service/hrv/daily'],
  weight: ['weight-service/weight/range'],
};
async function dash(u, token) {
  const s = u.searchParams.get('start'), e = u.searchParams.get('end'), out = {};
  await Promise.all(Object.entries(CANDS).map(async ([k, paths]) => {
    const tried = [];
    for (const p of paths) {
      try {
        const r = await fetch(BASE + p + '?startDate=' + s + '&endDate=' + e, { headers: { Authorization: 'Bearer ' + token } });
        tried.push(p + ' ' + r.status);
        if (r.ok) { out[k] = { ok: true, path: p, data: await r.json() }; return; }
      } catch (x) { tried.push(p + ' error'); }
    }
    out[k] = { ok: false, tried };
  }));
  return out;
}

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'x-passcode',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const u = new URL(req.url);
    const pass = req.headers.get('x-passcode') || u.searchParams.get('p');
    if (!env.APP_PASSCODE || pass !== env.APP_PASSCODE)
      return new Response('Unauthorised', { status: 401, headers: cors });
    u.searchParams.delete('p');
    try {
      let f = null;
      if (u.pathname === '/food/search')
        f = 'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=12&fields=' + FIELDS + '&search_terms=' + encodeURIComponent(u.searchParams.get('q') || '');
      else if (u.pathname.startsWith('/food/barcode/'))
        f = 'https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(u.pathname.slice(14)) + '.json?fields=' + FIELDS;
      if (f) {
        const g = await fetch(f, { headers: { 'User-Agent': 'FormApp/1.0 (personal use)' } });
        return new Response(await g.text(), { status: g.status, headers: { ...cors, 'Content-Type': 'application/json' } });
      }
      const token = await getToken(env);
      if (u.pathname === '/dash') return Response.json(await dash(u, token), { headers: cors });
      if (u.pathname === '/test')
        return Response.json({ ok: true, message: 'Garmin accepted your key' }, { headers: cors });
      if (u.pathname.startsWith('/api/')) {
        const g = await fetch(BASE + u.pathname.slice(5) + u.search, {
          headers: { Authorization: 'Bearer ' + token },
        });
        return new Response(await g.text(), {
          status: g.status,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not found', { status: 404, headers: cors });
    } catch (e) {
      return Response.json({ ok: false, error: String(e.message) }, { status: 502, headers: cors });
    }
  },
};
