// Cloudflare Worker. Variables: QF_CLIENT_ID, QF_CLIENT_SECRET (secret), ALLOWED_ORIGIN (e.g. https://name.github.io)
let token = '', expires = 0;
export default {
  async fetch(req, env) {
    const cors = { 'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN, 'Content-Type': 'application/json' };
    const u = new URL(req.url), m = u.pathname.match(/^\/verses\/(\d{1,3})$/);
    const page = Number(u.searchParams.get('page')) || 1;
    const path = u.pathname === '/chapters' ? 'chapters' : u.pathname === '/translations' ? 'resources/translations'
      : /^\/verses\/by_(page\/\d{1,3}|key\/\d{1,3}:\d{1,3})$/.test(u.pathname) ? u.pathname.slice(1) + u.search
      : m && +m[1] >= 1 && +m[1] <= 114 ? `verses/by_chapter/${+m[1]}?fields=text_uthmani&translations=20&per_page=50&page=${page}` : null;
    if (req.method !== 'GET' || !path) return new Response('{}', { status: 404, headers: cors });
    try {
      if (Date.now() > expires) {
        const r = await fetch('https://oauth2.quran.foundation/oauth2/token', {
          method: 'POST',
          headers: { Authorization: 'Basic ' + btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`), 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'grant_type=client_credentials&scope=content',
        });
        if (!r.ok) throw new Error();
        const t = await r.json();
        token = t.access_token; expires = Date.now() + (t.expires_in - 60) * 1000;
      }
      const r = await fetch(`https://apis.quran.foundation/content/api/v4/${path}`, { headers: { 'x-auth-token': token, 'x-client-id': env.QF_CLIENT_ID } });
      if (r.status === 401) expires = 0;
      return new Response(r.body, { status: r.status, headers: cors });
    } catch { return new Response('{}', { status: 502, headers: cors }); }
  },
};
