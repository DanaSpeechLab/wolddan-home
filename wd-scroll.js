/*
 * wd-scroll.js — 스크롤 깊이 기록 (2026-12-02 김민영 "사용자들이 어디에서 이탈하는지")
 *
 * 페이지 높이를 5%씩 20칸으로 나눠, 칸마다 화면에 보인 시간을 잰다. 방문 1건 = DB 1행.
 * 보는 곳: VELA 어드민(/admin) → 히트맵 탭. 받는 곳: Supabase 함수 log_scroll_view (VELA-pilot 마이그레이션 017).
 *
 * ★ 쿠키·localStorage·sessionStorage 에 방문자를 가리는 값을 두지 않는다. 방문 번호는 메모리에만 있고 새로고침하면 바뀐다.
 * ★ 보내는 것: 경로(쿼리 제외), 기기 종류(pc/mobile), 페이지 높이, 칸별 시간, 보인 시간, 들어온 곳의 호스트.
 *   보내지 않는 것: 전체 주소, 화면 크기, UA, 클릭, 입력 내용.
 * ★ 60초 동안 조작이 없으면 시간을 세지 않는다(자리 비움).
 * ★ "본 칸"은 실제로 화면에 머문 칸이다. 메뉴로 건너뛰며 지나친 칸은 세지 않는다.
 * ★ 실패해도 페이지는 그대로 돈다. 다시 보내지 않는다.
 *
 * 내 방문을 빼려면: 주소 끝에 #wd-off 를 붙여 한 번 연다(그 브라우저만). 되돌리기는 #wd-on.
 * 새 페이지에 붙이려면: <script defer src="/wd-scroll.js"></script> 한 줄 + DB 함수의 허용 경로에 추가.
 */
(function () {
  'use strict';
  try {
    var ENDPOINT = 'https://ukdtkxfenukhcisrikwb.supabase.co/rest/v1/rpc/log_scroll_view';
    var KEY = 'sb_publishable_qBu7WDdHlF85jWeGRBQHWA_KDdyk5ax'; // 공개용 열쇠(쓰기는 검증 함수로만 된다)
    var PATHS = { '/': 1, '/vela': 1, '/logbook': 1 };
    var BUCKETS = 20, TICK = 500, IDLE = 60000, FLUSH_EVERY = 15000, MIN_VISIBLE = 1000;

    // 내 기기 빼기 — 표시는 적용 직후 주소에서 지운다(링크를 넘겨도 받은 사람이 빠지지 않게)
    var h = location.hash;
    if (h === '#wd-off' || h === '#wd-on') {
      try {
        if (h === '#wd-off') localStorage.setItem('wd_off', '1');
        else localStorage.removeItem('wd_off');
      } catch (e) {}
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    var off = false;
    try { off = localStorage.getItem('wd_off') === '1'; } catch (e) {}
    if (off) return;
    if (window.top !== window.self) return;          // 어드민 미리보기(iframe)
    if (navigator.webdriver) return;                  // 자동화 브라우저
    if (!window.fetch || !window.crypto) return;

    var path = location.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
    if (!PATHS[path]) return;

    var visit = crypto.randomUUID ? crypto.randomUUID() : uuid4();
    var device = Math.min(window.innerWidth, screen.width || 1e9) < 768 ? 'mobile' : 'pc';
    var ref = '';
    try {
      if (document.referrer) {
        var rh = new URL(document.referrer).hostname;
        if (rh && rh !== location.hostname) ref = rh;
      }
    } catch (e) {}

    var dwell = [];
    for (var i = 0; i < BUCKETS; i++) dwell.push(0);
    var visible = 0, pageH = 0, lastInput = Date.now(), lastTick = Date.now(), lastSent = -1, lastFlush = Date.now(), lastTop = -1;

    function measure() {
      var d = document.documentElement, b = document.body;
      return Math.max(d.scrollHeight, b ? b.scrollHeight : 0, d.clientHeight);
    }

    function tick() {
      var now = Date.now(), dt = now - lastTick;
      lastTick = now;
      if (document.visibilityState !== 'visible') return;
      if (now - lastInput > IDLE) return;
      if (dt <= 0 || dt > TICK * 4) dt = TICK;       // 타이머가 밀렸으면(백그라운드 등) 한 틱만 센다
      pageH = measure();
      var top = window.pageYOffset || document.documentElement.scrollTop || 0;
      var bottom = top + window.innerHeight;
      var step = pageH / BUCKETS;
      var first = Math.max(0, Math.floor(top / step));
      var last = Math.min(BUCKETS - 1, Math.ceil(bottom / step) - 1);
      // 메뉴·버튼으로 건너뛰는 중(한 틱에 화면 한 장 넘게 이동)이면 지나친 칸을 본 것으로 치지 않는다
      var jumping = lastTop >= 0 && Math.abs(top - lastTop) > window.innerHeight;
      lastTop = top;
      if (!jumping) for (var k = first; k <= last; k++) dwell[k] += dt;
      visible += dt;
      if (now - lastFlush >= FLUSH_EVERY) send();
    }

    function send() {
      if (visible < MIN_VISIBLE || visible === lastSent || pageH < 200) return;
      lastSent = visible;
      lastFlush = Date.now();
      try {
        fetch(ENDPOINT, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: KEY },
          body: JSON.stringify({
            p_visit: visit, p_path: path, p_device: device, p_page_h: Math.round(pageH),
            p_dwell: dwell.map(Math.round), p_visible: Math.round(visible), p_ref: ref || null,
          }),
        }).catch(function () {});
      } catch (e) {}
    }

    function touch() { lastInput = Date.now(); }
    ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
      window.addEventListener(ev, touch, { passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { tick(); send(); }
      else { lastTick = Date.now(); touch(); }
    });
    window.addEventListener('pagehide', function () { send(); });
    setInterval(tick, TICK);

    function uuid4() {
      var a = new Uint8Array(16);
      crypto.getRandomValues(a);
      a[6] = (a[6] & 0x0f) | 0x40; a[8] = (a[8] & 0x3f) | 0x80;
      var s = '';
      for (var j = 0; j < 16; j++) { s += (a[j] + 256).toString(16).slice(1); if (j === 3 || j === 5 || j === 7 || j === 9) s += '-'; }
      return s;
    }
  } catch (e) { /* 기록은 덤이다 — 페이지를 건드리지 않는다 */ }
})();
