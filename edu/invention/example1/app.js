{
/* 클래스 브릿지 실시간 시연
   - 요청(자리·단계·슬라이드·상태)은 Supabase 표 cb_requests 에 저장하고 Realtime 으로 받는다.
   - 슬라이드 번호·전체 주목은 같은 방 채널의 broadcast, 접속 여부는 presence 로 주고받는다.
   - 이름 없음. 방 코드와 자리 번호만 쓴다. 페이지 자체는 /edu/login/ 에서 허용 계정으로 로그인해야 열린다. */
const SB_URL = 'https://ukdtkxfenukhcisrikwb.supabase.co';
const SB_KEY = 'sb_publishable_qBu7WDdHlF85jWeGRBQHWA_KDdyk5ax';
const DESKS = 16;
const LEVEL = {3:{name:'응급',cls:'u3'},2:{name:'과제·시험',cls:'u2'},1:{name:'일반 질문',cls:'u1'}};
const OPEN = ['queued','wait'];

// 로그인 화면(/edu/login/)에서 만든 세션을 같이 쓴다. DB 규칙이 로그인한 허용 계정만 받도록 바뀌어도 그대로 동작한다.
const sb = window.supabase.createClient(SB_URL, SB_KEY);
const $ = id => document.getElementById(id);
const store = {
  get(k){ try{ return JSON.parse(localStorage.getItem('cb:'+k)); }catch(e){ return null; } },
  set(k,v){ try{ localStorage.setItem('cb:'+k, JSON.stringify(v)); }catch(e){} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanRoom = s => String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
function toast(t){ const el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast.h); toast.h=setTimeout(()=>el.classList.remove('show'),2600); }
function newRoom(){ const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<4;i++) s+=a[Math.floor(Math.random()*a.length)]; return s; }
function fmt(ms){ const s=Math.max(0,Math.floor(ms/1000)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
function show(id){ for(const v of document.querySelectorAll('.view')) v.hidden = v.id!==id; }
function joinUrl(room){ return location.origin + location.pathname + '?room=' + room; }

/* ---------- 예시 수업 슬라이드 (고1 코딩×발명) ---------- */
const SAMPLE = [
  {t:'표지', h:`<div class="cover"><div class="kick">코딩 × 발명 · 3차시</div><h3>센서와 조건문으로<br>'알아서 켜지는' 장치 만들기</h3><p>오늘 목표: 조도 센서 값을 읽고, 조건문으로 LED를 켜고 끈다.</p></div>`},
  {t:'입력·처리·출력', h:`<div class="kick">모든 발명품은 세 칸으로 나눌 수 있다</div><h3>입력 → 처리 → 출력</h3><div class="flow"><span>입력<br><small>조도 센서</small></span><i>→</i><span>처리<br><small>if 조건문</small></span><i>→</i><span>출력<br><small>LED</small></span></div><p>클래스 브릿지도 같다: 책상 버튼(입력) → 점수 계산(처리) → 교탁 화면·LED(출력)</p>`},
  {t:'센서 값 읽기', h:`<div class="kick">입력</div><h3>조도 센서는 숫자를 돌려준다</h3><div class="meter"><b></b></div><div class="scale"><span>0 (아주 어두움)</span><span>512</span><span>1023 (아주 밝음)</span></div><pre>light = analogRead(A0)\nprint(light)   # 예: 487</pre>`},
  {t:'if 조건문', h:`<div class="kick">처리</div><h3>조건이 참일 때만 실행한다</h3><pre>if light &lt; 500:\n    led_on()       # 어두우면 켠다</pre><ul><li>콜론(:) 뒤 줄은 반드시 들여쓰기</li><li>들여쓴 줄만 조건 안에 들어간다</li></ul>`},
  {t:'if–else와 비교', h:`<div class="kick">처리</div><h3>아니면(else) 다른 일을 한다</h3><pre>if light &lt; 500:\n    led_on()\nelse:\n    led_off()</pre><ul><li>&lt; 작다 · &gt; 크다 · == 같다 · != 다르다</li><li>= 하나는 '넣기', == 두 개는 '같은지 묻기'</li></ul>`},
  {t:'문턱값 정하기', h:`<div class="kick">발명 포인트</div><h3>왜 하필 500일까?</h3><ul><li>문턱값(threshold) = 켜고 끄는 기준 숫자</li><li>교실 낮·밤·흐린 날에 직접 재 보고 정한다</li><li>값 근처에서 깜빡이면? 켜는 값과 끄는 값을 다르게 (예: 450 / 550)</li></ul><p>원작 클래스 브릿지가 숫자를 정하지 않은 '가중치'도 같은 질문이다.</p>`},
  {t:'여러 조건', h:`<div class="kick">처리</div><h3>and · or 로 조건을 묶는다</h3><pre>if light &lt; 500 and someone_here:\n    led_on()\n\nif button == 3 or waited &gt; 5:\n    call_teacher_now()</pre><ul><li>and: 둘 다 참 · or: 하나만 참이어도</li></ul>`},
  {t:'실습', h:`<div class="kick">15분 실습</div><h3>우리 교실의 불편 하나를<br>센서 + 조건문으로 풀어 보기</h3><ul><li>입력: 어떤 센서? 어떤 숫자가 나오나?</li><li>처리: if 문 한 줄로 적어 보기</li><li>출력: 누가, 무엇으로 알게 되나?</li></ul>`}
];

/* =================================================================
   입장 화면
   ================================================================= */
let pickedDesk = null;
function buildDeskPick(){
  const box = $('deskPick');
  box.innerHTML = Array.from({length:DESKS},(_,i)=>`<button type="button" data-d="${i+1}" aria-pressed="false">${i+1}</button>`).join('');
  box.onclick = e => {
    const b = e.target.closest('button'); if(!b) return;
    pickedDesk = +b.dataset.d;
    for(const x of box.children) x.setAttribute('aria-pressed', String(x===b));
    checkStudentReady();
  };
}
function checkStudentReady(){ $('startStudent').disabled = !(cleanRoom($('studentRoom').value).length>=4 && pickedDesk); }
$('studentRoom').oninput = checkStudentReady;
$('startStudent').onclick = () => {
  const room = cleanRoom($('studentRoom').value);
  history.replaceState(null,'','?room='+room+'&desk='+pickedDesk);
  startStudent(room, pickedDesk);
};
$('startTeacher').onclick = () => { const r=newRoom(); history.replaceState(null,'','?room='+r+'&role=teacher'); startTeacher(r); };
$('rejoinTeacher').onclick = () => { const r=cleanRoom($('teacherRoom').value); if(r.length<4){toast('방 코드 4자리를 넣어 주세요');return;} history.replaceState(null,'','?room='+r+'&role=teacher'); startTeacher(r); };

/* =================================================================
   선생님
   ================================================================= */
const T = {room:null, ch:null, reqs:new Map(), all:[], slides:SAMPLE.map(s=>({...s})), images:null, idx:0, online:new Set(), att:false};
const W = () => ({3:+$('w3').value, 2:+$('w2').value, 1:+$('w1').value, t:+$('wt').value, sp:+$('speed').value});
function waitMs(r){ return Math.max(0, Date.now() - new Date(r.created_at).getTime()) * W().sp; }
function score(r){ const w=W(); return w[r.level] + w.t * waitMs(r)/60000; }
function tlog(t){ const d=document.createElement('div'); d.textContent=new Date().toLocaleTimeString('ko-KR',{hour12:false})+'  '+t; $('log').prepend(d); }
function slideTitle(i){ return T.images ? '슬라이드 '+(i+1) : (i+1)+'. '+T.slides[i].t; }
function slideCount(){ return T.images ? T.images.length : T.slides.length; }

async function startTeacher(room){
  T.room = room; show('v-teacher');
  $('tRoom').textContent = room; $('qrRoom').textContent = room; $('joinUrl').textContent = joinUrl(room);
  document.title = '선생님 · '+room+' · 클래스 브릿지';
  const saved = store.get('w'); if(saved) for(const k of ['w3','w2','w1','wt','speed']) if(saved[k]!=null) $(k).value = saved[k];
  T.idx = Math.min(store.get('idx:'+room)||0, slideCount()-1);
  renderSlide(); renderWeights(); renderQueue();

  const ch = sb.channel('cb-'+room, {config:{broadcast:{self:false}, presence:{key:'teacher'}}});
  T.ch = ch;
  ch.on('postgres_changes', {event:'*', schema:'public', table:'cb_requests', filter:'room=eq.'+room}, p => onRow(p.new, p.eventType));
  ch.on('broadcast', {event:'hello'}, () => sendState());
  ch.on('presence', {event:'sync'}, () => {
    const st = ch.presenceState(); T.online = new Set();
    for(const k in st) for(const m of st[k]) if(m.role==='student') T.online.add(+m.desk);
    renderOnline(); renderDesks();
  });
  ch.subscribe(async status => {
    setConn('t', status);
    if(status==='SUBSCRIBED'){ await ch.track({role:'teacher'}); await loadRows(); sendState(); }
  });
  setInterval(()=>{ renderQueue(); $('tClock').textContent = new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}); }, 1000);
}
async function loadRows(){
  const {data, error} = await sb.from('cb_requests').select('*').eq('room', T.room).order('created_at').limit(1000);
  if(error){ toast('요청 목록을 못 불러왔어요: '+error.message); return; }
  T.all = data; T.reqs.clear();
  for(const r of data) if(OPEN.includes(r.status)) T.reqs.set(r.id, r);
  renderQueue(); renderStrip(); renderDesks();
}
function onRow(r, type){
  if(!r || !r.id) return;
  const i = T.all.findIndex(x=>x.id===r.id); if(i<0) T.all.push(r); else T.all[i]=r;
  if(OPEN.includes(r.status)){
    if(type==='INSERT'){ tlog(r.desk+'번 자리 → '+LEVEL[r.level].name+(r.slide?' (슬라이드 '+r.slide+')':'')); }
    T.reqs.set(r.id, r);
  } else {
    if(T.reqs.has(r.id) && r.status==='cancel') tlog(r.desk+'번 자리 요청 취소');
    T.reqs.delete(r.id);
  }
  renderQueue(); renderStrip(); renderDesks();
}
function setConn(who, status){
  const ok = status==='SUBSCRIBED', bad = status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED';
  $(who+'Conn').className = 'pulse'+(ok?' on':bad?' bad':'');
  if(who==='t'){ if(!ok) $('tOnline').textContent = bad ? '연결 끊김, 다시 잇는 중' : '연결 중'; else renderOnline(); }
  else $('sConnTxt').textContent = ok ? '연결됨' : bad ? '연결 끊김, 다시 잇는 중' : '연결 중';
}
function renderOnline(){ $('tOnline').textContent = '학생 '+T.online.size+'명 접속'; }
function sendState(){
  if(!T.ch) return;
  T.ch.send({type:'broadcast', event:'state', payload:{slide:T.idx+1, total:slideCount(), title:slideTitle(T.idx)}});
}

function renderSlide(){
  const box = $('slideBox'), i = T.idx;
  if(T.images){ box.innerHTML = ''; const img=new Image(); img.src=T.images[i]; img.alt='슬라이드 '+(i+1); box.appendChild(img); }
  else box.innerHTML = `<div class="sl">${T.slides[i].h}<span class="no">${i+1} / ${T.slides.length}</span></div>`;
  $('prev').disabled = i===0; $('next').disabled = i===slideCount()-1;
  renderStrip(); store.set('idx:'+T.room, i);
}
function renderStrip(){
  const n = slideCount(), cnt = Array(n+1).fill(0);
  for(const r of T.all) if(r.slide && r.slide<=n && r.status!=='cancel') cnt[r.slide]++;
  $('strip').innerHTML = Array.from({length:n},(_,i)=>`<button type="button" data-i="${i}" aria-current="${i===T.idx}" title="${esc(slideTitle(i))}">${i+1}<small>${cnt[i+1]?'질문 '+cnt[i+1]:'&nbsp;'}</small></button>`).join('');
  const cur = $('strip').children[T.idx]; if(cur) cur.scrollIntoView({block:'nearest',inline:'nearest'});
}
function go(i){ i = Math.max(0, Math.min(slideCount()-1, i)); if(i===T.idx) return; T.idx=i; renderSlide(); sendState(); }
$('prev').onclick = () => go(T.idx-1);
$('next').onclick = () => go(T.idx+1);
$('strip').onclick = e => { const b=e.target.closest('button'); if(b) go(+b.dataset.i); };
document.addEventListener('keydown', e => {
  if($('v-teacher').hidden || e.target.matches('input,select,textarea') || document.querySelector('dialog[open]')) return;
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){ e.preventDefault(); go(T.idx+1); }
  if(e.key==='ArrowLeft'||e.key==='PageUp'){ e.preventDefault(); go(T.idx-1); }
});
$('slideFiles').onchange = async e => {
  const files = [...e.target.files].filter(f=>f.type.startsWith('image/'))
    .sort((a,b)=>a.name.localeCompare(b.name, undefined, {numeric:true}));
  if(!files.length) return;
  T.images = files.map(f=>URL.createObjectURL(f)); T.idx = 0;
  $('sampleDeck').hidden = false; renderSlide(); sendState();
  toast('슬라이드 '+files.length+'장을 불러왔어요. 이 화면에서만 보이고 서버로 올라가지 않습니다.');
  e.target.value = '';
};
$('sampleDeck').onclick = () => { T.images=null; T.idx=0; $('sampleDeck').hidden=true; renderSlide(); sendState(); };

function renderWeights(){
  const w = W();
  for(const k of ['w3','w2','w1','wt']) $(k+'v').textContent = $(k).value;
  $('formula').textContent = `점수 = 긴급도(응급 ${w[3]} · 과제·시험 ${w[2]} · 일반 ${w[1]}) + 기다린 분 × ${w.t}${w.sp>1?'  (시간 '+w.sp+'배속)':''}. 점수가 높은 요청이 위로 올라가고, 오래 기다린 일반 질문도 점점 올라와 묻히지 않습니다.`;
  store.set('w', {w3:$('w3').value,w2:$('w2').value,w1:$('w1').value,wt:$('wt').value,speed:$('speed').value});
}
for(const k of ['w3','w2','w1','wt','speed']) $(k).addEventListener('input', ()=>{ renderWeights(); renderQueue(); });

function renderQueue(){
  if($('v-teacher').hidden) return;
  const list = [...T.reqs.values()].sort((a,b)=>score(b)-score(a) || new Date(a.created_at)-new Date(b.created_at));
  $('qCount').textContent = list.length+'건';
  const q = $('queue');
  if(!list.length){ q.innerHTML = '<div class="empty">들어온 요청이 없습니다. 학생이 폰에서 버튼을 누르면 여기 줄을 섭니다.</div>'; return; }
  const sig = list.map(r=>r.id+':'+r.status).join(',');
  if(q.dataset.sig !== sig){
    q.dataset.sig = sig;
    q.innerHTML = list.map((r,i)=>`<li class="${LEVEL[r.level].cls}" data-id="${+r.id}">
      <div class="rk">${i+1}</div>
      <div class="wh"><b>${+r.desk}번 · ${LEVEL[r.level].name}${r.status==='wait'?'<span class="tag">대기 안내함</span>':''}</b>
        <span><span class="wt"></span>${r.slide?' · 슬라이드 '+(+r.slide):''}</span></div>
      <div><div class="sc"></div><div class="ac"><button type="button" data-k="wait">Wait</button><button type="button" class="ok" data-k="ok">OK</button></div></div></li>`).join('');
  }
  list.forEach((r,i)=>{ const li=q.children[i]; li.querySelector('.wt').textContent = fmt(waitMs(r))+' 기다림'; li.querySelector('.sc').textContent = score(r).toFixed(1)+'점'; });
}
$('queue').onclick = async e => {
  const b = e.target.closest('button[data-k]'); if(!b) return;
  const id = +b.closest('li').dataset.id, r = T.reqs.get(id); if(!r) return;
  const status = b.dataset.k==='ok' ? 'done' : 'wait';
  if(status==='wait' && r.status==='wait') return;
  b.disabled = true;
  const {data, error} = await sb.from('cb_requests').update({status, updated_at:new Date().toISOString()}).eq('id', id).select().maybeSingle();
  if(error){ toast('보내지 못했어요: '+error.message); b.disabled=false; return; }
  tlog(r.desk+'번 자리에 '+(status==='done'?'"확인 완료"':'"잠시 대기"')+' 보냄');
  if(data) onRow(data, 'UPDATE');
};
function renderDesks(){
  const st = {}; for(const r of T.reqs.values()) st[r.desk] = r;
  $('deskMap').innerHTML = Array.from({length:DESKS},(_,i)=>{ const d=i+1, r=st[d];
    return `<div class="dk${T.online.has(d)?' on':''}${r?' s'+r.level:''}${r&&r.status==='wait'?' w':''}" title="${d}번 자리">${d}</div>`; }).join('');
}
$('attention').onclick = () => {
  if(!T.ch) return;
  T.ch.send({type:'broadcast', event:'attention', payload:{sec:4}});
  tlog('전체 책상에 "주목" 신호'); toast('모든 학생 폰에 주목 신호를 보냈어요');
};
$('demoReq').onclick = async () => {
  const busy = new Set([...T.reqs.values()].map(r=>r.desk));
  const free = Array.from({length:DESKS},(_,i)=>i+1).filter(d=>!busy.has(d) && !T.online.has(d)).sort(()=>Math.random()-.5).slice(0,5);
  if(!free.length){ toast('빈 자리가 없어요'); return; }
  const rows = free.map(d=>{ const x=Math.random(); return {room:T.room, desk:d, level:x<.15?3:x<.45?2:1, slide:T.idx+1}; });
  const {error} = await sb.from('cb_requests').insert(rows);
  if(error) toast('보내지 못했어요: '+error.message);
};
$('clearAll').onclick = async () => {
  const ids = [...T.reqs.keys()]; if(!ids.length) return;
  const {error} = await sb.from('cb_requests').update({status:'cancel', updated_at:new Date().toISOString()}).in('id', ids);
  if(error){ toast('비우지 못했어요: '+error.message); return; }
  await loadRows(); tlog('줄을 비움');
};
$('showQR').onclick = () => {
  try{ const qr = qrcode(0,'M'); qr.addData(joinUrl(T.room)); qr.make(); $('qrBox').innerHTML = qr.createImgTag(8, 8); }
  catch(e){ $('qrBox').textContent = ''; }
  $('qrDlg').showModal();
};
$('openSettings').onclick = () => $('setDlg').showModal();

/* =================================================================
   학생
   ================================================================= */
const S = {room:null, desk:null, ch:null, mine:null, slide:null, attT:0, okT:0};
async function startStudent(room, desk){
  S.room = room; S.desk = desk; show('v-student');
  $('sDesk').textContent = desk; $('sRoom').textContent = room;
  document.title = desk+'번 자리 · 클래스 브릿지';
  store.set('desk:'+room, desk);
  renderLamp();
  const ch = sb.channel('cb-'+room, {config:{broadcast:{self:false}, presence:{key:'desk-'+desk+'-'+Math.random().toString(36).slice(2,7)}}});
  S.ch = ch;
  ch.on('postgres_changes', {event:'*', schema:'public', table:'cb_requests', filter:'room=eq.'+room}, p => { if(p.new && p.new.desk===desk) mineChanged(p.new); });
  ch.on('broadcast', {event:'state'}, ({payload}) => { S.slide = payload.slide; $('sSlide').textContent = String(payload.title||('슬라이드 '+payload.slide)) + '  (' + payload.slide + '/' + payload.total + ')'; });
  ch.on('broadcast', {event:'attention'}, ({payload}) => {
    S.attT = Date.now() + 1000*Math.min(10, +payload.sec||4); renderLamp();
    try{ navigator.vibrate && navigator.vibrate([200,100,200]); }catch(e){}
    setTimeout(renderLamp, 1000*Math.min(10, +payload.sec||4)+50);
  });
  ch.subscribe(async status => {
    setConn('s', status);
    if(status==='SUBSCRIBED'){
      await ch.track({role:'student', desk});
      ch.send({type:'broadcast', event:'hello', payload:{}});
      const {data} = await sb.from('cb_requests').select('*').eq('room',room).eq('desk',desk).in('status',OPEN).order('created_at',{ascending:false}).limit(1);
      S.mine = data && data[0] || null; renderLamp();
    }
  });
}
function mineChanged(r){
  if(OPEN.includes(r.status)){ S.mine = r; }
  else if(S.mine && S.mine.id===r.id){
    S.mine = null;
    if(r.status==='done'){ S.okT = Date.now()+2500; setTimeout(renderLamp, 2550); try{ navigator.vibrate && navigator.vibrate(120); }catch(e){} }
  }
  renderLamp();
}
function renderLamp(){
  const lamp = $('lamp'); let cls='', txt='버튼을 눌러 선생님을 부르세요';
  if(S.mine){ cls = S.mine.status==='wait'?'wait':'sent'; txt = S.mine.status==='wait' ? '선생님: 잠시만 기다려요' : LEVEL[S.mine.level].name+' 요청 접수됨, 선생님 화면에 줄 섰어요'; }
  else if(Date.now()<S.okT){ cls='ok'; txt='선생님이 확인했어요'; }
  if(Date.now()<S.attT){ cls='att'; txt='모두 앞을 봐 주세요'; }
  lamp.className = 'lamp '+cls; $('lampTxt').textContent = txt;
  for(const b of document.querySelectorAll('.sb')){ b.disabled = !!S.mine; b.classList.toggle('mine', !!S.mine && +b.dataset.l===S.mine.level); }
  $('cancelReq').hidden = !S.mine;
}
$('bigBtns').onclick = async e => {
  const b = e.target.closest('.sb'); if(!b || b.disabled || S.mine) return;
  for(const x of document.querySelectorAll('.sb')) x.disabled = true;
  const row = {room:S.room, desk:S.desk, level:+b.dataset.l, slide:S.slide||null};
  const {data, error} = await sb.from('cb_requests').insert(row).select().single();
  if(error){ toast('보내지 못했어요. 다시 눌러 주세요'); renderLamp(); return; }
  S.mine = data; renderLamp();
  try{ navigator.vibrate && navigator.vibrate(60); }catch(e){}
};
$('cancelReq').onclick = async () => {
  if(!S.mine) return; const id = S.mine.id;
  const {error} = await sb.from('cb_requests').update({status:'cancel', updated_at:new Date().toISOString()}).eq('id', id);
  if(error){ toast('취소하지 못했어요'); return; }
  S.mine = null; renderLamp();
};

/* ---------- 시작 ---------- */
buildDeskPick();
const qs = new URLSearchParams(location.search);
const qRoom = cleanRoom(qs.get('room')), qDesk = +qs.get('desk');
if(qRoom.length>=4 && qs.get('role')==='teacher') startTeacher(qRoom);
else if(qRoom.length>=4 && qDesk>=1 && qDesk<=DESKS) startStudent(qRoom, qDesk);
else if(qRoom.length>=4){
  $('studentRoom').value = qRoom;
  const last = store.get('desk:'+qRoom); if(last){ const b=$('deskPick').children[last-1]; if(b) b.click(); }
  checkStudentReady(); $('studentRoom').scrollIntoView({block:'center'});
}
}
