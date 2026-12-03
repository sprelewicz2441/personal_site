export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}
export function clean(v, max) {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const ID_RE = /^[a-f0-9]{32}$/;
export function newId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function readThread(env, id) {
  const raw = await env.CHAT.get('t:' + id);
  return raw ? JSON.parse(raw) : null;
}
export async function writeThread(env, t, unread) {
  const last = t.messages[t.messages.length - 1];
  t.updated = Date.now();
  await env.CHAT.put('t:' + t.id, JSON.stringify(t), {
    metadata: {
      id: t.id, name: t.name, email: t.email, created: t.created, updated: t.updated,
      unread: !!unread, count: t.messages.length,
      last: last ? last.from : '', preview: last ? last.text.slice(0, 120) : ''
    }
  });
}
