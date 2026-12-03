import { json, clean, ID_RE, readThread, writeThread } from '../../_lib/util.js';

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch (e) { return json({ error: 'bad request' }, 400); }
  const text = clean(b.text, 4000);
  if (!ID_RE.test(b.id || '') || !text) return json({ error: 'bad request' }, 400);
  const t = await readThread(env, b.id);
  if (!t) return json({ error: 'not found' }, 404);
  t.messages.push({ from: 's', text, ts: Date.now() });
  await writeThread(env, t, false);
  return json(t);
}
