// 발명교실 페이지 잠금 공용 코드 (Cloudflare Pages Functions)
// 로그인은 Supabase Auth(wolddan 프로젝트)로 하고, 서버에서 토큰을 Supabase에 확인한 뒤
// 이메일이 ALLOW 안에 있을 때만 페이지를 내준다. 쿠키는 HttpOnly 라 페이지 스크립트가 못 읽는다.
export const SB_URL = 'https://ukdtkxfenukhcisrikwb.supabase.co';
export const SB_KEY = 'sb_publishable_qBu7WDdHlF85jWeGRBQHWA_KDdyk5ax';
// 잠금 스위치: true = 허용 이메일 로그인 필요, false = 누구나 열람
// 2026-12-09 해제 → 2026-12-16 민영 요청으로 다시 잠금(/edu/invention 전체, 클래스 브릿지 포함, 민영만)
export const LOCK = true;
export const ALLOW = ['contact@wolddan.com'];
export const LOGIN_PATH = '/edu/login/';

const AT = 'wd_edu_at', RT = 'wd_edu_rt';
const cache = new Map(); // access token -> {user, exp}

export const allowed = email => ALLOW.includes(String(email || '').trim().toLowerCase());

export function readCookies(req) {
  const out = {};
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export async function getUser(token) {
  if (!token) return null;
  const hit = cache.get(token);
  if (hit && hit.exp > Date.now()) return hit.user;
  const r = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token } });
  if (!r.ok) return null;
  const user = await r.json();
  if (cache.size > 200) cache.clear();
  cache.set(token, { user, exp: Date.now() + 60_000 });
  return user;
}

export async function refresh(rt) {
  if (!rt) return null;
  const r = await fetch(SB_URL + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: rt })
  });
  if (!r.ok) return null;
  const s = await r.json();
  return s && s.access_token && s.user ? s : null;
}

const cookie = (name, val, maxAge) =>
  `${name}=${encodeURIComponent(val)}; Path=/edu/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export const sessionCookies = (at, rt) => [cookie(AT, at, 3600), cookie(RT, rt, 60 * 60 * 24 * 30)];
export const clearCookies = () => [cookie(AT, '', 0), cookie(RT, '', 0)];

// 요청의 쿠키로 허용된 사용자를 찾는다. 필요하면 토큰을 새로 받아 setCookies 로 돌려준다.
export async function authed(req) {
  const c = readCookies(req);
  let user = await getUser(c[AT]);
  let setCookies = [];
  if (!user && c[RT]) {
    const s = await refresh(c[RT]);
    if (s) { user = s.user; setCookies = sessionCookies(s.access_token, s.refresh_token); }
  }
  if (user && !allowed(user.email)) return { user: null, denied: user.email, setCookies: clearCookies() };
  return { user, setCookies };
}
