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
