import { verifyAccess } from '../../_lib/access.js';
import { json } from '../../_lib/util.js';

export async function onRequest(context) {
  if (!(await verifyAccess(context.request, context.env))) return json({ error: 'unauthorized' }, 401);
  return context.next();
}
