// 팀 로그북 시연판: 서버 없이 localStorage 에만 저장한다.
// 규칙: 테스트를 모두 통과하고 한 문장 설명을 써야 저장본이 남는다(수업 장치 ②⑤).
(function () {
  'use strict';
  const KEY = 'wd_invention_logbook_v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const EXAMPLE = {
    team: '클래스 브릿지 팀 (예시)',
    idea: {
      problem: '수업 중 손 들기 어려운 학생의 요청이 교사에게 닿지 않고, 요청이 겹치면 급한 것이 밀린다.',
      prior: '손 들기, 호출벨, 메신저',
      point: '급한 정도와 기다린 시간을 합친 점수로 순서를 정한다.',
      scene: '수학 시간, 3번 자리 학생이 말없이 질문 요청을 보낸다.'
    },
    s1: {
      convert: '책상 버튼 모듈 → 학생 휴대폰 화면, 교탁 LCD → 교사 노트북 화면, 블루투스 → 인터넷 주소 하나',
      mvp1: '요청 보내기(응급·과제·질문)', mvp2: '교사 화면에 점수 순 정렬', mvp3: '교사 응답(Wait·OK)',
      next: '책상 부착 장치, 통계',
      who: '수업 중인 학생과 교사가 교실에서 쓴다.',
      input: '학생이 휴대폰에서 응급·과제·질문 버튼 중 하나를 누른다.',
      rule: '점수 = 긴급도(응급 50·과제 20·질문 10) + 기다린 1분마다 5. 점수가 큰 순서로 줄을 세운다.',
      screen: '교사 화면에 자리 번호·요청 종류·점수가 줄을 서고, 학생 화면에는 접수 불빛이 켜진다.',
      except: '한 자리에서는 한 번에 요청 하나만. 교사가 OK를 누르면 2.5초 뒤 불빛을 끈다.',
      must: '이름·연락처는 저장하지 않는다.',
      ui: '교실 뒤에서도 보이게 글자는 크게, 한국어로.',
      sim: "실제 책상 장치가 없으니 '요청 6개 무작위 보내기' 시연 버튼을 둔다."
    },
    s2: {
      pick: '',
      tests: [
        { do: '질문 → 응급 → 과제 순으로 요청을 보낸다', predict: '응급이 맨 위, 그다음 과제, 질문 순', actual: '응급 50.9 > 과제 20.9 > 질문 14.3, 예측대로 정렬', pass: true },
        { do: '같은 자리에서 요청을 두 번 보낸다', predict: '두 번째 요청은 막힌다', actual: '처음엔 두 건이 다 들어감 → 설계 문장에 예외 한 줄 추가 후 막힘', pass: true },
        { do: '교사가 OK를 누른다', predict: '목록에서 빠지고 학생 불빛이 꺼진다', actual: '목록에서 빠지고 2.5초 뒤 불빛 꺼짐', pass: true }
      ],
      bugs: [
        { did: '첫 요청을 보냈다', got: '기록 시간이 -1:-1로 찍혔다', should: '0:00부터 시작해야 한다', fix: '시작 시각을 먼저 정하고 음수는 0으로 보여 주게 고쳐 달라고 요청' }
      ],
      refactor: ''
    },
    s3: {
      split: '학생 폰은 버튼 3개와 불빛 화면, 교탁 노트북은 수업 슬라이드와 요청 줄, 자리 지도 화면',
      table: '방 코드, 자리(1~40), 단계(1~3), 슬라이드 번호, 상태(대기·Wait·완료·취소), 보낸 시각. 이름·로그인 칸 없음',
      url: 'https://wolddan.com/edu/invention/example1/',
      multi: '선생님 1 + 학생 3 화면으로 확인: 슬라이드가 함께 넘어가는지, 응급>과제>질문 정렬, Wait·OK가 학생 불빛에 반영, 요청 취소'
    },
    s4: { feedback: [], change: '', summary: '', qa: '' },
    versions: [
      { session: 2, title: '한 화면 시연판', change: '버튼 3개, 점수 순 정렬, Wait·OK', why: 'MVP 기능 3개를 처음 모두 동작', explain: '요청마다 긴급도 점수에 기다린 분 × 5를 더해 큰 순서로 줄을 세운다.' },
      { session: 2, title: '시간 표시 버그 수정', change: '첫 기록이 -1:-1 → 0:00부터 표시', why: '테스트에서 시간 표시가 틀림', explain: '시작 시각보다 이른 시간이 계산되면 0으로 보여 준다.' },
      { session: 2, title: '한 자리 한 요청 규칙', change: '같은 자리의 두 번째 요청을 막음', why: '설계 문장에 예외가 빠져 있었음', explain: '같은 자리에 처리 중인 요청이 있으면 새 요청 버튼을 막는다.' },
      { session: 3, title: '학생·교사 화면 분리와 표 연결', change: '학생 폰과 교사 노트북이 같은 표를 실시간으로 봄', why: '여러 폰이 함께 쓰게 하려고', explain: '학생 폰이 표에 한 줄을 넣으면 교사 화면이 그 표를 보고 있다가 바로 목록을 다시 그린다.' },
      { session: 3, title: '질문에 슬라이드 번호 저장', change: '요청과 함께 지금 슬라이드 번호를 저장', why: '어느 슬라이드에서 많이 막히는지 보려고(원작에 없던 기능)', explain: '요청을 보낼 때 지금 슬라이드 번호를 같이 저장해 슬라이드별 질문 수를 센다.' }
    ]
  };

  const PH = {
    'idea.problem': '예: 수업 중 손 들기 어려운 학생의 요청이 교사에게 닿지 않는다',
    'idea.prior': '예: 손 들기, 호출벨, 메신저',
    'idea.point': '예: 급한 정도와 기다린 시간을 합친 점수로 순서를 정한다',
    'idea.scene': '예: 수학 시간, 3번 자리 학생이 말없이 질문 요청을 보낸다',
    's1.rule': '예: 점수 = 응급 50·과제 20·질문 10 + 기다린 1분마다 5',
    's2.pick': '예: 2안. 버튼이 가장 크고 색만 보고도 구분된다',
    's2.refactor': '예: 정리 뒤 테스트 3개 모두 다시 통과',
    's3.url': 'https://',
    's4.change': "예: '응급이 너무 쉽게 눌린다' → 응급은 두 번 눌러야 보내지게 바꿈",
    's4.summary': '설계 문장의 규칙과 예외를 문장으로 옮겨 적는다',
    's4.qa': '예: 이 부분은 기다린 시간을 1분마다 5점씩 더해 순서를 다시 계산합니다'
  };

  const blank = () => ({
    team: '', idea: { problem: '', prior: '', point: '', scene: '' },
    s1: { convert: '', mvp1: '', mvp2: '', mvp3: '', next: '', who: '', input: '', rule: '', screen: '', except: '', must: '', ui: '', sim: '' },
    s2: { pick: '', tests: [{ do: '', predict: '', actual: '', pass: false }], bugs: [], refactor: '' },
    s3: { split: '', table: '', url: '', multi: '' },
    s4: { feedback: [], change: '', summary: '', qa: '' },
    versions: []
  });
  const clone = o => JSON.parse(JSON.stringify(o));

  let D;
  try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) { D = null; }
  if (!D || !D.idea) D = clone(EXAMPLE);
  let tab = (location.hash || '#idea').slice(1);
  if (!['idea', 's1', 's2', 's3', 's4'].includes(tab)) tab = 'idea';

  const get = k => k.split('.').reduce((o, p) => (o ? o[p] : ''), D) || '';
  const set = (k, v) => { const ps = k.split('.'); let o = D; ps.slice(0, -1).forEach(p => o = o[p]); o[ps.at(-1)] = v; };
  const filled = v => String(v || '').trim().length > 0;
  let tmr;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(D)); $('#saved').textContent = '저장됨 · 이 브라우저에만'; } catch (e) { $('#saved').textContent = '저장할 수 없는 브라우저입니다'; }
    clearTimeout(tmr); tmr = setTimeout(() => $('#saved').textContent = '이 브라우저에만 저장됩니다', 1600);
    status(); rail();
    if (tab === 's1') promptOut();
    $$('.savev').forEach(saveBox);
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.role = 'status'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function autosize(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  // 회차별 완료 조건(다음 회차로 가기 전 확인)
  const allPass = () => D.s2.tests.length >= 3 && D.s2.tests.every(t => t.pass && filled(t.predict));
  const GATES = {
    idea: () => [['문제 한 문장', filled(D.idea.problem)], ['기존 방법 3개 이상', D.idea.prior.split(/[,，、·\n]/).filter(filled).length >= 3], ['발명 포인트', filled(D.idea.point)], ['쓰는 장면', filled(D.idea.scene)]],
    s1: () => [['MVP 기능 3개', ['mvp1', 'mvp2', 'mvp3'].every(k => filled(D.s1[k]))], ['설계 문장 5칸', ['who', 'input', 'rule', 'screen', 'except'].every(k => filled(D.s1[k]))], ['규칙에 숫자가 있음', /\d/.test(D.s1.rule)], ['하네스 규칙 3칸', ['must', 'ui', 'sim'].every(k => filled(D.s1[k]))]],
    s2: () => [['테스트 3개 이상, 모두 예측 먼저 쓰고 통과', allPass()], ['통과한 저장본 1개 이상', D.versions.some(v => v.session === 2)]],
    s3: () => [['표의 칸 정하기', filled(D.s3.table)], ['배포 주소', /^https?:\/\/\S+\.\S+/.test(D.s3.url.trim())], ['폰 3대 이상 동시 확인', filled(D.s3.multi)], ['저장본 1개 이상', D.versions.some(v => v.session === 3)]],
    s4: () => [['사용자 의견 3개 이상', D.s4.feedback.filter(f => filled(f.said)).length >= 3], ['고친 전후 기록', filled(D.s4.change)], ['발명내용', filled(D.s4.summary)], ['질의 연습 답', filled(D.s4.qa)]]
  };
  function status() {
    for (const k in GATES) {
      const g = GATES[k](), n = g.filter(x => x[1]).length;
      const el = $(`.st[data-st="${k}"]`);
      el.className = 'st' + (n === g.length ? ' done' : n ? ' half' : '');
      el.title = `${n}/${g.length} 완료`;
    }
  }

  function bindFields(root) {
    $$('textarea[data-k]', root).forEach(t => {
      t.value = get(t.dataset.k);
      if (PH[t.dataset.k]) t.placeholder = PH[t.dataset.k];
      t.addEventListener('input', () => { set(t.dataset.k, t.value); autosize(t); save(); });
      requestAnimationFrame(() => autosize(t));
    });
  }

  function promptOut() {
    const s = D.s1, el = $('#promptOut'); if (!el) return;
    const line = (a, b) => `${a}: ${filled(b) ? b : '(비어 있음 → AI가 마음대로 채움)'}`;
    el.textContent = [
      '[설계 문장]', line('누가', s.who), line('입력', s.input), line('규칙', s.rule), line('화면', s.screen), line('예외', s.except),
      '', '[이번에 만들 기능] ' + [s.mvp1, s.mvp2, s.mvp3].filter(filled).map((m, i) => `${i + 1}) ${m}`).join('  '),
      '', '[하네스 규칙]', line('꼭 지킬 규칙', s.must), line('쓰기 쉬운 화면', s.ui), line('센서 대신 시험', s.sim),
      '', '한 번에 기능 하나만 만들고, 바꾼 부분을 한 문장으로 설명해 줘.'
    ].join('\n');
  }

  function rowTA(val, ph, onInput, rows = 1) {
    const t = document.createElement('textarea'); t.rows = rows; t.value = val || ''; t.placeholder = ph || '';
    t.addEventListener('input', () => { onInput(t.value); autosize(t); save(); });
    requestAnimationFrame(() => autosize(t));
    return t;
  }
  function renderTests() {
    const tb = $('#tests'); if (!tb) return; tb.innerHTML = '';
    D.s2.tests.forEach((t, i) => {
      const tr = document.createElement('tr'); tr.className = t.pass ? 'pass' : (filled(t.actual) ? 'fail' : '');
      const td = c => { const x = document.createElement('td'); if (c) x.append(c); tr.append(x); return x; };
      td().textContent = i + 1;
      td(rowTA(t.do, '예: 질문 → 응급 → 과제 순으로 보낸다', v => t.do = v));
      td(rowTA(t.predict, '누르기 전에 먼저 적기', v => { t.predict = v; }));
      const act = rowTA(t.actual, filled(t.predict) ? '눌러 보고 적기' : '예측을 먼저 쓰세요', v => { t.actual = v; });
      td(act);
      const b = document.createElement('button'); b.className = 'passbtn' + (t.pass ? ' on' : ''); b.textContent = t.pass ? '통과' : '미통과';
      b.setAttribute('aria-pressed', t.pass);
      b.addEventListener('click', () => {
        if (!t.pass && !filled(t.predict)) { toast('예측을 먼저 적어야 통과를 표시할 수 있어요'); return; }
        t.pass = !t.pass; save(); renderTests();
      });
      td(b);
      const d = document.createElement('button'); d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', `${i + 1}번 테스트 지우기`);
      d.addEventListener('click', () => { D.s2.tests.splice(i, 1); save(); renderTests(); });
      td(d);
      tb.append(tr);
    });
  }
  function renderBugs() {
    const box = $('#bugs'); if (!box) return; box.innerHTML = '';
    if (!D.s2.bugs.length) box.innerHTML = '<p class="fine">아직 기록한 버그가 없습니다.</p>';
    D.s2.bugs.forEach((b, i) => {
      const w = document.createElement('div'); w.className = 'bug';
      const cell = (label, key, ph, cls) => { const l = document.createElement('label'); if (cls) l.className = cls; l.innerHTML = `<span>${label}</span>`; l.append(rowTA(b[key], ph, v => b[key] = v)); w.append(l); };
      cell('무엇을 했더니', 'did', '예: 첫 요청을 보냈더니');
      cell('무엇이 나왔고', 'got', '예: -1:-1이 찍혔다');
      cell('원래는', 'should', '예: 0:00이어야 한다');
      const d = document.createElement('button'); d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', '버그 지우기');
      d.addEventListener('click', () => { D.s2.bugs.splice(i, 1); save(); renderBugs(); });
      w.append(d);
      cell('AI에게 어떻게 고쳐 달라고 했나', 'fix', '예: 시작 시각을 먼저 정하고 음수는 0으로', 'fix');
      box.append(w);
    });
  }
  function renderFb() {
    const tb = $('#fb'); if (!tb) return; tb.innerHTML = '';
    if (!D.s4.feedback.length) tb.innerHTML = '<tr><td colspan="4" class="fine">시범 운영에서 QR로 받은 의견을 적습니다. 예시에는 아직 의견이 없습니다.</td></tr>';
    D.s4.feedback.forEach((f, i) => {
      const tr = document.createElement('tr');
      const td = c => { const x = document.createElement('td'); x.append(c); tr.append(x); };
      td(rowTA(f.who, '예: 2학년 선생님', v => f.who = v));
      td(rowTA(f.said, '들은 말 그대로', v => f.said = v));
      const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!f.chosen; c.setAttribute('aria-label', '이번에 고친 의견');
      c.addEventListener('change', () => { f.chosen = c.checked; save(); });
      td(c);
      const d = document.createElement('button'); d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', '의견 지우기');
      d.addEventListener('click', () => { D.s4.feedback.splice(i, 1); save(); renderFb(); });
      td(d);
      tb.append(tr);
    });
  }

  // 저장본 남기기 상자
  const draft = {};
  function saveBox(box) {
    const s = +box.dataset.session; const d = draft[s] || (draft[s] = { title: '', change: '', why: '', explain: '' });
    const testsOk = allPass();
    const checks = [
      ['테스트 3개 이상 모두 통과' + (s > 2 ? ' (2회 표 기준)' : ''), testsOk],
      ['무엇을 바꿨나', filled(d.change)],
      ['AI가 바꾼 부분을 한 문장으로 설명', filled(d.explain) && d.explain.trim().length >= 10]
    ];
    const ready = checks.every(c => c[1]) && filled(d.title);
    if (!box.dataset.built) {
      box.dataset.built = '1';
      box.innerHTML = `<h3>저장본 남기기</h3><p class="fine" style="margin:0">통과한 버전만 남깁니다. 꼬이면 여기로 되돌아옵니다.</p>
        <div class="grid">
          <input data-d="title" placeholder="버전 이름 (예: 한 자리 한 요청 규칙)" aria-label="버전 이름">
          <input data-d="why" placeholder="왜 바꿨나 (예: 테스트 2에서 두 건이 들어감)" aria-label="왜 바꿨나">
          <input class="wide" data-d="change" placeholder="무엇을 바꿨나" aria-label="무엇을 바꿨나">
          <input class="wide" data-d="explain" placeholder="AI가 바꾼 부분을 한 문장으로 (팀원 누구나 말할 수 있게)" aria-label="한 문장 설명">
        </div>
        <ul class="gate"></ul>
        <button class="btn primary" data-act="save">이 버전 저장</button>`;
      $$('input[data-d]', box).forEach(inp => {
        inp.value = d[inp.dataset.d];
        inp.addEventListener('input', () => { d[inp.dataset.d] = inp.value; saveBox(box); });
      });
      $('[data-act="save"]', box).addEventListener('click', () => {
        D.versions.push({ session: s, title: d.title.trim(), change: d.change.trim(), why: d.why.trim(), explain: d.explain.trim() });
        draft[s] = null; box.dataset.built = ''; save(); saveBox(box);
        toast('저장본을 남겼습니다');
      });
    }
    $('.gate', box).innerHTML = checks.map(c => `<li class="${c[1] ? 'ok' : 'no'}">${esc(c[0])}</li>`).join('') + (filled(d.title) ? '' : '<li class="no">버전 이름</li>');
    $('[data-act="save"]', box).disabled = !ready;
  }

  function rail() {
    const vl = $('#vlist');
    $('#vcount').textContent = D.versions.length ? `${D.versions.length}개` : '';
    vl.innerHTML = D.versions.length ? '' : '<li class="empty">아직 저장본이 없습니다.</li>';
    D.versions.forEach((v, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<button class="del" aria-label="v${i + 1} 지우기">지우기</button><b>v${i + 1} · ${esc(v.title)}</b><span class="s">${v.session}회 · ${esc(v.change)}${v.why ? ' · ' + esc(v.why) : ''}</span><span class="ex">“${esc(v.explain)}”</span>`;
      $('.del', li).addEventListener('click', () => { if (confirm(`v${i + 1} 저장본을 지울까요?`)) { D.versions.splice(i, 1); save(); } });
      vl.append(li);
    });
    const E = [
      ['문제인식·필요성 10', '문제 한 문장', filled(D.idea.problem)],
      ['창의성 15', '기존 방법과 다른 발명 포인트', filled(D.idea.point) && filled(D.idea.prior)],
      ['특허성 25', '선행기술 비교 + 숫자로 쓴 규칙', filled(D.idea.prior) && /\d/.test(D.s1.rule)],
      ['기술성·구현완성도 20', '배포 주소 + 테스트 통과 기록', /^https?:\/\//.test(D.s3.url.trim()) && allPass()],
      ['실용성 15', '실제 사용자 의견 3개 이상', D.s4.feedback.filter(f => filled(f.said)).length >= 3],
      ['피드백 반영·발표력 15', '고친 전후 기록 + 질의 연습', filled(D.s4.change) && filled(D.s4.qa)]
    ];
    $('#evid').innerHTML = E.map(e => `<li class="${e[2] ? 'ok' : ''}"><i class="dot"></i><div><b>${e[0]}</b><span>${e[1]}${e[2] ? '' : ' · 아직 비어 있음'}</span></div></li>`).join('');
  }

  let gateUpd = () => {};
  $('#panel').addEventListener('input', () => gateUpd());
  $('#panel').addEventListener('click', () => setTimeout(() => gateUpd()));
  function show(t) {
    tab = t;
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    const p = $('#panel'); p.innerHTML = '';
    p.append($('#t-' + t).content.cloneNode(true));
    p.setAttribute('aria-label', $(`.tabs button[data-tab="${t}"]`).textContent);
    bindFields(p);
    const gate = document.createElement('div'); gate.className = 'ok'; gate.style.marginTop = '20px';
    gate.innerHTML = '<b>다음으로 가기 전 확인</b><ul class="gate"></ul>';
    p.append(gate);
    gateUpd = () => { $('.gate', gate).innerHTML = GATES[t]().map(c => `<li class="${c[1] ? 'ok' : 'no'}">${esc(c[0])}</li>`).join(''); };
    gateUpd();
    if (t === 's1') promptOut();
    if (t === 's2') { renderTests(); renderBugs(); $('#addTest').onclick = () => { D.s2.tests.push({ do: '', predict: '', actual: '', pass: false }); save(); renderTests(); }; $('#addBug').onclick = () => { D.s2.bugs.push({ did: '', got: '', should: '', fix: '' }); save(); renderBugs(); }; }
    if (t === 's4') { renderFb(); $('#addFb').onclick = () => { D.s4.feedback.push({ who: '', said: '', chosen: false }); save(); renderFb(); }; }
    $$('.savev', p).forEach(b => { b.dataset.built = ''; saveBox(b); });
    history.replaceState(null, '', '#' + t);
  }

  $$('.tabs button').forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
  const team = $('#team'); team.value = D.team;
  team.addEventListener('input', () => { D.team = team.value; save(); });
  $('#fillExample').addEventListener('click', () => {
    if (!confirm('지금 쓴 내용을 지우고 클래스 브릿지 예시로 채울까요?')) return;
    D = clone(EXAMPLE); team.value = D.team; save(); show(tab);
  });
  $('#startBlank').addEventListener('click', () => {
    if (!confirm('빈 로그북으로 새로 시작할까요? 지금 내용은 지워집니다.')) return;
    D = blank(); team.value = ''; save(); show('idea'); team.focus();
  });
  $('#print').addEventListener('click', () => window.print());
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (GATES[h] && h !== tab) show(h); });

  status(); rail(); show(tab);
})();
