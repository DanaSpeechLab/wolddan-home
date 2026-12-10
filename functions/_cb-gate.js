// 클래스 브릿지(/edu/invention/example1/) 비밀번호 입장 공용 코드.
// 비밀번호는 코드에 없다. Supabase 표 cb_gate 에 해시로만 있고, 확인은 DB 함수 cb_gate_enter 가 한다.
// 맞으면 방문 토큰(uuid)을 HttpOnly 쿠키로 준다. 페이지 스크립트는 토큰을 못 읽고, 행동 기록은 /edu/auth/track 이 쿠키를 보고 대신 보낸다.
import { SB_URL, SB_KEY } from './_edu-auth.js';

// 입장 비밀번호 스위치: true = 비밀번호 화면을 거쳐야 열림, false = 누구나 바로 열림(2026-12-10 민영 요청으로 끔).
// 꺼져 있어도 처음 들어온 브라우저에 방문 쿠키를 자동으로 줘서 이용 기록은 계속 남긴다.
export const CB_GATE = false;
export const CB_PATH = '/edu/invention/example1/';
export const ENTER_PATH = '/edu/enter/';
const VC = 'wd_cb_visit';
const cache = new Map(); // token -> exp

export async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const text = await r.text();
  let body = null; try { body = JSON.parse(text); } catch (e) {}
  return { ok: r.ok, status: r.status, body };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function visitToken(cookies) {
  const t = cookies[VC];
  return t && UUID.test(t) ? t : null;
}

export async function visitValid(token) {
  if (!token) return false;
  const hit = cache.get(token);
  if (hit && hit > Date.now()) return true;
  const r = await rpc('cb_gate_check', { p_token: token });
  const ok = r.ok && r.body === true;
  if (ok) { if (cache.size > 500) cache.clear(); cache.set(token, Date.now() + 5 * 60_000); }
  return ok;
}

export const visitCookie = token =>
  `${VC}=${encodeURIComponent(token)}; Path=/edu/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`;

// 전체 UA 는 저장하지 않고 기기 종류와 브라우저 이름만 뽑는다.
export function uaKind(ua = '') {
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
  const browser = /SamsungBrowser/i.test(ua) ? 'Samsung' : /KAKAOTALK/i.test(ua) ? 'KakaoTalk' : /NAVER/i.test(ua) ? 'Naver'
    : /Edg\//i.test(ua) ? 'Edge' : /Whale/i.test(ua) ? 'Whale' : /Chrome|CriOS/i.test(ua) ? 'Chrome'
    : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Safari/i.test(ua) ? 'Safari' : 'Other';
  return { device, browser };
}
