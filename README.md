# 월딴 — wolddan.com

학습 게임 스튜디오 월딴의 회사 홈페이지. 정적 HTML 1장 (`index.html`), 빌드 과정 없음.

- 색·타이포·달 위상 규칙: BI북 + 프로젝트 문서 「월딴 로고 사용규정 2026-10-14」
- 배포: Cloudflare Pages (빌드 명령 없음, 출력 디렉터리 `/`)

## 발명교실 페이지 잠금 (`/edu/invention/`)

- **지금은 꺼져 있음**(2026-12-09). 다시 켜려면 `functions/_edu-auth.js`의 `LOCK`을 `true`로.

- `/edu/invention/` 아래 파일은 Cloudflare Pages Functions(`functions/edu/invention/_middleware.js`)가 먼저 받아, 로그인 쿠키를 Supabase(wolddan 프로젝트)에 확인한 뒤 허용 이메일일 때만 내준다. 아니면 `/edu/login/`으로 보낸다.
- 허용 이메일 목록: `functions/_edu-auth.js`의 `ALLOW` (지금은 `contact@wolddan.com` 하나). 로그인 화면의 `ALLOW`는 안내용이라 같이 바꾼다.
- 로그아웃: `/edu/login/?logout=1`
- 비밀번호 정하기: 로그인 화면의 "비밀번호 정하기" → 메일 링크(`?set=1`)로 돌아오면 새 비밀번호 칸이 열린다.

## 클래스 브릿지 비밀번호 입장·이용 기록 (`/edu/invention/example1/`)

- **지금은 비밀번호 화면이 꺼져 있음**(2026-12-10, `functions/_cb-gate.js`의 `CB_GATE=false`). 누구나 열리고, 처음 열 때 방문 쿠키를 자동으로 줘서 이용 기록은 남는다.
- 켜면: 입장 화면 `/edu/enter/`에서 비밀번호를 넣으면 7일짜리 방문 쿠키(HttpOnly)를 받는다. 허용 이메일로 로그인한 상태여도 열린다.
- 비밀번호는 코드에 없다. Supabase 표 `cb_gate`에 bcrypt 해시로만 있고, 대시보드에서 바꾼다.
- 이용 기록: `example1/track.js` → `/edu/auth/track` → DB 함수 `cb_track`. 입장·화면 전환·버튼 이름·머문 시간·기기 종류만. IP·입력 글자 없음. 90일 뒤 삭제.
- 대시보드 `/edu/invention/insights/`: `contact@wolddan.com` 로그인 필요(서버와 DB 함수 양쪽에서 확인).
- DB 준비 SQL: `supabase/class_bridge_gate.sql`
