// /edu/invention/ 아래 모든 파일(시연판·목업·JS·CSS)은 허용된 이메일로 로그인해야 열린다.
import { authed, LOGIN_PATH, LOCK } from '../../_edu-auth.js';

export async function onRequest({ request, next }) {
  if (!LOCK) return next();
  const url = new URL(request.url);
  let a;
  try { a = await authed(request); } catch (e) { a = { user: null, setCookies: [] }; }

  if (!a.user) {
    const to = new URL(LOGIN_PATH, url);
    to.searchParams.set('next', url.pathname + url.search);
    if (a.denied) to.searchParams.set('denied', '1');
    const h = new Headers({ Location: to.toString(), 'Cache-Control': 'no-store' });
    for (const c of (a.setCookies.length ? a.setCookies : [])) h.append('Set-Cookie', c);
    return new Response(null, { status: 302, headers: h });
  }

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'private, no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  for (const c of a.setCookies) out.headers.append('Set-Cookie', c);
  return out;
}
