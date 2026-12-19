// /edu/ai/meister_highschool (충남기계공고 AI 체험 연수 수업화면·게임) 선택형 비밀번호 잠금 (Cloudflare Pages Functions)
// 비밀번호는 Cloudflare Pages 설정 > 환경 변수 AI4HS_PASSWORD 에 둔다. 코드에 쓰지 않는다(공개 저장소).
// 변수가 없으면 비밀번호 없이 열되, 검색엔진 수집은 막는다(noindex). 변수를 넣으면 다음 배포부터 잠긴다.

const COOKIE = "ai4hs";

async function token(pw) {
  const data = new TextEncoder().encode("edu-highschool:" + pw);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function page(msg) {
  return new Response(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>AI 체험 연수</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0E0E11;color:#F4F4F5;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}
form{width:320px}
.k{font:500 12px/1 ui-monospace,monospace;letter-spacing:2px;color:#8B7BF0;margin-bottom:14px}
h1{font-size:26px;font-weight:600;margin:0 0 22px}
input{width:100%;box-sizing:border-box;padding:12px 14px;font-size:18px;background:#16161A;border:1px solid #3F3F48;color:#F4F4F5;border-radius:4px}
input:focus{outline:2px solid #8B7BF0;outline-offset:1px}
button{margin-top:12px;width:100%;padding:12px;font-size:16px;background:#F4F4F5;color:#0E0E11;border:0;border-radius:4px;cursor:pointer}
p{color:#9CA3AF;font-size:14px;min-height:20px}
</style></head><body>
<form method="POST">
<div class="k">AI 체험 연수</div>
<h1>선생님이 알려준<br>비밀번호를 입력하세요</h1>
<input type="password" name="pw" autocomplete="off" autofocus aria-label="비밀번호">
<button type="submit">들어가기</button>
<p>${msg}</p>
</form></body></html>`, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const pw = env.AI4HS_PASSWORD;
  if (!pw) {
    const res = await next();
    const r = new Response(res.body, res);
    r.headers.set("x-robots-tag", "noindex, nofollow");
    return r;
  }
  const want = await token(pw);

  const cookie = request.headers.get("cookie") || "";
  const has = cookie.split(/;\s*/).some(c => c === `${COOKIE}=${want}`);
  if (has) {
    const res = await next();
    const r = new Response(res.body, res);
    r.headers.set("cache-control", "no-store");
    r.headers.set("x-robots-tag", "noindex, nofollow");
    return r;
  }

  const url = new URL(request.url);
  // 잠긴 상태에서 수업 기록 API는 화면 대신 401 JSON
  if (url.pathname.includes("/api/")) {
    return new Response(JSON.stringify({ error: "locked" }), { status: 401, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }

  if (request.method === "POST") {
    const form = await request.formData();
    if ((form.get("pw") || "") === pw) {
      // ?room= 같은 주소 뒤 값을 그대로 살려서 돌려보낸다
      return new Response(null, {
        status: 303,
        headers: {
          location: url.pathname + url.search,
          "set-cookie": `${COOKIE}=${want}; Path=/edu/ai/meister_highschool; HttpOnly; Secure; SameSite=Lax; Max-Age=43200`,
          "cache-control": "no-store"
        }
      });
    }
    return page("비밀번호가 맞지 않아요.");
  }
  return page("");
}
