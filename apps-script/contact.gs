/**
 * wolddan.com 하단 문의 접수 — Google Apps Script (contact@wolddan.com 계정에서 실행)
 *
 * 하는 일
 *  1) 문의 한 건을 '월딴 홈페이지 문의' 시트에 한 줄로 쌓는다 (종류별 탭)
 *  2) contact@wolddan.com 으로 알림 메일을 보낸다 — 문의자가 이메일을 적었으면
 *     답장(Reply-To)이 문의자에게 바로 가도록 설정한다
 *
 * 설치
 *  - script.google.com → 새 프로젝트 → 이 코드 붙여넣기 → 저장
 *  - 배포 → 새 배포 → 유형: 웹 앱 / 실행 사용자: 나 / 액세스: 모든 사용자 → 배포
 *  - 권한 승인 후 나온 /exec 주소를 index.html 의 ENDPOINT 에 넣는다
 *  - 첫 실행 때 시트를 자동으로 만들고, 시트 ID를 스크립트 속성에 기억한다
 */

var NOTIFY_TO = 'contact@wolddan.com';
var SHEET_NAME = '월딴 홈페이지 문의';

var COLUMNS = [
  ['ts', '접수 시각'], ['name', '소속·성함'], ['contact', '연락처'],
  ['type', '협업 형태'], ['target', '대상·규모'], ['program', '관심 프로그램'],
  ['when', '희망 시기'], ['budget', '예산'], ['message', '내용'],
  ['link', '참고 링크'], ['page', '보낸 페이지'], ['status', '처리']
];

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.hp) return json_({ ok: true });                 // 봇이 채운 숨은 칸 — 조용히 버림
    var kind = clip_(d.kind, 40) || '기타';
    if (!clip_(d.contact, 300)) return json_({ ok: false, error: 'contact' });

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sh = tab_(kind);
      var row = COLUMNS.map(function (c) {
        if (c[0] === 'ts') return new Date();
        if (c[0] === 'status') return '';
        return safe_(clip_(d[c[0]], c[0] === 'message' ? 3000 : 300));
      });
      sh.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    notify_(kind, d);
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false });
  }
}

function doGet() {
  return json_({ ok: true, service: 'wolddan-contact' });
}

function notify_(kind, d) {
  var lines = COLUMNS.filter(function (c) {
    return c[0] !== 'ts' && c[0] !== 'status' && d[c[0]];
  }).map(function (c) { return c[1] + ': ' + clip_(d[c[0]], 3000); });
  var opts = { name: '월딴 홈페이지' };
  var email = clip_(d.contact, 300);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) opts.replyTo = email;
  var who = clip_(d.name, 60) || email;
  MailApp.sendEmail(NOTIFY_TO, '[월딴 문의] ' + kind + ' — ' + who,
    lines.join('\n') + '\n\n— 시트: ' + book_().getUrl(), opts);
}

function book_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var ss = SpreadsheetApp.create(SHEET_NAME);
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function tab_(kind) {
  var ss = book_();
  var sh = ss.getSheetByName(kind);
  if (!sh) {
    var first = ss.getSheets()[0];
    if (ss.getSheets().length === 1 && first.getLastRow() === 0 && /^(Sheet1|시트1)$/.test(first.getName())) {
      sh = first; sh.setName(kind);
    } else {
      sh = ss.insertSheet(kind);
    }
    sh.appendRow(COLUMNS.map(function (c) { return c[1]; }));
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
  }
  return sh;
}

function clip_(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }
// 시트 수식 주입 방지: =, +, -, @ 로 시작하면 앞에 ' 를 붙인다
function safe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** 설치 확인용: 편집기에서 한 번 실행하면 권한 승인 + 시트 생성 + 테스트 메일 */
function setupTest() {
  doPost({ postData: { contents: JSON.stringify({
    kind: '설치 테스트', name: '월딴', contact: NOTIFY_TO, message: '설치 확인용 테스트 접수입니다.'
  }) } });
  console.log('시트: ' + book_().getUrl());
}
