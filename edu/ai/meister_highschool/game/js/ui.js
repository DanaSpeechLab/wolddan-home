// DOM 헬퍼 · 아이콘 · 조사 · 복사 · 개인정보 경고

// replaceChildren에 null·false가 섞여도 글자로 찍히지 않게
export function put(el, ...kids) { el.replaceChildren(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)); return el; }

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const P = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
  lens: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/>',
  save: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M5 19h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  user: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
};
export function icon(name, extra = '') {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || ''}</svg>`;
}
export function ico(name) { const s = h('span', { html: icon(name), style: { display: 'inline-flex' } }); return s.firstChild; }

// 판정 글자: 색만으로 표시하지 않는다
export function verdict(ok, okText = '맞음', noText = '아님') {
  return h('span', { class: 'vd ' + (ok ? 'ok' : 'no'), html: icon(ok ? 'check' : 'x') + `<span>${ok ? okText : noText}</span>` });
}

// 받침 판정 후 조사 고르기. pair: '을/를', '이/가', '은/는', '과/와', '으로/로'
export function josa(word, pair) {
  const w = String(word || '').trim();
  const [a, b] = pair.split('/');
  if (!w) return b;
  const ch = w.charCodeAt(w.length - 1);
  if (ch >= 0xac00 && ch <= 0xd7a3) {
    const jong = (ch - 0xac00) % 28;
    if (pair === '으로/로' && jong === 8) return b; // ㄹ 받침은 '로'
    return jong ? a : b;
  }
  // 숫자·영문 끝: 대충 읽는 소리로
  const last = w[w.length - 1].toLowerCase();
  if ('013678lmnr'.includes(last)) return pair === '으로/로' && 'l1783'.includes(last) ? b : a;
  return b;
}
export const wj = (word, pair) => `${word}${josa(word, pair)}`;

// 복사: Clipboard API → execCommand → 선택만 해 두기
export async function copyText(text, btn) {
  let done = false;
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); done = true; }
  } catch (e) { done = false; }
  if (!done) {
    try {
      const ta = h('textarea', { style: { position: 'fixed', left: '-9999px', top: '0' } });
      ta.value = text; document.body.append(ta); ta.select();
      done = document.execCommand('copy'); ta.remove();
    } catch (e) { done = false; }
  }
  if (btn) {
    const lab = btn.querySelector('.bl') || btn;
    const old = btn.dataset.label || lab.textContent;
    btn.dataset.label = old;
    lab.textContent = done ? '복사됨' : 'Ctrl+C로 복사';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { lab.textContent = old; }, 1800);
  }
  return done;
}
export function copyBtn(getText, label = '복사', cls = 'btn sm') {
  const b = h('button', { class: cls, type: 'button', html: icon('copy') + `<span class="bl">${label}</span>` });
  b.addEventListener('click', () => copyText(getText(), b));
  return b;
}

// 개인정보 의심: 숫자 6자리 이상 또는 @
export function looksPII(s) {
  const t = String(s || '');
  return t.replace(/\D/g, '').length >= 6 || t.includes('@');
}
export const PII_MSG = '이름·전화번호·주소 같은 개인정보는 넣지 않는다.';

export const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function countTo(el, from, to, ms = 600) {
  if (reduced() || ms <= 0) { el.textContent = to.toLocaleString('ko-KR'); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString('ko-KR');
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
export const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));

// 화면 좌표 → 논리 좌표 (캔버스 배율 무관)
export function toLocal(el, clientX, clientY, w, hgt) {
  const r = el.getBoundingClientRect();
  return { x: (clientX - r.left) / r.width * w, y: (clientY - r.top) / r.height * hgt, r };
}
