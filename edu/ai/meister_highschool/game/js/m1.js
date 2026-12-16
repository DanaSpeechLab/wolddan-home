// 스테이지 1 · AI 판별
import { h, put, icon, verdict, countTo, wait, toLocal } from './ui.js';

/* ───────── 1-1 단서 찾기 ───────── */
// 좌표는 원본 700×467 그림을 직접 확대해 보고 정했다(이미지 % 좌표).
const CLUES = [
  { id: 'text', label: '글자', sure: true, rect: [42.9, 80.9, 72.1, 96.4], mark: [57.5, 88.5],
    text: '클립보드 서류에 칸과 줄은 있는데 읽을 수 있는 글자가 없다. 글자 자리에 회색 막대만 있다.' },
  { id: 'hand', label: '손', sure: false, rect: [22.9, 48.2, 40.7, 66.4], mark: [30.7, 56.7],
    text: '확대해서 확인할 곳. 커넥터를 쥔 손의 손가락 수와 마디를 센다. 이 손에는 뚜렷한 오류가 보이지 않는다.' },
  { id: 'skin', label: '매끈함', sure: true, rect: [32.1, 12.8, 46.4, 33.2], mark: [38.9, 24.0],
    text: '얼굴에 모공이나 잔주름이 하나도 없다. 피부와 빛이 광고 사진처럼 너무 매끈하다.' },
];
const IW = 750, IH = 500, ZOOM = 2.5, LR = 95; // 그림 표시 크기, 배율, 돋보기 반지름

function m11(body, api) {
  const st = api.st;
  st.found = Array.isArray(st.found) ? st.found.filter(id => CLUES.some(c => c.id === id)) : [];
  api.note('돋보기로 훑고 단서라고 생각하는 곳을 클릭한다. 키보드: 그림 선택 후 방향키로 이동, Enter로 확인.');

  const img = h('img', { src: 'img/clue-warehouse.webp', alt: '창고에서 두 학생이 커넥터와 클립보드 서류를 보고 있는 AI 생성 그림', width: IW, height: IH, draggable: 'false' });
  const lens = h('div', { class: 'lens', 'aria-hidden': 'true' }, h('i', { class: 'lx' }), h('i', { class: 'ly' }));
  lens.style.backgroundImage = 'url(img/clue-warehouse.webp)';
  lens.style.backgroundSize = `${IW * ZOOM}px ${IH * ZOOM}px`;
  const marks = h('div', { class: 'marks', 'aria-hidden': 'true' });
  const hint = h('div', { class: 'hintbox', hidden: true, 'aria-hidden': 'true' });
  const frame = h('div', {
    class: 'clue-frame', tabindex: '0', role: 'application',
    'aria-label': '단서 찾기 그림. 방향키로 돋보기를 옮기고 Enter로 확인한다.',
  }, img, marks, hint, lens, h('span', { class: 'aitag' }, 'AI 생성'));

  const live = h('p', { class: 'clue-live', 'aria-live': 'polite' });
  const count = h('span', { class: 'clue-count mono' });
  const rows = {};
  const list = h('ol', { class: 'clue-list' }, ...CLUES.map((c, i) => {
    const row = h('li', { class: 'clue-row' },
      h('div', { class: 'clue-rh' },
        h('span', { class: 'mono clue-n' }, '0' + (i + 1)),
        h('span', { class: 'clue-l' }, c.label),
        h('span', { class: 'clue-s' })),
      h('p', { class: 'clue-t' }));
    rows[c.id] = row;
    return row;
  }));
  const hintBtn = h('button', { class: 'btn sm', type: 'button', html: icon('lens') + '<span>힌트</span>' });
  const end = h('div', { class: 'clue-end', hidden: true },
    h('p', { class: 'clue-end-t' }, '단서는 힌트일 뿐, AI는 점점 단서를 지운다.'),
    h('p', { class: 'p s' }, '이 그림의 손처럼 멀쩡해 보이는 곳도 있다.'));

  body.append(frame, h('div', { class: 'clue-side' },
    h('div', { class: 'clue-head' }, h('span', { class: 'clue-hl' }, '찾은 단서'), count),
    list, h('div', { class: 'clue-tools' }, hintBtn), live, end));

  let aim = { x: IW / 2, y: IH / 2 };
  const placeLens = (x, y) => {
    lens.style.transform = `translate(${x - LR}px, ${y - LR}px)`;
    lens.style.backgroundPosition = `${-(x * ZOOM - LR)}px ${-(y * ZOOM - LR)}px`;
  };

  function paint() {
    count.textContent = `${st.found.length} / 3`;
    put(marks);
    CLUES.forEach((c, i) => {
      const f = st.found.includes(c.id);
      const row = rows[c.id];
      row.classList.toggle('found', f);
      put(row.querySelector('.clue-s'), f ? verdict(true, c.sure ? '찾음' : '찾음 · 확인할 곳') : document.createTextNode('찾는 중'));
      row.querySelector('.clue-t').textContent = f ? c.text : '';
      if (f) {
        marks.append(h('div', { class: 'mk' + (c.sure ? '' : ' check'), style: { left: c.mark[0] + '%', top: c.mark[1] + '%' } },
          h('span', { class: 'mk-n mono' }, '0' + (i + 1))));
      }
    });
    const all = st.found.length === 3;
    end.hidden = !all;
    hintBtn.hidden = all;
    if (all) { hint.hidden = true; list.classList.add('compact'); }
  }

  function check(x, y) {
    const px = x / IW * 100, py = y / IH * 100;
    const c = CLUES.find(c => !st.found.includes(c.id) && px >= c.rect[0] && px <= c.rect[2] && py >= c.rect[1] && py <= c.rect[3]);
    if (c) {
      st.found.push(c.id); api.save();
      if (hint.dataset.id === c.id) hint.hidden = true;
      live.textContent = `${c.label} 단서를 찾았다.`;
      paint();
      if (st.found.length === 3) api.done();
    } else {
      const already = CLUES.find(c => st.found.includes(c.id) && px >= c.rect[0] && px <= c.rect[2] && py >= c.rect[1] && py <= c.rect[3]);
      live.textContent = already ? '이미 찾은 단서다.' : '여기에는 단서가 없다. 다른 곳을 확대해 본다.';
      if (!already) {
        const miss = h('div', { class: 'clue-miss', style: { left: px + '%', top: py + '%' }, html: icon('x') });
        marks.append(miss);
        setTimeout(() => miss.remove(), 700);
      }
    }
  }

  frame.addEventListener('pointermove', e => {
    const p = toLocal(frame, e.clientX, e.clientY, IW, IH);
    aim = { x: p.x, y: p.y };
    frame.classList.add('aiming');
    placeLens(p.x, p.y);
  });
  frame.addEventListener('pointerleave', () => frame.classList.remove('aiming'));
  frame.addEventListener('click', e => {
    const p = toLocal(frame, e.clientX, e.clientY, IW, IH);
    check(p.x, p.y);
  });
  frame.addEventListener('focus', () => { if (frame.matches(':focus-visible')) { frame.classList.add('aiming'); placeLens(aim.x, aim.y); } });
  frame.addEventListener('blur', () => frame.classList.remove('aiming'));
  frame.addEventListener('keydown', e => {
    const step = e.shiftKey ? 60 : 22;
    const k = e.key;
    if (k === 'ArrowLeft') aim.x -= step; else if (k === 'ArrowRight') aim.x += step;
    else if (k === 'ArrowUp') aim.y -= step; else if (k === 'ArrowDown') aim.y += step;
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); check(aim.x, aim.y); return; }
    else return;
    e.preventDefault();
    frame.classList.add('aiming');
    aim.x = Math.max(0, Math.min(IW, aim.x)); aim.y = Math.max(0, Math.min(IH, aim.y));
    placeLens(aim.x, aim.y);
  });
  hintBtn.addEventListener('click', () => {
    const c = CLUES.find(c => !st.found.includes(c.id));
    if (!c) return;
    Object.assign(hint.style, { left: c.rect[0] + '%', top: c.rect[1] + '%', width: (c.rect[2] - c.rect[0]) + '%', height: (c.rect[3] - c.rect[1]) + '%' });
    hint.dataset.id = c.id; hint.hidden = false;
    live.textContent = `점선 안을 확대해 본다. ${c.label} 단서가 있다.`;
  });

  placeLens(aim.x, aim.y);
  paint();
}

/* ───────── 1-2 다음 말 맞히기 ───────── */
const NEXT = [
  { before: '선반 작업 전에는 반드시', after: '', opts: [['보안경을 쓴다', 58], ['전원을 확인한다', 24], ['공구를 정리한다', 13], ['노래를 튼다', 5]] },
  { before: '작업이 끝나면 기계의', after: '끈다', opts: [['전원을', 66], ['조명을', 17], ['환풍기를', 12], ['음악을', 5]] },
  { before: '볼트를 조일 때는 크기에 맞는', after: '쓴다', opts: [['스패너를', 49], ['렌치를', 33], ['펜치를', 13], ['숟가락을', 5]] },
  { before: '용접할 때는 반드시 용접', after: '낀다', opts: [['장갑을', 64], ['보안경을', 21], ['반지를', 10], ['이어폰을', 5]] },
  { before: '1인치는', after: '', opts: [['2.54mm', 46], ['25.4mm', 39], ['10mm', 9], ['100mm', 6]], trap: true },
];

function m12(body, api) {
  const st = api.st;
  st.pick = st.pick && typeof st.pick === 'object' ? st.pick : {};
  let cur = Math.min(Object.keys(st.pick).length, NEXT.length - 1);
  if (Object.keys(st.pick).length >= NEXT.length) cur = NEXT.length; // 요약 화면
  api.note('확률은 원리를 보여 주기 위한 예시값');

  const steps = h('div', { class: 'nx-steps', role: 'group', 'aria-label': '문장 번호' });
  const stage = h('div', { class: 'nx-stage' });
  body.append(steps, stage);
  const top = q => q.opts.reduce((a, o, i) => (o[1] > q.opts[a][1] ? i : a), 0);

  function paintSteps() {
    put(steps, ...NEXT.map((q, i) => {
      const ans = st.pick[i] !== undefined;
      return h('button', {
        class: 'nx-step mono' + (i === cur ? ' cur' : '') + (ans ? ' ans' : ''), type: 'button',
        disabled: !ans && i !== cur, 'aria-current': i === cur ? 'step' : null,
        'aria-label': `문장 ${i + 1}${ans ? ', 고름' : ''}`, onclick: () => { cur = i; paint(); },
      }, String(i + 1).padStart(2, '0'));
    }), h('button', {
      class: 'nx-step sum mono' + (cur === NEXT.length ? ' cur' : ''), type: 'button',
      disabled: Object.keys(st.pick).length < NEXT.length, onclick: () => { cur = NEXT.length; paint(); },
    }, '정리'));
  }

  function paint(animate = false) {
    paintSteps();
    if (cur >= NEXT.length) return paintSummary();
    const q = NEXT[cur];
    const picked = st.pick[cur];
    const ai = top(q);
    const has = picked !== undefined;
    const blank = h('span', { class: 'nx-blank' + (has ? ' filled' : '') }, has ? q.opts[ai][0] : '');
    const sent = h('p', { class: 'nx-sent' }, `“${q.before} `, blank, q.after ? ` ${q.after}”` : '”');
    const opts = h('div', { class: 'nx-opts', role: 'group', 'aria-label': '후보 네 개' }, ...q.opts.map((o, i) => {
      const isAI = has && i === ai, isMe = has && i === picked;
      const fill = h('i', { class: 'nx-fill' + (isAI ? ' ai' : '') });
      const b = h('button', {
        class: 'nx-opt' + (isAI ? ' ai' : '') + (isMe ? ' me' : ''), type: 'button', 'aria-pressed': isMe ? 'true' : 'false',
        disabled: has, onclick: () => { st.pick[cur] = i; api.save(); paint(true); if (Object.keys(st.pick).length === NEXT.length) api.done(); },
      },
      h('span', { class: 'nx-w' }, o[0]),
      h('span', { class: 'nx-tags' }, isMe ? h('span', { class: 'tag' }, '내 선택') : null, isAI ? h('span', { class: 'tag v' }, 'AI 선택') : null),
      h('span', { class: 'nx-bar', 'aria-hidden': 'true' }, fill),
      h('span', { class: 'nx-p mono' }, has ? `${o[1]}%` : ''));
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = has ? o[1] + '%' : '0'; }));
      if (has && !animate) fill.style.transition = 'none';
      return b;
    }));
    const fb = h('div', { class: 'nx-fb', 'aria-live': 'polite' });
    if (has) {
      const same = picked === ai;
      fb.append(verdict(same, 'AI와 같은 말', 'AI와 다른 말'),
        h('p', { class: 'nx-why' }, q.trap
          ? '확률이 가장 높은 말이 틀렸다. 1인치는 25.4mm다(2.54cm). 확률이 높다고 맞는 말은 아니다.'
          : `AI는 확률이 가장 높은 ${q.opts[ai][1]}% “${q.opts[ai][0]}” 쪽을 고른다.`),
        h('span', { class: 'nx-fbb' },
          h('button', { class: 'btn sm', type: 'button', onclick: () => { delete st.pick[cur]; api.save(); paint(); } }, '다시 고르기'),
          h('button', { class: 'btn sm', type: 'button', html: `<span>${cur < NEXT.length - 1 ? '다음 문장' : '정리 보기'}</span>` + icon('arrow'), onclick: () => { cur = cur + 1; paint(); stage.querySelector('button:not([disabled])')?.focus(); } })));
    } else {
      fb.append(h('p', { class: 'nx-why dim2' }, 'AI가 가장 많이 고를 말을 클릭한다.'));
    }
    put(stage, h('div', { class: 'nx-q' }, h('span', { class: 'lab' }, `SENTENCE ${cur + 1} / 5`), sent), opts, fb);
  }

  function paintSummary() {
    const same = NEXT.filter((q, i) => st.pick[i] === top(q)).length;
    put(stage, h('div', { class: 'nx-sum' },
      h('div', { class: 'nx-sum-k' }, h('span', { class: 'lab k' }, 'AI와 같은 말'), h('span', { class: 'nx-sum-n mono' }, `${same} / 5`)),
      h('ol', { class: 'nx-sum-list' }, ...NEXT.map((q, i) => {
        const ai = top(q);
        return h('li', null, h('span', { class: 'mono nx-sl-n' }, '0' + (i + 1)),
          h('span', { class: 'nx-sl-t' }, `${q.before} `, h('b', null, q.opts[ai][0]), q.after ? ` ${q.after}` : ''),
          h('span', { class: 'mono nx-sl-p' }, `${q.opts[ai][1]}%`),
          q.trap ? h('span', { class: 'vd no', html: icon('x') + '<span>틀린 말 · 25.4mm</span>' }) : h('span'));
      })),
      h('p', { class: 'nx-sum-t' }, 'AI는 확률로 다음 말을 고른다. 그래서 AI는 그럴듯하게 틀릴 수 있다.'),
    ));
  }
  paint();
}

/* ───────── 1-3 단톡방 시뮬레이션 ───────── */
const CHOICES = [
  { id: 'a', key: 'A', text: '웃기니까 반응만 하고 넘어간다', path: [1, 30], me: '반응 남김',
    result: '방에 있는 30명이 모두 본다. 반응이 붙을수록 영상은 방에 오래 남는다. 성적 합성물이라면 저장하거나 보기만 해도 처벌 대상이다.' },
  { id: 'b', key: 'B', text: '친한 친구 방에 “이거 봄?” 하고 보낸다', path: [1, 30, 900], me: '친구 방에 전달함',
    result: '한 사람이 30명에게, 그 30명이 또 30명에게. 두 번 만에 900명이다. 보낸 사람도 유포한 사람이 된다.' },
  { id: 'c', key: 'C', text: '저장하지 않고, 선생님이나 117에 알린다', path: [1], me: '저장하지 않음 · 선생님께 알림',
    result: '확산이 여기서 멈춘다. 저장하지 않고, 다시 보내지 않고, 알린다.' },
];
const FACTS = [
  ['만 14세 이상', '형사처벌 대상이다.'],
  ['성적 허위영상물', '제작·유포뿐 아니라 소지·구입·저장·시청도 처벌 대상이다. 성폭력처벌법 제14조의2, 2024년 10월 개정.'],
  ['2025.12 인천지법 항소심', '고교생 · 징역 3년. 교권보호위원회 퇴학 처분.'],
  ['2026.09 인천지법', '10대 · 징역 장기 2년·단기 1년 6개월, 법정구속.'],
  ['학교폭력 신고', '117'],
];

function m13(body, api) {
  const st = api.st;
  st.tried = Array.isArray(st.tried) ? st.tried : [];
  api.note('가상 상황이다. 등장인물은 실제 사람이 아니고, 영상은 보여 주지 않는다.');

  const av = (t, cls = '') => h('span', { class: 'cav mono ' + cls, 'aria-hidden': 'true' }, t);
  const msg = (who, ...kids) => h('div', { class: 'cmsg' }, av(who), h('div', { class: 'cmsg-b' }, ...kids));
  const lockBox = h('div', { class: 'clock' },
    h('span', { class: 'clock-i', html: icon('lock') }),
    h('span', { class: 'clock-t' }, '합성 영상'),
    h('span', { class: 'clock-s' }, '영상은 표시하지 않는다'));
  const meLine = h('div', { class: 'cme', hidden: true });
  const chat = h('div', { class: 'chat', 'aria-label': '가상 단톡방' },
    h('div', { class: 'chat-top' },
      h('span', { class: 'chat-name' }, '1학년 실습반'),
      h('span', { class: 'mono chat-cnt' }, '30'),
      h('span', { class: 'tag v chat-fake' }, '가상 상황')),
    h('div', { class: 'chat-body' },
      h('p', { class: 'chat-sys' }, '오늘'),
      msg('J', h('p', { class: 'cbub' }, '이거 봤어?')),
      msg('J', lockBox),
      msg('K', h('p', { class: 'cbub' }, '누구 얼굴이야?')),
      msg('S', h('p', { class: 'cbub' }, '아는 사람 얼굴 합성한 거래')),
      meLine));

  const num = h('span', { class: 'spread-n mono' }, '1');
  const scale = h('div', { class: 'spread-scale', 'aria-hidden': 'true' },
    ...[[1, '만든 사람'], [30, '단톡방'], [900, '다른 방까지']].map(([n, t]) => h('span', { class: 'sp-pt', 'data-n': n }, h('b', { class: 'mono' }, n), h('span', null, t))));
  const meter = h('div', { class: 'spread-meter', 'aria-hidden': 'true' }, h('i'));
  const spread = h('div', { class: 'spread' },
    h('div', { class: 'spread-k' }, h('span', { class: 'spread-l' }, '퍼진 사람 수'), num, h('span', { class: 'spread-st', 'aria-live': 'polite' })),
    meter, scale);
  const opts = h('div', { class: 'c-opts', role: 'group', 'aria-label': '나라면 무엇을 할까' });
  const result = h('div', { class: 'c-res', 'aria-live': 'polite' });
  const facts = h('div', { class: 'facts', hidden: true },
    h('div', { class: 'facts-h' }, h('span', { class: 'facts-t' }, '확정 사실'), h('span', { class: 'facts-src' }, '출처: 경향신문 2025.12.19 · 경인일보 2026.09.16')),
    h('ol', null, ...FACTS.map(([a, b], i) => h('li', null, h('span', { class: 'mono f-n' }, '0' + (i + 1)), h('span', { class: 'f-a' }, a), h('span', { class: 'f-b' }, b)))));
  const right = h('div', { class: 'c-right' },
    h('p', { class: 'c-q' }, '단톡방에 아는 사람 얼굴을 합성한 영상이 올라왔다. 나라면?'),
    spread, opts, result, facts);
  body.append(chat, right);

  const level = n => (n >= 900 ? 100 : n >= 30 ? 50 : 4);
  function setMeter(n) { meter.firstChild.style.width = level(n) + '%'; scale.querySelectorAll('.sp-pt').forEach(p => p.classList.toggle('on', +p.dataset.n <= n)); }

  let busy = false;
  async function choose(c, animate = true) {
    if (busy) return; busy = true;
    if (!st.tried.includes(c.id)) st.tried.push(c.id);
    st.choice = c.id; api.save();
    opts.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.id === c.id ? 'true' : 'false'); b.disabled = true; });
    meLine.hidden = false;
    put(meLine, h('span', { class: 'cme-t' }, '나 · ' + c.me));
    num.textContent = '1'; setMeter(1);
    right.querySelector('.spread-st').textContent = '';
    put(result);
    let prev = 1;
    for (const n of c.path.slice(1)) {
      if (animate) await wait(250);
      setMeter(n);
      await countTo(num, prev, n, animate ? 650 : 0);
      prev = n;
    }
    const stopped = c.id === 'c';
    right.querySelector('.spread-st').textContent = stopped ? '확산 멈춤' : `${prev.toLocaleString('ko-KR')}명이 봤다`;
    put(result, 
      h('div', { class: 'c-res-h' }, verdict(stopped, '확산을 멈춘 선택', '확산이 커진 선택')),
      h('p', { class: 'c-res-t' }, c.result),
      stopped
        ? h('button', { class: 'btn sm', type: 'button', html: '<span>확정 사실 보기</span>' + icon('arrow'), onclick: showFacts })
        : h('button', { class: 'btn sm', type: 'button', html: icon('reset') + '<span>다시 고르기</span>', onclick: () => { reset(); opts.querySelector('button').focus(); } }));
    busy = false;
    if (stopped) api.done();
    if (animate) result.querySelector('button').focus();
  }
  function reset() {
    st.choice = null; api.save();
    meLine.hidden = true; num.textContent = '1'; setMeter(1);
    right.querySelector('.spread-st').textContent = '';
    put(result);
    opts.querySelectorAll('button').forEach(b => { b.disabled = false; b.setAttribute('aria-pressed', 'false'); });
  }
  function showFacts() {
    st.facts = true; api.save();
    opts.hidden = true; result.hidden = true; facts.hidden = false;
    right.classList.add('show-facts');
    api.focusNext();
  }
  opts.append(...CHOICES.map(c => h('button', { class: 'c-opt', type: 'button', 'data-id': c.id, 'aria-pressed': 'false', onclick: () => choose(c) },
    h('span', { class: 'mono c-k' }, c.key), h('span', { class: 'c-t' }, c.text),
    st.tried.includes(c.id) ? h('span', { class: 'c-tried' }, '고른 적 있음') : null)));
  setMeter(1);

  if (st.facts && api.isDone()) { const c = CHOICES[2]; choose(c, false).then(showFacts); }
  else if (st.choice) { const c = CHOICES.find(x => x.id === st.choice); if (c) choose(c, false); }
}

export const M1 = { '1-1': m11, '1-2': m12, '1-3': m13 };
