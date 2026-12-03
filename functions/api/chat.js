import { json, clean, EMAIL_RE, ID_RE, newId, readThread, writeThread } from '../_lib/util.js';

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('thread') || '';
  if (!ID_RE.test(id)) return json({ error: 'bad thread' }, 400);
  const t = await readThread(env, id);
  if (!t) return json({ error: 'not found' }, 404);
  return json({ messages: t.messages });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad request' }, 400); }
  if (body.hp) return json({ thread: newId(), messages: [] }); // honeypot: pretend success

  const text = clean(body.text, 2000);
  if (!text) return json({ error: 'Write a message first.' }, 400);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rl = 'rl:' + ip;
  const n = parseInt((await env.CHAT.get(rl)) || '0', 10);
  if (n >= 10) return json({ error: 'Too many messages. Try again in a few minutes, or email hello@scottprelewicz.com.' }, 429);
  await env.CHAT.put(rl, String(n + 1), { expirationTtl: 600 });

  let t;
  if (body.thread) {
    if (!ID_RE.test(body.thread)) return json({ error: 'bad thread' }, 400);
    t = await readThread(env, body.thread);
    if (!t) return json({ error: 'not found' }, 404);
  } else {
    const name = clean(body.name, 80);
    const email = clean(body.email, 200);
    if (!name) return json({ error: 'Add your name.' }, 400);
    if (!EMAIL_RE.test(email)) return json({ error: 'Add a valid email so I can reach you.' }, 400);
    t = { id: newId(), name, email, created: Date.now(), messages: [] };
  }
  if (t.messages.length >= 200) return json({ error: 'This thread is full. Please email hello@scottprelewicz.com.' }, 400);

  const wasUnread = t.messages.length > 0 && t.messages[t.messages.length - 1].from === 'v';
  t.messages.push({ from: 'v', text, ts: Date.now() });
  await writeThread(env, t, true);

  if (env.NOTIFY && !wasUnread) {
    context.waitUntil(
      env.NOTIFY.fetch('https://notify.internal/', {
        method: 'POST',
        body: JSON.stringify({ name: t.name, email: t.email, text })
      }).catch(() => {})
    );
  }
  return json({ thread: t.id, messages: t.messages });
}
