// Verifies the Cloudflare Access JWT. Fails closed if anything is missing or wrong.
let jwks = { at: 0, keys: null };
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
async function getKeys(team) {
  if (jwks.keys && Date.now() - jwks.at < 3600e3) return jwks.keys;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  const j = await r.json();
  jwks = { at: Date.now(), keys: j.keys };
  return j.keys;
}
export async function verifyAccess(request, env) {
  const { TEAM_DOMAIN, POLICY_AUD } = env;
  if (!TEAM_DOMAIN || !POLICY_AUD) return false;
  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt) return false;
  const parts = jwt.split('.');
  if (parts.length !== 3) return false;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64u(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(b64u(parts[1])));
    if (header.alg !== 'RS256') return false;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return false;
    if (payload.iss !== `https://${TEAM_DOMAIN}`) return false;
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.includes(POLICY_AUD)) return false;
    const jwk = (await getKeys(TEAM_DOMAIN)).find(k => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  } catch (e) {
    return false;
  }
}
