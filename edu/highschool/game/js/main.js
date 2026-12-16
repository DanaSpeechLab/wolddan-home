// 라우터 · 캔버스 배율 · 공통 화면
import { h, icon } from './ui.js';
import * as store from './store.js';
import { STAGES, MISSIONS, stageOf } from './data.js';
import { M1 } from './m1.js';
import { M2 } from './m2.js';
import { M3 } from './m3.js';
import { renderEnding } from './ending.js';

const RENDER = { ...M1, ...M2, ...M3 };
const app = document.getElementById('app');
let cleanup = null;

/* 배율 */
function fit() {
  const W = window.innerWidth, H = window.innerHeight;
  const s = Math.min(W / 1280, H / 720);
  app.style.transform = `scale(${s})`;
  app.style.left = `${Math.max(0, (W - 1280 * s) / 2)}px`;
  app.style.top = `${Math.max(0, (H - 720 * s) / 2)}px`;
}
window.addEventListener('resize', fit);
fit();

/* 공통 조각 */
const regs = () => ['r1', 'r2', 'r3', 'r4'].map(c => h('i', { class: 'reg ' + c, 'aria-hidden': 'true' }));
const ruler = () => h('div', { class: 'ruler', 'aria-hidden': 'true' });
const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
export { go };

function navLinks(extra = []) {
  return h('nav', { class: 'topnav', 'aria-label': '이동' },
    ...extra,
    h('button', { class: 'lnk', type: 'button', html: icon('home') + '<span>처음 화면</span>', onclick: () => go('#/') }));
}
function mapLink(n) {
  return h('button', { class: 'lnk', type: 'button', html: icon('map') + `<span>스테이지 ${n} 지도</span>`, onclick: () => go('#/s/' + n) });
}
function stageDone(st) { return st.missions.filter(store.isDone).length; }

/* 시작 */
function renderStart(root) {
  const any = store.hasProgress();
  const firstTodo = STAGES.flatMap(s => s.missions).find(id => !store.isDone(id));
  const resumeHash = store.state().last || (firstTodo ? '#/m/' + firstTodo : '#/end');

  const rows = STAGES.map(st => {
    const d = stageDone(st);
    return h('button', { class: 'srow', type: 'button', onclick: () => go('#/s/' + st.n), 'aria-label': `스테이지 ${st.n} ${st.name}, ${d}/3 완료` },
      h('span', { class: 'srow-n mono' }, '0' + st.n),
      h('span', { class: 'srow-main' },
        h('span', { class: 'srow-t' }, st.name),
        h('span', { class: 'srow-m' }, st.missions.map(id => MISSIONS[id].short).join(' · '))),
      h('span', { class: 'srow-l' }, st.lesson),
      h('span', { class: 'srow-s mono' + (d === 3 ? ' full' : '') }, `${d} / 3`),
    );
  });

  const confirmBox = h('div', { class: 'confirm', hidden: true },
    h('span', { class: 'p s hi' }, '진행 기록을 모두 지운다.'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => { store.reset(); go('#/s/1'); } }, '지우고 시작'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => { confirmBox.hidden = true; } }, '취소'));

  root.append(h('div', { class: 'scr start fade' },
    ...regs(),
    h('div', { class: 'kick' }, 'AI 체험 연수', h('span', { class: 'sep' }, '/'), '연습 게임', h('span', { class: 'sep' }, '/'), '2026.12.21'),
    h('h1', { class: 'start-t', tabindex: '-1' }, 'AI 연습판', h('br'), '세 스테이지 · 아홉 미션'),
    h('p', { class: 'start-sub p' }, '수업에서 본 것을 노트북에서 직접 해 보는 30분 연습. 혼자 하고, 결과는 이 화면에만 남는다.'),
    h('div', { class: 'srows' },
      h('div', { class: 'srows-head lab' }, h('span', null, 'NO'), h('span', null, '스테이지'), h('span', null, '수업'), h('span', null, '완료')),
      ...rows),
    h('figure', { class: 'start-fig' },
      h('img', { src: 'img/hero.webp', alt: '검은 재킷을 입은 학생 캐릭터가 손을 내미는 그림', width: 560, height: 840 }),
      h('figcaption', { class: 'aitag' }, 'AI 생성')),
    ruler(),
    h('p', { class: 'note' }, '번호 순서대로 하면 수업 흐름과 맞는다. 입력한 글은 이 노트북 안에만 남는다.'),
    h('div', { class: 'act' },
      confirmBox,
      any ? h('button', { class: 'btn', type: 'button', onclick: () => { confirmBox.hidden = false; confirmBox.querySelector('button').focus(); } }, '처음부터') : null,
      h('button', { class: 'btn pri', type: 'button', html: `<span>${any ? '이어하기' : '시작'}</span>` + icon('arrow'), onclick: () => go(any ? resumeHash : '#/s/1') })),
  ));
}

/* 스테이지 지도 */
function renderStage(root, n) {
  const st = STAGES[n - 1];
  const firstTodo = st.missions.find(id => !store.isDone(id));
  const nodes = st.missions.map((id, i) => {
    const m = MISSIONS[id];
    const d = store.isDone(id);
    return h('li', { class: 'mnode' + (d ? ' done' : '') + (id === firstTodo ? ' next' : '') },
      h('span', { class: 'mnode-dot', 'aria-hidden': 'true', html: d ? icon('check') : '' }),
      h('button', { class: 'mnode-b', type: 'button', onclick: () => go('#/m/' + id), 'aria-label': `미션 ${id} ${m.short}${d ? ', 완료' : ''}` },
        h('span', { class: 'mnode-id mono' }, 'MISSION ' + id),
        h('span', { class: 'mnode-t' }, m.short),
        h('span', { class: 'mnode-d' }, m.desc),
        h('span', { class: 'mnode-r' },
          h('span', { class: 'mono mnode-min' }, `약 ${m.min}분`),
          d ? h('span', { class: 'vd ok', html: icon('check') + `<span>미션 ${i + 1} 완료</span>` }) : h('span', { class: 'mnode-go', html: '<span>시작</span>' + icon('arrow') }))),
    );
  });
  const total = st.missions.reduce((a, id) => a + MISSIONS[id].min, 0);
  const allDone = stageDone(st) === 3;
  root.append(h('div', { class: 'scr stage fade' },
    ...regs(),
    h('div', { class: 'kick' }, `STAGE ${n} / 3`, h('span', { class: 'sep' }, '/'), st.lesson),
    navLinks(),
    h('div', { class: 'prog', 'aria-hidden': 'true' }, ...st.missions.map(id => h('i', { class: store.isDone(id) ? 'on' : '' }))),
    h('h1', { class: 'ttl', tabindex: '-1' }, `${st.name} · 미션 세 개`),
    h('div', { class: 'bd' },
      h('ol', { class: 'mroute' }, ...nodes),
      h('div', { class: 'stage-dim' }, h('div', { class: 'dim' }, h('i'), h('span', null, `약 ${total}분`))),
      h('figure', { class: 'stage-fig' },
        h('img', { src: 'img/' + st.img, alt: '기계 실습실과 창고에서 공부하는 학생 캐릭터 그림', width: 700, height: 467 }),
        h('figcaption', { class: 'aitag' }, 'AI 생성')),
    ),
    ruler(),
    h('p', { class: 'note' }, '끝낸 미션도 다시 열어 고칠 수 있다.'),
    h('div', { class: 'act' },
      n > 1 ? h('button', { class: 'btn', type: 'button', onclick: () => go('#/s/' + (n - 1)) }, `스테이지 ${n - 1}`) : null,
      allDone
        ? h('button', { class: 'btn pri', type: 'button', html: `<span>${n < 3 ? `스테이지 ${n + 1}` : '엔딩'}</span>` + icon('arrow'), onclick: () => go(n < 3 ? '#/s/' + (n + 1) : '#/end') })
        : h('button', { class: 'btn pri', type: 'button', html: `<span>${firstTodo} 시작</span>` + icon('arrow'), onclick: () => go('#/m/' + firstTodo) })),
  ));
}

/* 미션 껍데기 */
function renderMission(root, id) {
  const st = stageOf(id);
  const idx = st.missions.indexOf(id);
  const m = MISSIONS[id];
  const nextHash = idx < 2 ? '#/m/' + st.missions[idx + 1] : '#/c/' + st.n;
  const next = h('button', { class: 'btn pri', type: 'button', html: '<span>다음</span>' + icon('arrow') });
  const status = h('span', { class: 'st', 'aria-live': 'polite' });
  const note = h('p', { class: 'note' });
  const extra = h('span', { class: 'act-x' });
  const setNext = on => {
    next.setAttribute('aria-disabled', on ? 'false' : 'true');
    next.title = on ? '' : '미션을 끝내면 열린다';
    status.textContent = on ? `미션 ${idx + 1} 완료` : '';
  };
  next.addEventListener('click', () => { if (next.getAttribute('aria-disabled') === 'false') go(nextHash); });
  setNext(store.isDone(id));

  const body = h('div', { class: 'bd mb-' + id.replace('-', '') });
  const scr = h('div', { class: 'scr mission fade', 'data-m': id },
    ...regs(),
    h('div', { class: 'kick' }, `STAGE ${st.n}`, h('span', { class: 'sep' }, '/'), st.name, h('span', { class: 'sep' }, '/'), `MISSION ${idx + 1} OF 3`),
    navLinks([mapLink(st.n)]),
    h('div', { class: 'prog', 'aria-hidden': 'true' }, ...st.missions.map((mid, i) => h('i', { class: store.isDone(mid) || i < idx ? 'on' : i === idx ? 'cur' : '' }))),
    h('h1', { class: 'ttl', tabindex: '-1' }, m.head),
    body, ruler(), note,
    h('div', { class: 'act' }, extra, status, next));
  root.append(scr);

  const api = {
    id,
    st: store.mstate(id),
    save: store.save,
    isDone: () => store.isDone(id),
    done() { store.setDone(id); setNext(true); },
    note(t) { note.textContent = t; },
    extra(el) { extra.replaceChildren(...(el ? [el] : [])); },
    state: store.state,
    focusNext() { next.focus(); },
  };
  return RENDER[id](body, api);
}

/* 스테이지 완료 */
function renderComplete(root, n) {
  const st = STAGES[n - 1];
  const d = stageDone(st);
  root.append(h('div', { class: 'scr complete fade' },
    ...regs(),
    h('div', { class: 'kick' }, `STAGE ${n} / 3`, h('span', { class: 'sep' }, '/'), '완료'),
    navLinks([mapLink(n)]),
    h('div', { class: 'prog', 'aria-hidden': 'true' }, ...st.missions.map(id => h('i', { class: store.isDone(id) ? 'on' : '' }))),
    h('h1', { class: 'ttl', tabindex: '-1' }, `${st.name} · 스테이지 완료`),
    h('div', { class: 'bd' },
      h('div', { class: 'cp-lab lab' }, '이 스테이지에서 익힌 것'),
      h('ol', { class: 'cp-list' + (st.summary.length === 1 ? ' one' : '') },
        ...st.summary.map((t, i) => h('li', null, h('span', { class: 'mono cp-n' }, '0' + (i + 1)), h('span', { class: 'cp-t' }, t)))),
      h('div', { class: 'cp-ms' },
        ...st.missions.map((id, i) => h('span', { class: 'cp-m' },
          store.isDone(id) ? h('span', { class: 'vd ok', html: icon('check') + `<span>미션 ${i + 1} 완료</span>` }) : h('button', { class: 'lnk', type: 'button', onclick: () => go('#/m/' + id) }, `미션 ${i + 1} 남음`),
          h('span', { class: 'cp-mt' }, MISSIONS[id].short)))),
    ),
    ruler(),
    h('p', { class: 'note' }, d === 3 ? '세 미션을 모두 끝냈다.' : `남은 미션 ${3 - d}개는 지도에서 다시 열 수 있다.`),
    h('div', { class: 'act' },
      h('button', { class: 'btn pri', type: 'button', html: `<span>${n < 3 ? `스테이지 ${n + 1}` : '엔딩'}</span>` + icon('arrow'), onclick: () => go(n < 3 ? '#/s/' + (n + 1) : '#/end') })),
  ));
}

/* 라우터 */
function route() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { /* 무시 */ } }
  cleanup = null;
  app.replaceChildren();
  const hash = location.hash || '#/';
  let mm;
  try {
    if ((mm = hash.match(/^#\/s\/([123])$/))) renderStage(app, +mm[1]);
    else if ((mm = hash.match(/^#\/m\/([123]-[123])$/))) cleanup = renderMission(app, mm[1]);
    else if ((mm = hash.match(/^#\/c\/([123])$/))) renderComplete(app, +mm[1]);
    else if (hash === '#/end') cleanup = renderEnding(app, { regs, ruler, navLinks, go });
    else { if (hash !== '#/') history.replaceState(null, '', '#/'); renderStart(app); }
  } catch (e) {
    console.error(e);
    app.replaceChildren(h('div', { class: 'scr' }, h('p', { class: 'p hi', style: { padding: '80px' } }, '화면을 그리다 문제가 생겼다. 처음 화면으로 돌아간다.'),
      h('button', { class: 'btn', style: { margin: '0 80px' }, onclick: () => go('#/') }, '처음 화면')));
  }
  if (hash !== '#/' && /^#\/(s|m|c)\//.test(hash)) store.setLast(hash);
  const t = app.querySelector('h1');
  if (t) t.focus({ preventScroll: true });
}

store.load();
window.addEventListener('hashchange', route);
route();
