// POST {password, label?} -> 맞으면 방문 쿠키를 주고 {ok:true}
import { rpc, visitCookie, uaKind } from '../../_cb-gate.js';

const json = (body, status, cookie) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  if (cookie) h.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers: h });
};

export async function onRequestPost({ request }) {
  if (new URL(request.url).origin !== request.headers.get('Origin')) return json({ ok: false, error: 'origin' }, 403);
  let b;
  try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'body' }, 400); }
  const pw = b && typeof b.password === 'string' ? b.password.slice(0, 100) : '';
  if (!pw) return json({ ok: false, error: 'empty' }, 400);
  const label = typeof b.label === 'string' ? b.label.slice(0, 30) : null;
  const { device, browser } = uaKind(request.headers.get('User-Agent') || '');
  const r = await rpc('cb_gate_enter', { pw, p_label: label, p_device: device, p_browser: browser });
  if (!r.ok) return json({ ok: false, error: r.body && /too_many/.test(r.body.message || '') ? 'too_many' : 'server' }, r.status === 400 ? 429 : 502);
  if (!r.body) return json({ ok: false, error: 'wrong' }, 401);
  return json({ ok: true }, 200, visitCookie(r.body));
}
