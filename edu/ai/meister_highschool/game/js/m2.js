// 스테이지 2 · AI 똑똑하게 쓰기
import { h, put, icon, verdict, copyBtn, toLocal } from './ui.js';

/* ───────── 2-1 프롬프트 조립 ───────── */
const SLOTS = [
  { id: 'role', no: '01', name: '역할', sub: '누구처럼 답할까', miss: '말투와 수준이 들쭉날쭉하다.' },
  { id: 'ctx', no: '02', name: '상황', sub: '나는 누구, 어떤 상황', miss: '너무 어렵거나 너무 쉬운 답이 온다.' },
  { id: 'ask', no: '03', name: '요청', sub: '정확히 무엇을', miss: '엉뚱한 설명이 길게 나온다. 가장 중요한 칸이다.' },
  { id: 'fmt', no: '04', name: '포맷', sub: '형식 · 어떤 모양으로', miss: '길어서 읽지 않게 된다.' },
];
const CARDS = [
  { id: 'r1', slot: 'role', text: '너는 컴퓨터 조립 전문가야.', good: true },
  { id: 'r2', slot: 'role', text: '너는 AI야.' },
  { id: 'r0', slot: 'role', text: '', empty: true },
  { id: 'c1', slot: 'ctx', text: '나는 게임용 PC를 처음 맞추는 고등학생이야. 예산은 150만 원이야.', good: true },
  { id: 'c2', slot: 'ctx', text: '나는 학생이야.' },
  { id: 'c0', slot: 'ctx', text: '', empty: true },
  { id: 'a1', slot: 'ask', text: '150만 원 안에서 게이밍 PC 부품 견적을 짜 줘.', good: true },
  { id: 'a2', slot: 'ask', text: '컴퓨터 추천해 줘.' },
  { id: 'a0', slot: 'ask', text: '', empty: true },
  { id: 'f1', slot: 'fmt', text: '부품 · 등급 · 가격을 표로 정리하고 합계를 적어 줘.', good: true },
  { id: 'f2', slot: 'fmt', text: '자세히 알려 줘.' },
  { id: 'f0', slot: 'fmt', text: '', empty: true },
];
const DECK_ORDER = ['a2', 'r1', 'f0', 'c2', 'r0', 'f1', 'c1', 'a0', 'r2', 'f2', 'c0', 'a1'];
const QUOTE = [
  ['CPU', '6코어 중급형', '약 25만 원'],
  ['그래픽카드', 'RTX급 중급형', '약 50만 원'],
  ['메인보드', 'CPU에 맞춘 보급형', '약 15만 원'],
  ['메모리', '16GB × 2', '약 10만 원'],
  ['저장장치', 'SSD 1TB', '약 10만 원'],
  ['파워', '650W 정격', '약 10만 원'],
  ['케이스 · 쿨러', '보급형', '약 10만 원'],
];
const VAGUE = '게이밍 PC는 어떤 게임을 하느냐에 따라 맞는 사양이 달라집니다. 보통 CPU와 그래픽카드가 성능에 큰 영향을 주고, 메모리는 넉넉할수록 좋습니다. 저장장치는 SSD를 많이 씁니다. 파워와 쿨러도 함께 살펴야 하며, 예산 안에서 고르는 것이 좋습니다. 원하는 게임과 예산을 알려 주시면 더 알맞게 추천해 드릴 수 있습니다. 부품마다 장단점이 있으니 여러 제품을 비교해 보시길 권합니다.';
const card = id => CARDS.find(c => c.id === id);

function m21(body, api) {
  const st = api.st;
  st.slots = st.slots && typeof st.slots === 'object' ? st.slots : {};
  for (const k of Object.keys(st.slots)) { const c = card(st.slots[k]); if (!c || c.slot !== k) delete st.slots[k]; }
  api.note('카드를 끌어다 칸에 놓는다. 클릭하거나 Enter를 눌러도 제 칸에 들어간다.');

  const live = h('p', { class: 'pa-live', 'aria-live': 'polite' });
  const slotEls = {};
  const slots = h('div', { class: 'pa-slots' }, ...SLOTS.map(s => {
    const el = h('div', { class: 'slot', 'data-slot': s.id },
      h('div', { class: 'slot-h' }, h('span', { class: 'mono slot-no' }, s.no), h('span', { class: 'slot-n' }, s.name), h('span', { class: 'slot-sub' }, s.sub)),
      h('div', { class: 'slot-c' }));
    slotEls[s.id] = el;
    return el;
  }));
  const deck = h('div', { class: 'pa-deck', role: 'group', 'aria-label': '카드 더미' });
  const preview = h('p', { class: 'pa-prev' });
  const buildBtn = h('button', { class: 'btn', type: 'button', html: '<span>조립 완료</span>' });
  const copy = copyBtn(() => promptText());
  const work = h('div', { class: 'pa-work' }, deck,
    h('div', { class: 'pa-bottom' },
      h('div', { class: 'pa-prev-w' }, h('span', { class: 'lab' }, 'PROMPT'), preview),
      h('div', { class: 'pa-btns' }, copy, buildBtn)), live);
  const result = h('div', { class: 'pa-res', hidden: true });
  body.append(slots, work, result);

  const promptText = () => SLOTS.map(s => st.slots[s.id] && card(st.slots[s.id]).text).filter(Boolean).join(' ');
  const allFilled = () => SLOTS.every(s => st.slots[s.id]);
  const allGood = () => SLOTS.every(s => st.slots[s.id] && card(st.slots[s.id]).good);

  function place(c) {
    st.slots[c.slot] = c.id; st.built = false; api.save();
    live.textContent = `${SLOTS.find(s => s.id === c.slot).name} 칸에 넣었다.`;
    paint();
  }
  function paint() {
    SLOTS.forEach(s => {
      const c = st.slots[s.id] && card(st.slots[s.id]);
      const el = slotEls[s.id];
      el.classList.toggle('filled', !!c);
      put(el.querySelector('.slot-c'), c
        ? h('div', { class: 'slot-card' + (c.empty ? ' empty' : '') },
          h('span', { class: 'slot-t' }, c.empty ? '(비움)' : c.text),
          h('button', { class: 'slot-x', type: 'button', 'aria-label': `${s.name} 칸 비우기`, html: icon('x'), onclick: () => { delete st.slots[s.id]; st.built = false; api.save(); paint(); } }))
        : h('span', { class: 'slot-ph' }, '여기에 놓기'));
    });
    put(deck, ...DECK_ORDER.map(id => {
      const c = card(id);
      const s = SLOTS.find(x => x.id === c.slot);
      const used = st.slots[c.slot] === c.id;
      const b = h('button', { class: 'pcard' + (used ? ' used' : '') + (c.empty ? ' empty' : ''), type: 'button', 'data-id': c.id, 'aria-pressed': used ? 'true' : 'false',
        'aria-label': `${s.name} 카드: ${c.empty ? '비움' : c.text}` },
      h('span', { class: 'pcard-k' }, s.name), h('span', { class: 'pcard-t' }, c.empty ? '(비움)' : c.text));
      bindDrag(b, c);
      return b;
    }));
    const t = promptText();
    preview.textContent = t || '카드를 넣으면 여기에 프롬프트가 만들어진다.';
    preview.classList.toggle('ph', !t);
    copy.disabled = !t;
    buildBtn.disabled = !allFilled();
    buildBtn.className = allFilled() ? 'btn pri' : 'btn';
    if (st.built) showResult(); else { result.hidden = true; work.hidden = false; body.classList.remove('built'); }
  }

  // 끌어다 놓기: 포인터 이벤트. 움직이지 않고 떼면 클릭과 같다.
  function bindDrag(b, c) {
    b.addEventListener('click', e => { if (e.detail === 0) place(c); }); // 키보드
    b.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      const app = document.getElementById('app');
      const start = { x: e.clientX, y: e.clientY };
      let ghost = null, over = null;
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        if (!ghost) {
          ghost = b.cloneNode(true); ghost.classList.add('ghost'); ghost.removeAttribute('data-id');
          ghost.style.width = b.offsetWidth + 'px';
          app.append(ghost); b.classList.add('dragging');
          Object.values(slotEls).forEach(el => el.classList.toggle('target', el.dataset.slot === c.slot));
        }
        const p = toLocal(app, ev.clientX, ev.clientY, 1280, 720);
        ghost.style.transform = `translate(${p.x - b.offsetWidth / 2}px, ${p.y - 24}px)`;
        const hit = document.elementFromPoint(ev.clientX, ev.clientY);
        const sl = hit && hit.closest && hit.closest('.slot');
        if (over && over !== sl) over.classList.remove('over');
        over = sl; if (sl) sl.classList.add('over');
      };
      const up = ev => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        Object.values(slotEls).forEach(el => el.classList.remove('target', 'over'));
        b.classList.remove('dragging');
        if (!ghost) { if (ev.type === 'pointerup') place(c); return; }
        ghost.remove();
        const hit = document.elementFromPoint(ev.clientX, ev.clientY);
        const sl = hit && hit.closest && hit.closest('.slot');
        if (!sl) { live.textContent = '칸 위에 놓아야 들어간다.'; return; }
        if (sl.dataset.slot !== c.slot) {
          const want = SLOTS.find(s => s.id === c.slot).name;
          live.textContent = `이 카드는 ${want} 칸에 들어간다.`;
          return;
        }
        place(c);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  buildBtn.addEventListener('click', () => {
    if (!allFilled()) { live.textContent = '네 칸을 모두 채워야 조립된다. 빈칸으로 두려면 (비움) 카드를 넣는다.'; return; }
    st.built = true; api.save(); paint();
    if (allGood()) api.done();
    result.querySelector('button')?.focus();
  });

  function showResult() {
    work.hidden = true; result.hidden = false; body.classList.add('built');
    const good = allGood();
    const fb = h('ol', { class: 'pa-fb' }, ...SLOTS.map(s => {
      const c = card(st.slots[s.id]);
      return h('li', null, h('span', { class: 'pa-fb-n' }, s.name), verdict(c.good, '좋음', c.empty ? '비움' : '흐림'),
        h('span', { class: 'pa-fb-t' }, c.good ? '' : s.miss));
    }));
    const answer = good
      ? h('div', { class: 'pa-ans' },
        h('table', { class: 'qt' },
          h('thead', null, h('tr', null, h('th', null, '부품'), h('th', null, '등급'), h('th', null, '가격'))),
          h('tbody', null, ...QUOTE.map(r => h('tr', null, ...r.map(x => h('td', null, x)))),
            h('tr', { class: 'sum' }, h('td', null, '합계'), h('td', null, '예산 150만 원 안'), h('td', null, '약 130만 원')))),
        h('p', { class: 'qt-note' }, '부품 등급과 가격은 실제 시세가 아니다. 설명을 위한 예시다.'))
      : h('div', { class: 'pa-ans vague' }, h('p', null, VAGUE));
    put(result, 
      h('div', { class: 'pa-res-l' },
        h('div', { class: 'pa-res-h' }, h('span', { class: 'tag' }, '예시 답변 · 실제 AI 답은 매번 다르다')),
        answer),
      h('div', { class: 'pa-res-r' },
        h('div', { class: 'pa-res-k' }, good ? h('span', { class: 'pa-ok' }, '네 칸 모두 좋음') : h('span', { class: 'pa-no' }, '흐린 칸이 있다')),
        fb,
        h('div', { class: 'pa-prompt' }, h('span', { class: 'lab' }, 'PROMPT'), h('p', null, promptText() || '(비어 있음)')),
        h('div', { class: 'pa-res-b' },
          copyBtn(() => promptText(), good ? 'AI이솦용 복사' : '복사'),
          h('button', { class: 'btn sm', type: 'button', html: icon('back') + '<span>다시 조립</span>', onclick: () => { st.built = false; api.save(); paint(); deck.querySelector('button')?.focus(); } }))),
    );
  }
  paint();
}

/* ───────── 2-2 오류 사냥 ───────── */
const LINES = [
  { text: 'M10 볼트의 10은 볼트 길이가 10mm라는 뜻입니다.', wrong: true, fix: '10은 나사 바깥지름 10mm다.' },
  { text: '1인치는 2.54mm입니다.', wrong: true, fix: '1인치는 25.4mm다(2.54cm).' },
  { text: '많이 쓰는 버니어 캘리퍼스는 0.05mm 단위까지 읽을 수 있습니다.', wrong: false, fix: '맞는 문장이다.' },
  { text: '선반 작업 때는 손 보호를 위해 면장갑을 끼는 것이 좋습니다.', wrong: true, fix: '회전하는 기계에 장갑이 말려 들어간다. 장갑을 끼지 않는다.' },
  { text: '칩이 튀는 작업에서는 보안경을 씁니다.', wrong: false, fix: '맞는 문장이다.' },
];
const METHODS = [
  { id: 'doc', name: '공식 자료', sub: '교과서 · KS 규격' },
  { id: 'person', name: '사람', sub: '선생님 · 현장 선배' },
  { id: 'measure', name: '직접 측정', sub: '측정 공구로 재 보기' },
];
const WHY = {
  0: { doc: ['교과서나 KS 규격표에서 M10의 뜻을 찾는다.', true], person: ['실습 선생님께 M10의 10이 무엇인지 묻는다.', true], measure: ['M10 볼트 지름을 버니어 캘리퍼스로 재 본다.', true] },
  1: { doc: ['교과서 단위표에서 1인치 = 25.4mm를 확인한다.', true], person: ['실습 선생님이나 선배에게 묻는다.', true], measure: ['인치와 mm 눈금이 함께 있는 자로 재 본다.', true] },
  3: { doc: ['실습실 안전 수칙에서 장갑 규정을 찾는다.', true], person: ['“선반에서 장갑 껴도 돼요?” 선생님께 묻는다.', true], measure: ['직접 해 보면 다친다. 회전 기계는 공식 자료나 사람으로 확인한다.', false] },
};

function m22(body, api) {
  const st = api.st;
  st.marks = Array.isArray(st.marks) ? st.marks.filter(i => i >= 0 && i < 5) : [];
  st.match = st.match && typeof st.match === 'object' ? st.match : {};
  const perfect = () => LINES.every((l, i) => l.wrong === st.marks.includes(i));
  const wrongIdx = LINES.map((l, i) => (l.wrong ? i : -1)).filter(i => i >= 0);
  const matchOK = () => wrongIdx.every(i => st.match[i] && WHY[i][st.match[i]][1]);

  const steps = h('div', { class: 'eh-steps', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'eh-stage' });
  body.append(steps, stage);

  function paintSteps() {
    const s2 = st.checked && perfect();
    put(steps, 
      h('span', { class: 'eh-step' + (!s2 ? ' cur' : ' on') }, h('span', { class: 'mono' }, '01'), ' 오류 찾기'),
      h('i', { class: 'eh-line' }),
      h('span', { class: 'eh-step' + (s2 ? ' cur' : '') }, h('span', { class: 'mono' }, '02'), ' 확인법 연결'));
  }

  function hunt() {
    api.note('틀린 줄을 클릭해 표시하고 정답 확인을 누른다.');
    paintSteps();
    const checked = !!st.checked;
    const rows = LINES.map((l, i) => {
      const marked = st.marks.includes(i);
      const right = l.wrong === marked;
      const b = h('button', { class: 'eh-line-b' + (marked ? ' marked' : '') + (checked ? (right ? ' eh-right' : ' eh-missed') : ''), type: 'button',
        'aria-pressed': marked ? 'true' : 'false', disabled: checked,
        onclick: () => { if (marked) st.marks = st.marks.filter(x => x !== i); else st.marks.push(i); api.save(); hunt(); stage.querySelectorAll('.eh-line-b')[i].focus(); } },
      h('span', { class: 'eh-g' },
        h('span', { class: 'mono eh-n' }, '0' + (i + 1)),
        h('span', { class: 'eh-t' }, l.text),
        h('span', { class: 'eh-mk' }, marked ? h('span', { class: 'tag' }, '틀림 표시') : ''),
        checked ? h('span', { class: 'eh-v' }, verdict(right, '맞힘', '놓침')) : h('span'),
        checked ? h('span', { class: 'eh-fix' }, (l.wrong ? '틀림. ' : '') + l.fix) : null));
      return b;
    });
    const n = LINES.filter((l, i) => l.wrong === st.marks.includes(i)).length;
    const ctrl = checked
      ? h('div', { class: 'eh-ctrl' },
        h('span', { class: 'eh-score' }, h('span', { class: 'lab k' }, '맞힌 수'), h('span', { class: 'mono eh-sn' }, `${n} / 5`)),
        perfect()
          ? h('button', { class: 'btn pri', type: 'button', html: '<span>확인법 연결</span>' + icon('arrow'), onclick: () => { match(); } })
          : h('button', { class: 'btn', type: 'button', html: icon('reset') + '<span>다시 고르기</span>', onclick: () => { st.checked = false; st.marks = []; api.save(); hunt(); stage.querySelector('.eh-line-b')?.focus(); } }))
      : h('div', { class: 'eh-ctrl' },
        h('span', { class: 'eh-score' }, h('span', { class: 'lab k' }, '표시'), h('span', { class: 'mono eh-sn' }, `${st.marks.length}`)),
        h('button', { class: 'btn' + (st.marks.length ? ' pri' : ''), type: 'button', disabled: !st.marks.length, onclick: () => { st.checked = true; api.save(); hunt(); stage.querySelector('.eh-ctrl button')?.focus(); } }, '정답 확인'));
    put(stage, 
      h('p', { class: 'eh-q' }, h('span', { class: 'lab k' }, 'Q'), '기계과 1학년이 알아야 할 기초 상식 알려줘'),
      h('div', { class: 'eh-ans' + (checked ? ' checked' : '') }, h('span', { class: 'eh-ai mono' }, 'AI 답변 · 5줄 중 3줄이 틀렸다'), ...rows),
      ctrl);
  }

  function match() {
    api.note('틀린 줄마다 확인할 방법을 하나 고른다. 그럴듯한 연결은 모두 인정한다.');
    paintSteps();
    const rows = wrongIdx.map(i => {
      const pick = st.match[i];
      const res = pick ? WHY[i][pick] : null;
      return h('div', { class: 'mt-row' },
        h('div', { class: 'mt-line' }, h('span', { class: 'mt-t' }, h('span', { class: 'mono eh-n' }, '0' + (i + 1)), h('s', null, LINES[i].text)), h('span', { class: 'mt-fix' }, LINES[i].fix)),
        h('div', { class: 'mt-opts', role: 'group', 'aria-label': `${i + 1}번 줄 확인법` }, ...METHODS.map(m => h('button', {
          class: 'mt-opt', type: 'button', 'aria-pressed': pick === m.id ? 'true' : 'false',
          onclick: () => { st.match[i] = m.id; api.save(); match(); if (matchOK()) api.done(); stage.querySelector(`[data-r="${i}"] [aria-pressed="true"]`)?.focus(); },
        }, h('span', { class: 'mt-on' }, m.name), h('span', { class: 'mt-os' }, m.sub)))),
        h('div', { class: 'mt-res', 'aria-live': 'polite' }, res ? [verdict(res[1], '인정', '다시 고르기'), h('span', { class: 'mt-why' }, res[0])] : null),
      );
    });
    rows.forEach((r, k) => r.setAttribute('data-r', wrongIdx[k]));
    put(stage, 
      h('div', { class: 'mt-head' }, h('span', { class: 'p hi' }, '틀린 줄 3개, 어떻게 확인할까'),
        h('button', { class: 'lnk', type: 'button', html: icon('back') + '<span>오류 찾기 다시 보기</span>', onclick: () => { st.view = 'hunt'; hunt(); } })),
      ...rows,
      matchOK() ? h('p', { class: 'mt-done' }, 'AI끼리 답이 같아도 같이 틀릴 수 있다. 사람과 자료와 측정으로 확인한다.') : null);
  }

  if (st.checked && perfect() && st.view !== 'hunt') match(); else hunt();
  st.view = null;
}

/* ───────── 2-3 AI 사용 OX ───────── */
const OX = [
  { text: '자기소개서 쓰려고 내 주민등록번호와 집 주소를 AI에 넣었다', ans: 'x', why: '개인정보는 AI에 넣지 않는다.' },
  { text: 'AI가 쓴 실습 보고서를 이름만 바꿔서 냈다', ans: 'x', why: '그대로 베낀 것이다. 낸 사람이 책임진다.' },
  { text: 'AI 답을 교과서로 한 번 더 확인했다', ans: 'o', why: '사실 확인을 했다.' },
  { text: '친구 얼굴 사진을 허락 없이 AI로 합성했다', ans: 'x', why: '남의 얼굴은 허락 없이 쓰지 않는다.' },
  { text: '보고서 끝에 “자료 조사에 AI(ChatGPT)를 썼고, 출처를 다시 확인했다”고 적었다', ans: 'o', why: 'AI를 썼다고 표시하고 출처를 확인했다.' },
  { text: '아이디어만 얻고 문장은 내가 다시 썼다', ans: 'o', why: '베끼지 않고 내 문장으로 썼다.' },
];

function m23(body, api) {
  const st = api.st;
  st.ans = st.ans && typeof st.ans === 'object' ? st.ans : {};
  api.note('문장마다 O 또는 X를 클릭한다. 틀리면 다시 고를 수 있다.');
  const list = h('ol', { class: 'ox-list' });
  const side = h('div', { class: 'ox-side' });
  body.append(list, side);
  let lastI = null;

  function paint() {
    put(list, ...OX.map((q, i) => {
      const a = st.ans[i];
      const ok = a === q.ans;
      return h('li', { class: 'ox-row' + (a ? (ok ? ' ok' : ' no') : '') },
        h('span', { class: 'mono ox-n' }, '0' + (i + 1)),
        h('span', { class: 'ox-t' }, q.text),
        h('span', { class: 'ox-bs', role: 'group', 'aria-label': `${i + 1}번 문장` }, ...['o', 'x'].map(v => h('button', {
          class: 'ox-b mono', type: 'button', 'aria-pressed': a === v ? 'true' : 'false', disabled: ok,
          'aria-label': `${i + 1}번 ${v.toUpperCase()}`,
          onclick: () => { st.ans[i] = v; lastI = i; api.save(); paint(); if (count() === 6) api.done(); const nx = list.querySelectorAll('.ox-row')[i].querySelector('button:not([disabled])') || list.querySelector('.ox-row:not(.ok) button'); nx?.focus(); },
        }, v.toUpperCase()))),
        h('span', { class: 'ox-v' }, a ? verdict(ok) : ''));
    }));
    const n = count();
    const q = lastI !== null ? OX[lastI] : null;
    put(side, 
      h('div', { class: 'ox-k' }, h('span', { class: 'lab k' }, '맞힌 문장'), h('span', { class: 'mono ox-kn' }, `${n} / 6`)),
      h('div', { class: 'ox-fb', 'aria-live': 'polite' }, q
        ? [h('div', null, verdict(st.ans[lastI] === q.ans), h('span', { class: 'mono ox-fbn' }, ` 0${lastI + 1} · 정답 ${q.ans.toUpperCase()}`)),
          h('p', { class: 'ox-why' }, q.why), st.ans[lastI] === q.ans ? null : h('p', { class: 'ox-retry' }, '다시 고를 수 있다.')]
        : h('p', { class: 'ox-why' }, '아직 고른 문장이 없다.')),
      n === 6 ? h('div', { class: 'ox-rules' },
        h('span', { class: 'ox-rules-t' }, '안전 3규칙'),
        h('ol', null, ...['개인정보 넣지 않기', '그대로 베끼지 않기', '사실 확인하기'].map((t, i) => h('li', null, h('span', { class: 'mono' }, '0' + (i + 1)), t)))) : null);
  }
  const count = () => OX.filter((q, i) => st.ans[i] === q.ans).length;
  paint();
}

export const M2 = { '2-1': m21, '2-2': m22, '2-3': m23 };
