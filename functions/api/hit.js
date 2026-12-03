import { json, clean } from '../_lib/util.js';

// Cookie-free, IP-free visit counter. One KV key per UTC day holding aggregate counts
// by location and path. Location comes from Cloudflare's request.cf (approximate, IP-derived).
const MAX_KEYS = 400; // cap distinct location/path buckets per day
const BOT_RE = /bot|crawl|spider|slurp|headless|preview|monitor|curl|wget/i;

export async function onRequestPost({ request, env }) {
  if (BOT_RE.test(request.headers.get('user-agent') || '')) return json({ ok: true });
  let body;
  try { body = await request.json(); } catch (e) { return json({ ok: true }); }
  let path = clean(body.p, 100);
  if (path[0] !== '/') path = '/';
  path = path.split(/[?#]/)[0] || '/';

  const cf = request.cf || {};
  const loc = [cf.country || '??', cf.region || '', cf.city || ''].map(s => String(s).replace(/\|/g, '')).join('|');

  const day = new Date().toISOString().slice(0, 10);
  const key = 'd:' + day;
  let rec;
  try { rec = JSON.parse((await env.CHAT.get(key)) || 'null'); } catch (e) { rec = null; }
  if (!rec) rec = { total: 0, loc: {}, path: {} };
  rec.total++;
  if (loc in rec.loc || Object.keys(rec.loc).length < MAX_KEYS) rec.loc[loc] = (rec.loc[loc] || 0) + 1;
  if (path in rec.path || Object.keys(rec.path).length < MAX_KEYS) rec.path[path] = (rec.path[path] || 0) + 1;
  await env.CHAT.put(key, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 400 });
  return json({ ok: true });
}
