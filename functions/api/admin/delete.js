import { json, ID_RE } from '../../_lib/util.js';

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch (e) { return json({ error: 'bad request' }, 400); }
  if (!ID_RE.test(b.id || '')) return json({ error: 'bad request' }, 400);
  await env.CHAT.delete('t:' + b.id);
  return json({ ok: true });
}
