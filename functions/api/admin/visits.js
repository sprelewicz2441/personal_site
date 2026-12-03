import { json } from '../../_lib/util.js';

export async function onRequestGet({ request, env }) {
  const n = Math.min(90, Math.max(1, parseInt(new URL(request.url).searchParams.get('days') || '30', 10) || 30));
  const days = [];
  for (let i = 0; i < n; i++) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const recs = await Promise.all(days.map(async d => {
    try { return JSON.parse((await env.CHAT.get('d:' + d)) || 'null'); } catch (e) { return null; }
  }));
  const loc = {}, path = {}, daily = [];
  let total = 0;
  recs.forEach((r, i) => {
    daily.push({ day: days[i], total: r ? r.total : 0 });
    if (!r) return;
    total += r.total;
    for (const k in r.loc) loc[k] = (loc[k] || 0) + r.loc[k];
    for (const k in r.path) path[k] = (path[k] || 0) + r.path[k];
  });
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 50);
  return json({
    days: n, total,
    locations: top(loc).map(([k, c]) => { const [country, region, city] = k.split('|'); return { country, region, city, count: c }; }),
    paths: top(path).map(([p, c]) => ({ path: p, count: c })),
    daily: daily.reverse()
  });
}
