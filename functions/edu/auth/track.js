// POST [{type,target,ms,at}] -> 방문 쿠키의 토큰으로 cb_track 에 넘긴다.
import { readCookies } from '../../_edu-auth.js';
import { rpc, visitToken } from '../../_cb-gate.js';

export async function onRequestPost({ request }) {
  const token = visitToken(readCookies(request));
  if (!token) return new Response(null, { status: 204 });
  let events;
  try { events = JSON.parse((await request.text()).slice(0, 20000)); } catch (e) { return new Response(null, { status: 400 }); }
  if (!Array.isArray(events)) return new Response(null, { status: 400 });
  await rpc('cb_track', { p_token: token, p_events: events.slice(0, 60) });
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
