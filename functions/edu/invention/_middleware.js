// /edu/invention/ 아래 파일 접근 규칙
// 1) /edu/invention/insights/ : 행동 대시보드. 늘 허용 이메일(contact@wolddan.com) 로그인 필요.
// 2) /edu/invention/example1/ : 클래스 브릿지. 입장 비밀번호(방문 쿠키) 또는 허용 이메일 로그인이면 열린다.
// 3) 나머지 : LOCK 이 true 일 때만 허용 이메일 로그인 필요(지금은 false).
import { authed, readCookies, LOGIN_PATH, LOCK } from '../../_edu-auth.js';
import { CB_PATH, ENTER_PATH, visitToken, visitValid } from '../../_cb-gate.js';

const INSIGHTS = '/edu/invention/insights/';

function redirect(url, path, a) {
  const to = new URL(path, url);
  to.searchParams.set('next', url.pathname + url.search);
  if (a && a.denied) to.searchParams.set('denied', '1');
  const h = new Headers({ Location: to.toString(), 'Cache-Control': 'no-store' });
  for (const c of (a && a.setCookies) || []) h.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers: h });
}

async function pass(next, setCookies = []) {
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'private, no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  for (const c of setCookies) out.headers.append('Set-Cookie', c);
  return out;
}

async function adminCheck(request) {
  try { return await authed(request); } catch (e) { return { user: null, setCookies: [] }; }
}

export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  const p = url.pathname;

  if (p.startsWith(INSIGHTS) || p === INSIGHTS.slice(0, -1)) {
    const a = await adminCheck(request);
    return a.user ? pass(next, a.setCookies) : redirect(url, LOGIN_PATH, a);
  }

  if (p.startsWith(CB_PATH) || p === CB_PATH.slice(0, -1)) {
    let ok = false;
    try { ok = await visitValid(visitToken(readCookies(request))); } catch (e) {}
    if (ok) return pass(next);
    const a = await adminCheck(request);
    if (a.user) return pass(next, a.setCookies);
    return redirect(url, ENTER_PATH);
  }

  if (!LOCK) return next();
  const a = await adminCheck(request);
  return a.user ? pass(next, a.setCookies) : redirect(url, LOGIN_PATH, a);
}
