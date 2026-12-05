/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   TheMagam — 🙋‍♂️ Member (script_member.js) — 2026-10-01 콩
   ---------------------------------------------------------------------
   🧘 혼자 방(?solo=1)에서 **본방에 지금 누가 있는지** 보는 알약.
   온라인인 사람만, 닉 · 상태 · 오늘 작업 시간. 본방 카드밭의 축소판.

   [혼자 방 원칙과의 관계]
   혼자 방은 파이어베이스를 통째로 가짜(localStorage)로 갈아끼워서
   "서버로 한 글자도 안 나간다"를 지킵니다. 이 판은 그 원칙 중 **"안
   보낸다"는 그대로**, **"안 받는다"만 하나 깹니다** — 본방 접속자
   목록(status)을 읽어 와야 하니까요. status 는 보안규칙에서 누구나
   읽을 수 있어서 로그인 없이도 됩니다.

   [2026-10-02 콩] 📊 본방 오늘 접속 현황은 이 판이 아니라 **배경판**에 —
   script_realtime.js 의 본방현황읽기() 가 같은 REST 수법으로 본방 값을
   가져와 바탕화면 막대에 그립니다 (콩: "본방과 동일하게").

   [어떻게 읽나 — REST]
   firebase.database() 가 가짜라 SDK 로는 진짜 서버에 못 닿습니다. 그래서
   주소 하나를 fetch 로 그냥 읽어요: {databaseURL}/status.json
   판이 열려 있으면 30초마다, **닫혀 있으면 1분마다**. 12명이면 몇 KB.

   [2026-10-06 콩] 알약에 인원수 — [🙋‍♂️Member - n명 접속 중]
   판을 안 열어도 몇 명인지 보이게 해 달라는 요청. 그래서 닫혀 있을 때도
   읽습니다 — 다만 느리게(1분), 프사는 안 읽고, 탭이 가려져 있으면 쉽니다.
   못 읽었거나 아직 안 읽었으면 숫자 없이 그냥 [🙋‍♂️Member] 예요 (0 을 안 보여줍니다).

   [본방에는 안 뜹니다] 맨 위에서 window.SOLO 가 아니면 바로 돌아갑니다 —
   본방은 카드밭이 있으니까요.

   [2026-10-07 콩] 알약 → **오른쪽 옆 탭**
   아래 줄의 알약이던 것을 화면 오른쪽 끝의 세로 탭으로 옮겼습니다.
     · 탭은 카드 마당이 시작되는 높이에 **딱 붙습니다** (가운데가 아니라 위).
       열리는 명단의 윗변과 탭의 윗변이 같은 높이예요.
     · 누르면 명단(250px)이 열리고, 카드 마당이 그만큼 좁아져 카드가 **다시 줄을 맞춥니다.**
     · 색은 아래 알약들과 같은 결 — 닫힘은 옅은 바탕, 열림은 강조색.
     · 좁은 화면은 신경 쓰지 않습니다 (혼자 방에서만 보는 것이라 — 콩).
     · 열어 둔 채 새로고침하면 열린 채로 다시 뜹니다 (이 기기에 기억).

   [2026-11-17 콩] 명단 **맨 아래**에 [11/17 총 mm명 중 nn명 출석] 한 줄.
     총원·출석은 출석부 맨 위 숫자와 같은 값입니다 — 총원 = nickOwner 개수(방장 포함),
     출석 = attendance/{오늘} 의 열쇠 개수. 둘 다 REST 의 shallow 로 **닉 목록만** 읽어서
     (사람당 20바이트쯤) **명단이 열려 있는 동안만 1분마다** 읽고, 총원은 한 번만 읽습니다.
   ===================================================================== */
(function () {
  if (!window.SOLO) return;   // 본방에서는 아무것도 안 합니다

  /* script_core.js 의 firebaseConfig 와 같은 주소 (m.html 도 이 값) */
  const DB_URL = "https://themagam-ec0e4-default-rtdb.asia-southeast1.firebasedatabase.app";
  const TICK_MS = 30 * 1000;
  const PILL_TICK_MS = 60 * 1000;   // 판이 닫혀 있을 때 — 알약 숫자만 고치면 되니 느리게

  const el = (id) => document.getElementById(id);
  function esc(s) { return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? "" : s); }

  /* 상태 이름 — script_realtime.js 의 statusLabel 과 같은 표 (그건 파일 안에 갇혀 있어요) */
  const LABEL = { idle: "☕휴식☕", ready: "⌨️착석⌨️", writing: "🔥빡집중🔥", focus: "📱딴짓📱", multi: "💡설렁설렁💡",
                  rest: "☕휴식☕", away: "💤자리비움💤", repair: "🛠️REPAIR🛠️" };
  const CLS   = { idle: "status-rest", ready: "status-ready", writing: "status-writing", focus: "status-focus", multi: "status-multi",
                  rest: "status-rest", away: "status-away", repair: "status-repair" };

  function whText(ms) {
    const m = Math.round(Math.max(0, Number(ms || 0)) / 60000);
    if (m < 60) return `${m}m`;
    return `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}`;
  }

  let _timer = null, _rows = null, _err = "";
  let _lastFetch = 0;

  /* 📅 오늘 출석 — 총원은 한 번, 출석은 명단이 열려 있는 동안 1분마다 */
  let _att = null;            // { day, total, att }
  let _attAt = 0, _attBusy = false;
  const ATT_TICK_MS = 60 * 1000;
  const 오늘키 = () => (window.ymd ? window.ymd(Date.now()) : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10));
  async function 출석읽기() {
    if (_attBusy) return;
    _attBusy = true;
    try {
      const day = 오늘키();
      const next = { day, total: _att ? _att.total : 0, att: _att && _att.day === day ? _att.att : 0 };
      try {
        const r = await fetch(`${DB_URL}/attendance/${day}.json?shallow=true`, { cache: "no-store" });
        if (r.ok) next.att = Object.keys((await r.json()) || {}).length;
      } catch (e) {}
      if (!next.total) {
        try {
          const r = await fetch(`${DB_URL}/nickOwner.json?shallow=true`, { cache: "no-store" });
          if (r.ok) next.total = Object.keys((await r.json()) || {}).length;
        } catch (e) {}
      }
      _att = next;
    } finally { _attBusy = false; }
    render();
  }
  /* [11/17 총 68명 중 41명 출석] — 못 읽었으면(총원 0) 줄을 아예 안 그립니다 */
  function 출석줄() {
    if (!_att || !_att.total) return "";
    const [, m, d] = _att.day.split("-");
    return `<div class="member-att">${Number(m)}/${Number(d)} 총 <b>${_att.total}</b>명 중 <b>${_att.att}</b>명 출석</div>`;
  }

  /* 프사 — users/{닉}/profile 은 누구나 읽을 수 있어서 REST 로 한 사람씩.
     한 번 읽은 건 이 창이 살아 있는 동안 다시 안 읽습니다 (옛 글자 사진은
     수백 KB 라 매번 읽으면 아까워요). 사진 고르는 법은 본편 photoSrcOf 그대로. */
  const _photo = {};          // { 닉: 주소 | "" }
  const _photoBusy = new Set();
  async function loadPhoto(nick) {
    if (nick in _photo || _photoBusy.has(nick)) return;
    _photoBusy.add(nick);
    try {
      const r = await fetch(`${DB_URL}/users/${encodeURIComponent(nick)}/profile.json`, { cache: "no-store" });
      const prof = r.ok ? ((await r.json()) || {}) : {};
      _photo[nick] = (window.photoShown || window.photoSrcOf) ? (window.photoShown || window.photoSrcOf)(prof) : "";
    } catch (e) { _photo[nick] = ""; }
    _photoBusy.delete(nick);
    render();
  }
  /* 사진 없는 사람 — 닉 첫 글자 동그라미 (본편 눈사람 대신 가볍게) */
  function avatarHtml(nick) {
    const src = _photo[nick];
    if (src) return `<img class="member-ava" src="${src}" alt="" decoding="async">`;
    return `<span class="member-ava member-ava-txt">${esc(String(nick).slice(0, 1))}</span>`;
  }

  async function fetchStatus() {
    try {
      const r = await fetch(`${DB_URL}/status.json`, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const all = (await r.json()) || {};
      const now = Date.now();
      _rows = Object.entries(all)
        .map(([nick, row]) => ({ nick, row: row || {} }))
        .filter(x => (typeof window.isOnline === "function") ? window.isOnline(x.row, now) : true)
        .sort((a, b) => Number(b.row.workMs || 0) - Number(a.row.workMs || 0) || a.nick.localeCompare(b.nick, "ko"));
      _err = "";
    } catch (e) {
      _err = "본방을 못 읽었어요 — " + (e.message || e);
    }
    render();
  }

  /* 알약 글자 — [🙋‍♂️Member - n명 접속 중]. 못 읽었으면 숫자를 뺍니다 */
  function paintPill() {
    const 글 = document.querySelector("#member-tab .member-tab-t");
    if (!글) return;
    글.textContent = (_rows && !_err) ? `🙋‍♂️Member - ${_rows.length}명 접속 중` : "🙋‍♂️Member";
  }

  /* ── 옆 탭과 명단 칸 ─────────────────────────────────────────── */
  const OPEN_KEY = "soloMemberOpen";
  let _open = false;
  try { _open = window.AppStore?.getItem(OPEN_KEY) === "1"; } catch (e) {}

  function 옆칸만들기() {
    if (el("member-side")) return true;
    if (!document.body) return false;
    const box = document.createElement("aside");
    box.id = "member-side";
    box.className = "member-side";
    box.setAttribute("aria-label", "본방 접속자");
    box.innerHTML = `
      <button type="button" id="member-tab" class="member-tab" aria-expanded="false" aria-controls="member-side-body"
              title="본방에 지금 누가 있나"><span class="member-tab-t">🙋‍♂️Member</span></button>
      <div class="member-side-list" id="member-side-body"></div>`;
    document.body.appendChild(box);
    el("member-tab").addEventListener("click", () => 여닫기(!_open));
    여닫기(_open, true);
    return true;
  }
  function 여닫기(on, 처음) {
    _open = !!on;
    if (!처음) { try { window.AppStore?.setItem(OPEN_KEY, _open ? "1" : "0"); } catch (e) {} }
    document.documentElement.classList.toggle("member-open", _open);
    el("member-tab")?.setAttribute("aria-expanded", String(_open));
    자리맞추기();
    if (_open) { render(); _lastFetch = 0; }       // 열자마자 쥐고 있던 명단을 그리고, 곧바로 새로 읽습니다
    /* 카드 마당 폭이 달라졌으니 화면 공유 카드 키도 다시 잽니다 */
    try { window.syncShareCardHeights?.(); } catch (e) {}
  }
  /* 탭·명단의 위아래를 **카드 마당**에 맞춥니다 — 머리말 아래에서 시작해 알약 줄 위에서 끝나요 */
  function 자리맞추기() {
    const box = el("member-side"), 마당 = document.querySelector(".cards-area");
    if (!box || !마당) return;
    const r = 마당.getBoundingClientRect();
    if (r.height < 40) return;                        // 아직 배치 전
    box.style.top = Math.round(r.top) + "px";
    box.style.height = Math.round(r.height) + "px";
  }
  window.addEventListener("resize", 자리맞추기);

  function render() {
    paintPill();
    const host = el("member-side-body");
    if (!host) return;
    /* 프사는 판이 열려 있을 때만 읽습니다 (알약 숫자에는 필요 없어요) */
    if (_rows && isOpen()) _rows.forEach(x => loadPhoto(x.nick));
    const 바닥 = 출석줄();
    if (_rows === null) { host.innerHTML = `<div class="member-body"><div class="member-empty">본방을 들여다보는 중…</div></div>${바닥}`; return; }
    if (_err) { host.innerHTML = `<div class="member-body"><div class="member-empty">${esc(_err)}</div></div>${바닥}`; return; }
    if (!_rows.length) { host.innerHTML = `<div class="member-body"><div class="member-empty">지금 본방엔 아무도 없어요 🌙</div></div>${바닥}`; return; }
    host.innerHTML = `<div class="member-body">
      <div class="member-head">본방 <b>${_rows.length}명</b> 접속 중 <span class="member-when">${new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 기준</span></div>
      <ul class="member-list">${_rows.map(({ nick, row }) => {
        const st = row.status || "idle";
        return `<li class="member-row">
          ${avatarHtml(nick)}
          <span class="member-nick">${esc(nick)}</span>
          <span class="card-state ${CLS[st] || "status-rest"} member-state">${esc(LABEL[st] || "휴식")}</span>
          <span class="member-wh">⏱ ${whText(row.workMs)}</span>
        </li>`; }).join("")}
      </ul></div>${바닥}`;
  }

  function isOpen() { return _open; }
  /* 알약을 누르는 순간을 잡을 손잡이가 따로 없어서 1초마다 열렸나만 봅니다.
     열려 있으면 30초마다, 닫혀 있으면 1분마다 읽어요 (알약 숫자용).
     탭이 가려져 있으면 안 읽습니다 — 안 보는 숫자를 고칠 이유가 없으니까요. */
  let _wasOpen = false;
  setInterval(() => {
    if (!옆칸만들기()) return;
    자리맞추기();                              // 배치가 바뀌어도(머리말 줄 수·창 크기) 따라갑니다 — 값 두 개 적는 일
    const open = isOpen();
    if (open && !_wasOpen) { _attAt = 0; render(); }          // 막 열었을 때 — 쥐고 있던 명단을 바로 그립니다
    _wasOpen = open;
    if (document.hidden) return;
    const now = Date.now();
    if (open && now - _attAt >= ATT_TICK_MS) { _attAt = now; 출석읽기(); }   // 열려 있는 동안만 1분마다
    if (now - _lastFetch < (open ? TICK_MS : PILL_TICK_MS)) return;
    _lastFetch = now;
    fetchStatus();
  }, 1000);

  window.memberRefresh = fetchStatus;
})();
