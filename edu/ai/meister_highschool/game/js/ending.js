// 엔딩 · 네 컷 콘티 PNG 저장(내 컴퓨터로만, 서버 전송 없음)
import { h, icon } from './ui.js';
import * as store from './store.js';
import { STAGES, ORDER } from './data.js';
import { CUTS, cutOf, cutSentence } from './m3.js';

const LINES = [
  ['AI 판별', 'AI를 썼다면 AI 생성물이라고 표시한다'],
  ['AI 똑똑하게 쓰기', '역할 · 상황 · 요청 · 포맷을 담아 묻고, 답은 공식 자료 · 사람 · 직접 측정으로 확인한다'],
  ['AI 네 컷 진로 로드맵', 'AI에게 내 방향을 먼저 알려 준다'],
];

function cutsData() {
  const st = store.mstate('3-2');
  return CUTS.map((c, i) => ({ ...c, sent: cutSentence(cutOf(st, i)) }));
}

// 낱말 단위 줄바꿈(긴 낱말은 글자 단위)
function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW) { cur = t; continue; }
    if (cur) lines.push(cur);
    if (ctx.measureText(w).width <= maxW) { cur = w; continue; }
    let part = '';
    for (const ch of w) { if (ctx.measureText(part + ch).width > maxW) { lines.push(part); part = ch; } else part += ch; }
    cur = part;
  }
  if (cur) lines.push(cur);
  return lines;
}

async function drawPNG() {
  const W = 1600, H = 1000;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  try {
    await Promise.all(['400 30px Pretendard', '600 30px Pretendard', '500 20px "Geist Mono"'].map(f => document.fonts.load(f, '가나다 2026')));
  } catch (e) { /* 시스템 글꼴로 그린다 */ }
  const SANS = 'Pretendard, "Malgun Gothic", sans-serif', MONO = '"Geist Mono", Consolas, monospace';
  ctx.fillStyle = '#0E0E11'; ctx.fillRect(0, 0, W, H);
  // 정합 표시
  ctx.strokeStyle = '#3F3F48'; ctx.lineWidth = 1;
  for (const [x, y] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) {
    ctx.beginPath(); ctx.moveTo(x - 10, y + .5); ctx.lineTo(x + 10, y + .5); ctx.moveTo(x + .5, y - 10); ctx.lineTo(x + .5, y + 10); ctx.stroke();
  }
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9CA3AF'; ctx.font = `600 22px ${SANS}`;
  ctx.fillText('AI 체험 연수 · 3교시 · 2026.12.21', 100, 112);
  ctx.fillStyle = '#F4F4F5'; ctx.font = `600 52px ${SANS}`;
  ctx.fillText('내 네 컷 진로 콘티', 100, 180);
  const job = String(store.mstate('3-1').job || '').trim();
  if (job) { ctx.fillStyle = '#9CA3AF'; ctx.font = `500 26px ${SANS}`; ctx.fillText(`10년 후 직업 · ${job}`, 100, 228); }

  const cuts = cutsData();
  const gx = 100, gy = 270, gap = 28, cw = (W - 200 - gap) / 2, ch = (H - gy - 120 - gap) / 2;
  cuts.forEach((c, i) => {
    const x = gx + (i % 2) * (cw + gap), y = gy + Math.floor(i / 2) * (ch + gap);
    ctx.fillStyle = '#16161A'; ctx.fillRect(x, y, cw, ch);
    ctx.strokeStyle = i === 3 ? '#8B7BF0' : '#3F3F48'; ctx.lineWidth = i === 3 ? 2 : 1;
    ctx.strokeRect(x + .5, y + .5, cw - 1, ch - 1);
    ctx.fillStyle = '#9CA3AF'; ctx.font = `600 20px ${MONO}`;
    ctx.fillText(`CUT ${i + 1} · ${c.year}`, x + 32, y + 50);
    ctx.fillStyle = '#F4F4F5'; ctx.font = `600 34px ${SANS}`;
    ctx.fillText(c.name, x + 32, y + 98);
    ctx.font = `400 28px ${SANS}`;
    ctx.fillStyle = c.sent ? '#F4F4F5' : '#6B7280';
    wrap(ctx, c.sent || '비어 있음', cw - 64).slice(0, 4).forEach((ln, k) => ctx.fillText(ln, x + 32, y + 150 + k * 40));
  });
  // 눈금자
  const ry = H - 80;
  ctx.strokeStyle = '#3F3F48'; ctx.beginPath(); ctx.moveTo(100, ry + .5); ctx.lineTo(W - 100, ry + .5); ctx.stroke();
  for (let x = 100; x <= W - 100; x += 25) { ctx.beginPath(); ctx.moveTo(x + .5, ry); ctx.lineTo(x + .5, ry + ((x - 100) % 100 === 0 ? 10 : 5)); ctx.stroke(); }
  ctx.fillStyle = '#9CA3AF'; ctx.font = `500 20px ${SANS}`;
  ctx.fillText('그림 자리에는 한 줄 문장을 적었다. AI로 그림을 만들면 ‘AI 생성물’이라고 적는다.', 100, H - 40);
  return cv;
}

async function savePNG(btn) {
  const lab = btn.querySelector('.bl');
  lab.textContent = '만드는 중';
  try {
    const cv = await drawPNG();
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    const a = document.createElement('a');
    a.download = '네컷콘티.png';
    if (blob) { a.href = URL.createObjectURL(blob); } else { a.href = cv.toDataURL('image/png'); }
    document.body.append(a); a.click(); a.remove();
    if (blob) setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    lab.textContent = '저장됨';
  } catch (e) {
    lab.textContent = '저장 실패';
  }
  setTimeout(() => { lab.textContent = '이미지로 저장'; }, 2000);
}

export function renderEnding(root, { regs, ruler, navLinks, go }) {
  const done = ORDER.filter(store.isDone).length;
  const cuts = cutsData();
  const saveBtn = h('button', { class: 'btn pri', type: 'button', html: icon('save') + '<span class="bl">이미지로 저장</span>' });
  saveBtn.addEventListener('click', () => savePNG(saveBtn));
  const confirmBox = h('div', { class: 'confirm', hidden: true },
    h('span', { class: 'p s hi' }, '진행 기록을 모두 지운다.'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => { store.reset(); go('#/'); } }, '지우기'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => { confirmBox.hidden = true; resetBtn.focus(); } }, '취소'));
  const resetBtn = h('button', { class: 'btn', type: 'button', html: icon('reset') + '<span>처음부터 다시</span>', onclick: () => { confirmBox.hidden = false; confirmBox.querySelector('button').focus(); } });

  root.append(h('div', { class: 'scr ending fade' },
    ...regs(),
    h('div', { class: 'kick' }, 'ENDING', h('span', { class: 'sep' }, '/'), `완료 미션 ${done} / 9`),
    navLinks(),
    h('div', { class: 'prog', 'aria-hidden': 'true' }, ...STAGES.map(s => h('i', { class: s.missions.every(store.isDone) ? 'on' : '' }))),
    h('h1', { class: 'ttl', tabindex: '-1' }, '오늘의 연습 · 세 줄 정리와 네 컷 콘티'),
    h('div', { class: 'bd' },
      h('ol', { class: 'en-lines' }, ...LINES.map(([k, t], i) => h('li', null,
        h('span', { class: 'mono en-n' }, `STAGE ${i + 1}`), h('span', { class: 'en-k' }, k), h('span', { class: 'en-t' }, t)))),
      h('div', { class: 'en-cuts' },
        h('div', { class: 'en-ch' }, h('span', { class: 'en-ct' }, '내 네 컷 콘티'), h('span', { class: 'en-cs' }, '그림 자리에 한 줄 문장')),
        h('div', { class: 'en-grid' }, ...cuts.map((c, i) => h('div', { class: 'en-cut' + (i === 3 ? ' last' : '') },
          h('span', { class: 'mono en-y' }, `CUT ${i + 1} · ${c.year}`),
          h('span', { class: 'en-cn' }, c.name),
          h('p', { class: 'en-s' + (c.sent ? '' : ' ph') }, c.sent || '비어 있음')))),
        cuts.some(c => !c.sent) ? h('button', { class: 'lnk en-go', type: 'button', onclick: () => go('#/m/3-2') }, '3-2에서 컷 채우기') : null),
    ),
    ruler(),
    h('p', { class: 'note' }, '저장한 이미지는 이 컴퓨터의 다운로드 폴더에만 생긴다. 어디로도 보내지 않는다.'),
    h('div', { class: 'act' }, confirmBox, resetBtn, saveBtn),
  ));
}
