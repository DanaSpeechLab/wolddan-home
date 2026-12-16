// 스테이지 3 · AI 네 컷 진로 로드맵
import { h, put, icon, verdict, copyBtn, josa, looksPII, PII_MSG } from './ui.js';
import { mstate } from './store.js';

export const LIKES = ['게임', '자동차', '만들기', '운동', '음악', '요리', '드론', '바이크', '로봇', '그림', '영상 편집', '캠핑',
  '컴퓨터', '축구', '패션', '동물', '사진', '여행', '춤', '글쓰기', '식물', '농구', '퍼즐', '낚시'];

const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);

/* 입력 칸 + 개인정보 경고 */
function field({ label, value, placeholder, max = 24, onInput, id }) {
  const warn = h('p', { class: 'warn', 'aria-live': 'polite' });
  const inp = h('input', { class: 'in', id, type: 'text', value: value || '', placeholder, maxlength: String(max), autocomplete: 'off', spellcheck: 'false' });
  const check = () => { const bad = looksPII(inp.value); warn.textContent = bad ? PII_MSG : ''; inp.setAttribute('aria-invalid', bad ? 'true' : 'false'); return !bad; };
  inp.addEventListener('input', () => { const ok = check(); onInput(ok ? clean(inp.value) : '', inp.value); });
  check();
  return { el: h('div', { class: 'fld' }, h('label', { class: 'fl', for: id }, label), inp, warn), inp };
}

/* ───────── 3-1 내 기획 먼저 ───────── */
export function careerPrompt(st) {
  const L = (st.likes || []).slice(0, 3);
  const slot = i => L[i] || null;
  const dept = clean(st.dept);
  return { L, dept, slot,
    text: `너는 진로 상담 선생님이야. 나는 기계공고 1학년 ${dept ? dept + ' ' : ''}학생이야. 나는 ${slot(0) || '[①]'}, ${slot(1) || '[②]'}, ${slot(2) || '[③]'}${slot(2) ? josa(slot(2), '을/를') : '을'} 좋아해. 이 세 가지가 어울리는 직업 3개를 추천하고, 직업마다 고등학교 3년 동안 할 준비를 표로 알려줘.` };
}

function m31(body, api) {
  const st = api.st;
  st.likes = Array.isArray(st.likes) ? st.likes.filter(x => typeof x === 'string' && x).slice(0, 3) : [];
  st.custom = clean(st.custom); st.dept = clean(st.dept); st.job = clean(st.job);
  api.note('프롬프트를 복사해 AI이솦(ebsai.co.kr)에 붙여 넣는다. 입력한 글은 이 노트북 안에만 남는다.');

  const cnt = h('span', { class: 'mono cf-cnt' });
  const live = h('p', { class: 'cf-live', 'aria-live': 'polite' });
  const chips = h('div', { class: 'cf-chips', role: 'group', 'aria-label': '좋아하는 것' });
  const custom = field({ label: '직접 쓰기', value: st.custom, placeholder: '예: 자전거 수리', max: 12, id: 'f-custom', onInput: v => { st.custom = v; api.save(); } });
  const addBtn = h('button', { class: 'btn sm', type: 'button', html: icon('plus') + '<span>넣기</span>' });
  const dept = field({ label: '내 학과', value: st.dept, placeholder: '예: 기계과', max: 14, id: 'f-dept', onInput: v => { st.dept = v; api.save(); paintPrompt(); } });
  const pbox = h('p', { class: 'pbox cf-p' });
  const job = field({ label: '10년 후 직업 · AI 추천 가운데 하나', value: st.job, placeholder: '예: 자동차 정비사', max: 16, id: 'f-job', onInput: v => { st.job = v; api.save(); checkDone(); } });

  body.append(
    h('div', { class: 'cf-left' },
      h('div', { class: 'cf-h' }, h('span', { class: 'cf-ht' }, '좋아하는 것 세 가지'), cnt),
      chips,
      h('div', { class: 'cf-row' }, h('div', { class: 'cf-custom' }, custom.el), addBtn),
      live),
    h('div', { class: 'cf-right' },
      dept.el,
      h('div', { class: 'cf-ph' }, h('span', { class: 'lab' }, 'PROMPT'), copyBtn(() => careerPrompt(st).text)),
      pbox,
      job.el));

  function toggle(word) {
    const i = st.likes.indexOf(word);
    if (i >= 0) st.likes.splice(i, 1);
    else if (st.likes.length >= 3) { live.textContent = '3개까지 고를 수 있어요. 하나를 빼고 다시 골라요.'; return; }
    else st.likes.push(word);
    live.textContent = '';
    api.save(); paintChips(); paintPrompt(); checkDone();
  }
  addBtn.addEventListener('click', () => {
    const v = clean(custom.inp.value);
    if (!v || looksPII(v)) { live.textContent = v ? PII_MSG : '직접 쓰기 칸에 먼저 쓴다.'; return; }
    if (!st.likes.includes(v)) toggle(v);
  });
  custom.inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addBtn.click(); } });

  function paintChips() {
    const all = [...LIKES, ...st.likes.filter(x => !LIKES.includes(x))];
    put(chips, ...all.map(w => h('button', { class: 'chip', type: 'button', 'aria-pressed': st.likes.includes(w) ? 'true' : 'false', onclick: () => toggle(w) }, w)));
    cnt.textContent = `${st.likes.length} / 3`;
  }
  function paintPrompt() {
    const { L, dept: d, slot } = careerPrompt(st);
    const f = (v, ph) => v ? h('span', { class: 'fill' }, v) : h('span', { class: 'gap' }, ph);
    put(pbox, '너는 진로 상담 선생님이야. 나는 기계공고 1학년 ', d ? f(d) : '', d ? ' ' : '', '학생이야. 나는 ',
      f(slot(0), '[①]'), ', ', f(slot(1), '[②]'), ', ', f(slot(2), '[③]'), slot(2) ? josa(slot(2), '을/를') : '을',
      ' 좋아해. 이 세 가지가 어울리는 직업 3개를 추천하고, 직업마다 고등학교 3년 동안 할 준비를 표로 알려줘.');
    void L;
  }
  function checkDone() {
    const ok = st.likes.length === 3 && st.job && !looksPII(st.job);
    if (ok && !api.isDone()) api.done();
  }
  paintChips(); paintPrompt(); checkDone();
}

/* ───────── 3-2 네 컷 콘티 ───────── */
export const CUTS = [
  { year: '2026', name: '지금', place: ['학교 실습실', '기숙사 책상'], act: ['선반 사용법을 배운다', '공구 이름을 외운다'], noun: '한국인 고등학생' },
  { year: '2027–2028', name: '노력', place: ['방과후 실습실', '용접 실습장'], act: ['CNC 도면을 혼자 그려 본다', '용접 연습을 한다'], noun: '한국인 고등학생' },
  { year: '2029', name: '첫 출근', place: ['자동차 부품 공장', '스마트공장 관제실'], act: ['안전모를 쓰고 첫 출근한다', '선배에게 설비를 배운다'], noun: '한국인 신입 사원' },
  { year: '2039', name: '10년 후', place: ['로봇 라인 관제실', '내 정비소'], act: ['태블릿으로 로봇 팔 상태를 확인한다', '후배에게 작업을 가르친다'], noun: null },
];
const ME_CHIPS = ['파란 작업복을 입은 나', '안전모를 쓴 나'];
const JOB_WORDS = ['엔지니어', '정비사', '기술자', '용접사', '기사', '연구원', '디자이너', '개발자', '프로그래머', '반장', '팀장', '사장', '대표', '셰프', '요리사', '선수', '감독', '교사', '선생님', '유튜버', '크리에이터', 'PD', '파일럿', '조종사', '기능장', '명장', '매니저', '공무원', '소방관', '경찰관', '군인', '간호사', '작가', '편집자', '바리스타', '트레이너', '코치', '정비공', '기계공', '전기공', '배관공', '목수', '농부', '운전사', '기관사', '항해사', '검사원', '관리자', '운영자', '사진가', '설계사', '건축가', '드론 조종사', '마케터', '상담사', '수의사', '사육사', '미용사', '제빵사', '조리사'];
const CLOTHES = ['작업복', '안전모', '헬멧', '유니폼', '가운', '앞치마', '정장', '조끼', '모자', '장갑', '보안경', '안전화', '셔츠', '재킷', '점퍼', '옷', '복을'];
const TOOLS = ['태블릿', '렌치', '스패너', '드라이버', '노트북', '컴퓨터', '드론', '공구', '용접기', '캘리퍼스', '측정기', '카메라', '마이크', '로봇', '선반', 'CNC', '밀링', '지게차', '모니터', '도면', '펜', '프라이팬', '자동차', '바이크', '기계', '장비', '설비', '키보드', '악기', '기타', '라켓', '공을', '차를'];

export const cutOf = (st, i) => {
  const c = (Array.isArray(st.cuts) && st.cuts[i]) || {};
  return { place: clean(c.place), me: clean(c.me), act: clean(c.act) };
};
const stripEseo = p => p.replace(/\s*에서$/, '');
const actStr = a => (/다$/.test(a) ? a : a ? a + '한다' : '');
export function cutSentence(c) {
  if (!c.place && !c.act) return '';
  const subj = c.me ? c.me + josa(c.me, '은/는') : '나는';
  return `${c.place ? stripEseo(c.place) + '에서 ' : ''}${subj} ${actStr(c.act) || '[행동]한다'}`.replace(/\s+/g, ' ');
}
export function promptParts(c, i, job) {
  let noun = CUTS[i].noun;
  if (!noun) noun = job ? (c.me && c.me.includes(job) ? '한국인 청년' : `한국인 ${job}`) : '한국인 직장인';
  const who = (c.me ? (/나$/.test(c.me) ? c.me.replace(/나$/, noun) : c.me) : noun).trim();
  return { who, place: c.place ? stripEseo(c.place) : '', act: actStr(c.act) || '[행동]한다' };
}
export function buildPrompt({ who, place, act }, { face = '', tool = '' } = {}) {
  return `${who}${josa(who, '이/가')} ${face ? face + ' ' : ''}${place ? place + '에서 ' : ''}${act}, ${tool ? `${tool}${josa(tool, '이/가')} 보이게, ` : ''}밝은 아침빛, 웹툰 그림체, 가로 그림, 글자 없이`.replace(/\s+/g, ' ');
}
export function cutPrompt(c, i, job) {
  if (!c.place && !c.act) return '';
  return buildPrompt(promptParts(c, i, job));
}
export function ruleCheck(c, job) {
  const all = `${c.place} ${c.me} ${c.act}`;
  const hasJob = (!!job && job.length >= 2 && all.includes(job)) || JOB_WORDS.some(w => all.includes(w));
  const items = { 장소: !!c.place, 옷: CLOTHES.some(w => all.includes(w)), 도구: TOOLS.some(w => all.includes(w)) || /\S(으로|로) /.test(c.act + ' ') && /(으로|로) \S/.test(c.act) };
  const n = Object.values(items).filter(Boolean).length;
  return { hasJob, items, two: n >= 2 };
}

function m32(body, api) {
  const st = api.st;
  st.cuts = Array.isArray(st.cuts) ? st.cuts.slice(0, 4) : [];
  while (st.cuts.length < 4) st.cuts.push({});
  st.cur = Number.isInteger(st.cur) && st.cur >= 0 && st.cur < 4 ? st.cur : 0;
  const job = () => clean(mstate('3-1').job);
  api.note('실제 얼굴 사진은 올리지 않는다. 그림은 프롬프트 글로만 만든다.');

  const tabs = h('div', { class: 'ct-tabs', role: 'tablist', 'aria-label': '컷 네 개' });
  const editor = h('div', { class: 'ct-ed', role: 'tabpanel' });
  const out = h('div', { class: 'ct-out' });
  body.append(tabs, editor, out);

  const filled = i => { const c = cutOf(st, i); return !!(c.place && c.act); };
  function paintTabs() {
    put(tabs, ...CUTS.map((c, i) => h('button', {
      class: 'ct-tab' + (i === st.cur ? ' cur' : ''), type: 'button', role: 'tab', 'aria-selected': i === st.cur ? 'true' : 'false',
      tabindex: i === st.cur ? '0' : '-1',
      onclick: () => { st.cur = i; api.save(); paintAll(); tabs.children[i].focus(); },
      onkeydown: e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); st.cur = (st.cur + d + 4) % 4; api.save(); paintAll(); tabs.children[st.cur].focus(); } },
    }, h('span', { class: 'mono ct-y' }, `CUT ${i + 1} · ${c.year}`), h('span', { class: 'ct-n' }, c.name),
    h('span', { class: 'ct-s' }, filled(i) ? verdict(true, '채움') : '빈칸'))));
  }
  function setField(k, v) { st.cuts[st.cur][k] = v; api.save(); paintTabs(); paintOut(); checkDone(); }
  function paintEditor() {
    const i = st.cur, C = CUTS[i], c = cutOf(st, i);
    const mk = (key, label, ph, chips) => {
      const f = field({ label, value: c[key], placeholder: ph, max: 30, id: `f-${key}-${i}`, onInput: v => setField(key, v) });
      const row = h('div', { class: 'ct-chips' }, ...chips.map(w => h('button', { class: 'chip sm', type: 'button', onclick: () => { f.inp.value = w; setField(key, w); f.inp.focus(); } }, w)));
      return h('div', { class: 'ct-f' }, f.el, row);
    };
    const j = job();
    const meChips = [...ME_CHIPS];
    if (i === 3 && j) meChips.unshift(`${j}${josa(j, '이/가')} 된 나`);
    put(editor, 
      mk('place', '장소 · 어디서', '예: 자동차 부품 공장', C.place),
      mk('me', '나 · 어떤 모습', '예: 안전모를 쓴 나', meChips),
      mk('act', '행동 · 무엇을', '예: 태블릿으로 로봇 팔을 점검한다', C.act));
  }
  function paintOut() {
    const i = st.cur, c = cutOf(st, i), j = job();
    const sent = cutSentence(c), pr = cutPrompt(c, i, j);
    const r = ruleCheck(cutOf(st, 3), j);
    const rule = (ok, t) => h('li', { class: ok ? 'ok' : '' }, verdict(ok, '충족', '아직'), h('span', null, t));
    const got = Object.entries(r.items).filter(([, v]) => v).map(([k]) => k).join(' · ') || '없음';
    put(out, 
      h('div', { class: 'ct-box' }, h('span', { class: 'lab k' }, '한 줄'), h('p', { class: 'ct-sent' + (sent ? '' : ' ph') }, sent || '[장소]에서 나는 [행동]한다')),
      h('div', { class: 'ct-box' }, h('div', { class: 'ct-bh' }, h('span', { class: 'lab k' }, '그림 프롬프트'), pr ? copyBtn(() => pr) : null),
        h('p', { class: 'ct-pr' + (pr ? '' : ' ph') }, pr || '[누가]가 [어디서] [무엇을] 한다, 밝은 아침빛, 웹툰 그림체, 가로 그림, 글자 없이')),
      h('div', { class: 'ct-rules' }, h('span', { class: 'ct-rt' }, '규칙 · 10년 후 컷'),
        h('ul', null, rule(r.hasJob, '직업이 보인다'), rule(r.two, `장소 · 옷 · 도구 중 두 개 이상 (지금: ${got})`))));
  }
  function paintAll() { paintTabs(); paintEditor(); paintOut(); }
  function checkDone() {
    const r = ruleCheck(cutOf(st, 3), job());
    if ([0, 1, 2, 3].every(filled) && r.hasJob && r.two && !api.isDone()) api.done();
  }
  paintAll(); checkDone();
}

/* ───────── 3-3 1차 → 2차 고치기 ───────── */
const V1 = '공장에서 일하는 사람, 멋있게';
const FIXES = [
  { id: 'place', bad: '장소가 다르다', rule: '공장 이름 · 라인 종류까지 쓴다', add: '자동차 부품 공장 조립 라인에서' },
  { id: 'tool', bad: '장비가 엉뚱하다', rule: '기계 이름을 정확히 쓴다', add: '태블릿으로 로봇 팔 상태를 확인한다' },
  { id: 'face', bad: '표정이 어색하다', rule: '“웃으며”, “집중한 표정”', add: '집중한 표정으로' },
  { id: 'text', bad: '글자가 깨졌다', rule: '“글자 없이”를 붙인다', add: '글자 없이' },
];
function v2Lines(fix) {
  if (!fix.length) return [];
  const has = id => fix.includes(id);
  return [
    ['+', '한국인 엔지니어가'],
    has('place') && ['+', FIXES[0].add],
    has('face') && ['+', FIXES[2].add],
    has('tool') && ['+', FIXES[1].add + ','],
    ['+', '웹툰 그림체, 가로 그림' + (has('text') ? ',' : '')],
    has('text') && ['+', FIXES[3].add],
  ].filter(Boolean);
}

function m33(body, api) {
  const st = api.st;
  st.fix = Array.isArray(st.fix) ? st.fix.filter(id => FIXES.some(f => f.id === id)) : [];
  st.mine = st.mine && typeof st.mine === 'object' ? st.mine : {};
  st.part = st.part === 2 ? 2 : 1;

  const left = h('div', { class: 'fx-left' });
  const right = h('div', { class: 'fx-right' });
  body.append(left, right);

  function part1() {
    api.note('이상한 곳을 고를 때마다 2차 프롬프트에 고침 말이 붙는다.');
    const toggles = FIXES.map(f => h('button', { class: 'fx-t', type: 'button', 'aria-pressed': st.fix.includes(f.id) ? 'true' : 'false',
      onclick: () => { const k = st.fix.indexOf(f.id); if (k >= 0) st.fix.splice(k, 1); else st.fix.push(f.id); api.save(); part1(); left.querySelectorAll('.fx-t')[FIXES.indexOf(f)].focus(); if (st.fix.length === 4) api.done(); } },
    h('span', { class: 'fx-tb' }, f.bad), h('span', { class: 'fx-tr' }, '→ ' + f.rule)));
    put(left, 
      h('div', { class: 'fx-v1' }, h('span', { class: 'lab k' }, 'PROMPT V1 · 흐릿한 1차'), h('p', { class: 'fx-v1t' }, V1)),
      h('div', { class: 'fx-h' }, h('span', { class: 'fx-ht' }, '1차 그림에서 이상한 곳'), h('span', { class: 'mono fx-cnt' }, `${st.fix.length} / 4`)),
      h('div', { class: 'fx-ts', role: 'group', 'aria-label': '이상한 곳 네 가지' }, ...toggles));
    const lines = v2Lines(st.fix);
    const v2 = lines.map(l => l[1]).join(' ').replace(/,$/, '');
    const all = st.fix.length === 4;
    put(right, 
      h('div', { class: 'fx-dh' }, h('span', { class: 'lab' }, 'PROMPT V1 → V2'), all ? copyBtn(() => v2) : null),
      h('div', { class: 'diff', 'aria-live': 'polite' },
        lines.length ? h('p', { class: 'dl del' }, h('span', { class: 'mono' }, '−'), V1) : h('p', { class: 'dl' }, h('span', { class: 'mono' }, ' '), V1),
        ...lines.map(l => h('p', { class: 'dl add' }, h('span', { class: 'mono' }, l[0]), l[1]))),
      all ? h('div', { class: 'fx-done' }, h('p', { class: 'fx-done-t' }, '2차 완성. 내 방향을 글로 먼저 알려 주면 그림이 덜 엉뚱해진다.'),
        h('button', { class: 'btn sm', type: 'button', html: '<span>내 10년 후 프롬프트 다듬기</span>' + icon('arrow'), onclick: () => { st.part = 2; api.save(); part2(); left.querySelector('input,button')?.focus(); } }))
        : h('p', { class: 'fx-wait' }, '네 곳을 모두 고르면 2차 프롬프트가 완성된다.'));
  }

  function part2() {
    api.note('3-2에서 만든 10년 후 그림 프롬프트를 같은 방식으로 다듬는다. 선택 활동이다.');
    const c = cutOf(mstate('3-2'), 3);
    const job = clean(mstate('3-1').job);
    const base = cutPrompt(c, 3, job);
    const back = h('button', { class: 'lnk', type: 'button', html: icon('back') + '<span>예시로 돌아가기</span>', onclick: () => { st.part = 1; api.save(); part1(); } });
    if (!base) {
      put(left, h('div', { class: 'fx-empty' }, h('p', { class: 'p hi' }, '3-2의 10년 후 컷이 비어 있다.'),
        h('button', { class: 'btn sm', type: 'button', onclick: () => { location.hash = '#/m/3-2'; } }, '3-2로 가기'), back));
      put(right);
      return;
    }
    const m = st.mine;
    const f1 = field({ label: '장소가 다르다 → 공장 이름 · 라인 종류', value: m.place, placeholder: '예: 전기차 배터리 공장 조립 라인', max: 30, id: 'f-mp', onInput: v => { m.place = v; api.save(); diff(); } });
    const f2 = field({ label: '장비가 엉뚱하다 → 기계 이름', value: m.tool, placeholder: '예: 6축 로봇 팔', max: 20, id: 'f-mt', onInput: v => { m.tool = v; api.save(); diff(); } });
    const faces = ['웃으며', '집중한 표정으로'];
    const faceRow = h('div', { class: 'fld' }, h('span', { class: 'fl' }, '표정이 어색하다 → 표정 말'),
      h('div', { class: 'ct-chips' }, ...faces.map(w => h('button', { class: 'chip sm', type: 'button', 'aria-pressed': m.face === w ? 'true' : 'false',
        onclick: e => { m.face = m.face === w ? '' : w; api.save(); e.currentTarget.parentNode.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.textContent === m.face ? 'true' : 'false')); diff(); } }, w))));
    put(left, 
      h('div', { class: 'fx-v1' }, h('span', { class: 'lab k' }, 'MY PROMPT V1 · 10년 후 컷'), h('p', { class: 'fx-v1t sm' }, base)),
      f1.el, f2.el, faceRow,
      h('p', { class: 'fx-note' }, '글자가 깨졌다 → “글자 없이”는 이미 들어 있다.'), back);
    function diff() {
      const parts = promptParts(c, 3, job);
      const placeOld = parts.place;
      const placeNew = m.place ? m.place.replace(/\s*에서$/, '') : '';
      const v2 = buildPrompt({ ...parts, place: placeNew || placeOld }, { face: m.face, tool: m.tool });
      const lines = [];
      if (m.place) lines.push(['−', (placeOld || '(장소 없음)') + '에서'], ['+', m.place.replace(/\s*에서$/, '') + '에서']);
      if (m.face) lines.push(['+', m.face]);
      if (m.tool) lines.push(['+', `${m.tool}${josa(m.tool, '이/가')} 보이게`]);
      put(right, 
        h('div', { class: 'fx-dh' }, h('span', { class: 'lab' }, 'MY PROMPT V2'), copyBtn(() => v2)),
        h('div', { class: 'diff' }, ...(lines.length ? lines : [[' ', '왼쪽 칸을 채우면 고친 말이 여기에 붙는다.']]).map(l => h('p', { class: 'dl' + (l[0] === '+' ? ' add' : l[0] === '−' ? ' del' : ' ph') }, h('span', { class: 'mono' }, l[0]), l[1]))),
        h('div', { class: 'ct-box' }, h('span', { class: 'lab k' }, '완성'), h('p', { class: 'ct-pr' }, v2)));
    }
    diff();
  }
  if (st.part === 2) part2(); else part1();
}

export const M3 = { '3-1': m31, '3-2': m32, '3-3': m33 };
