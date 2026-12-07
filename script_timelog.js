/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_timelog.js — 상태별 작업 시간 기록 + 기록 팝업
   ---------------------------------------------------------------------
   [왜 이렇게 만들었나]

   "몇 초마다 시간을 더하는" 방식으로 짜면 반드시 틀어집니다.
   브라우저는 가려진 탭의 타이머를 늦추거나 멈추기 때문입니다.
   작가님들은 대개 다른 앱(한글·스크리브너 등)에서 글을 쓰므로,
   이 창은 거의 항상 백그라운드에 있습니다. 그 상태로 타이머를 믿으면
   실제로 세 시간 쓴 사람이 20분으로 기록됩니다.

   그래서 "구간"으로 남깁니다.
       상태가 바뀌는 순간에만  {상태, 시작, 끝} 을 한 줄 적습니다.
   중간에 타이머가 멈춰도 양 끝점만 정확하면 총량은 정확합니다.

   [무엇을 근거로 "없었다"고 볼 것인가]

   처음에는 "타이머가 10분간 안 돌았으면 자리비움"으로 잡았습니다.
   그런데 이건 위험한 규칙이었습니다. 브라우저가 백그라운드 탭을 얼려
   버리면 타이머도 멈추는데, 그때 작가님은 다른 앱에서 열심히 쓰고 있을
   수 있습니다. 실제로 글을 쓴 시간이 자리비움으로 찍히는 셈입니다.

   그래서 기준을 **소켓**으로 바꿨습니다. 타이머가 멈추는 것과 달리,
   연결이 끊기는 것은 컴퓨터가 잠들거나 꺼졌다는 분명한 신호입니다.

     연결이 유지되는 동안  → 고른 상태를 그대로 인정 (전액 인정)
     연결이 끊긴 구간      → 아예 집계에서 뺍니다 (자리비움으로 찍지 않음)

   끊긴 구간을 자리비움으로 찍지 않는 것도 의도한 것입니다. 잠든 사이를
   "자리비움 3시간"으로 적으면 그것도 사실과 다르니까요. 그냥 세지 않습니다.

   [상식 밖 값 막기]
   드물게 잠든 사이에도 소켓이 살아 있으면 한 구간이 하루로 잡힐 수
   있습니다. 그래서 한 구간의 길이를 6시간에서 자릅니다. 실제 집필
   세션이 6시간을 넘는 경우는 거의 없으니 안전한 상한입니다.

   저장 위치
       users/{닉}/timeSegs/{YYYY-MM-DD}  — 닫힌 구간 목록
       users/{닉}/timeCur                — 지금 열려 있는 구간 하나
   ===================================================================== */

(function () {

  const STATUSES = [
    /* 🆕 [2026-12-06 콩] 상태표 개편 — 저장 이름(id)은 그대로, 보이는 이름만 바뀝니다.
         writing = 🔥빡집중 · focus = 📱딴짓 · multi = 💡설렁설렁 · rest = 휴식 · away = 자리비움
         ready(⌨️착석)만 새 id 입니다 — 접속하면 늘 이 상태로 시작해요. */
    { id: "ready",   label: "착석",   color: "#5B7BB8" },
    { id: "writing", label: "빡집중",        color: "#C0392B" },
    { id: "focus",   label: "딴짓",          color: "#8E7CC3" },
    { id: "multi",   label: "설렁설렁",      color: "#D9A441" },
    { id: "rest",    label: "휴식",          color: "#2E8B6B" },
    { id: "away",    label: "자리비움",      color: "#8A8F98" }
  ];
  const STATUS_IDS = STATUSES.map(s => s.id);

  /* =====================================================================
     ⏱ 작업 시간을 세는 **단 하나의 규칙** (2026-08-23 — 콩)
     ---------------------------------------------------------------------
     [무엇이 문제였나]
     "작업 시간" 은 여태 `writing + focus` 였습니다. 그런데 그 판단이
     **다섯 벌로 복사**돼 있었어요 — 내 기록 화면, 카드에 뜨는 ⏱,
     업적(script_achv.js), 성실 멤버(script_admin.js), 모바일(m.html).
     여기에 "절반만 세는 상태" 를 더하면, 한 벌만 빠뜨려도 **오류 하나 없이
     숫자만 어긋납니다.** 이 방에서 제일 여러 번 데인 방식이에요.

     그래서 규칙을 여기 한 곳에 두고, 세는 곳은 전부 이걸 부릅니다.

     [무엇을 얼마나 인정하나 — 2026-08-23 운영진 회의 확정]

         🔥WRITE   100%   집필 — 이 방이 하려는 바로 그 일
         💻JOB      70%   집필이 아닌 다른 일
         📓multiT   70%   여러 일을 병행 — 온전히 집중하기는 어려운 시간
         🛠️REPAIR   30%   방을 손보는 중 (2026-09-08 — 콩 "0은 아쉬워 ㅋㅋ")

     한 줄로: **집필만 온전히 인정하고, JOB·multiT 는 70%, 방 손보기는 30%.**
     ★ REPAIR 는 원래 0% 였습니다 — 글쓰기가 아니니까요. 다만 방을 고치는
       동안에도 그 자리에 앉아 있는 것은 맞고, 그 시간이 통째로 사라지면
       손보는 사람만 손해라 30% 로 조금 얹었습니다. 다른 상태와 달리
       **방장·운영진만 고르는 상태**라 남과의 형평 문제도 크지 않아요.
     WRITE 와 그 밖을 가르는 것이 이 방의 뜻이고, JOB 과 multiT 사이에
     굳이 등급을 더 두지 않기로 했습니다 — 둘 다 "글쓰기가 아닌 무언가를
     함께 하고 있다" 는 점에서 같으니까요. 무엇을 고를지는 본인 몫이에요.

     ★ 들어올 때 기본값은 **JOB** 입니다 (script_data.js 의 _startStatus).
       버튼을 안 눌러도 시간이 쌓이게 하려는 장치라 그대로 두었어요.
       70% 가 아쉬우면 들어와서 🔥WRITE 로 바꾸면 됩니다 — 그 문턱이
       오히려 "지금 무슨 일을 하는지" 를 한 번 생각하게 해요.

     ★★★ [깎는 것은 저장할 때가 아니라 **셀 때**]
     timeSegs 에는 진짜 시간을 그대로 적습니다. 무게는 더할 때만 쳐요.
     저장할 때 깎으면 원본이 사라져서, 규칙이 바뀌어도 지난 기록이 안
     따라옵니다. 실제로 이 규칙은 **하루에 세 번** 바뀌었는데(오전 →
     오후 → 확정), 그때마다 위 숫자만 고치니 지난 기록까지 한꺼번에
     다시 셈해졌습니다. 이 방식의 값어치가 바로 그것이에요.
     ===================================================================== */
  /* ★★★ [2026-12-06 콩] 상태표 개편 — 새 무게는 **STATUS_RULE_FROM 날짜부터만** 적용합니다.
       ⌨️착석 90% · 🔥빡집중 100% · 📱딴짓 70% · 💡설렁설렁 80% · 휴식·자리비움 0% · 🛠️REPAIR 30%
     그 이전 날짜는 옛 무게(writing·focus·multi 모두 100%, REPAIR 30%)로 그대로 셉니다 —
     지난 기록이 줄어들지 않게요. 새 파일을 올린 날로 맞추려면 아래 날짜만 고치세요.
     ★ 같은 값이 script_admin.js · m.html 에도 있습니다(체크가 셋이 같은지 지킵니다). */
  const STATUS_RULE_FROM = "2026-12-07";
  const WORK_WEIGHT_OLD = { ready: 0.9, writing: 1, focus: 1, multi: 1, repair: 0.3 };   /* ready(착석)는 새로 생긴 상태라 옛 날짜에 섞여도 90% — 12/07 전에 올려 써도 적립됩니다 */
  const WORK_WEIGHT = { ready: 0.9, writing: 1, focus: 0.7, multi: 0.8, repair: 0.3 };

  /** 그날(YYYY-MM-DD)에 이 상태가 작업 시간에 들어가는 무게 — 날짜를 모르면 오늘 기준(새 규칙) */
  function weightOf(status, day) {
    const t = (day && String(day) < STATUS_RULE_FROM) ? WORK_WEIGHT_OLD : WORK_WEIGHT;
    return t[status] || 0;
  }

  /** 한 구간(또는 상태별 합)이 작업 시간에 얼마나 들어가는가 */
  function workMs(status, ms, day) {
    const w = weightOf(status, day);
    return w ? Math.round((Number(ms) || 0) * w) : 0;
  }
  /** { 상태: ms } 그릇을 작업 시간 합계로 — day 를 주면 그날의 규칙으로 */
  function workSum(totals, day) {
    let n = 0;
    for (const s in WORK_WEIGHT) n += workMs(s, (totals || {})[s], day);
    return n;
  }
  /** 작업 시간에 조금이라도 들어가는 상태인가 */
  function isWorkStatus(s) { return !!WORK_WEIGHT[s]; }

  /* =====================================================================
     🕰️ 머문 시간 — **무게를 안 칩니다** (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     workSum 과 짝입니다. 같은 그릇을 받아 하나는 무게를 치고(작업 시간),
     하나는 안 칩니다(머문 시간). 🛌Break·🚶Away 도 그대로 세요 — "그 자리에
     있었다" 를 재는 잣대라서입니다. 유효 출석이 이걸 봅니다.
     ★ 셈을 두 벌 두지 않으려고 여기 함께 둡니다 — 무게 규칙이 바뀌어도
       머문 시간은 흔들리지 않아야 해요.
     ===================================================================== */
  /** { 상태: ms } 그릇을 **무게 없이** 통째로 더합니다 */
  function staySum(totals) {
    let n = 0;
    for (const s in (totals || {})) n += Number(totals[s]) || 0;
    return n;
  }

  /* 유효 출석 문턱 — 이 분을 넘게 머문 날이 ✔ 유효 출석입니다.
     ★★ 읽는 쪽(script_admin.js · script_mywork.js · weekly.html)에도
        **같은 이름·같은 값**으로 있습니다. 하나만 고치면 화면마다 다른
        말을 하게 돼요 — checks.js 가 넷이 같은지 지킵니다. */
  const VALID_STAY_MIN = 60;

  const OFFLINE_MIN_MS = 5 * 60 * 1000;   // 이보다 오래 끊겼으면 그 구간을 집계에서 뺍니다
  const SEG_CAP_MS     = 6 * 60 * 60 * 1000; // 한 구간의 상한 (상식 밖 값 방지)
  const ALIVE_TICK_MS  = 30 * 1000;
  /* [추가 2026-08-02] 열린 구간이 이 길이를 넘으면 잘라서 저장하고 새로 엽니다.
     같은 상태로 밤새 달리면 한 구간이 6시간 상한(SEG_CAP_MS)에 걸려
     그 뒤가 통째로 잘렸습니다. 1시간마다 미리 닫아두면 상한에 걸릴 일이
     없고, 자정을 넘길 때도 날짜별로 제때 나뉩니다. */
  const CHECKPOINT_MS  = 60 * 60 * 1000;

  /* [추가 2026-12-07 — 콩] 채팅 한 줄을 칠 때마다 "중간 저장".
     나가기를 안 누르고 창을 닫아도 대개 그 전에 인사를 남기니까, 그때 열린 구간을 한 번 잘라 저장해 둡니다.
     (평소 중간 저장은 1시간마다 — 인사 시점에 열린 구간이 이만큼 길면 이때 같이 저장됩니다.)
     열린 구간이 이보다 짧으면 굳이 자르지 않습니다 → 아무리 수다를 떨어도 5분에 한 번 이하.
     ★ 본방도 켜져 있습니다 (CHAT_CKPT_MAIN). 끄려면 false 로. */
  const CHAT_CKPT_MS   = 5 * 60 * 1000;
  const CHAT_CKPT_MAIN = true;   // 2026-12-07 콩: 본방(메인 채팅)에도 바로 적용

  /* 예전 이름을 쓰는 곳이 있을 수 있어 남겨둡니다 */
  const GAP_LIMIT_MS = OFFLINE_MIN_MS;

  const KEY_ALIVE = "timelogAliveAt";

  /* [추가 2026-08] 이 페이지(세션)의 표식.
     timeCur 는 계정당 하나인데 기기는 여러 대일 수 있습니다. 누가 열어둔
     구간인지 구분해야, 다른 기기가 이어받을 때 시간이 증발하거나 이중으로
     잡히는 것을 막을 수 있습니다. */
  const SID = Math.random().toString(36).slice(2) + Date.now().toString(36);

  function ymd(ms) {
    const d = new Date(ms);
    const p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function dayStart(ms) { const d = new Date(ms); d.setHours(0,0,0,0); return d.getTime(); }
  function normStatus(s) { return STATUS_IDS.includes(s) ? s : "rest"; }

  function nowMs() {
    return (typeof window.serverNow === "function") ? window.serverNow() : Date.now();
  }

  /* ---------------------------------------------------------------
     [1] 살아 있음 표시 — 절전/방치 감지에만 씁니다
     --------------------------------------------------------------- */
  function markAlive() {
    try { AppStore.setItem(KEY_ALIVE, String(nowMs())); } catch (e) {}
    /* [추가 2026-08] 서버의 열린 구간에도 도장을 찍습니다.
       localStorage 도장은 기기별이라 다른 기기가 구간을 정리할 때 못 보고,
       백그라운드 탭은 타이머가 얼어 도장 자체가 멈춥니다. 서버에 찍어두면
       어느 기기가 정리하든 이 구간의 실제 마지막 활동 시각을 압니다. */
    try {
      if (_cur && myNick) curRef().child("alive").set(nowMs());
    } catch (e) {}
  }
  function lastAlive() {
    try {
      const n = parseInt(AppStore.getItem(KEY_ALIVE) || "0", 10);
      return Number.isFinite(n) ? n : 0;
    } catch (e) { return 0; }
  }

  /* ---------------------------------------------------------------
     [2] 구간 쓰기
     --------------------------------------------------------------- */
  let _cur = null;      // { s, a, sid }  지금 열려 있는 구간

  function curRef() { return db.ref(`users/${myNick}/timeCur`); }

  /* [추가 2026-08] 연결이 끊기면 **서버가** 끊긴 시각을 적습니다.

     탭이 얼거나(백그라운드), 브라우저가 죽거나, 컴퓨터가 잠들면 JS 는
     아무것도 못 남깁니다. 하지만 파이어베이스 서버는 소켓이 끊긴 순간을
     정확히 알고, onDisconnect 로 그 시각을 대신 적어줄 수 있습니다.
     다음 입장 때 이 시각까지 전액 인정하므로, 백그라운드에서 쌓은
     시간이 증발하지 않습니다 — "연결이 살아있는 동안은 전액 인정"이라는
     이 파일의 원칙을 이걸로 실제로 지킵니다. */
  function armDisc() {
    try {
      /* [고침 2026-08-02] 묵은 disc 를 먼저 지웁니다.

         잠깐 끊겼다 붙으면(5분 미만) 구간을 새로 쓰지 않는데, 그 사이
         서버가 onDisconnect 로 적어둔 disc 는 지워지지 않고 남았습니다.
         loadSummary 가 이 묵은 disc 까지만 세는 바람에, 계속 접속해서
         쓰고 있는데도 오늘 합계가 그 시각(예: 2분)에서 멈췄습니다. */
      curRef().child("disc").remove();
      curRef().child("disc").onDisconnect().set(firebase.database.ServerValue.TIMESTAMP);
    } catch (e) {}
  }

  /* =====================================================================
     구간 저장 — **한 번의 쓰기**로 (고침 2026-08-13)
     ---------------------------------------------------------------------
     [무엇이 잘못됐었나]
     "구간 저장"과 "timeCur 갱신"이 **따로따로 두 번** 서버로 갔습니다.
     평소엔 문제가 없는데, 나가기 직전이 위험했어요 — 창이 닫히는 찰나에
     저장만 도착하고 지우기가 유실되면, 서버에는 이미 저장된 구간이
     timeCur 에도 그대로 남습니다. 다음 입장이 그걸 "못 닫은 구간" 으로
     보고 **한 번 더** 닫아요. 실제로 한 분의 13일 기록에 Job 00:16~00:32
     가 두 번 적혀 있었습니다.

     [고침]
     구간과 timeCur 를 **update() 한 번**에 함께 씁니다. 원자적이라
     "저장은 됐는데 지우기만 유실" 이라는 어긋난 중간 상태가 아예
     없습니다 — 둘 다 도착하거나, 둘 다 안 도착하거나. 안 도착하면
     다음 입장이 disc 시각까지 닫아 주니 그래도 한 번만 잡힙니다.
     ===================================================================== */

  /** 하루를 넘기는 구간을 날짜별로 쪼개, update() 에 넣을 꾸러미로 만듭니다 */
  function segUpdates(status, from, to) {
    const u = {};
    if (!myNick || !(to > from)) return u;
    // 한 구간이 지나치게 길면 잘라냅니다 (잠든 사이가 통째로 잡히는 경우)
    if (to - from > SEG_CAP_MS) to = from + SEG_CAP_MS;
    let a = from;
    while (a < to) {
      const end = Math.min(to, dayStart(a) + 24 * 60 * 60 * 1000);
      const key = db.ref().push().key;   // 서버에 쓰지 않고 키만 뽑습니다
      u[`timeSegs/${ymd(a)}/${key}`] = { s: normStatus(status), a, b: end };
      a = end;
    }
    return u;
  }

  /** 구간 + timeCur 를 한 번에 씁니다. cur 는 새 구간이거나 null(지움) */
  async function commitSegs(updates, cur) {
    if (!myNick) return;
    const u = Object.assign({}, updates);
    if (cur !== undefined) u.timeCur = cur;
    if (!Object.keys(u).length) return;
    try {
      await db.ref(`users/${myNick}`).update(u);
    } catch (e) { /* 저장 실패는 조용히 넘깁니다 */ }
    /* 📊 방이 함께 보는 자리에도 얹습니다 (2026-08-30 — 콩) */
    공개시간올리기(updates);
  }

  /* =====================================================================
     📊 worktime — 방이 함께 보는 작업 시간 (2026-08-30 — 콩)
     ---------------------------------------------------------------------
     [왜 따로 두는가]
     원본 구간은 `users/{닉}/timeSegs` 에 있는데, 그 자리는 **본인과
     방장만** 읽습니다 — 옆에 프로필·할 일이 함께 살아서 열 수가 없어요.
     그래서 **합산된 숫자만** 공개 칸에 따로 적습니다.
         worktime/{날}/{닉} = 그날 작업 분(分)
     글자수(wordlog)와 같은 결이에요 — 자세한 건 잠근 채, 자랑할 숫자만.

     [분 단위인 까닭] ms 로 적으면 구간이 바뀔 때마다 값이 달라져 쓰기가
     잦아집니다. 분으로 반올림하면 대개 그대로라 **안 바뀌면 안 씁니다**
     (status 다이어트에서 쓴 그 수법).

     ★ 이 파일은 원본을 먼저 적고 **그 다음에** 여기를 적습니다. 어느
       한쪽이 실패해도 원본이 진실이에요 — 표가 조금 어긋나면 다음
       구간이 저장될 때 저절로 맞습니다.
     ★ 남의 값은 못 씁니다 (보안규칙이 본인 것만 허락).
     ===================================================================== */
  const _공개보낸 = {};      // 날짜 → 마지막으로 보낸 분
  const _머문보낸 = {};      // 날짜 → 마지막으로 보낸 **머문 분** (아래 참고)
  const _닫힌작업 = {};      // 날짜 → 닫힌 구간들의 "무게 친 작업" 합(ms) — liveWorkMs 의 바닥값 (활동 탭의 30분 쌓임)
  const _닫힌머문 = {};      // 날짜 → 서버에 닫혀 저장된 구간들의 합(ms, 모든 상태) — liveStayMs 의 바닥값

  /* =====================================================================
     🕰️ 머문 시간 — 유효 출석의 잣대 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     [작업 시간과 무엇이 다른가]
     바로 위 worktime 은 **무게를 친** 숫자입니다 (WRITE 100% · JOB 70% …).
     여기 '머문 분' 은 **무게를 안 칩니다** — 🛌Break 도 🚶Away 도 그대로
     셉니다. 콩이 고른 잣대가 "순수 접속 시간" 이라서요 (2026-09-21).

         "그 자리에 얼마나 있었나" → 머문 분  (여기)
         "그중 얼마나 일했나"     → 작업 분  (worktime)

     ★ 끊긴 시간은 어차피 구간에 없습니다. 5분 넘게 끊기면 그 사이는
       timeSegs 에 아예 안 적히니(OFFLINE_MIN_MS), 켜 두고 잔 시간이
       머문 시간으로 둔갑하지 않아요.

     [왜 attendance 안에 적는가]
     출석부·주간 기록이 이미 attendance 를 읽고 있습니다. 거기 숫자 하나를
     얹으면 **읽기가 한 번도 안 늘어요.** 게다가 attendance 는 누구나 읽을
     수 있는 자리라(`.read: true`) 남의 유효 여부도 그냥 보입니다 —
     원본(timeSegs)은 본인·방장만 보는 자리라 이 길이 아니면 못 보여줘요.

     ★ 보안규칙은 **안 고쳐도 됩니다.** attendance/$day/$nick 은 이미
       본인이 쓸 수 있고, 검사도 `at` 이 있는지만 봅니다. 그래서
       set 이 아니라 **update** 로 얹습니다 — set 으로 덮으면 firstAt 이
       날아가고 검사에도 걸려요.
     ★ 그날 도장이 없으면 update 가 검사에 걸려 실패합니다. 맞는 동작이에요
       (자정을 넘겨 새 날짜에 시간만 쌓인 경우 — 출석은 본인이 나갔다
       들어와서 찍는 것이 이 방의 약속입니다).

     [나의 작업 달력 몫으로 한 벌 더]
     달력은 `users/{닉}/attend/days` 만 읽습니다. 거기 옆에 같은 값을
     한 번 더 적어 둬요 — 내 것 하나만 읽으면 되니 달력이 방 전체
     출석을 내려받지 않아도 됩니다. 두 자리에 적지만 **셈은 여기 한 번**
     이라 어긋날 일이 없습니다 (attendance 와 attend/days 가 이미 그런 사이).
     ===================================================================== */

  /* =====================================================================
     ⏳ 그날 접속한 시간 — 지금 이 순간까지 (2026-11-18 콩 "출석 = 접속 30분")
     ---------------------------------------------------------------------
     출석 도장을 "입장"이 아니라 "그날 연결돼 있던 시간이 기준을 넘는 순간"에 찍기 위한 시계입니다.
       · 닫혀 저장된 구간들의 합(_닫힌머문) + 지금 열려 있는 구간(_cur)의 그날 몫
       · 모든 상태(Write·Job·multiT·Break·Away)를 똑같이 셉니다 — 연결이 끊기지 않으면 인정
       · 연결이 끊긴 구간은 구간에 안 적히고(OFFLINE_MIN_MS), 끊겨 있는 동안 열린 구간도 끊긴 시각까지만 셉니다
       · 자정을 넘기면 날짜별로 몫을 가릅니다 — 창을 며칠 열어 둬도 날마다 따로 셈해요
     primeStay(day) 는 그날 닫힌 구간의 합을 서버에서 한 번 읽어 둡니다(내 것 한 줄 묶음, 통신량 미미).
     ===================================================================== */
  function dayStartOfKey(day) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ""));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : 0;
  }
  async function primeStay(day) {
    if (!myNick || !db) return;
    try {
      const snap = await db.ref(`users/${myNick}/timeSegs/${day}`).once("value");
      const 합 = {};
      snap.forEach((c) => {
        const v = c.val() || {};
        const ms = Number(v.b) - Number(v.a);
        if (ms > 0) 합[v.s] = (합[v.s] || 0) + ms;
      });
      _닫힌머문[day] = staySum(합);
      _닫힌작업[day] = workSum(합, day);
    } catch (e) { /* 못 읽으면 다음에 다시 */ }
  }
  function stayPrimed(day) { return _닫힌머문[day] !== undefined; }
  function liveStayMs(day) {
    let n = _닫힌머문[day] || 0;
    if (_cur && _cur.a) {
      const ds = dayStartOfKey(day);
      if (ds > 0) {
        const 끝 = Math.min(_offlineSince ? _offlineSince : nowMs(), ds + 24 * 60 * 60 * 1000);
        const 시작 = Math.max(Number(_cur.a), ds);
        if (끝 > 시작) n += Math.min(끝 - 시작, SEG_CAP_MS);
      }
    }
    return n;
  }

  /** 그날 지금까지 쌓인 "무게 친 작업" 시간(ms) — 닫힌 구간 + 지금 열린 구간 × 상태 무게 */
  function liveWorkMs(day) {
    let n = _닫힌작업[day] || 0;
    if (_cur && _cur.a) {
      const ds = dayStartOfKey(day);
      if (ds > 0) {
        const 끝 = Math.min(_offlineSince ? _offlineSince : nowMs(), ds + 24 * 60 * 60 * 1000);
        const 시작 = Math.max(Number(_cur.a), ds);
        if (끝 > 시작) n += workMs(_cur.s, Math.min(끝 - 시작, SEG_CAP_MS), day);
      }
    }
    return n;
  }
  function curStatus() { return _cur ? _cur.s : ""; }

  /** 🔔 활동 타임라인용 — 그날 닫혀 저장된 구간 목록(내 것 한 묶음 읽기). [{s,a,b}] 시간순 */
  async function readSegs(day) {
    const out = [];
    if (!myNick || !db) return out;
    try {
      const snap = await db.ref(`users/${myNick}/timeSegs/${day}`).once("value");
      snap.forEach((c) => {
        const v = c.val() || {};
        if (v.s && Number(v.b) > Number(v.a)) out.push({ s: v.s, a: Number(v.a), b: Number(v.b) });
      });
    } catch (e) {}
    return out.sort((x, y) => x.a - y.a);
  }
  /** 지금 열려 있는 구간 {s,a,b} — b 는 지금(끊겨 있으면 끊긴 시각)까지 */
  function liveSeg() {
    if (!_cur || !_cur.a) return null;
    const a = Number(_cur.a), 끝 = _offlineSince ? _offlineSince : nowMs();
    return { s: _cur.s, a, b: a + Math.max(0, Math.min(끝 - a, SEG_CAP_MS)) };
  }

  async function 공개시간올리기(updates) {
    if (!myNick || !db) return;
    /* 이번에 손댄 날짜들만 다시 셈합니다 — 대개 하루, 자정 걸치면 이틀 */
    const 날들 = new Set();
    Object.keys(updates || {}).forEach((k) => {
      const m = /^timeSegs\/(\d{4}-\d{2}-\d{2})\//.exec(k);
      if (m) 날들.add(m[1]);
    });
    if (!날들.size) return;
    for (const day of 날들) {
      let 합 = null;
      try {
        const snap = await db.ref(`users/${myNick}/timeSegs/${day}`).once("value");
        합 = {};
        snap.forEach((c) => {
          const v = c.val() || {};
          const ms = Number(v.b) - Number(v.a);
          if (ms > 0) 합[v.s] = (합[v.s] || 0) + ms;
        });
      } catch (e) { continue; }   // 원본을 못 읽었으면 이 날은 건너뜁니다

      /* ① 작업 분 (무게 침) → worktime */
      try {
        const 분 = Math.round(workSum(합, day) / 60000);
        if (_공개보낸[day] !== 분) {            // 안 바뀌었으면 안 씁니다
          _공개보낸[day] = 분;
          await db.ref(`worktime/${day}/${myNick}`).set(분);
        }
      } catch (e) { /* 공개 칸은 곁다리라 조용히 넘깁니다 */ }

      _닫힌작업[day] = workSum(합, day);
      _닫힌머문[day] = staySum(합);             // 지금 열린 구간을 더하면 "그날 지금까지" 가 됩니다 (liveStayMs)

      /* ② 머문 분 (무게 없음) → attendance 의 m · 개인 달력용 mins
         ★ ①이 실패해도 ②는 따로 시도합니다 — 둘은 서로 곁다리예요. */
      try {
        const 머문 = Math.round(staySum(합) / 60000);
        if (_머문보낸[day] === 머문) continue;
        _머문보낸[day] = 머문;
        await db.ref(`attendance/${day}/${myNick}`).update({ m: 머문 });
        await db.ref(`users/${myNick}/attend/mins/${day}`).set(머문);
      } catch (e) { delete _머문보낸[day]; /* 도장이 없는 날 등 — 조용히 넘깁니다. 나중에 도장이 찍히면 그때 쌓인 시간을 다시 보냅니다 */ }
    }
  }

  /** 예전 이름을 쓰는 곳을 위한 겉옷 — 구간만 저장 (timeCur 는 안 건드림) */
  async function pushSegment(status, from, to) {
    await commitSegs(segUpdates(status, from, to));
  }

  /* [추가 2026-08-02] 구간을 뺏겼으면 되찾습니다.

     timeCur 는 계정당 하나라, 같은 계정으로 두 번째 탭·기기가 열리면
     그쪽이 구간을 가져가고 이 탭은 _cur 를 놓습니다. 예전엔 상태를
     바꾸기 전까지 다시 시작하지 않아서, 그 뒤로 몇 시간을 써도 서버에
     아무것도 안 쌓였습니다 (펫 레벨이 되돌아가던 원인).

     이제 화면에 보이는 탭이 30초 안에 구간을 되찾아 이어갑니다.
     되찾기 전에 상대가 열어둔 구간을 alive/disc 시각까지 닫아 주므로
     양쪽 다 시간이 새지 않고, 숨어 있는 탭은 되찾지 않으므로 두 탭이
     서로 뺏고 빼앗는 일도 없습니다. */
  let _remoteCur = null;
  let _reclaimBusy = false;
  async function reclaimIfDropped() {
    if (_reclaimBusy || _cur || !myNick || !_tlStarted) return;
    if (document.visibilityState !== "visible") return;
    _reclaimBusy = true;
    try {
      const t = nowMs();
      const v = _remoteCur;
      let closes = {};
      if (v && v.sid && v.sid !== SID && Number(v.a) > 0) {
        const cut = Math.min(t, Math.max(
          Number(v.a), Number(v.alive) || 0, Number(v.disc) || 0));
        closes = segUpdates(v.s, Number(v.a), cut);
      }
      _lastSeenStatus = currentUiStatus();
      _cur = { s: _lastSeenStatus, a: t, sid: SID };
      /* 상대 구간 닫기와 내 구간 열기를 **한 번에** — 사이가 없습니다 */
      await commitSegs(closes, _cur);
      markAlive();
      armDisc();
    } catch (e) {}
    _reclaimBusy = false;
  }

  /* [추가 2026-08-02] 열린 구간이 너무 길면 잘라서 저장하고 같은 상태로
     다시 엽니다. 합계는 변하지 않고(닫힌 구간 + 새 열린 구간), 한 구간이
     6시간 상한에 걸려 뒤가 잘리는 일만 막습니다. */
  let _ckptBusy = false;
  async function checkpointIfLong(minMs) {
    if (_ckptBusy || !_cur || !myNick) return;
    if (nowMs() - Number(_cur.a) < (Number(minMs) || CHECKPOINT_MS)) return;
    _ckptBusy = true;
    try {
      const at = nowMs();
      const prev = _cur;
      _cur = { s: prev.s, a: at, sid: SID };
      await commitSegs(segUpdates(prev.s, prev.a, at), _cur);
    } catch (e) {}
    _ckptBusy = false;
  }

  /** 💬 채팅을 칠 때 부르는 중간 저장 (script_chat.js send) — 끊겨 있으면 건드리지 않습니다 */
  function checkpointOnChat() {
    try {
      if (!(window.SOLO === true || CHAT_CKPT_MAIN)) return;
      if (_offlineSince) return;
      return checkpointIfLong(CHAT_CKPT_MS);
    } catch (e) {}
  }

  /** 지금 열린 구간을 닫고 새 상태로 다시 엽니다 */
  async function switchTo(status, at) {
    const t = at || nowMs();
    const next = normStatus(status);

    if (_cur && _cur.s === next) return;      // 같은 상태면 그대로

    const closes = _cur ? segUpdates(_cur.s, _cur.a, t) : {};
    const 이전상태 = _cur ? _cur.s : "";
    _cur = { s: next, a: t, sid: SID };
    try { window.Activity?.status(이전상태, next); } catch (e) {}   // 🔔 활동 탭에 한 줄
    await commitSegs(closes, _cur);
  }

  /* ---------------------------------------------------------------
     끊긴 구간 처리 — 자리비움으로 찍지 않고 "빼기"만 합니다
     ---------------------------------------------------------------
     .info/connected 가 false 로 떨어지면 그 시각을 적어두고,
     다시 true 가 되면 그 사이를 집계에서 뺍니다.
     (컴퓨터가 잠들어 JS 까지 멈춘 경우엔 끊긴 시각을 알 수 없으므로
      쪼개지 않고 그대로 인정합니다. 대신 위의 6시간 상한이 걸립니다.
      실제로 쓴 시간을 자리비움으로 찍는 것보다 이쪽이 낫다고 봤습니다.) */
  let _offlineSince = 0;
  let _connWatched = false;

  function watchConnection() {
    if (_connWatched) return;
    _connWatched = true;

    db.ref(".info/connected").on("value", async (snap) => {
      const up = !!snap.val();

      if (!up) {                       // 끊김 — 시각만 적어둡니다
        if (!_offlineSince) _offlineSince = nowMs();
        return;
      }

      // 다시 붙음
      if (!_offlineSince || !myNick) { _offlineSince = 0; return; }

      const gone = nowMs() - _offlineSince;
      if (gone >= OFFLINE_MIN_MS && _cur) {
        // 끊긴 시각까지만 인정하고, 그 뒤부터 다시 시작 (그 사이는 안 셈)
        const closes = segUpdates(_cur.s, _cur.a, _offlineSince);
        _cur = { s: _cur.s, a: nowMs(), sid: SID };
        await commitSegs(closes, _cur);
      }
      _offlineSince = 0;

      /* [추가 2026-08] 다시 붙을 때마다 onDisconnect 를 재장전합니다.
         (onDisconnect 예약은 연결 단위라, 끊겼다 붙으면 새로 걸어야 합니다.
          set(_cur) 이 노드를 통째로 덮어써서 지난 disc 는 함께 지워집니다.) */
      armDisc();
    });
  }

  /* ---------------------------------------------------------------
     [3] 입장·상태변경·퇴장에 물리기
     --------------------------------------------------------------- */
  let _lastSeenStatus = null;

  function currentUiStatus() {
    return normStatus(document.getElementById("db-status")?.value || "rest");
  }

  let _tlStarted = false;
  async function startTimelog() {
    if (!myNick) return;
    if (_tlStarted) return;           // 두 번 불려도 타이머가 겹치지 않게
    _tlStarted = true;
    setTimeout(_refreshTodayWork, 1500);   // 입장 직후 첫 값

    // 이전 세션이 남긴 열린 구간을 이어받거나 정리합니다
    try {
      const snap = await curRef().once("value");
      const prev = snap.val();
      if (prev && Number(prev.a) > 0) {
        /* 지난번에 창을 닫으면서 못 닫은 구간이 남아 있습니다.
           살아 있었다고 확인되는 가장 늦은 시각까지 인정하고, 그 뒤는
           세지 않습니다. 자리비움으로 찍지도 않습니다.

           [고침 2026-08] 예전엔 이 기기의 localStorage 도장만 봤습니다.
           그래서 ① 다른 기기가 열어둔 구간을 정리하면 통째로 증발했고,
           ② 백그라운드 탭은 도장 타이머가 얼어 그 사이가 잘렸습니다.
           이제 서버가 적어준 끊긴 시각(disc)과 서버 도장(alive)을 함께
           봐서, 가장 늦은 시각까지 전액 인정합니다. */
        const cut = Math.min(nowMs(), Math.max(
          Number(prev.a),
          Number(prev.alive) || 0,
          Number(prev.disc) || 0,
          lastAlive() || 0
        ));
        /* ★ 닫기와 timeCur 비우기를 한 번에 — 여기서도 사이가 벌어지면
           (닫고 나서 새 구간을 열기 전에 창이 죽으면) 다음 입장이 같은
           구간을 또 닫습니다. */
        await commitSegs(segUpdates(prev.s, Number(prev.a), cut), null);
      }
    } catch (e) {}

    _cur = null;
    _lastSeenStatus = currentUiStatus();
    await switchTo(_lastSeenStatus, nowMs());
    markAlive();
    armDisc();

    /* [추가 2026-08] 다른 기기가 timeCur 를 이어받으면 이쪽은 조용히 놓습니다.
       저쪽이 이 구간을 disc/alive 시각까지 정리했으니, 여기서 또 닫으면
       같은 시간이 이중으로 잡힙니다. 놓기만 하고 아무것도 더하지 않습니다.
       (놓은 뒤 이 기기에서 상태를 바꾸면 그때 새 구간으로 다시 시작합니다) */
    try {
      curRef().on("value", s3 => {
        const v = s3.val();
        _remoteCur = v || null;          // 되찾을 때 상대 구간을 닫는 데 씁니다
        if (_cur && v && v.sid && v.sid !== SID) _cur = null;
      });
    } catch (e) {}

    setInterval(() => {
      if (!myNick) return;
      markAlive();
      if (!_cur) { reclaimIfDropped(); return; }   // 다른 탭에 뺏긴 경우
      const s = currentUiStatus();
      if (s !== _lastSeenStatus) { _lastSeenStatus = s; switchTo(s); return; }
      checkpointIfLong();
    }, ALIVE_TICK_MS);

    watchConnection();

    const wake = () => {
      if (!myNick || document.visibilityState === "hidden") return;
      markAlive();
      if (!_cur) reclaimIfDropped();   // 뺏긴 채 돌아왔으면 바로 되찾기
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("resume", wake);

    /* [고침 2026-08] 창이 닫힐 때 여기서 직접 구간을 닫지 않습니다.

       예전엔 pagehide 에서 timeSegs 에 한 줄 적고 timeCur 를 지웠는데,
       두 가지 문제가 있었습니다.
         ① 기록장에는 적으면서 따로 세던 누적값에는 안 더해서, 곱게
            닫을 때마다 마지막 집필 구간이 한쪽에서만 누락됐습니다.
            (그 누적값은 2026-08-09 에 없앴습니다)
         ② 닫히는 순간의 전송은 어디까지 도착할지 알 수 없어서, 절반만
            성공하면 같은 구간이 안 잡히거나 두 번 잡힐 수 있었습니다.

       이제는 아무것도 하지 않습니다. 소켓이 닫히면 서버가 onDisconnect 로
       끊긴 시각(disc)을 적어주고, 다음 입장 때 그 시각까지 **한 번만**
       정산합니다 (기록장과 펫 누적이 같은 경로로 함께 처리됩니다).
       그동안의 오늘 합계는 loadSummary 가 disc 를 보고 계산합니다. */
  }
  window.startTimelog = startTimelog;

  /** 상태가 바뀔 때 즉시 반영 (updateStatus 를 감싸서) */
  function hookStatusChange() {
    const orig = window.updateStatus;
    if (typeof orig !== "function" || orig.__timelogWrapped) return;

    const wrapped = function (...args) {
      const r = orig.apply(this, args);
      try {
        if (myNick) {
          const s = currentUiStatus();
          if (s !== _lastSeenStatus) { _lastSeenStatus = s; switchTo(s); }
        }
      } catch (e) {}
      return r;
    };
    wrapped.__timelogWrapped = true;
    window.updateStatus = wrapped;
  }
  window.hookTimelogStatus = hookStatusChange;

  /* ---------------------------------------------------------------
     [4] 합계 계산
     --------------------------------------------------------------- */
  /* [고침 2026-08-09] 다시 세기 표시를 **부르는 쪽이 고르게** 했습니다.

     타이머 리셋은 **카드의 타이머만** 0으로 되돌리는 기능입니다.
     나의 작업의 기록은 그날 실제로 얼마나 했는지 보는 자리라 손대면 안 돼요.
     그래서 기본은 "있는 그대로"이고, 카드 값을 구할 때만 표시를 반영합니다.
       loadSummary(닉, 7)                      → 기록 그대로 (나의 작업)
       loadSummary(닉, 1, 0, { applyReset:true }) → 표시 반영 (카드 타이머) */
  async function loadSummary(nick, days, backWeeks = 0, opts = {}) {
    const applyReset = opts.applyReset === true;
    const out = [];               // [{ date, totals:{status:ms}, pomo }]
    const t = nowMs();

    let segsAll = {}, pomoAll = {}, cur = null, resetAll = {};
    try {
      /* ★★★★ [고침 2026-09-08 — 콩 "다운로드가 확 치솟았어", 프로파일러로
         잡음] 여기서 `users/{닉}` 을 **통째로** 읽고 있었습니다. 그런데 이
         함수는 카드 타이머가 **1분마다** 부르는 자리예요(_refreshTodayWork).
         그 노드에는 timeSegs 말고도 프꾸(사진!)·투두·쪽지·음악·업적이 전부
         들어 있어서, 프로파일러에 한 번에 **평균 47kB**로 잡혔습니다 —
         5분 동안 그 경로만 3.78MB, 전체 내려받기의 **73%**.
         사람이 늘수록 곱으로 늘어나는 자리라(각자 자기 것을 1분마다),
         17명이면 하루 1GB 를 훌쩍 넘습니다. 어제 다운로드가 튄 진짜 원인.
         ★ 쓰는 건 넷뿐이라 **그 넷만 콕 집어** 읽습니다. 요청 수는 1 → 4로
           늘지만(요청 수는 요금과 무관), 내려받는 양은 47kB → 1kB 아래로
           떨어집니다. 날짜 범위까지 좁히면 더 줄지만, timeSegs 는 이 함수가
           "오늘부터 거꾸로 N일"을 셈해야 해서 통째로 둡니다(그래도 이 사람
           것 하나뿐이라 작아요). */
      /* ★★★★ [또 고침 2026-09-22 — 콩, 계측기로 잡음]
         ---------------------------------------------------------------
         위에서 "날짜 범위까지 좁히면 더 줄지만 … 그래도 이 사람 것 하나뿐이라
         작아요" 라고 적어 두었는데, **그게 틀렸습니다.**

         timeSegs 는 **지우는 손이 아예 없어서** 날마다 자랍니다. 그때
         47kB 던 것이 2026-09-22 계측에서 **한 번에 90kB** 가 됐어요.
         이 함수는 카드 타이머가 **1분마다** 부릅니다 — 계측기가 12분에
         15번, **1.36MB**(그 창이 받은 양의 55%)로 잡았습니다.
         사람 수만큼 곱해지는 자리라 내버려 두면 계속 나빠지기만 해요.

         그래서 이제 **필요한 날짜만** 읽습니다. 이 함수가 셈하는 것은
         아래 고리가 도는 날들(오늘부터 거꾸로 days 일, backWeeks 주 전)
         뿐이라, 그 범위 밖은 받을 까닭이 없습니다.
           · 카드 타이머(days=1)  → 하루치
           · 나의 작업(days=7)    → 이레치
         셋 다 날짜가 열쇠(YYYY-MM-DD)라 범위로 자를 수 있어요.
         ★ timeCur 는 지금 열린 구간 하나라 그대로 둡니다. */
      const 하루ms = 24 * 60 * 60 * 1000;
      const 첫날 = ymd(dayStart(t) - (days - 1 + backWeeks * 7) * 하루ms);
      const 끝날 = ymd(dayStart(t) - (backWeeks * 7) * 하루ms);
      const 범위 = (가지) => db.ref(`users/${nick}/${가지}`)
        .orderByKey().startAt(첫날).endAt(끝날);

      const [segSnap, pomoSnap, curSnap, resetSnap] = await Promise.all([
        범위("timeSegs").once("value"),
        범위("pomoSessions").once("value"),
        db.ref(`users/${nick}/timeCur`).once("value"),
        범위("workReset").once("value")
      ]);
      segsAll  = segSnap.val()   || {};
      pomoAll  = pomoSnap.val()  || {};
      cur      = curSnap.val()   || null;
      resetAll = resetSnap.val() || {};
    } catch (e) {}

    for (let i = days - 1; i >= 0; i--) {
      const dayMs = dayStart(t) - (i + backWeeks * 7) * 24 * 60 * 60 * 1000;
      const key = ymd(dayMs);
      const totals = {}; STATUS_IDS.forEach(s => totals[s] = 0);
      let beforeReset = 0;          // 다시 세기 표시 이전에 쌓여 있던 Write+Job

      /* [2026-08-09] "지금부터 다시 세기" 표시.

         예전 [초기화] 는 그날 기록을 통째로 지웠습니다. 숫자는 0이 됐지만
         정말로 사라져서 되돌릴 수가 없었어요. 이제는 **지우지 않고**
         "이 시각부터만 센다"는 표시 하나만 남깁니다.
         기록은 그대로 있으니 나중에 되짚어 볼 수도 있고, 표시를 지우면
         원래 숫자가 그대로 돌아옵니다. */
      const resetAt = applyReset ? Number(resetAll[key] || 0) : 0;
      const resetAtRaw = Number(resetAll[key] || 0);   // 안내 문구용 (자르지는 않음)

      const rawBucket = segsAll[key] || {};
      /* [2026-08-13] 같은 구간이 두 번 적힌 날이 있습니다 — 저장·지우기가
         두 번의 쓰기이던 시절의 흉터예요. 끝(b)은 몇 초 어긋난 채라
         "완전히 같은 것" 으로는 못 걸러서, **같은 상태 + 같은 시작(a)**
         을 중복으로 보고 긴 쪽만 남깁니다. 정상 기록은 시작이 겹칠 수
         없습니다 — 새 구간은 늘 앞 구간이 끝난 지점에서 시작하니까요. */
      const 고른것 = {};
      for (const k in rawBucket) {
        const sg = rawBucket[k] || {};
        if (!(Number(sg.b) > Number(sg.a))) continue;
        const 도장 = `${sg.s}|${sg.a}`;
        if (!고른것[도장] || Number(sg.b) > Number(고른것[도장].b)) 고른것[도장] = sg;
      }
      const bucket = 고른것;
      for (const k in bucket) {
        const seg = bucket[k] || {};
        const s = normStatus(seg.s);
        /* 표시보다 앞선 부분은 잘라냅니다. 표시를 걸친 구간은 뒤쪽만 셉니다 */
        const a = Math.max(Number(seg.a || 0), resetAt);
        const len = Number(seg.b || 0) - a;
        if (len > 0) totals[s] += len;

        /* 리셋 이전에 쌓여 있던 만큼 — 안내 문구에 씁니다 */
        if (resetAtRaw && isWorkStatus(s)) {
          const cut = Math.min(Number(seg.b || 0), resetAtRaw) - Number(seg.a || 0);
          if (cut > 0) beforeReset += cut;
        }
      }

      /* 아직 열려 있는 구간은 지금까지로 계산해 더합니다.

         단, 여기에도 6시간 상한을 겁니다. 닫힌 구간에는 pushSegment 가
         이미 상한을 걸고 있었는데 열린 구간에는 빠져 있어서, WORK 로
         두고 며칠 방치하면 그 며칠이 전부 집필 시간으로 잡혔습니다.
         상한을 넘긴 뒤로는 더 늘지 않고 6시간에서 멈춥니다. */
      if (cur && Number(cur.a) > 0) {
        const curStart = Number(cur.a);
        /* [고침 2026-08] 끊긴 사람의 열린 구간은 disc 까지만 셉니다.
           [고침 2026-08-02] 단 alive 가 disc 보다 최신이면 disc 무시 —
           잠깐 끊겼다 붙은 뒤 남은 묵은 disc 가 합계를 멈추던 버그. */
        const disc     = Number(cur.disc) || 0;
        const alive    = Number(cur.alive) || 0;
        const hardEnd  = (disc > 0 && disc >= alive) ? Math.min(t, disc) : t;
        const curEnd   = Math.min(hardEnd, curStart + SEG_CAP_MS);   // ← 상한
        const a = Math.max(curStart, dayMs, resetAt);   // 다시 세기 표시도 함께
        const b = Math.min(curEnd, dayMs + 24 * 60 * 60 * 1000);
        if (b > a) totals[normStatus(cur.s)] += (b - a);
      }

      out.push({
        date: key,
        totals,
        pomo: Number(pomoAll?.[key]?.count || 0),
        resetAt: resetAtRaw,
        beforeReset
      });
    }
    return out;
  }
  window.loadTimeSummary = loadSummary;

  /* ---------------------------------------------------------------
     [5] 기록 팝업
     --------------------------------------------------------------- */
  function fmtDur(ms) {
    const m = Math.round(ms / 60000);
    if (m < 1) return "0m";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60), mm = m % 60;
    return mm ? `${h}h ${mm}m` : `${h}h`;
  }
  const DOW = ["일","월","화","수","목","금","토"];

  /* [뺌 2026-08-09] openRecord — 옛 기록 팝업(#record-modal).
     내 카드 아래칸이 🗂️ 나의 작업을 열게 되면서 여는 길이 사라졌습니다.
     같은 내용은 나의 작업 창의 ⏱️ 작업 시간 탭에 있어요. */

  /* ---------------------------------------------------------------
     기록 화면 만들기 — 팝업과 설정 탭이 **같은 것**을 씁니다.

     예전에는 기록 팝업 안에 HTML 이 통째로 박혀 있었습니다. 설정에도
     같은 걸 띄우려면 복사해야 했는데, 그러면 한쪽만 고치는 사고가
     반드시 납니다. 함수로 떼어내 한 곳에서만 만듭니다.
     --------------------------------------------------------------- */
  function recordHtml(rows, backWeeks = 0, wcBack = 0) {
    const today = rows[rows.length - 1];
    const isThisWeek = backWeeks === 0;
    /* ★ [2026-08-23] 손으로 더하지 않습니다 — workSum 하나가 규칙을 압니다
       (상태마다 무게가 다릅니다. 위 WORK_WEIGHT 주석 참고) */
    const sumWork = workSum(today.totals, today.date);
    const maxDay = Math.max(1, ...rows.map(r => workSum(r.totals, r.date)));
    const weekWork = rows.reduce((a, r) => a + workSum(r.totals, r.date), 0);
    const weekPomo = rows.reduce((a, r) => a + r.pomo, 0);
    const weekLabel = isThisWeek ? "지난 7일" : `${backWeeks}주 전`;

    /* 지난 주를 보는 동안에는 "오늘" 요약은 접어둡니다 — 그 주의 값이 아니니까요 */
    const todayHtml = !isThisWeek ? "" : `
      <div class="rec-today">
        <div class="rec-big">${fmtDur(sumWork)}</div>
        <div class="rec-sub">오늘 작업 시간 — 🔥빡집중 <b>100%</b> · ⌨️착석 <b>90%</b> · 💡설렁설렁 <b>80%</b> · 📱딴짓 <b>70%</b><br>
          휴식·자리비움은 작업 시간에 안 들어가요. (접속해 있던 시간, 출석은 상태와 상관없이 100%예요)<br>
          <b>카드의 타이머를 리셋해도 이 기록은 그대로예요.</b></div>
      </div>

      <div class="rec-bars">
        ${["ready", "writing", "focus", "multi", "rest", "away"].map(id => {
          const st = STATUSES.find(x => x.id === id);
          return { label: st.label, color: st.color, v: today.totals[id] };
        }).map(s2 => {
          const all = Math.max(1, STATUS_IDS.reduce((a, k) => a + today.totals[k], 0));
          return `<div class="rec-row">
                    <span class="rec-name">${s2.label}</span>
                    <span class="rec-track"><i style="width:${(s2.v / all * 100).toFixed(1)}%;background:${s2.color}"></i></span>
                    <span class="rec-val">${fmtDur(s2.v)}</span>
                  </div>`;
        }).join("")}
      </div>`;

    return `
      ${todayHtml}

      <div class="rec-h2 rec-weeknav">
        <button type="button" class="rec-nav" title="한 주 전"
                onclick="renderMyRecordPanel(${backWeeks + 1}, ${wcBack})">‹</button>
        <span>${weekLabel} · Working hours</span>
        <button type="button" class="rec-nav" title="한 주 뒤" ${isThisWeek ? "disabled" : ""}
                onclick="renderMyRecordPanel(${backWeeks - 1}, ${wcBack})">›</button>
      </div>
      <div class="rec-week">
        ${rows.map(r => {
          const v = workSum(r.totals, r.date);
          const h = Math.max(3, Math.round(v / maxDay * 74));
          const d = new Date(r.date + "T00:00:00");
          const isToday = isThisWeek && r === today;
          return `<span title="${r.date} · ${fmtDur(v)} · 🍅 ${r.pomo}">
                    <b class="rec-bar-v">${v ? fmtDur(v) : ""}</b>
                    <i style="height:${h}px${v ? "" : ";background:var(--fill-2)"}"></i>
                    <s${isToday ? ' class="on"' : ""}>${DOW[d.getDay()]}</s>
                  </span>`;
        }).join("")}
      </div>

      <div class="rec-foot">
        ${isThisWeek ? "이번 주" : weekLabel} <b>${fmtDur(weekWork)}</b> · 🍅 <b>${weekPomo}회</b>
      </div>
      <p class="hint">
        상태를 바꾼 시각을 기준으로 계산합니다. <b>창을 내려두고 다른 앱에서
        글을 쓰셔도 시간은 그대로 쌓입니다.</b><br>
        컴퓨터가 잠들거나 꺼져서 <b>연결이 끊긴 구간만 집계에서 빠집니다.</b>
        (자리비움으로 찍지는 않습니다)
      </p>`;
  }

  /* ---------------------------------------------------------------
     설정 → 📊 나의 기록

     팝업과 다른 점은 **글자수까지 함께 본다**는 것뿐입니다.
     집필 시간과 글자수는 같은 하루를 다른 각도에서 본 값이라,
     나란히 두면 "오래 앉아 있었는데 덜 썼네" 같은 게 보입니다.
     --------------------------------------------------------------- */
  /* [2026-08-06] 그릴 자리 찾기.

     예전에는 설정 모달의 "📊 나의 작업" 탭에 그렸습니다.
     지금은 머리말의 [🗂️ 나의 작업] 창 안(#mywork-panel-rec)으로 옮겼어요.
     옛 자리도 함께 봐 둡니다 — 어느 한쪽만 있어도 그려지도록. */
  /* [2026-08-08] 기록을 두 탭으로 나눴습니다 — ⏱️ 작업 시간 · ✍️ 글자수.
     예전에는 한 화면에 그래프가 둘이라 지금 뭘 보는 건지 헷갈렸어요.
     내보내기는 두 주를 함께 담으므로 양쪽 탭 아래에 똑같이 둡니다. */
  function timePanelHost() {
    return document.getElementById("mywork-panel-time")
        || document.getElementById("mywork-panel-rec");    // 옛 이름 대비
  }
  function wcPanelHost() {
    return document.getElementById("mywork-panel-wc");
  }

  function exportBlock() {
    return `
      <div class="set-block">
        <button class="ghost-btn w-full" type="button"
                onclick="exportMyRecord()">📤 이번 달을 텍스트로 내보내기</button>
        <p class="hint">이번 달 1일부터 오늘까지, 작업 시간과 글자수를 한 파일(.txt)에 함께 담아요.</p>
      </div>`;
  }

  async function renderMyRecordPanel(backWeeks = 0, wcBack = 0) {
    if (!myNick) {
      [timePanelHost(), wcPanelHost()].forEach(h => {
        if (h) h.innerHTML = `<div class="set-block"><p class="hint">입장 후에 볼 수 있어요.</p></div>`;
      });
      return;
    }

    /* ⏱️ 작업 시간 */
    const tHost = timePanelHost();
    if (tHost) {
      tHost.innerHTML = `<div class="set-block"><p class="hint">불러오는 중…</p></div>`;
      let timeHtml = "";
      try { timeHtml = recordHtml(await loadSummary(myNick, 7, backWeeks), backWeeks, wcBack); }
      catch (e) { timeHtml = `<p class="hint">기록을 불러오지 못했어요.</p>`; }
      /* 이번 달 꺾은선은 **한 박자 뒤에** 채웁니다 — 주간 기록이 먼저
         떠야 창이 빈 채로 멈춰 보이지 않아요 (한 달치를 읽거든요). */
      tHost.innerHTML = `
        <div class="set-block">
          <div class="set-title">⏱️ Working hours</div>
          ${timeHtml}
          <div id="mw-time-month"></div>
        </div>
        ${exportBlock()}`;
      myMonthTimeLineHtml().then(h => {
        const box = document.getElementById("mw-time-month");
        if (box && h) box.innerHTML = h;
      }).catch(() => {});
    }

    /* ✍️ 글자수 */
    const wHost = wcPanelHost();
    if (wHost) {
      wHost.innerHTML = `<div class="set-block"><p class="hint">불러오는 중…</p></div>`;
      const wcHtml = (window.Wordcount?.myWeekHtml
        ? await window.Wordcount.myWeekHtml(wcBack, backWeeks) : null)
        || `<p class="hint">글자수 기록을 불러오지 못했어요.</p>`;
      wHost.innerHTML = `
        <div class="set-block">
          <div class="set-title">✍️ Letters</div>
          ${wcHtml}
          <div id="mw-wc-month"></div>
        </div>
        ${exportBlock()}`;
      /* ✍ 글자수 고치기 — 예전 "이번 달 하루하루" 꺾은선이 있던 자리 (2026-11-09 — 콩) */
      const eb = document.getElementById("mw-wc-month");
      if (eb) {
        eb.innerHTML = window.Wordcount?.editBoxHtml?.() || "";
        window.Wordcount?.editBoxInit?.();
      }
    }
  }
  /* =====================================================================
     ⏱️ 이번 달 나의 작업 시간 — 꺾은선 (2026-08-22, 콩)
     ---------------------------------------------------------------------
     알약 줄 위 띠에 있던 것을 **나의 작업 › 작업 시간 맨 아래**로 옮겼습니다.

     ★ 세는 것은 **Write + Job** 입니다 — 카드의 시계와 같은 기준이에요.
       (Break·Away 는 뺍니다. "얼마나 앉아 있었나" 가 아니라 "얼마나
        일했나" 를 보는 자리니까요.)
     ★ 1일부터 오늘까지만 긋습니다. loadSummary 가 "오늘로부터 N일"을
       주므로, N 을 **오늘 날짜**로 두면 딱 이번 달 1일부터가 됩니다.
     ★ 남의 것은 못 읽습니다 — timeSegs 는 본인과 방장만 볼 수 있어요.
     ===================================================================== */
  async function myMonthTimeLineHtml() {
    if (!myNick || !window.db) return "";
    const 그림 = window.Wordcount?.lineChartHtml;
    if (!그림) return "";
    const now = new Date();
    const 오늘 = now.getDate();
    let rows = [];
    try { rows = await loadSummary(myNick, 오늘, 0, { applyReset: true }); }
    catch (e) { return ""; }

    const pts = rows.map((r, i) => {
      const ms = workSum(r.totals, r.date);
      return { v: Math.round(ms / 60000), label: `${now.getMonth() + 1}/${i + 1}` };
    });
    const 합분 = pts.reduce((a, p) => a + p.v, 0);
    if (!합분) {
      return `<div class="rec-h2">이번 달 하루하루</div>
              <p class="hint">이번 달엔 아직 쌓인 작업 시간이 없어요.</p>`;
    }
    const h = Math.floor(합분 / 60), m = 합분 % 60;
    const 꼬리 = h ? (m ? `${h}시간 ${m}분` : `${h}시간`) : `${m}분`;
    return `<div class="rec-h2">이번 달 하루하루 <span class="hint">(빡집중 100% · 착석 90% · 설렁설렁 80% · 딴짓 70% · 분)</span></div>
            ${그림(pts)}
            <div class="rec-foot">이번 달 <b>${꼬리}</b></div>`;
  }

  window.renderMyRecordPanel = renderMyRecordPanel;


  /** 카드 아래쪽 상자를 누르면 그 사람의 기록을 엽니다 */
  function bindRecordOpen() {
    const host = document.getElementById("user-cards");
    if (!host || host._recordBound) return;
    host._recordBound = true;

    host.addEventListener("click", (e) => {
      // ✏️ 편집 버튼은 그쪽이 먼저 처리합니다
      if (e.target.closest("[data-edit-profile]")) return;
      const foot = e.target.closest("[data-record-of]");
      if (!foot) return;
      e.preventDefault();

      /* [2026-08-08] 내 카드 아래칸은 이제 🗂️ 나의 작업 창을 엽니다.

         예전에는 여기서 "오늘 목표 · 나의 투두" 팝업이 따로 떴는데,
         나의 작업 창에 같은 내용이 더 넓게 들어 있어서 창이 두 벌이었어요.
         하나로 합치면서 머리말의 [🗂️ 나의 작업] 버튼도 없앴습니다 —
         이제 이 자리가 유일한 입구입니다.
         프사는 프로필 설정, 상태표는 상태 고르기로 각각 갈라져 있습니다. */
      const who = foot.dataset.recordOf;
      if (who && who === myNick) {
        window.openMyWork?.();
        return;
      }
      /* [2026-08-03] 남의 카드는 눌리지 않습니다 — 작업시간은 본인만
         설정 → 📊 나의 기록에서 봅니다. (마크업에서도 남의 카드에는
         data-record-of 를 붙이지 않으므로 여기는 이중 안전장치) */
      return;
    });

  }
  window.bindRecordOpen = bindRecordOpen;

  /* [2026-08-03] 카드에 보여줄 "오늘 작업 시간(Write+Job)" —
     1분마다 새로 계산해 status 에 실어 보냅니다. 열린 구간까지 포함해
     지금 이 순간 기준 값이라, 받는 쪽은 그대로 그리면 타이머처럼 됩니다. */
  let _todayWork = { ms: 0, at: 0 };
  window.myTodayWorkMs = () => _todayWork.ms;
  window.myTodayWorkAt = () => _todayWork.at;   // ⏱ 가볍게 보기 초 표시가 씁니다 (2026-10-04)
  async function _refreshTodayWork() {
    if (!myNick) return;
    try {
      /* 카드의 타이머만 표시를 반영합니다 (나의 작업 기록은 그대로) */
      const rows = await loadSummary(myNick, 1, 0, { applyReset: true });
      _todayWork = { ms: workSum(rows[0].totals, rows[0].date), at: nowMs() };
      window.updateStatus?.(true);   // 새 값을 카드에 반영
      renderTimerResetNote(rows[0]);
    } catch (e) {}
  }
  window.refreshTodayWork = _refreshTodayWork;
  setInterval(() => { if (myNick && _tlStarted) _refreshTodayWork(); }, 60 * 1000);

  /* [2026-08-03] 나가기 직전 마무리 — 열린 구간을 지금까지로 저장하고
     timeCur 를 지웁니다. 묵은 timeCur 가 남아 다음 입장을 어지럽히거나
     지금까지의 작업 시간이 사라지는 일을 막습니다. */
  window.finalizeTimelogOnLeave = async function () {
    if (!myNick) return;
    try {
      /* ★ 저장과 지우기를 **한 번에** (2026-08-13). 따로 보내면 창이
         닫히는 찰나에 저장만 도착하는 수가 있고, 그 남은 timeCur 를
         다음 입장이 또 닫아서 같은 구간이 두 번 잡혔습니다. */
      const closes = (_cur && Number(_cur.a) > 0)
        ? segUpdates(_cur.s, Number(_cur.a), nowMs()) : {};
      _cur = null;
      await commitSegs(closes, null);
    } catch (e) { console.warn("[finalizeTimelogOnLeave]", e); }
    _tlStarted = false;   // 같은 화면에서 다시 입장하면 새로 시작
  };

  /* [2026-08-03] 나의 작업 — 텍스트 내보내기 */
  /* [바꿈 2026-08-22 — 콩] "보고 있는 주" → "이번 달".

     주 단위로 내보내면 한 달을 챙기는 데 다섯 번을 눌러야 했습니다.
     아래 꺾은선이 이미 "이번 달 하루하루" 라서, 내보내는 범위도 거기에
     맞췄어요. 넘겨보기(backWeeks/wcBack)는 이제 안 받습니다 — 달 그림은
     넘겨볼 수 없으니 받아 봐야 거짓말이 되니까요.

     이달 1일 ~ 오늘. loadSummary 는 "오늘부터 거꾸로 N일" 이라서
     N = 오늘 날짜 로 부르면 정확히 1일까지 닿습니다. */
  window.exportMyRecord = async function () {
    if (!myNick) { alert("입장 후에 쓸 수 있어요."); return; }
    const now = new Date();
    const 오늘 = now.getDate();
    const 달이름 = `${now.getFullYear()}년 ${now.getMonth() + 1}월`;
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const rows = await loadSummary(myNick, 오늘, 0);
    const L = [];
    L.push(`TheMagam — ${myNick} 작업 기록`);
    L.push(`내보낸 시각: ${now.toLocaleString("ko-KR")}`);
    L.push("");
    L.push(`■ Working hours (${달이름})`);
    let tw = 0, tp = 0;
    rows.forEach(r => {
      const v = workSum(r.totals, r.date);
      tw += v; tp += r.pomo;
      L.push(`${r.date}  착석 ${fmtDur(r.totals.ready)} · 빡집중 ${fmtDur(r.totals.writing)} · 딴짓 ${fmtDur(r.totals.focus)} · 설렁설렁 ${fmtDur(r.totals.multi)} · 휴식 ${fmtDur(r.totals.rest)} · 자리비움 ${fmtDur(r.totals.away)} · 🍅 ${r.pomo}`);
    });
    /* ★ 값(tw)은 workSum 이라 무게가 이미 쳐져 있습니다. 라벨이 단순히
       "Write+Job" 이면 위 줄을 손으로 더해 봐도 안 맞아 헷갈려요. */
    L.push(`합계      작업 시간 ${fmtDur(tw)} (빡집중 100% · 착석 90% · 설렁설렁 80% · 딴짓 70%) · 🍅 ${tp}`);
    L.push("");
    L.push(`■ Letters (${달이름})`);

    /* 하루씩 서른 번 읽지 않습니다 — 달 하나를 한 번에 읽어서 갈라 씁니다.
       (예전 주 단위 코드는 7번 읽었어요. 그대로 늘리면 31번이 됩니다.) */
    let all = {};
    try {
      const snap = await db.ref("wordlog").orderByKey()
        .startAt(`${ym}-01`).endAt(`${ym}-31\uf8ff`).once("value");
      all = snap.val() || {};
    } catch (e) {}

    let tc = 0;
    for (let d = 1; d <= 오늘; d++) {
      const key = `${ym}-${String(d).padStart(2, "0")}`;
      const total = Number(all[key]?.[myNick]?.total || 0);
      tc += total;
      L.push(`${key}  ${total.toLocaleString()}자`);
    }
    L.push(`합계      ${tc.toLocaleString()}자`);

    const blob = new Blob([L.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `더마감_${myNick}_기록_${ym}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  /* [2026-08-04] ⏱️ 오늘 작업 시간 초기화 — 목표·투두 팝업의 버튼이 부릅니다.

     이 파일의 저장 구조를 그대로 따릅니다.
       · 닫힌 구간  users/{닉}/timeSegs/{오늘} → 통째로 삭제
       · 열린 구간  users/{닉}/timeCur        → 시작점(a)만 지금으로 옮김
     열린 구간을 닫아서 저장하면 그게 다시 오늘 기록이 되므로, 닫지 않고
     시작점만 옮깁니다. 상태는 그대로라 흐름이 끊기지 않습니다.
     본인 것만 지웁니다 (myNick 경로만 만짐). */
  /* [바꿈 2026-08-09] "지우기" 에서 "여기서부터 다시 세기" 로.

     예전에는 users/{닉}/timeSegs/{오늘} 을 통째로 지웠습니다. 숫자는 0이
     됐지만 그날 무엇을 얼마나 했는지가 정말로 사라져서, 잘못 눌러도
     되돌릴 방법이 없었어요.

     이제는 아무것도 지우지 않습니다. users/{닉}/workReset/{오늘} 에
     "이 시각부터만 센다"는 표시 하나만 남기고, 합계를 낼 때 그보다 앞선
     부분을 빼고 셉니다. 기록은 서버에 그대로 있어요.

     ※ 관리자 화면의 출석부는 이 표시를 보지 않고 실제 기록을 그대로
        보여줍니다. 그쪽은 "정말 얼마나 있었나"를 봐야 하는 자리라서요. */
  window.resetTodayWorkTime = async function () {
    if (!myNick) { alert("입장 후에 쓸 수 있어요."); return; }
    if (!confirm("카드의 타이머를 0으로 되돌릴까요?\n이 순간부터 다시 셉니다.\n\n나의 작업 → ⏱️ 작업 시간의 기록은 그대로예요.")) return;
    try {
      const t = nowMs();
      await db.ref(`users/${myNick}/workReset/${ymd(t)}`).set(t);

      _todayWork = { ms: 0, at: t };
      await _refreshTodayWork();   // 재계산 → updateStatus(true) → 카드 갱신
      alert("타이머를 리셋했어요. 작업 시간 기록은 그대로 남아 있습니다.");
    } catch (e) {
      console.warn("[resetTodayWorkTime]", e);
      alert("바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  /* [2026-08-09] 타이머를 언제부터 다시 세고 있는지, 버튼 바로 아래에.

     이 자리(#timer-reset-note)는 #status-block 안이라 🎯 목표 탭으로
     덩어리째 따라다닙니다. 리셋했다는 사실과 되돌리는 길을 여기 둡니다. */
  function renderTimerResetNote(row) {
    const el = document.getElementById("timer-reset-note");
    if (!el) return;
    if (!row || !row.resetAt) { el.innerHTML = ""; el.hidden = true; return; }
    el.hidden = false;
    const t = new Date(row.resetAt).toLocaleTimeString("ko-KR",
      { hour: "2-digit", minute: "2-digit" });
    el.innerHTML = `<b>${t}부터 다시 세는 중</b> · 그 전 ${fmtDur(row.beforeReset)}은
      나의 작업 → ⏱️ 작업 시간에 그대로 있어요
      <button type="button" class="rec-reset-undo" onclick="undoWorkReset()">되돌리기</button>`;
  }

  /* [2026-08-09] 다시 세기를 되돌립니다 — 표시만 지우면 원래 숫자가 돌아옵니다.
     기록을 건드린 적이 없으니 되돌리는 것도 표시 하나를 지우는 일이에요. */
  window.undoWorkReset = async function () {
    if (!myNick) return;
    try {
      await db.ref(`users/${myNick}/workReset/${ymd(nowMs())}`).remove();
      await _refreshTodayWork();
      alert("되돌렸어요. 카드의 타이머가 원래 값으로 돌아왔습니다.");
    } catch (e) {
      console.warn("[undoWorkReset]", e);
      alert("되돌리지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  window.workMs = workMs; window.workSum = workSum; window.weightOf = weightOf; window.isWorkStatus = isWorkStatus;
  window.TimeLog = { STATUSES, STATUS_IDS, WORK_WEIGHT, WORK_WEIGHT_OLD, STATUS_RULE_FROM, weightOf, workMs, workSum, staySum, VALID_STAY_MIN, isWorkStatus, liveStayMs, liveWorkMs, curStatus, readSegs, liveSeg, primeStay, stayPrimed,
                     GAP_LIMIT_MS, OFFLINE_MIN_MS, SEG_CAP_MS,
                     loadSummary, fmtDur, pushSegment, checkpointOnChat };
  if (typeof module !== "undefined" && module.exports) module.exports = window.TimeLog;
})();
