// 로그인 화면이 Supabase 로그인 뒤 토큰을 넘기면, 서버에서 다시 확인하고 HttpOnly 쿠키로 바꿔 준다.
// POST {access_token, refresh_token} -> 쿠키 설정 / DELETE -> 쿠키 삭제
import { getUser, allowed, sessionCookies, clearCookies } from '../../_edu-auth.js';

const json = (body, status, cookies = []) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers: h });
};

export async function onRequestPost({ request }) {
  if (new URL(request.url).origin !== request.headers.get('Origin')) return json({ ok: false, error: 'origin' }, 403);
  let b;
  try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'body' }, 400); }
  if (!b || typeof b.access_token !== 'string' || typeof b.refresh_token !== 'string') return json({ ok: false, error: 'body' }, 400);
  const user = await getUser(b.access_token);
  if (!user) return json({ ok: false, error: 'invalid' }, 401);
  if (!allowed(user.email)) return json({ ok: false, error: 'denied' }, 403, clearCookies());
  return json({ ok: true }, 200, sessionCookies(b.access_token, b.refresh_token));
}

export async function onRequestDelete() {
  return json({ ok: true }, 200, clearCookies());
}
