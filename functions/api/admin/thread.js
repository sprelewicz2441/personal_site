import { json, ID_RE, readThread, writeThread } from '../../_lib/util.js';

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);
  const t = await readThread(env, id);
  if (!t) return json({ error: 'not found' }, 404);
  await writeThread(env, t, false); // opening marks it read
  return json(t);
}
