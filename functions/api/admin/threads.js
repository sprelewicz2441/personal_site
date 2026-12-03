import { json } from '../../_lib/util.js';

export async function onRequestGet({ env }) {
  const out = [];
  let cursor;
  do {
    const page = await env.CHAT.list({ prefix: 't:', cursor });
    for (const k of page.keys) if (k.metadata) out.push(k.metadata);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  out.sort((a, b) => b.updated - a.updated);
  return json({ threads: out });
}
