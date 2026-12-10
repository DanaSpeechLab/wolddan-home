/* 클래스 브릿지 이용 기록(입장 비밀번호로 들어온 방문만 저장됨)
   - view: 보이는 화면(v-join / v-teacher / v-student)이 바뀔 때
   - click: 버튼·링크 이름(아이디 또는 짧은 글자). 입력칸에 쓴 내용은 보내지 않는다.
   - beat: 화면이 보이는 동안 15초마다 그 사이 머문 시간
   - hide: 탭을 닫거나 다른 앱으로 갈 때 */
(() => {
  const URL_ = '/edu/auth/track';
  let q = [], last = Date.now(), view = null;
  const now = () => new Date().toISOString();
  const push = (type, target, ms) => { q.push({ type, target: target == null ? null : String(target).slice(0, 60), ms: ms || 0, at: now() }); if (q.length >= 30) flush(); };
  function flush(beacon) {
    if (!q.length) return;
    const body = JSON.stringify(q.splice(0, 60));
    if (beacon && navigator.sendBeacon) navigator.sendBeacon(URL_, new Blob([body], { type: 'application/json' }));
    else fetch(URL_, { method: 'POST', body, credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
  }
  function beat() {
    const t = Date.now();
    if (document.visibilityState === 'visible') push('beat', view, Math.min(t - last, 120000));
    last = t;
  }
  function currentView() { const v = [...document.querySelectorAll('.view')].find(x => !x.hidden); return v ? v.id : null; }
  function checkView() { const v = currentView(); if (v && v !== view) { view = v; push('view', v); } }
  function nameOf(el) {
    if (el.id) return '#' + el.id;
    if (el.dataset && el.dataset.l) return 'level-' + el.dataset.l;
    if (el.dataset && el.dataset.d) return 'desk-pick';
    if (el.dataset && el.dataset.i) return 'slide-thumb';
    if (el.closest('.queue')) return 'queue:' + (el.textContent || '').trim().slice(0, 20);
    return (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('button, a, summary, label.file');
    if (el) push('click', nameOf(el));
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') push('click', 'key:' + e.key); });
  new MutationObserver(checkView).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { beat(); push('hide', view); flush(true); }
    else last = Date.now();
  });
  addEventListener('pagehide', () => { beat(); flush(true); });
  setInterval(() => { beat(); flush(); }, 15000);
  checkView();
})();
