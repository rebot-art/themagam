/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_worklog.js — ✍️ Work Log (2026-08-22 개편, 콩)
   ---------------------------------------------------------------------
   [무엇을 하는 곳인가]
   **회차와 글자수만** 다룹니다. 할 일은 여기 없어요.

       할 일   →  ✍️ 메모 탭의 슬래시 명령(/오늘 · /완료) · 나의 작업 창
       글자수  →  ① 기존 방식 (전체 글자수 → 기준 대비 차이)
                  ② 작품·회차 방식  ← 여기

   [왜 갈랐나]
   처음엔 한 줄이 "할 일이자 글자수" 였습니다. 그런데 둘이 섞이니까
   자리만 차지하고 헷갈렸어요 — 콩: "동시에 돌아간다는 걸 멤버들이
   이해를 못해."

   [자리]
       worklog/{닉}/ep/{id}  = { w, ep, cnt, base, stage, done, doneDay, c, at }
       worklog/{닉}/box/{id} = 위와 **똑같은 줄** — 치워 둔 회차
       workname/{닉}/{id}    = { name, unit }       A · B … / 화 · 챕터

   [★ 서랍이 둘인 이유 — 2026-08-28, 콩]
   전에는 마친 회차가 오늘 목록에 영원히 쌓였습니다. 300화를 쓰면
   300줄이 그대로 남아요. 그런데 ✕ 로 치우면 **작품 탭 기록까지**
   사라졌습니다 — 작품 탭은 따로 쌓아 둔 기록이 아니라 이 줄들을
   그 자리에서 세는 화면이거든요. 콩이 프롤로그를 그렇게 잃었습니다.

   그래서 서랍을 둘로 갈랐습니다. **치우기는 지우기가 아니라 이사예요.**

       ✓ 마친 것 치우기   ep → box    작품 탭은 그대로
       ↩ 다시 꺼내기      box → ep    작품 탭은 그대로
       ✕ 지우기           아주 없앰   작품 탭에서도 빠짐 (확인창을 띄웁니다)

   ★ 줄을 **id 째로 통째** 옮깁니다. 새로 만드는 게 아니라 서랍만
     오가는 것이라, 꺼내면 치우기 전과 완전히 같은 줄이 돌아와요.
   ★ 늘 켜 두는 구독은 ep 뿐입니다. box 는 처음 한 번만 읽어요 —
     예전엔 worklog/{닉} 통째로 듣느라, 글자수 한 칸만 고쳐도 회차
     전체가 다시 내려왔습니다. 300화 작가에게는 그게 곧 통신량이에요.

       w        작품 id (선택)
       ep       회차 — "1" 도 "프롤로그" 도 됩니다
       cnt      그 회차의 **누적** 글자수
       base     이어 쓰는 회차라면 물려받은 출발선
       stage    초고 · 수정 · 퇴고 · 비축 · 업로드
       doneDay  마친 날 — ★ **체크하는 순간** 정해집니다

   [★★ 반드시 지켜야 할 것 — 이걸 어기면 조용히 망가집니다]

   ① **회차는 날짜에 안 묶입니다.** 1~5화를 미리 만들어 두고 며칠에
      걸쳐 씁니다. 체크하는 날이 마친 날이 되고, 그때 주간 달력에
      나타나요. 만들 때는 아무 날에도 안 속합니다.

   ② **wordlog/{날}/{닉}.total 을 계속 채워야 합니다.**
      업적(script_achv.js)이 이 값을 봅니다 — wc1k · wc1m · wc10m ·
      wcd5k · wc7d · wcw3m · burst7 전부요. 여기를 안 채우면 59명의
      업적이 그날부터 조용히 멈춥니다. 화면에 오류도 안 뜹니다.

   ③ total 은 **줄어들지 않습니다.** 퇴고로 글자가 깎여도 그날 한 일은
      한 일이니까요. 숫자를 낮추면 기준만 조용히 내려갑니다.

   ④ 흐름(wordfeed)에는 **늘어난 만큼만** 나갑니다.
      칸에 든 값은 그 회차의 누적이고, 방에는 차이만 흘려보내요.

   ⑤ **todostat 은 여기서 안 올립니다.** script_data.js 가 예전부터
      하던 일이라, 겹쳐 올리면 방 전체 숫자가 두 배가 됩니다.

   [흐름 규칙 — 콩 확정]
     글자수를 늘림           → +1,200자
     글자수를 줄이거나 지움  → 아무 일 없음
     체크 (글자수 있음)      → 45화 마침 · 6,000자 🎉

   ★ 흐름은 일부러 **걸러내지 않습니다.** 빨리 흘러가야 올리는 부담이
     없어져요 — 남을 글이면 잘 써야 할 것 같아지니까요 (콩).
   ===================================================================== */
(function () {
  "use strict";

  const el = (id) => document.getElementById(id);

  /* ★ script_core.js 의 myNick 은 최상위 let 이라 window 에 안 붙습니다.
     자료실에서 한 번 데인 자리예요 — 늘 이 me() 를 거칩니다. */
  function me() {
    try { if (typeof myNick === "string" && myNick) return myNick; } catch (e) {}
    return window.myNick || "";
  }

  const STAGES = ["초고", "수정", "퇴고", "비축", "업로드"];
  const UNITS  = ["화", "챕터"];
  const MAX_EP  = 16;
  const MAX_CNT = 500000;
  const 묶음ms  = 3000;     // 손 떼고 3초 뒤에 한 줄로 묶어 방에 알립니다

  /* 날짜 열쇠는 **글자수 쪽 것을 그대로 빌려 씁니다.**
     따로 만들면 자정 언저리에 둘이 다른 날을 가리켜서, 화면은 오늘인데
     저장은 어제로 들어가는 일이 생겨요 (월요일 아침 사고와 같은 종류). */
  const dayKey = (d) => (window.Wordcount?.dayKey
    ? window.Wordcount.dayKey(d)
    : (() => { const n = d || new Date();
               return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`; })());

  /* ── 손안의 값 ──────────────────────────────────────────────────
     _eps[id]   = { w, ep, cnt, base, stage, done, doneDay, c, at }
     _works[id] = { name, unit }
     _box[id]   = 치워 둔 회차 — _eps 와 **같은 모양**입니다
     _old[날짜] = { id: {…} }   예전 날짜별 줄 — **읽기만** 합니다        */
  let _eps = {};
  let _box = {};
  let _works = {};
  let _old = {};
  let _ref = null, _wref = null;

  const 회차들 = () => _eps;
  const 치운것들 = () => _box;
  const 작품 = (id) => _works[id] || null;
  const 옛줄 = (day) => _old[day] || {};

  /* =====================================================================
     듣기 — 내 것만 봅니다 (남의 기록은 규칙이 막습니다)
     ===================================================================== */
  function listen() {
    const nick = me();
    if (!nick || !window.db) return;
    stop();

    /* ── ① 늘 켜 두는 것은 **ep 뿐** (2026-08-28) ────────────────────
       예전에는 worklog/{닉} 통째로 들었습니다. 그러면 글자수 한 칸만
       고쳐도 노드 전체가 다시 내려와요 — 회차가 쌓일수록 비싸집니다.
       치워 둔 줄(box)과 옛 날짜별 줄은 아래 ② 에서 한 번만 읽습니다. */
    _ref = window.db.ref("worklog/" + nick + "/ep");
    _ref.on("value", (snap) => {
      _eps = snap.val() || {};
      기준맞추기();
      window.renderWorklogIfOpen?.();
      window.renderRoomBoard?.();
    });

    /* ── ② 치운 줄 · 옛 줄은 처음 한 번만 ───────────────────────────
       둘 다 저 혼자 바뀌지 않습니다. 치우거나 꺼낼 때는 이 파일이
       _box 를 손수 맞춰 두니까요 (마친것치우기 · 꺼내기 참고).
       ★ 여기서 못 읽어도 오늘 목록은 멀쩡히 돕니다 — 작품 탭 숫자만
         잠깐 덜 나올 뿐이라, 실패해도 조용히 넘어갑니다. */
    window.db.ref("worklog/" + nick).once("value").then((snap) => {
      const v = snap.val() || {};
      _box = v.box || {};
      /* 예전에 날짜별로 적어 둔 줄 — 주간 달력에서 함께 보여 줍니다.
         새로 쓰지는 않아요 (2026-08-22 개편). */
      _old = {};
      Object.keys(v).forEach(k => { if (/^\d{4}-\d{2}-\d{2}$/.test(k)) _old[k] = v[k] || {}; });
      window.renderWorklogIfOpen?.();
    }).catch(e => console.warn("[worklog] 치운 줄·옛 줄 읽기 실패", e));
    _wref = window.db.ref("workname/" + nick);
    _wref.on("value", (snap) => {
      _works = snap.val() || {};
      window.renderWorklogIfOpen?.();
    });
  }
  function stop() {
    try { _ref?.off(); } catch (e) {}
    try { _wref?.off(); } catch (e) {}
    _ref = null; _wref = null;
  }

  /* =====================================================================
     쓰기 — 회차 한 칸
     ===================================================================== */
  const 회차길 = (id) => window.db.ref(`worklog/${me()}/ep` + (id ? "/" + id : ""));

  async function 고치기(id, patch, 조용히) {
    const nick = me();
    if (!nick || !window.db) return;
    const 전 = _eps[id];
    if (!전) return;
    const 뒤 = { ...전, ...patch, at: Date.now() };
    _eps = { ..._eps, [id]: 뒤 };
    /* ★ 조용히 = 지금 그 칸에 숫자를 치는 중이라는 뜻입니다. 다시 그리면
       입력칸이 갈려서 커서가 날아가요 (2026-08-21 콩 신고). */
    if (!조용히) window.renderWorklogIfOpen?.();
    try {
      await 회차길(id).update({ ...patch, at: 뒤.at });
    } catch (e) {
      _eps = { ..._eps, [id]: 전 };
      window.renderWorklogIfOpen?.();
      console.warn("[worklog] 고치기 실패", e);
    }
  }

  /** 회차 하나 만들기. 만들어진 id 를 돌려줍니다. */
  async function 회차더하기(w, ep) {
    const nick = me();
    const 번호 = String(ep || "").trim().slice(0, MAX_EP);
    if (!nick || !번호 || !window.db) return null;
    const id = `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    const 칸 = { ep: 번호, stage: "초고", done: false, c: Date.now(), at: Date.now() };
    if (w) 칸.w = String(w).slice(0, 24);
    /* ★ 같은 회차를 전에 쓴 적이 있으면 거기서 이어 갑니다 —
       기준을 0 으로 두면 이미 쓴 분량이 오늘 것으로 잡혀요. */
    const 물려받을것 = 지난분량(칸.w, 번호, null);
    if (물려받을것) { 칸.base = 물려받을것; 칸.cnt = 물려받을것; }

    _eps = { ..._eps, [id]: 칸 };
    _보낸[id] = Number(칸.cnt) || 0;
    window.renderWorklogIfOpen?.();
    try { await 회차길(id).set(칸); }
    catch (e) {
      delete _eps[id];
      window.renderWorklogIfOpen?.();
      console.warn("[worklog] 더하기 실패", e);
      return null;
    }
    return id;
  }

  /** 여러 회차를 한꺼번에 — "1-5" 처럼 적었을 때 */
  async function 회차여럿(w, 처음, 끝) {
    const a = Number(처음), b = Number(끝);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    const 낮 = Math.min(a, b), 높 = Math.max(a, b);
    if (높 - 낮 > 49) return 0;                 // 한 번에 쉰 개까지
    let 만든수 = 0;
    for (let n = 낮; n <= 높; n++) {
      if (await 회차더하기(w, String(n))) 만든수++;
    }
    return 만든수;
  }

  async function 지우기(id) {
    const 전 = _eps[id];
    if (!전) return;
    delete _eps[id];
    delete _보낸[id];
    window.renderWorklogIfOpen?.();
    try { await 회차길(id).remove(); }
    catch (e) {
      _eps = { ..._eps, [id]: 전 };
      window.renderWorklogIfOpen?.();
    }
  }

  /* =====================================================================
     ★★ 치우기 · 꺼내기 — 서랍 사이를 오갑니다 (2026-08-28, 콩)
     ---------------------------------------------------------------------
     ★ 이것은 **지우기가 아닙니다.** 줄을 id 째로 box 로 옮길 뿐이라,
       작품 탭의 편수·평균·진도는 하나도 안 변합니다 (작품회차 참고).
     ★ 여러 갈래를 한 번의 update 로 보냅니다 — 나눠 보내면 중간에
       끊겼을 때 ep 에서는 빠졌는데 box 에는 없는 줄이 생겨요.
       파이어베이스의 여러갈래 쓰기는 **전부 되거나 전부 안 됩니다.**
     ===================================================================== */
  const 서랍옮기기 = async (줄들, 이쪽, 저쪽) => {
    const nick = me();
    if (!nick || !window.db || !줄들.length) return 0;
    const 짐 = {};
    줄들.forEach(([id, r]) => { 짐[`${저쪽}/${id}`] = r; 짐[`${이쪽}/${id}`] = null; });
    try { await window.db.ref(`worklog/${nick}`).update(짐); return 줄들.length; }
    catch (e) { console.warn("[worklog] 서랍 옮기기 실패", e); return 0; }
  };

  /** 마친 회차를 몽땅 box 로. 옮긴 id 들을 돌려줍니다 (되돌리기에 씁니다) */
  async function 마친것치우기() {
    const 줄들 = Object.entries(_eps).filter(([, r]) => r.done);
    if (!줄들.length) return [];
    const 전eps = _eps, 전box = _box;
    const 남길 = { ..._eps };
    줄들.forEach(([id]) => delete 남길[id]);
    _eps = 남길;
    _box = { ..._box, ...Object.fromEntries(줄들) };
    window.renderWorklogIfOpen?.();
    if (await 서랍옮기기(줄들, "ep", "box")) return 줄들.map(([id]) => id);
    _eps = 전eps; _box = 전box;
    window.renderWorklogIfOpen?.();
    return [];
  }

  /** 치워 둔 회차를 오늘 목록으로 되돌립니다 (id 하나여도 배열로) */
  async function 꺼내기(ids) {
    const 목 = (Array.isArray(ids) ? ids : [ids]).filter(id => _box[id]);
    if (!목.length) return 0;
    const 줄들 = 목.map(id => [id, _box[id]]);
    const 전eps = _eps, 전box = _box;
    const 남길 = { ..._box };
    목.forEach(id => delete 남길[id]);
    _box = 남길;
    _eps = { ..._eps, ...Object.fromEntries(줄들) };
    /* ★ 기준을 지금 값으로 다시 세웁니다. 안 그러면 꺼낸 줄의 누적이
       통째로 "오늘 새로 쓴 글자"로 잡혀 흐름과 업적이 부풀어요. */
    줄들.forEach(([id, r]) => { _보낸[id] = Number(r.cnt) || 0; });
    window.renderWorklogIfOpen?.();
    if (await 서랍옮기기(줄들, "box", "ep")) return 목.length;
    _eps = 전eps; _box = 전box;
    window.renderWorklogIfOpen?.();
    return 0;
  }

  /* =====================================================================
     ★ 글자수 — 여기가 이 파일의 심장입니다
     ---------------------------------------------------------------------
     칸에 든 값은 그 회차의 **누적**입니다. 5,200 을 6,000 으로 고치면
     늘어난 800 만 방으로 흘러가고, **그 날** 합계에도 800 만 더해집니다.
     콩의 표현으로는 "기준 0 으로 된 계산기" 예요.

     ★★ 회차 칸은 **날짜에 안 묶입니다** (2026-08-22 개편).
        1~5화를 미리 만들어 두고 며칠에 걸쳐 씁니다. 글자수를 올릴 때마다
        늘어난 만큼이 **그 날** wordlog 로 들어가요. 날짜는 여기서 셈하지
        않고 "지금이 며칠인가" 만 봅니다.
     ===================================================================== */
  const _보낸 = {};      // id → 마지막으로 셈에 넣은 값
  const _타이머 = {};
  const _저장타이머 = {};

  function 기준맞추기() {
    Object.entries(_eps).forEach(([id, r]) => {
      if (_보낸[id] === undefined) _보낸[id] = Number(r.cnt) || Number(r.base) || 0;
    });
  }

  /* =====================================================================
     ✋ 지우고 다시 칠 때 기록이 엉키던 문제 (2026-12-19 콩 "잠깐만 멈칫해도 이전 기록이 날아가요")
     ---------------------------------------------------------------------
     [원인] 칸을 지우고 새로 치는 도중 잠깐 멈추면, 그 **중간 값**("6"·"61"…)이 그대로 저장되고
       방에 알려졌습니다. 5,949 가 0 이나 61 로 내려앉으면서 "기준"도 같이 내려가 버려서,
       이어서 6,100 을 치면 **늘어난 151자가 아니라 6,100자가 통째로** 새로 쓴 글로 셈해졌어요.
     [고침] ① 지금 기준보다 **줄어드는 값은 손을 뗄 때(칸을 벗어나거나 엔터)까지 확정하지 않습니다.**
       (오타를 고치려고 줄이는 것도 같은 길 — 손 뗀 값이 그대로 확정돼요)
       ② 기준보다 **늘어나는 값**은 전처럼 멈추면 저장됩니다 (늘어난 만큼만 더해지는 셈이라 엉키지 않아요).
       ③ 칸을 누르면 **숫자 전체가 선택**돼서 바로 덮어쓸 수 있습니다.
     ===================================================================== */
  function 글자수바뀜(id, 값, 조용히, 확정) {
    const v = Math.max(0, Math.min(MAX_CNT, Number(값) || 0));
    const 전 = _eps[id];
    if (!전) return;
    _eps = { ..._eps, [id]: { ...전, cnt: v } };
    if (!조용히) window.renderWorklogIfOpen?.();

    clearTimeout(_저장타이머[id]);
    clearTimeout(_타이머[id]);
    const 기준 = Number(_보낸[id]) || 0;
    /* 줄어든 값은 치는 도중일 수 있어 손 뗄 때까지 보류합니다 */
    if (!확정 && v < 기준) return;

    _저장타이머[id] = setTimeout(() => 고치기(id, { cnt: v }, true), 확정 ? 0 : 800);
    _타이머[id] = setTimeout(() => 흘려보내기(id), 확정 ? 400 : 묶음ms);
  }

  async function 흘려보내기(id) {
    const r = _eps[id];
    if (!r) return;
    const 지금 = Number(r.cnt) || 0;
    const 전   = Number(_보낸[id]) || 0;
    const 늘어난 = 지금 - 전;
    /* 줄었으면 **아무 일도 없습니다.** 오타를 고친 걸 -3,000자 로
       알릴 수는 없으니까요. 기준만 조용히 내려갑니다. */
    if (늘어난 <= 0) { _보낸[id] = 지금; return; }
    _보낸[id] = 지금;
    await 하루합계더하기(dayKey(), 늘어난);
    await 흐름에({ kind: "add", add: 늘어난, snap: 지금, ep: r.ep, u: 단위(r.w) });
    /* 🧵 타임라인(활동 탭)에도 "작품 · 회차 +N자" 한 줄 (2026-12-09 콩) — 코인 알림도 이 줄로 셈합니다 */
    try {
      const u = 단위(r.w), ep = String(r.ep || "");
      const 회 = ep + (/^\d+$/.test(ep) ? u : "");
      const 이름 = r.w ? (_works[r.w]?.name || "") : "";
      window.Activity?.add("wl", `${이름 ? 이름 + " · " : ""}${회} +${Number(늘어난).toLocaleString("ko-KR")}자`);
    } catch (e) {}
    /* ⏰ 데드라인이 '📑 챕터 칸' 방식으로 이 작품과 이어져 있으면, 늘어난 만큼을 그 데드라인 작품에도 더합니다 (2026-12-09 콩) */
    try {
      const L = r.w ? window.Deadline?.linkOf?.(r.w) : "";
      if (L) await window.Deadline.addWritten(L, 늘어난, null, { fromChapter: true });
    } catch (e) {}
  }

  /* =====================================================================
     ★★ 업적이 보는 자리 — wordlog/{날}/{닉}.total
     여기를 안 채우면 wc1k · wc1m · wc7d · burst7 … 이 전부 멈춥니다.
     화면에는 아무 오류도 안 떠요. 그래서 검사로 못 박았습니다.
     ★ transaction 을 씁니다 — 두 기기에서 동시에 적으면 update 로는
       한쪽이 덮여 사라져요.
     ===================================================================== */
  async function 하루합계더하기(day, 늘어난) {
    const nick = me();
    if (!nick || !window.db || !(늘어난 > 0)) return;
    try {
      await window.db.ref(`wordlog/${day}/${nick}/total`)
        .transaction(now => (Number(now) || 0) + 늘어난);
      await window.db.ref(`wordlog/${day}/${nick}/at`).set(Date.now());
    } catch (e) {
      console.warn("[worklog] 하루 합계 실패", e);
    }
  }

  /* 흐름 — 방이 함께 보는 자리.
     ★ 회차 번호와 늘어난 글자수만 싣습니다. */
  async function 흐름에(o) {
    const nick = me();
    if (!nick || !window.db) return;
    const 짐 = { nick, at: Date.now() };
    if (o.kind && o.kind !== "add") 짐.kind = o.kind;
    if (o.add > 0) 짐.add = o.add;
    if (o.snap)    짐.snap = o.snap;
    if (o.ep)      짐.ep = String(o.ep).slice(0, MAX_EP);
    /* 흐름 줄에는 작품 id 가 없습니다 (남이 읽는 자리라 안 싣습니다).
       그래서 단위 글자를 함께 실어 보냅니다 — 없으면 "화" 로 읽어요. */
    if (o.u && o.u !== "화") 짐.u = o.u;
    try { await window.db.ref(`wordfeed/${dayKey()}`).push(짐); }
    catch (e) { console.warn("[worklog] 흐름 실패", e); }
  }

  /* =====================================================================
     ★★ 마침 — 날짜가 여기서 정해집니다 (2026-08-22 개편의 핵심)
     ---------------------------------------------------------------------
     회차는 만들 때 아무 날에도 안 속합니다. **체크하는 순간** 그 날
     것으로 확정돼서 주간 달력에 나타나요.
     콩: "오늘은 1,2화를 비축 쌓아서 체크하면, 주간 오늘 날짜에 1,2화를
          썼다고 마무리 짓는 거지."
     ===================================================================== */
  async function 체크(id) {
    const r = _eps[id];
    if (!r) return;
    const 켜짐 = !r.done;
    await 고치기(id, 켜짐 ? { done: true, doneDay: dayKey() }
                          : { done: false, doneDay: null });
    if (켜짐 && Number(r.cnt) > 0) {
      await 흐름에({ kind: "done", ep: r.ep, snap: Number(r.cnt), u: 단위(r.w) });
    }
  }

  async function 상태돌리기(id) {
    const r = _eps[id];
    if (!r) return;
    const at = STAGES.indexOf(r.stage);
    await 고치기(id, { stage: STAGES[(at + 1) % STAGES.length] });
  }

  /* =====================================================================
     작품 이름표 — 콩: "제목은 함부로 노출 안 해요. A, B 로 적을 거예요."
     ===================================================================== */
  function 단위(wid) {
    const u = _works[wid]?.unit;
    return UNITS.indexOf(u) >= 0 ? u : "화";
  }
  async function 작품만들기(name, unit) {
    const nick = me();
    const n = String(name || "").trim().slice(0, 24);
    if (!nick || !n || !window.db) return null;
    const id = "w" + Date.now().toString(36);
    const u = UNITS.indexOf(unit) >= 0 ? unit : "화";
    _works = { ..._works, [id]: { name: n, unit: u } };
    window.renderWorklogIfOpen?.();
    try { await window.db.ref(`workname/${nick}/${id}`).set({ name: n, unit: u }); }
    catch (e) { delete _works[id]; window.renderWorklogIfOpen?.(); return null; }
    return id;
  }
  async function 단위바꾸기(wid) {
    const nick = me();
    const w = _works[wid];
    if (!nick || !w || !window.db) return;
    const 다음 = 단위(wid) === "화" ? "챕터" : "화";
    _works = { ..._works, [wid]: { ...w, unit: 다음 } };
    window.renderWorklogIfOpen?.();
    try { await window.db.ref(`workname/${nick}/${wid}/unit`).set(다음); }
    catch (e) { _works = { ..._works, [wid]: w }; window.renderWorklogIfOpen?.(); }
  }
  async function 작품지우기(id) {
    const nick = me();
    if (!nick || !window.db) return;
    /* 회차에 붙은 딱지는 그대로 둡니다 — 이름표만 사라져요. */
    delete _works[id];
    window.renderWorklogIfOpen?.();
    try { await window.db.ref(`workname/${nick}/${id}`).remove(); } catch (e) {}
  }

  /* =====================================================================
     집계
     ===================================================================== */
  /** 그 회차를 전에 쓴 적이 있으면 마지막 분량 (없으면 0) */
  function 지난분량(wid, ep, 뺄id) {
    if (!ep) return 0;
    let 최신 = null;
    Object.entries(_eps).forEach(([id, r]) => {
      if (id === 뺄id) return;
      if ((r.w || null) !== (wid || null) || String(r.ep) !== String(ep)) return;
      const t = Number(r.at) || 0;
      if (!최신 || t >= 최신.at) 최신 = { cnt: Number(r.cnt) || 0, at: t };
    });
    /* ★ 치워 둔 줄과 예전 날짜별 줄에도 같은 회차가 있을 수 있습니다.
       여기를 빠뜨리면 치운 회차를 다시 만들 때 기준이 0 으로 잡혀,
       이미 쓴 분량이 통째로 오늘 쓴 것으로 셈해집니다. */
    const 훑기 = (r) => {
      if ((r.w || null) !== (wid || null) || String(r.ep) !== String(ep)) return;
      const t = Number(r.at) || 0;
      if (!최신 || t >= 최신.at) 최신 = { cnt: Number(r.cnt) || 0, at: t };
    };
    Object.values(_box).forEach(훑기);
    Object.values(_old).forEach(rows => Object.values(rows || {}).forEach(훑기));
    return 최신 ? 최신.cnt : 0;
  }

  /** 그 날 마친 회차들 — 주간 달력이 씁니다.
      ★ 치워 둔 줄도 함께 봅니다. 안 그러면 치우는 순간 지난 주 달력이
        텅 비어요 — 치우기는 기록을 없애는 게 아니니까요. */
  function 날마침(day) {
    return [...Object.entries(_eps), ...Object.entries(_box)]
      .filter(([, r]) => r.done && r.doneDay === day)
      .map(([id, r]) => ({ id, ...r }));
  }

  /** 작품 하나의 회차별 글자수 — { "45": {cnt, stage, boxId}, … }
      ★★ 여기가 "치우기는 기록을 안 없앤다" 를 지탱하는 자리입니다.
         _box 를 빠뜨리면 치우는 순간 편수·평균·진도가 뚝 떨어져요.
      ★ boxId 가 있으면 치워 둔 회차라는 뜻입니다 — 작품 탭에서 눌러
        오늘 목록으로 다시 꺼낼 수 있게 id 를 실어 보냅니다. */
  function 작품회차(wid) {
    const m = {};
    const 담기 = (boxId) => (r, id) => {
      if ((r.w || null) !== (wid || null) || !r.ep) return;
      const 전 = m[r.ep];
      if (!전 || (Number(r.at) || 0) >= (전.at || 0)) {
        m[r.ep] = { cnt: Number(r.cnt) || 0, stage: r.stage || null,
                    at: Number(r.at) || 0, boxId: boxId ? id : null };
      }
    };
    Object.entries(_eps).forEach(([id, r]) => 담기(false)(r, id));
    Object.entries(_box).forEach(([id, r]) => 담기(true)(r, id));
    Object.values(_old).forEach(rows =>
      Object.entries(rows || {}).forEach(([id, r]) => 담기(false)(r, id)));
    return m;
  }

  /* =====================================================================
     [철거 2026-08-22 — 콩] 할 일 이어받기·todostat 올리기
     ---------------------------------------------------------------------
     Work Log 는 이제 **회차와 글자수만** 다룹니다. 할 일 관리는
     ✍️ 메모 탭의 슬래시 명령(/오늘 · /완료)과 나의 작업 창이 맡아요.
     콩: "할일과 글자수가 섞이니까 공간만 차지하고 정신이 없어."
     ★ todostat 은 script_data.js 가 예전부터 하던 대로 올립니다 —
       여기서 겹쳐 올리면 숫자가 두 배가 됩니다.
     ===================================================================== */

  window.Worklog = {
    STAGES, UNITS, dayKey,
    listen, stop, 기준맞추기,
    회차들, 치운것들, 옛줄, 작품, 작품들: () => _works, 단위,
    회차더하기, 회차여럿, 고치기, 지우기, 체크, 상태돌리기, 글자수바뀜,
    마친것치우기, 꺼내기,
    작품만들기, 작품지우기, 단위바꾸기,
    지난분량, 날마침, 작품회차,
    _state: () => ({ eps: _eps, box: _box, works: _works, old: _old, sent: _보낸 })
  };
})();

/* =====================================================================
   script_worklog.js — 화면 (2026-08-21)
   ---------------------------------------------------------------------
   ★ 판을 새로 만들지 않습니다. 기존 ✍️ Work Log 판(#wordcount-block)의
     탭을 늘리고, 내용은 #wc-rows 에 그립니다. 판을 따로 만들면
     끌기·키조절·자리기억을 전부 다시 짜야 하고, 무엇보다 사람들이
     이미 그 자리를 손에 익혔어요.

   탭 다섯: 오늘 · 주간 · 작품 (여기) / 메모 · 기록 (script_wordcount.js)
   ===================================================================== */
(function () {
  "use strict";

  const el = (id) => document.getElementById(id);
  const W  = () => window.Worklog;

  /* ★★ [고침 2026-08-21] 여기서 또 밟았습니다.
     script_core.js 의 myNick 은 **최상위 let** 이라 window 에 안 붙습니다.
     그래서 window.myNick 은 늘 빈 글자예요.

     이걸 두 군데서 쓰고 있었고, 둘 다 조용히 틀렸습니다 —
       · 아래 "오늘 +N자" 가 늘 **+0자** 로 떴습니다 (콩 캡쳐에서 발견)
       · 🔥 흐름에서 **내 줄이 한 번도 내 줄로 안 잡혔습니다**

     자료실에서 한 번, 여기서 두 번. 늘 이 me() 를 거칩니다. */
  function me() {
    try { if (typeof myNick === "string" && myNick) return myNick; } catch (e) {}
    return window.myNick || "";
  }
  const 콤마 = (n) => Number(n || 0).toLocaleString("ko-KR");
  const 요일 = ["일", "월", "화", "수", "목", "금", "토"];
  /* 숫자면 단위를 붙이고, "프롤로그" 처럼 글자면 그대로 둡니다.
     ★ 단위는 **작품마다** 다릅니다 — 연재는 화, 단행은 챕터 (콩 0821).
       wid 를 모르는 자리(흐름 줄)에서는 실려 온 글자를 씁니다. */
  const 화 = (ep, 단위글) => ep + (/^\d+$/.test(ep) ? (단위글 || "화") : "");
  const 회차글 = (wid, ep) => 화(ep, W().단위(wid));

  /* =====================================================================
     ★★ 줄 차례는 **만든 때**로 매깁니다 (2026-08-21 고침 — 콩 신고)
     ---------------------------------------------------------------------
     [무슨 일이 있었나]
     at(마지막 손댄 시각)으로 줄을 세웠더니, 딱지 하나만 눌러도 그 줄의
     at 이 "지금" 이 되면서 **맨 아래로 쑥 내려갔습니다.** 같은 자리를
     이어서 누르면 그새 다른 줄이 올라와 있으니, 딱지가 저 혼자
     순차적으로 바뀌는 것처럼 보였어요.

     [그래서]
     id 앞머리에 만든 시각이 박혀 있습니다 (`${Date.now()}_${랜덤}`).
     그걸 씁니다 — 무엇을 고치든 줄은 **제자리에 있습니다.**
     ※ at 은 그대로 둡니다. 작품회차() 가 "같은 회차를 여러 날 썼으면
       마지막 값" 을 고를 때 여전히 필요해요.
     ===================================================================== */
  const 만든때 = (id, r) =>
    Number(r?.c)                                   // ① 적어 둔 만든 때
    || Number(String(id).split("_")[0])            // ② id 앞머리에 박힌 시각
    || Number(r?.at) || 0;                         // ③ 옛 줄을 위한 마지막 수단
  const 차례대로 = (obj) => Object.entries(obj || {})
    .sort((a, b) => {
      const d = 만든때(a[0], a[1]) - 만든때(b[0], b[1]);
      /* 같은 밀리초에 만들어진 줄이 있을 수 있습니다 (이어받기가 여러
         개를 잇달아 만들 때). 그때는 id 로 갈라 늘 같은 차례가 되게. */
      return d !== 0 ? d : (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    });
  const esc = (s) => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* 작품 딱지 색 — 이름이 A·B 처럼 짧아서 색으로 갈라 봅니다 */
  const 색판 = [
    ["#C0654A", "#F6E5DE"], ["#5A7FA6", "#E2ECF5"], ["#5E8C61", "#E4EFE4"],
    ["#B08640", "#F7EDD9"], ["#8C5A93", "#F0E6F2"], ["#7A6E5D", "#EFEAE1"]
  ];
  function 작품색(id) {
    const ids = Object.keys(W().작품들());
    const i = Math.max(0, ids.indexOf(id)) % 색판.length;
    return { c: 색판[i][0], s: 색판[i][1] };
  }

  let _고른작품 = null;    // 회차 만들 때 고른 작품
  let _주시작 = null;
  let _펼친날 = null;
  let _열린작품 = null;
  let _회페이지 = {};

  /* ★ 방금 치운 회차 id 들 — 되돌리기 한 줄이 이걸 보고 뜹니다.
     20초 뒤 저절로 사라져요. 오래 남겨 두면 "언제 적 되돌리기인지"
     헷갈리고, 그때쯤이면 작품 탭에서 꺼내는 편이 낫습니다. */
  let _방금치움 = [];
  let _되돌리기시계 = null;
  function 되돌리기띄우기(ids) {
    _방금치움 = ids || [];
    clearTimeout(_되돌리기시계);
    if (_방금치움.length) {
      _되돌리기시계 = setTimeout(() => {
        _방금치움 = [];
        window.renderWorklogIfOpen?.();
      }, 20000);
    }
  }


  const 오늘키 = () => W().dayKey();
  /* [철거 2026-08-22] _보는날 — 오늘 탭이 날짜를 안 봅니다.
     회차는 날짜에 안 묶이거든요. 주간 탭만 주를 옮겨 다닙니다. */
  function 주시작() {
    if (!_주시작) { const d = new Date(); d.setHours(0,0,0,0);
                    d.setDate(d.getDate() - d.getDay()); _주시작 = d; }
    return _주시작;
  }

  /* ═══════════════════ 탭 ①  오늘 ═══════════════════ */
  /* =====================================================================
     ✍️ 오늘 탭 — **회차만** 놓습니다 (2026-08-22 개편)
     ---------------------------------------------------------------------
     [무엇이 달라졌나]
     예전에는 한 줄이 "할 일이자 글자수" 였습니다. 그런데 둘이 섞이니까
     자리만 차지하고 헷갈렸어요 — 콩: "동시에 돌아간다는 걸 멤버들이
     이해를 못해."

     이제 갈라 둡니다.
         할 일   →  ✍️ 메모 탭의 슬래시 명령 · 나의 작업 창
         글자수  →  ① 기존 방식(아래 입력줄)  ② 작품·회차 (여기)

     [회차는 날짜에 안 묶입니다]
     1~5화를 미리 만들어 두고 며칠에 걸쳐 씁니다. **체크하는 날**이
     그 회차를 마친 날이 되고, 그때 주간 달력에 나타나요.
     ===================================================================== */
  function 오늘탭() {
    const W = window.Worklog;
    const eps = W.회차들();
    const 목록 = Object.entries(eps).sort((a, b) => {
      /* 작품 → 회차 번호 차례. 번호가 아니면 뒤로 */
      const [ai, A] = a, [bi, B] = b;
      const w = String(A.w || "").localeCompare(String(B.w || ""));
      if (w) return w;
      const na = Number(A.ep), nb = Number(B.ep);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      if (Number.isFinite(na)) return -1;
      if (Number.isFinite(nb)) return 1;
      return String(A.ep).localeCompare(String(B.ep));
    });

    const 줄HTML = 목록.length ? 목록.map(([id, r]) => {
      const w = r.w ? W.작품(r.w) : null;
      const col = r.w ? 작품색(r.w) : null;
      const 이름 = (w ? esc(w.name) + " · " : "") + esc(회차글(r.w, r.ep));
      return `<div class="wl-ep${r.done ? " done" : ""}">
        <button class="wl-chk${r.done ? " on" : ""}" data-wl="chk" data-id="${id}"
                aria-label="마침" aria-pressed="${r.done}">${r.done ? "✓" : ""}</button>
        <span class="wl-epname"${col ? ` style="color:${col.c}"` : ""}>${이름}</span>
        <span class="wl-stage wl-s-${r.stage || "초고"}" data-wl="stage" data-id="${id}"
              title="눌러서 바꾸기">${esc(r.stage || "초고")}</span>
        <span class="wl-cw"><input class="wl-cnt" data-wl="cnt" data-id="${id}"
              value="${r.cnt ? 콤마(r.cnt) : ""}" placeholder="0" inputmode="numeric"><i>자</i></span>
        <button class="wl-del" data-wl="del" data-id="${id}" title="이 회차 지우기">✕</button>
      </div>`;
    }).join("") : `<p class="wl-empty">아직 만든 회차가 없어요.<br>
        아래에서 <b>1-5</b> 처럼 적으면 다섯 개가 한 번에 생깁니다.</p>`;

    /* 아래 요약 — 왼쪽은 오늘 늘어난 양(업적·흐름과 같은 숫자) */
    let 오늘늘 = 0;
    try {
      const t = window.Wordcount?._state?.().today;
      오늘늘 = Number(t?.[me()]?.total || 0);
    } catch (e) {}
    const 마친것 = W.날마침(W.dayKey()).map(r => 회차글(r.w, r.ep));

    /* ★ [2026-08-28 — 콩] 마친 것 치우기
       ---------------------------------------------------------------
       콩: "아무래도 직접 치우는 게 좋을 거 같아. 리스트 아래쪽에
            마친 회차 치우기. 이런 버튼이 있으면 좋을 거 같아."
       자동으로 치우지 않습니다 — 언제 사라질지 모르는 목록은 불안해요.
       ★ 마친 게 없으면 버튼도 안 뜹니다 (누를 일 없는 단추는 짐이라서).
       ★ 지우기가 아니라 이사라서 확인창을 안 띄웁니다. 대신 치운 직후
         되돌리기 한 줄을 띄워요 — 잘못 눌러도 한 번에 돌아옵니다. */
    const 마친수 = Object.values(eps).filter(r => r.done).length;
    const 치우기줄 = 마친수
      ? `<button type="button" class="wl-sweep" data-wl="sweep"
                 title="작품 탭 기록은 그대로 남습니다">✓ 마친 ${마친수}편 치우기</button>`
      : "";
    const 되돌리기줄 = _방금치움.length
      ? `<div class="wl-undo">방금 <b>${_방금치움.length}편</b>을 치웠어요
           <button type="button" data-wl="unsweep">↩ 되돌리기</button></div>`
      : "";

    return `<div class="wl-epadd">
        ${작품고르개()}
        <input class="wl-epnum" id="wl-ep-new" maxlength="16"
               placeholder="회차 — 1 · 1-5 · 프롤로그">
        <button type="button" class="wl-add compact" data-wl="addep">＋ 만들기</button>
      </div>
      <div class="wl-eps">${줄HTML}</div>
      ${되돌리기줄}${치우기줄}
      <div class="wl-sum">
        <span class="wl-t">오늘 <b>+${콤마(오늘늘)}</b>자</span>
        <span class="wl-g">${마친것.length ? esc(마친것.join(" · ")) + " 마침" : ""}</span>
      </div>
      ${흐름HTML()}`;
  }

  /** 작품 고르는 작은 드롭다운 (없으면 만들기 단추) */
  function 작품고르개() {
    const works = window.Worklog.작품들();
    const ids = Object.keys(works);
    if (!ids.length) {
      return `<button type="button" class="wl-tag" data-wl="newwork">＋ 작품 먼저</button>`;
    }
    return `<select class="wl-epwork" id="wl-ep-work" aria-label="작품 고르기">
      ${ids.map(id => `<option value="${id}"${id === _고른작품 ? " selected" : ""}>${esc(works[id].name)}</option>`).join("")}
    </select>`;
  }

  /* 🔥 오늘 몇 명이 썼나 — 이미 받아 둔 wordlog 를 세기만 합니다.
     ★ 흐름(wordfeed)으로 세면 안 됩니다 — limitToLast 라 바쁜 날엔
       아침에 올린 사람이 밀려나서 참여자가 **줄어듭니다.** */
  function 오늘참여자() {
    try {
      const t = window.Wordcount?._state?.().today || {};
      return Object.values(t).filter(v => Number(v?.total) > 0).length;
    } catch (e) { return 0; }
  }
  function 흐름이름표() {
    const n = 오늘참여자();
    return n > 0 ? `🔥 지금 ${n}명 참여 중` : "🔥 지금 방에서";
  }

  function 흐름HTML() {
    const st = window.Wordcount?._state?.();
    const feed = (st?.feed || []).filter(f => f && f.type !== "pomo" && f.kind !== "base");   // 기준 줄은 기록 탭 전용 (2026-10-10)
    if (!feed.length) return `<div class="wl-feed"><div class="wl-fh">${흐름이름표()}</div>
      <div class="wl-fempty">아직 조용해요. 첫 줄을 올려 보세요.</div></div>`;
    const 줄 = feed.slice(-14).reverse().map(f => {
      const 내것 = !!me() && f.nick === me();
      let 말;
      if (f.kind === "done")       말 = `<b>${esc(화(f.ep || "", f.u))} 마침</b>${f.snap ? " · " + 콤마(f.snap) + "자" : ""} 🎉`;
      /* "시작" 은 더 이상 만들지 않습니다 (2026-08-21 콩). 오늘 이미
         쌓인 옛 줄이 있을 수 있어 읽기만 남겨 둡니다. */
      else if (f.kind === "start") 말 = `<b>${esc(화(f.ep || "", f.u))}</b> 시작`;
      else if (Number(f.add) > 0)  말 = `+${콤마(f.add)}자`;
      else                         말 = "";          // 🏷️ 작업 글만 올린 줄 (2026-10-06)
      /* 🏷️ 무슨 작업? (2026-10-06 — 콩) — 글자수 옆에 붙고, 자리가 모자라면 아랫줄로 */
      const 작업 = String(f.note == null ? "" : f.note).replace(/\s+/g, " ").trim().slice(0, 20);
      if (!말 && !작업) return "";
      /* [2026-08-21 콩 — B안] 내 줄에는 왼쪽에 가는 색 띠 하나.
         일부러 얌전하게 둡니다 — 이 자리는 "남이 쓰는 게 보여서 나도
         쓰게 되는" 곳이라, 내 줄이 너무 튀면 남의 줄이 배경처럼
         보여서 그 효과가 되레 줄어요. */
      return `<div class="wl-fl${f.kind === "done" ? " big" : ""}${내것 ? " me" : ""}${작업 ? " has-note" : ""}">
        <span class="wl-who${내것 ? " me" : ""}">${esc(f.nick)}</span>
        ${말 ? `<span class="wl-what">${말}</span>` : ""}
        ${작업 ? `<span class="wl-note" title="${esc(작업)}">${esc(작업)}</span>` : ""}
        <span class="wl-ago">${언제(f.at)}</span></div>`;
    }).join("");
    return `<div class="wl-feed"><div class="wl-fh">${흐름이름표()}</div>
      <div class="wl-fb">${줄}</div></div>`;
  }
  function 언제(at) {
    const m = Math.floor((Date.now() - (Number(at) || 0)) / 60000);
    if (m < 1) return "방금";
    if (m < 60) return m + "분";
    return Math.floor(m / 60) + "시간";
  }

  /* ═══════════════════ 탭 ②  주간 ═══════════════════ */
  /* =====================================================================
     📅 주간 탭 — 그 날 **마친 회차**와 그 날 쓴 글자수
     ---------------------------------------------------------------------
     회차는 날짜에 안 묶이지만, 체크한 날(doneDay)은 남습니다. 그 날을
     여기서 보여 줘요 — "오늘 1화, 2화 마침" 하고 마무리 짓는 자리.
     ★ 예전에 날짜별로 적어 둔 줄도 함께 보여 줍니다 (안 지웠습니다).
     ===================================================================== */
  function 주간탭() {
    const s = 주시작(), e = new Date(s); e.setDate(e.getDate() + 6);
    let html = `<div class="wl-nav">
        <button data-wl="week" data-v="-1" title="지난 주">‹</button>
        <span class="wl-lbl">${s.getMonth()+1}/${s.getDate()} – ${e.getMonth()+1}/${e.getDate()}</span>
        <button data-wl="week" data-v="1" title="다음 주">›</button>
      </div><div class="wl-wk">`;
    for (let i = 0; i < 7; i++) {
      const d = new Date(s); d.setDate(d.getDate() + i);
      const day = W().dayKey(d);
      const 마친 = W().날마침(day);
      const 옛 = Object.values(W().옛줄(day));
      const 총 = 그날글자수(day);
      const 이름들 = 마친.map(r => 회차글(r.w, r.ep));
      let 요약 = 이름들.length ? `<b>${esc(이름들.join(", "))}</b> 마침` : "";
      if (옛.length) 요약 += (요약 ? " · " : "") + `옛 기록 ${옛.length}줄`;
      if (!요약) 요약 = "—";
      const 펼칠것 = 마친.length + 옛.length;
      html += `<div class="wl-d${day === 오늘키() ? " today" : ""}${_펼친날 === day ? " open" : ""}">
        <div class="wl-dh" data-wl="fold" data-k="${day}">
          <span class="wl-dw${d.getDay() === 0 ? " sun" : ""}">${요일[d.getDay()]}</span>
          <span class="wl-dn">${d.getDate()}</span>
          <span class="wl-dl">${요약}</span>
          <span class="wl-dc${총 ? "" : " zero"}">${총 ? 콤마(총) + "자" : "·"}</span>
          <span class="wl-dx">${펼칠것 ? "▸" : ""}</span>
        </div>
        ${펼칠것 ? `<div class="wl-db">${
          마친.map(r => {
            const col = r.w ? 작품색(r.w) : null;
            return `<div class="wl-di">
              <span class="wl-p"${col ? ` style="background:${col.s};color:${col.c}"` : ' class="wl-p plain"'}>${esc(회차글(r.w, r.ep))}</span>
              <span class="wl-n">${esc(r.stage || "")}</span>
              <span class="wl-c">${r.cnt ? 콤마(r.cnt) + "자" : "·"}</span></div>`;
          }).join("") +
          옛.map(r => `<div class="wl-di">
              <span class="wl-p plain">옛 기록</span>
              <span class="wl-n">${esc(r.t) || "—"}</span>
              <span class="wl-c">${r.cnt ? 콤마(r.cnt) + "자" : "·"}</span></div>`).join("")
        }</div>` : ""}
      </div>`;
    }
    return html + `</div>
      <p class="wl-note">회차는 <b>체크한 날</b>에 들어갑니다. 며칠에 걸쳐 써도
      마무리 짓는 날 하루에 얹혀요.</p>`;
  }

  /** 그 날 쓴 글자수 — 이미 받아 둔 주간 자료에서 (새로 안 읽습니다) */
  function 그날글자수(day) {
    try {
      const st = window.Wordcount?._state?.();
      const 나 = me();
      if (st?.week?.[day]?.[나]) return Number(st.week[day][나].total || 0);
      if (day === 오늘키() && st?.today?.[나]) return Number(st.today[나].total || 0);
    } catch (e) {}
    return 0;
  }

  /* ═══════════════════ 탭 ③  작품 ═══════════════════ */
  function 작품탭() {
    const works = W().작품들();
    const ids = Object.keys(works);
    if (!ids.length) {
      return `<p class="wl-empty">아직 만든 작품이 없어요.<br>
        작품을 만들면 회차별 글자수와 진도가 쌓입니다.<br>
        <span class="wl-dim">제목 대신 A · B 처럼 적어도 됩니다.</span></p>
        <button class="wl-add" data-wl="newwork">＋ 작품 만들기</button>`;
    }
    let html = `<div class="wl-pj">`;
    ids.forEach(id => {
      const w = works[id], col = 작품색(id);
      const m = W().작품회차(id);
      const 키 = Object.keys(m);
      const 숫자 = 키.filter(k => /^\d+$/.test(k)).map(Number).sort((a,b)=>a-b);
      const 글자 = 키.filter(k => !/^\d+$/.test(k));
      const 최대 = 숫자.length ? Math.max(...숫자) : 0;
      const u = W().단위(id);
      const 총자 = 키.reduce((a,k) => a + m[k].cnt, 0);
      const 평균 = 키.length ? Math.round(총자 / 키.length) : 0;
      const 셈 = {}; W().STAGES.forEach(s => 셈[s] = 0);
      키.forEach(k => { if (셈[m[k].stage] !== undefined) 셈[m[k].stage]++; });
      const 편 = 키.length || 1;
      const 열림 = _열린작품 === id;

      let 표 = "";
      if (열림) {
        const 쪽 = _회페이지[id] || 0;
        const 총쪽 = Math.max(1, Math.ceil(Math.max(최대, 10) / 10));   // [2026-12-01 콩] 한 쪽 15개 → 10개
        const 시작 = 쪽 * 10 + 1;
        const 칸 = [];
        for (let n = 0; n < 10; n++) {
          const 번 = 시작 + n, rec = m[String(번)];
          칸.push(rec ? 회차칸(rec, `${번}${u}`) : `<div class="wl-epc none"><span class="e">${번}</span></div>`);
        }
        /* 세로로 읽히게 열 우선으로 다시 깝니다 (1~5 / 6~10 — 2열) */
        const 세로 = [];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) 세로.push(칸[c * 5 + r]);
        표 = `<div class="wl-pjb">
          ${글자.length && 쪽 === 0 ? `<div class="wl-eptbl">${
            글자.map(k => 회차칸(m[k], esc(k))).join("")
            + Array((2 - 글자.length % 2) % 2).fill(`<div class="wl-epc none"></div>`).join("")
          }</div>` : ""}
          <div class="wl-epnav">
            <button data-wl="ep" data-id="${id}" data-v="-1" ${쪽 === 0 ? "disabled" : ""}>‹</button>
            <span>${u} 이동 · ${시작}–${시작 + 9}</span>
            <button data-wl="ep" data-id="${id}" data-v="1" ${쪽 >= 총쪽 - 1 ? "disabled" : ""}>›</button>
          </div>
          <div class="wl-eptbl">${세로.join("")}</div>
          <div class="wl-legend">${W().STAGES.map(s =>
            `<span><i style="background:${상태색(s)}"></i>${s}</span>`).join("")}
            <span class="wl-unit">
              <button class="${u === "화" ? "on" : ""}" data-wl="unit" data-id="${id}" data-v="화">화</button>
              <button class="${u === "챕터" ? "on" : ""}" data-wl="unit" data-id="${id}" data-v="챕터">챕터</button>
            </span>
            <button class="wl-wdel" data-wl="delwork" data-id="${id}">작품 지우기</button></div>
        </div>`;
      }

      html += `<div class="wl-pjr${열림 ? " open" : ""}">
        <div class="wl-pjh" data-wl="openwork" data-id="${id}">
          <div class="wl-pjt">
            <span class="nm" style="color:${col.c}">${esc(w.name)}</span>
            <span class="ep">${최대 ? 최대 + u + "까지" : (키.length ? 키.length + "편" : "아직 없음")}</span>
            <span class="ax">▸</span>
          </div>
          <div class="wl-pbar">${W().STAGES.map(s =>
            `<i style="width:${셈[s] / 편 * 100}%;background:${상태색(s)}"></i>`).join("")}</div>
          <div class="wl-pjm">
            <span>쓴 편수 <b>${키.length}편</b></span>
            <span>비축 <b>${셈["비축"]}편</b></span>
            <span>편당 <b>${콤마(평균)}자</b></span>
            <span>모두 <b>${콤마(총자)}자</b></span>
          </div>
        </div>${표}</div>`;
    });
    return html + `<button class="wl-add" data-wl="newwork">＋ 작품 만들기</button></div>`;
  }
  /* 회차표 칸 하나. ★ 치워 둔 회차(boxId 가 있는 것)는 눌러서 오늘
     목록으로 다시 꺼낼 수 있습니다 — 2026-08-28 콩:
     "치우고 나서 다시 불러오기도 가능해?"
     ★ 꺼내도 여기 숫자는 안 변합니다. 서랍만 옮기는 것이라서요. */
  function 회차칸(rec, 이름) {
    const 치움 = !!rec.boxId;
    return `<div class="wl-epc${치움 ? " boxed" : ""}"${치움
        ? ` data-wl="unbox" data-id="${rec.boxId}" title="치워 둔 회차 — 눌러서 오늘 목록으로 꺼내기"` : ""}>
      <i style="background:${상태색(rec.stage)}"></i>
      <span class="e">${이름}</span>
      <span class="c">${콤마(rec.cnt)}자</span>
    </div>`;
  }
  function 상태색(s) {
    return ({ 초고: "#B08640", 수정: "#8C5A93", 퇴고: "#C0654A",
              비축: "#5A7FA6", 업로드: "#5E8C61" })[s] || "#A2957F";
  }

  /* ═══════════════════ 그리기 ═══════════════════ */
  let _탭 = "wl";
  function render(tab, host) {
    if (!host || !W()) return;
    _탭 = tab;
    host.innerHTML = tab === "wlweek" ? 주간탭()
                   : tab === "wlproj" ? 작품탭()
                   : 오늘탭();
    host.classList.add("wl-host");
  }
  window.Worklog_render = render;
  /* =====================================================================
     ★★ 다시 그리기 문지기 (2026-08-21 고침 — 콩: "커서가 옮겨가는 느낌")
     ---------------------------------------------------------------------
     [무슨 일이 있었나]
     글자수 칸에 4 를 치면
        input → 고치기() → 다시 그리기 → **입력칸이 새 것으로 갈림**
     이 됩니다. 브라우저는 새 칸을 원래 칸으로 못 알아봐서 커서가
     날아가고, 이어서 4 를 더 치면 엉뚱한 데로 들어갔어요.
     서버 응답(_ref.on)이 돌아올 때도 같은 일이 한 번 더 납니다.

     [그래서]
     **칸에 손이 올라가 있는 동안에는 절대 다시 그리지 않습니다.**
     그리고 싶었던 것은 밀어 두었다가, 손을 뗄 때 한 번에 그립니다.

     ※ 한글 조합(자소 분리)도 같은 뿌리의 사고예요 — 조합 중에 요소를
       갈아치우면 "ㅎ ㅏ ㄴ" 으로 흩어집니다.
     ===================================================================== */
  let _밀린그리기 = false;

  function 손올라가있나() {
    const a = document.activeElement;
    if (!a || !a.closest) return false;
    const b = a.closest("[data-wl]");
    if (!b) return false;
    /* 글을 쓰는 칸일 때만 막습니다 — 단추는 눌러도 다시 그려야 하니까요 */
    return b.dataset.wl === "txt" || b.dataset.wl === "cnt";
  }

  window.renderWorklogIfOpen = function () {
    const host = el("wc-rows");
    if (!host || !/^wl/.test(String(window.Wordcount?._state?.().tab || ""))) return;
    if (손올라가있나()) { _밀린그리기 = true; return; }
    _밀린그리기 = false;
    render(window.Wordcount._state().tab, host);
  };

  /** 손을 뗐습니다 — 밀어 둔 그리기가 있으면 이제 그립니다 */
  function 밀린것그리기() {
    if (!_밀린그리기) return;
    _밀린그리기 = false;
    window.renderWorklogIfOpen();
  }

  /* ═══════════════════ 손가락 ═══════════════════ */
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-wl]");
    if (!b) return;
    const act = b.dataset.wl, id = b.dataset.id;
    const W = window.Worklog;

    /* ── 주 넘기기 · 펼치기 ── */
    if (act === "week") {
      const s2 = 주시작(); s2.setDate(s2.getDate() + Number(b.dataset.v) * 7);
      _주시작 = s2; window.renderWorklogIfOpen(); return;
    }
    if (act === "fold") {
      _펼친날 = _펼친날 === b.dataset.k ? null : b.dataset.k;
      window.renderWorklogIfOpen(); return;
    }

    /* ── 회차 만들기 ── */
    if (act === "addep") {
      const 칸 = el("wl-ep-new");
      const 값 = String(칸?.value || "").trim();
      if (!값) { 칸?.focus(); return; }
      const wsel = el("wl-ep-work");
      const w = wsel ? wsel.value : null;
      _고른작품 = w;
      /* "1-5" 처럼 적으면 한 번에 여럿 */
      const m = 값.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (m) await W.회차여럿(w, m[1], m[2]);
      else   await W.회차더하기(w, 값);
      if (칸) 칸.value = "";
      window.renderWorklogIfOpen(); return;
    }
    if (act === "chk")   { await W.체크(id); return; }
    /* ★ [2026-08-28 — 콩] 지우기 전에 한 번 묻습니다.
       ---------------------------------------------------------------
       [무슨 일이 있었나]
       콩이 프롤로그를 마침 처리했는데 줄이 목록에 그대로 남길래
       ✕ 로 치웠습니다. 그런데 작품 탭에서도 함께 사라졌어요.
       ★ 작품 탭은 따로 쌓아 둔 기록이 아니라 **이 줄들을 그 자리에서
         세는** 화면입니다 (작품회차() 참고). 줄이 사라지면 편수·
         편당 평균·모두 N자·진도 막대가 같이 빠집니다.
       ★ 되살릴 수 없으니, 무엇을 잃는지 회차와 글자수까지 보여 줍니다.
       ★ 작품 지우기(delwork)·할 일 지우기(script_data.js)에는 진작
         확인창이 있었는데 여기만 없었습니다. 이제 셋 다 묻습니다. */
    if (act === "del") {
      const r = W.회차들()[id];
      if (r) {
        const 이름 = W.작품(r.w)?.name;
        const 앞 = (이름 ? 이름 + " · " : "") + 회차글(r.w, r.ep);
        const 자 = Number(r.cnt) || 0;
        if (!confirm(`${앞} 줄을 지웁니다.\n\n` +
                     (자 ? `적어 두신 ${자.toLocaleString("ko-KR")}자가 함께 사라져요 — ` : "") +
                     "작품 탭의 편수·평균·진도도 그만큼 빠집니다.\n" +
                     "되살릴 수 없어요.\n\n" +
                     "※ 오늘 쓴 글자수와 업적은 따로 쌓이니 줄지 않습니다.")) return;
      }
      await W.지우기(id); return;
    }
    if (act === "stage") { await W.상태돌리기(id); return; }

    /* ── 마친 것 치우기 · 되돌리기 · 다시 꺼내기 (2026-08-28) ──────────
       ★ 셋 다 **지우지 않습니다.** ep 서랍과 box 서랍 사이를 오갈 뿐이라
         작품 탭 숫자는 하나도 안 변해요. 그래서 확인창이 없습니다. */
    if (act === "sweep") {
      되돌리기띄우기(await W.마친것치우기());
      window.renderWorklogIfOpen(); return;
    }
    if (act === "unsweep") {
      const 돌릴것 = _방금치움;
      되돌리기띄우기([]);
      await W.꺼내기(돌릴것);
      window.renderWorklogIfOpen(); return;
    }
    if (act === "unbox") {
      await W.꺼내기(id);
      window.renderWorklogIfOpen(); return;
    }

    /* ── 작품 ── */
    if (act === "newwork") {
      const n = prompt("작품 이름을 적어 주세요.\n제목 대신 A · B 처럼 적어도 됩니다.");
      if (n && n.trim()) _고른작품 = await W.작품만들기(n.trim());
      window.renderWorklogIfOpen(); return;
    }
    if (act === "openwork") { _열린작품 = _열린작품 === id ? null : id;
                              window.renderWorklogIfOpen(); return; }
    if (act === "ep") { _회페이지[id] = Math.max(0, (_회페이지[id] || 0) + Number(b.dataset.v));
                        window.renderWorklogIfOpen(); return; }
    if (act === "unit") {
      if (b.dataset.v !== W.단위(id)) await W.단위바꾸기(id);
      window.renderWorklogIfOpen(); return;
    }
    if (act === "delwork") {
      if (!confirm("이 작품을 목록에서 지웁니다.\n\n" +
                   "이미 적어 둔 회차와 글자수 기록은 그대로 남아요 —\n" +
                   "작품 이름만 사라집니다. 되살릴 수는 없습니다.")) return;
      await W.작품지우기(id); _열린작품 = null;
      window.renderWorklogIfOpen(); return;
    }
  });

  /* 글자수 치기 — ★ 다시 그리지 않습니다.
     치는 동안 요소를 갈아치우면 커서가 날아가요 (2026-08-21 콩 신고). */
  document.addEventListener("input", (e) => {
    const b = e.target.closest("[data-wl='cnt']");
    if (!b) return;
    const v = Number(String(b.value).replace(/[^\d]/g, "")) || 0;
    window.Worklog.글자수바뀜(b.dataset.id, v, true);
  });

  /* 칸을 누르면 숫자 전체를 선택 — 바로 덮어쓸 수 있게 (2026-12-19 콩).
     ★ 첫 클릭의 마우스를 뗄 때 선택이 풀리지 않게 한 번만 막습니다. */
  document.addEventListener("focusin", (e) => {
    const b = e.target.closest?.("[data-wl='cnt']");
    if (!b) return;
    b.dataset.pick = "1";
    try { b.select(); } catch (er) {}
    setTimeout(() => { try { if (b.dataset.pick) b.select(); } catch (er) {} }, 0);
  });
  document.addEventListener("mouseup", (e) => {
    const b = e.target.closest?.("[data-wl='cnt']");
    if (b && b.dataset.pick) { e.preventDefault(); delete b.dataset.pick; }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    const b = e.target.closest?.("[data-wl='cnt']");
    if (b) { e.preventDefault(); b.blur(); }
  });

  /* 회차 칸에서 엔터 = 만들기 */
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    if (e.target?.id !== "wl-ep-new") return;
    e.preventDefault();
    document.querySelector('[data-wl="addep"]')?.click();
  });

  /* 손을 떼면 콤마를 다시 찍고, 밀어 둔 그리기를 합니다 */
  document.addEventListener("blur", (e) => {
    const b = e.target.closest?.("[data-wl='cnt']");
    if (!b) return;
    const v = Number(String(b.value).replace(/[^\d]/g, "")) || 0;
    b.value = v ? 콤마(v) : "";
    delete b.dataset.pick;
    window.Worklog.글자수바뀜(b.dataset.id, v, true, true);   // 손 뗀 값을 확정 (줄어든 값 포함)
    setTimeout(밀린것그리기, 60);
  }, true);

  window.worklogGoToday = () => {
    document.querySelector('[data-wc-tab="wl"]')?.click();
  };
})();

/* =====================================================================
   🔔 활동 (2026-11-18 — 콩) — 오른쪽 옆 탭(⏰ 데드라인 바로 위), 오늘 하루 24시간 타임라인
   ---------------------------------------------------------------------
   시(00~23) 한 줄마다 ① 그 시간의 상태 막대(Write·Job·multiT·Break·Away 색) ② 그 시각까지 쌓은 작업 시간(무게 친 값)
   ③ 막대 아래: 그 시간에 있었던 일(입장·인사·출석·워크로그·데드라인) 칩 + 상태가 바뀐 지점(자동 감지로 자리비움이 된 때 포함).
   활동이 없는 시간은 얇게 줄입니다. 지금 시각엔 빨간 선, 아직 안 온 시간은 흐리게.
   ★ 통신량: 탭을 열 때 "내 오늘 구간 묶음"을 딱 한 번 읽습니다. 이후(상태 바뀜·30초 갱신)는 전부 이 기기 안에서 계산 — 추가 읽기 0.
   ★ 이벤트·자동 감지 표시는 이 기기 AppStore(오늘·어제 이틀치) 에만 적습니다 — 서버에 쓰는 것 0.
   ★ 혼자 방에서만 켜집니다 (window.actSide).
   ===================================================================== */
(function () {
  "use strict";
  const KEY = "actLog";
  const KEEP_DAYS = 2, MAX_ROWS = 200, HOUR = 3600000, ATT_TOTAL = 18, GAP_MS = 5 * 60000, AUTO_NEAR = 150000;
  /* 아이콘은 코드 안의 작은 선 그림(SVG)입니다 — 이미지 파일을 받지 않아 통신량 0 */
  const ICON = {
    in: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
    hi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
    att: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>',
    wl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
    dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    del: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    memo: null,
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>',
  };
  ICON.memo = ICON.wl;
  ICON.luck = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.3"/><circle cx="15" cy="8.5" r="3.3"/><circle cx="9" cy="14.2" r="3.3"/><circle cx="15" cy="14.2" r="3.3"/><path d="M12 14.5 L10 21"/></svg>';
  ICON.coupon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z"/><path d="M14 6v2.5M14 11v2M14 15.5V18"/></svg>';
  ICON.out = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
  ICON.tomato = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 6c-.5-1.5-1.5-2.5-3-3"/><path d="M12 6c.5-1.5 1.5-2.5 3-3"/></svg>';
  ICON.pomo = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';
  ICON.note = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';
  ICON.proom = ICON.in;
  ICON.share = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
  ICON.heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
  const nick = () => { try { return (typeof myNick === "string" && myNick) ? myNick : (window.myNick || ""); } catch (e) { return ""; } };
  const dayOf = (t) => (window.ymd ? window.ymd(t) : new Date(t).toISOString().slice(0, 10));
  const two = (n) => String(n).padStart(2, "0");
  const hm = (t) => { const d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const on = () => !!(window.actSide && window.actSide());
  const dayStart = (day) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
  const dur = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + "시간 " + (m % 60 ? (m % 60) + "분" : "") : m + "분"; };
  const durS = (ms) => { const m = Math.round(ms / 60000); return m <= 0 ? "" : Math.floor(m / 60) + ":" + two(m % 60); };
  const ST = () => window.TimeLog?.STATUSES || [];
  const stOf = (id) => ST().find(x => x.id === id) || { id, label: id, color: "#999" };
  const stName = (id) => String(stOf(id).label).split("(")[0];

  let _db = null;                      // { nick, days: { 날짜: { rows: [], auto: [] } } }
  /* ★ [2026-11-19 콩 "입장할 때마다 이전 입장 기록이 사라져"]
     기록은 이 기기의 저장 공간(localStorage)에 적히는데, **같은 브라우저의 다른 탭**(혼자 방·두 번째 본방 창 등)이
     각자 쥐고 있던 옛 사본을 통째로 덮어써서, 새로고침으로 다시 읽을 때 앞선 기록이 사라져 있었습니다.
     그래서 ① 닉네임별 열쇠(actLog_닉)로 나누고 ② 저장할 때마다 저장 공간의 최신 것을 읽어 **합쳐서** 씁니다
     (같은 기록은 한 번만 — 시각·종류로 가림). 서버 쓰기는 여전히 0 입니다. */
  const keyOf = (n) => KEY + "_" + n;
  function readStore(n) {
    let v = null;
    try { v = JSON.parse(window.AppStore?.getItem(keyOf(n)) || "null"); } catch (e) {}
    if (!(v && v.days)) v = { nick: n, days: {} };
    /* ★ 옛 열쇠(닉 하나만 담던 것)는 새 열쇠가 이미 있어도 **늘 합칩니다** (2026-11-19 — 혼자 방이 새 코드로 먼저 열려
       새 열쇠를 만들어 두면, 본방이 옛 열쇠의 오늘 앞부분 기록을 건너뛰던 일이 있었어요). 같은 기록은 한 번만 남아요. */
    try { const o = JSON.parse(window.AppStore?.getItem(KEY) || "null"); if (o && o.nick === n && o.days) mergeDays(v, o); } catch (e) {}
    return v;
  }
  function union(a, b, same, cap) {
    const out = (a || []).slice();
    (b || []).forEach(x => { if (!out.some(y => same(x, y))) out.push(x); });
    out.sort((p, q) => Number(p.t) - Number(q.t));
    if (cap && out.length > cap) out.splice(0, out.length - cap);
    return out;
  }
  function mergeDays(into, from) {
    Object.keys(from.days || {}).forEach(d => {
      const f = from.days[d] || {}, t = into.days[d] || (into.days[d] = { rows: [], auto: [], chg: [] });
      t.rows = union(t.rows, f.rows, (x, y) => x.t === y.t && x.k === y.k && x.x === y.x, MAX_ROWS);
      t.auto = union(t.auto, f.auto, (x, y) => x.t === y.t && x.to === y.to, 60);
      t.chg  = union(t.chg,  f.chg,  (x, y) => x.t === y.t && x.from === y.from && x.to === y.to, 120);
    });
    return into;
  }
  function load() {
    const n = nick();
    if (_db && _db.nick === n) return _db;
    _db = readStore(n); _db.nick = n;
    return _db;
  }
  function save() {
    try {
      const n = _db.nick;
      mergeDays(_db, readStore(n));                         // 다른 탭이 그새 적은 것을 합칩니다
      const keep = Object.keys(_db.days).sort().slice(-KEEP_DAYS);
      Object.keys(_db.days).forEach(d => { if (!keep.includes(d)) delete _db.days[d]; });
      window.AppStore?.setItem(keyOf(n), JSON.stringify(_db));
    } catch (e) {}
  }
  function bucket(day) { const d = load(); const b = d.days[day] || (d.days[day] = { rows: [], auto: [], chg: [] }); if (!b.auto) b.auto = []; if (!b.chg) b.chg = []; return b; }

  function add(kind, text, opt) {
    if (!on() || !nick()) return;
    opt = opt || {};
    const t = opt.at || Date.now(), b = bucket(dayOf(t));
    if (opt.key && b.rows.some(r => r.key === opt.key)) return;
    b.rows.push({ t, k: kind, x: String(text || "").slice(0, 120), key: opt.key || "" });
    if (b.rows.length > MAX_ROWS) b.rows.splice(0, b.rows.length - MAX_ROWS);
    save();
    redraw();
  }
  /** 자동 감지가 상태를 바꾸려는 순간 script_idledetect.js 가 알려 줍니다 ("away" = 무입력으로 자리비움, "back" = 입력 감지로 복귀) */
  function markAuto(to) {
    if (!on() || !nick()) return;
    const b = bucket(dayOf(Date.now()));
    b.auto.push({ t: Date.now(), to });
    if (b.auto.length > 60) b.auto.splice(0, b.auto.length - 60);
    save();
  }
  /** 상태가 바뀌는 **그 순간**을 이 기기에 적어 둡니다 (서버 구간이 저장되길 기다리지 않아요 — 2026-11-18, 방금 바꾼 게 안 보이던 원인).
      열린 판은 다시 그립니다(읽기 없음). */
  function status(prev, next) {
    if (on() && nick() && prev && next && prev !== next) {
      const b = bucket(dayOf(Date.now()));
      b.chg.push({ t: Date.now(), from: prev, to: next });
      if (b.chg.length > 120) b.chg.splice(0, b.chg.length - 120);
      save();
    }
    setTimeout(redraw, 150); setTimeout(redraw, 2500);
  }

  /* ---------- 구간 모으기 ---------- */
  let _box = null, _timer = 0, _segs = [], _segDay = "", _last = null, _first = true;
  function allSegs(day) {
    const T = window.TimeLog, live = T?.liveSeg?.();
    /* 열린 구간이 바뀌었으면 직전 열린 구간을 닫힌 목록에 보태 둡니다 (서버를 다시 읽지 않으려고) */
    if (_last && (!live || live.a !== _last.a)) {
      const 끝 = live ? live.a : _last.b;
      if (!_segs.some(x => x.a === _last.a)) _segs.push({ s: _last.s, a: _last.a, b: Math.min(_last.b > 끝 ? _last.b : 끝, 끝) });
    }
    _last = live ? { s: live.s, a: live.a, b: live.b } : null;
    const ds = dayStart(day), de = ds + 24 * HOUR;
    const list = _segs.filter(x => !live || x.a < live.a).map(x => ({ s: x.s, a: x.a, b: live && x.b > live.a ? live.a : x.b }));
    if (live) list.push(live);
    return list.map(x => ({ s: x.s, a: Math.max(x.a, ds), b: Math.min(x.b, de) })).filter(x => x.b > x.a).sort((p, q) => p.a - q.a);
  }
  /** 같은 상태로 이어지는 짧은 틈(1분 이하)은 붙입니다 */
  function merge(list) {
    const out = [];
    list.forEach(x => {
      const p = out[out.length - 1];
      if (p && p.s === x.s && x.a - p.b <= 60000) p.b = Math.max(p.b, x.b); else out.push({ s: x.s, a: x.a, b: x.b });
    });
    return out;
  }
  function workIn(segs, upTo, day) {
    const W = window.TimeLog?.workMs; if (!W) return 0;
    let n = 0;
    segs.forEach(x => { const e = Math.min(x.b, upTo); if (e > x.a) n += W(x.s, e - x.a, day); });
    return n;
  }

  /* ---------- 상태가 바뀐 지점 ---------- */
  function marks(segs, auto, chg) {
    const out = [];
    const near = (to, t) => auto.some(m => m.to === to && Math.abs(m.t - t) <= AUTO_NEAR);
    (chg || []).forEach(c => {          // 바뀐 순간 그대로 기록한 것 (가장 정확)
      let extra = "";
      if (c.to === "away" && near("away", c.t)) extra = "auto-away";
      else if (c.from === "away" && near("back", c.t)) extra = "auto-back";
      out.push({ t: c.t, kind: "chg", to: c.to, from: c.from, extra });
    });
    const 기록됨 = (t, to) => (chg || []).some(c => c.to === to && Math.abs(c.t - t) <= 120000);
    for (let i = 1; i < segs.length; i++) {
      const p = segs[i - 1], c = segs[i];
      if (c.a - p.b > GAP_MS) { out.push({ t: p.b, kind: "gap", text: `${hm(p.b)} 연결 끊김 → ${hm(c.a)} 다시 접속`, to: c.s }); continue; }
      if (c.s === p.s || 기록됨(c.a, c.s)) continue;      // 이미 순간 기록이 있으면 구간에서 뽑은 건 건너뜀
      let extra = "";
      if (c.s === "away" && near("away", c.a)) extra = "auto-away";
      else if (p.s === "away" && near("back", c.a)) extra = "auto-back";
      out.push({ t: c.a, kind: "chg", to: c.s, from: p.s, extra });
    }
    return out.sort((x, y) => x.t - y.t);
  }

  /* 📝 메모 칸 — 솔로방에서 먼저. 본방에 켤 때는 MEMO_MAIN 을 true 로 */
  const MEMO_MAIN = true;
  const memoOn = () => window.SOLO === true || MEMO_MAIN;
  /* 💘 하트 응원 줄을 타임라인에 보일지 — 이 기기에만 저장, 기본은 켜짐 (2026-11-22 콩) */
  const HSW_KEY = "tl-heart-show";
  const 하트보임 = () => { try { return window.AppStore?.getItem(HSW_KEY) !== "0"; } catch (e) { return true; } };
  /* 🪙 코인 알림 — my hero 가 열려 있을 때만. 토마토 +1 은 3코인(하루 12개까지), 출석은 5코인,
     작업 시간은 6분마다 1코인(하루 50코인까지)을 '매 정각, 지난 시간에 쌓인 만큼' 한 번에 알립니다 (2026-12-09 콩, E 모양) */
  const COIN_FROM = "2026-12-08", COIN_TOMATO = 3, COIN_POMO_CAP = 12, COIN_ATT = 5, COIN_WORK_MIN = 6, COIN_WORK_CAP = 50, COIN_SHARE_MIN = 30, COIN_SHARE_CAP_MIN = 120, COIN_CHAR = 200, COIN_CHAR_CAP = 6000;
  const coinsOn = (day) => { try { return day >= COIN_FROM && window.heroOpen?.() === true; } catch (e) { return false; } };
  const COIN_I = '<i class="tl-cn" aria-hidden="true"></i>';
  const coinOfRow = (r) => {
    if (r.k === "att") return COIN_ATT;
    if (r.k === "heart") { try { return (window.heroHeartCoinOn?.() === true && /❤️ 하트$/.test(r.x || "")) ? 1 : 0; } catch (e) { return 0; } }   // 💘 카드 하트 1번 = 1코인 (한도 밖) — 응원 스티커는 아님
    if (r.k === "tomato") { const m = /오늘\s*(\d+)개/.exec(r.x || ""); const n = m ? +m[1] : 0; return n >= 1 && n <= COIN_POMO_CAP ? COIN_TOMATO : 0; }
    return 0;
  };
  const coinBubble = (n) => `<span class="tl-coin">${COIN_I}${n}코인 획득!</span>`;
  /* 🏁 항목별 하루 한도(작업 50·글자수 30·뽀모 36·화면 공유 4)를 채운 순간 한 번 — 이후엔 코인 말풍선이 안 뜸 (2026-12-10 콩) */
  const maxBubble = (label) => `<span class="tl-coin tl-max">★ ${label} 코인 최대치 달성!</span>`;
  /* 🎟 코인 쿠폰 (2026-12-10) — script_pet.js 가 하루 코인을 다 채운 순간 Activity.add("coupon", "코인 쿠폰 +15") 로 적습니다 */
  /* 🍀 행운 코인 (2026-12-11) — script_pet.js 가 긁은 뒤 Activity.add("luck", "행운 코인 +7") 로 적습니다 (꽝은 안 적어요) */
  const luckBubble = (n) => `<span class="tl-coin tl-luck"><span class="tl-ic">${ICON.luck}</span>행운 코인 +${n}!</span>`;
  const couponBubble = (n) => `<span class="tl-coin tl-coupon"><span class="tl-ic">${ICON.coupon}</span>오늘 코인 한도 +${n}!</span>`;
  const workCoins = (segs, upTo, day) => Math.min(COIN_WORK_CAP, Math.floor(workIn(segs, upTo, day) / 60000 / COIN_WORK_MIN));
  function board(day) {
    const T = window.TimeLog, now = Date.now(), ds = dayStart(day), isToday = day === dayOf(now);
    const b = (load().days[day] || { rows: [], auto: [] });
    const segs = merge(allSegs(day));
    const ev = (b.rows || []).filter(r => r.k !== "status" && r.k !== "work")
      .filter(r => r.k !== "heart" || 하트보임())
      .concat(memoOn() ? ((window.wcMemosOf && window.wcMemosOf(day)) || []).map(m => ({ t: m.t, k: "memo", x: m.x })) : [])
      .sort((p, q) => p.t - q.t);
    const mk = marks(segs, b.auto || [], b.chg || []);
    const workAll = workIn(segs, ds + 24 * HOUR, day);
    const stayAll = segs.reduce((n, x) => n + (x.b - x.a), 0);
    let attN = 0; (b.rows || []).forEach(r => { if (r.k === "att") { const m = /(\d+)번째/.exec(r.x); if (m) attN = +m[1]; } });

    let h = `<div class="tl-top"><div class="tl-met"><small>오늘 작업</small><b>${workAll > 0 ? dur(workAll) : "0분"}</b></div>` +
      `<div class="tl-met"><small>접속 시간</small><b>${stayAll > 0 ? dur(stayAll) : "0분"}</b></div>` +
      `<div class="tl-met"><small>출석</small><b>${attN ? attN + "/" + ATT_TOTAL : "–"}</b></div></div>`;
    h += `<div class="tl-legend"><button type="button" class="tl-hsw" data-tl-hsw="1" role="switch" aria-checked="${하트보임() ? "true" : "false"}" title="하트 응원 발사 기록을 타임라인에 보일지"><span>하트 응원</span><i class="tl-sw"></i></button><div class="tl-cols">` + ST().map(x => `<span><i style="background:${x.color}"></i>${esc(String(x.label).split("(")[0])}</span>`).join("") + `</div></div>`;
    h += `<div class="tl-list">`;
    /* 활동이 없는 시간(접속이 끊겼던 시간·아직 안 온 시간)이 이어지면 한 칸으로 줄이고 처음·끝 시각만 보여 줍니다 (2026-11-18 콩) */
    const emptyAt = (kk) => {
      const s0 = ds + kk * HOUR, e0 = s0 + HOUR;
      return !(coinNew(kk) > 0 && !(isToday && s0 > now)) && !segs.some(x => x.a < e0 && x.b > s0) && !ev.some(r => r.t >= s0 && r.t < e0) && !mk.some(m => m.t >= s0 && m.t < e0) && !(isToday && now >= s0 && now < e0);
    };
    const lastH = isToday ? new Date(now).getHours() : 23;   // 오늘은 지금 시각까지만 — 맨 아래가 늘 '지금'
    const coinOn = coinsOn(day);
    /* 🖥 화면 공유: 켜 둔 30분마다 1코인(하루 4코인까지) — '종료' 줄에, 그 공유로 새로 늘어난 코인만 */
    const shareCoin = {}, shareMax = {};
    /* ✍ 글자 수: 200자마다 1코인(하루 6000자·30코인까지) — 기록 줄에, 그 기록으로 새로 늘어난 코인만. 삭제는 깎기만 하고 알리지 않음 */
    const charCoin = {}, charMax = {};
    if (coinOn) {
      let tot = 0;
      ev.forEach(r => {
        if (r.k !== "wl" && r.k !== "del") return;
        const m = /\+([\d,]+)자/.exec(r.x || "") || /([\d,]+)자/.exec(r.x || ""); const n = m ? parseInt(m[1].replace(/,/g, ""), 10) || 0 : 0;
        if (!n) return;
        const prev = Math.floor(Math.min(COIN_CHAR_CAP, tot) / COIN_CHAR);
        tot = r.k === "wl" ? tot + n : Math.max(0, tot - n);
        const now0 = Math.floor(Math.min(COIN_CHAR_CAP, tot) / COIN_CHAR);
        if (r.k === "wl" && now0 > prev) { charCoin[r.t] = now0 - prev; if (now0 >= COIN_CHAR_CAP / COIN_CHAR) charMax[r.t] = true; }
      });
    }
    if (coinOn) {
      let st0 = 0, cum = 0;
      ev.forEach(r => {
        if (r.k !== "share") return;
        if (/시작/.test(r.x || "")) st0 = r.t;
        else if (/종료/.test(r.x || "") && st0) {
          const prev = Math.floor(Math.min(COIN_SHARE_CAP_MIN, cum) / COIN_SHARE_MIN);
          cum += Math.floor((r.t - st0) / 60000); st0 = 0;
          const now0 = Math.floor(Math.min(COIN_SHARE_CAP_MIN, cum) / COIN_SHARE_MIN);
          if (now0 > prev) { shareCoin[r.t] = now0 - prev; if (now0 >= COIN_SHARE_CAP_MIN / COIN_SHARE_MIN) shareMax[r.t] = true; }
        }
      });
    }
    const cAt = (k) => coinOn ? workCoins(segs, Math.min(ds + k * HOUR, now), day) : 0;   // k시 정각까지 쌓인 작업 코인
    const coinNew = (k) => (coinOn && k > 0) ? Math.max(0, cAt(k) - cAt(k - 1)) : 0;       // 바로 앞 한 시간 동안 쌓인 것
    for (let k = 0; k <= lastH; k++) {
      if (emptyAt(k)) {
        let e = k; while (e + 1 <= lastH && emptyAt(e + 1)) e++;
        if (e > k) {
          h += `<div class="tl-hr skip${isToday && ds + k * HOUR > now ? " future" : ""}"><div class="tl-h"><span>${two(k)}</span><span>${two(e)}</span></div><div class="tl-mid"><div class="tl-bar"></div></div><div class="tl-c"></div></div>`;
          k = e; continue;
        }
      }
      const hs = ds + k * HOUR, he = hs + HOUR;
      const inH = segs.filter(x => x.a < he && x.b > hs);
      const evH = ev.filter(r => r.t >= hs && r.t < he);
      const mkH = mk.filter(m => m.t >= hs && m.t < he);
      const isNow = isToday && now >= hs && now < he, future = isToday && hs > now;
      const empty = !inH.length && !evH.length && !mkH.length && !isNow && !(coinNew(k) > 0);
      const cum = workIn(segs, Math.min(he, now > he || !isToday ? he : now), day);
      const spans = inH.map(x => {
        const a = Math.max(x.a, hs), e = Math.min(x.b, he);
        return `<i class="tl-seg" title="${esc(stName(x.s))} ${hm(a)}~${hm(e)}" style="left:${((a - hs) / HOUR * 100).toFixed(2)}%;width:${Math.max(0.8, (e - a) / HOUR * 100).toFixed(2)}%;background:${stOf(x.s).color}"></i>`;
      }).join("");
      const chipItems = evH.map(r => {
        const chip = `<span class="tl-chip tl-chip-${esc(r.k)}"><em>${hm(r.t)}</em><span class="tl-ic">${ICON[r.k] || ICON.info}</span>${esc(r.x)}</span>`;
        if (r.k === "coupon") { const m = /\+(\d+)/.exec(r.x || ""); return { t: r.t, h: `<div class="tl-line">${chip}${m ? couponBubble(+m[1]) : ""}</div>` }; }
        if (r.k === "luck") { const m = /\+(\d+)/.exec(r.x || ""); return { t: r.t, h: `<div class="tl-line">${chip}${m ? luckBubble(+m[1]) : ""}</div>` }; }
        const cn = coinOn ? (coinOfRow(r) || (r.k === "share" && shareCoin[r.t]) || (r.k === "wl" && charCoin[r.t]) || 0) : 0;
        const mxL = !cn ? "" : r.k === "tomato" ? (/오늘\s*(\d+)개/.exec(r.x || "") || [])[1] == COIN_POMO_CAP ? "뽀모" : "" : (r.k === "share" && shareMax[r.t]) ? "화면 공유" : (r.k === "wl" && charMax[r.t]) ? "글자수" : "";
        return { t: r.t, h: cn ? `<div class="tl-line">${chip}${coinBubble(cn)}${mxL ? maxBubble(mxL) : ""}</div>` : chip };
      });
      const wc = coinNew(k);       // 지난 한 시간 작업 코인 — 정각마다 한 번에
      if (wc > 0 && !future) chipItems.push({ t: hs, h: `<div class="tl-line"><span class="tl-chip tl-chip-wcoin"><em>${two(k)}:00</em><span class="tl-ic">${ICON.pomo}</span>${two(k - 1)}시 작업</span>${coinBubble(wc)}${cAt(k) >= COIN_WORK_CAP ? maxBubble("작업 시간") : ""}</div>` });
      const mkItems = mkH.map(m => ({ t: m.t, h: (() => {
        if (m.kind === "gap") return `<div class="tl-mark"><i class="tl-dot" style="background:#B0B4BA"></i>${esc(m.text)}</div>`;
        const tag = m.extra === "auto-away" ? `<span class="tl-auto">자동 감지 · 무입력 → 자리비움</span>`
          : m.extra === "auto-back" ? `<span class="tl-auto">입력 감지 · 자동 복귀</span>` : "";
        return `<div class="tl-mark"><i class="tl-dot" style="background:${stOf(m.to).color}"></i><em>${hm(m.t)}</em> ${esc(stName(m.from))} → <b>${esc(stName(m.to))}</b>${tag}</div>`;
      })() }));
      /* 활동 칩과 상태 변화 줄을 한 줄로 합쳐 **시간순**으로 (2026-11-19 콩) */
      const subHtml = chipItems.concat(mkItems).sort((p, q) => p.t - q.t).map(x => x.h).join("");
      h += `<div class="tl-hr${isNow ? " now" : ""}${future ? " future" : ""}${empty ? " thin" : ""}" data-h="${k}">` +
        `<div class="tl-h">${two(k)}</div><div class="tl-mid"><div class="tl-bar">${spans}${isNow ? `<u class="tl-now" style="left:${((now - hs) / HOUR * 100).toFixed(2)}%"></u>` : ""}</div>${subHtml ? `<div class="tl-sub">${subHtml}</div>` : ""}</div>` +
        `<div class="tl-c">${empty || future ? "" : durS(cum)}</div></div>`;
    }
    return h + `</div>`;
  }

  /* 판(.tl-body)과 메모 칸(.tl-memo)을 따로 둡니다 — 30초마다 판을 다시 그려도 적던 글자가 안 날아가게 */
  function bodyOf(box) {
    let b = box.querySelector(".tl-body");
    if (!b) {
      box.innerHTML = '<div class="tl-body"></div>';
      b = box.querySelector(".tl-body");
    }
    if (memoOn() && !box.querySelector(".tl-memo")) {
      const f = document.createElement("div");
      f.className = "tl-memo";
      f.innerHTML = '<input type="text" class="tl-memo-in" maxlength="300" placeholder="메모… (내 메모 탭과 같아요 · 나만 보여요)" autocomplete="off">';
      const inp = f.firstChild;
      inp.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        if (window.wcAddMemo && window.wcAddMemo(inp.value)) { inp.value = ""; _first = false; redraw(); }
      });
      box.appendChild(f);
    }
    return b;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tl-hsw]");
    if (!t) return;
    try { window.AppStore?.setItem(HSW_KEY, 하트보임() ? "0" : "1"); } catch (x) {}
    redraw();
  });
  function redraw() {
    if (!_box || !_box.isConnected || !on()) return;
    const body = bodyOf(_box);
    const list = body.querySelector(".tl-list"), keep = list ? list.scrollTop : 0, first = _first;
    const atBottom = !list || (list.scrollTop + list.clientHeight >= list.scrollHeight - 12);   // 맨 아래를 보고 있었나
    body.innerHTML = board(_segDay);
    const l = body.querySelector(".tl-list");
    if (!l) return;
    if (first || atBottom) { _first = false; l.scrollTop = l.scrollHeight; }   // 처음 열 때·맨 아래를 보던 중이면 늘 맨 아래(지금)로. 위로 올려 둔 채면 그 자리 유지
    else l.scrollTop = keep;
  }
  async function openActivity() {
    const pane = document.getElementById("side-pane-body");
    if (!pane || !on()) return;
    let box = document.getElementById("activity-board");
    if (!box) { box = document.createElement("div"); box.id = "activity-board"; box.className = "dock-body activity-board"; }
    pane.appendChild(box);
    _box = box; _first = true; _segDay = dayOf(Date.now()); _segs = []; _last = null;
    redraw();
    try { _segs = (await window.TimeLog?.readSegs?.(_segDay)) || []; } catch (e) {}   // 이 탭을 열 때 단 한 번 (내 오늘 구간 묶음)
    redraw();
    /* ★ 새로고침 직후 탭을 바로 열면 다시 들어오는 중이라 구간을 못 읽고 빈손일 수 있습니다 (2026-11-19 "오늘 작업·접속 시간이 0분").
       비었으면 잠시 뒤 최대 3번만 다시 읽어 채웁니다 (읽기 3번이 끝 — 채워지면 바로 멈춥니다) */
    [4000, 12000, 30000].forEach((ms) => setTimeout(async () => {
      if (_box !== box || _segs.length) return;
      try { const r = (await window.TimeLog?.readSegs?.(_segDay)) || []; if (r.length && _box === box) { _segs = r; redraw(); } } catch (e) {}
    }, ms));
    clearInterval(_timer_());
    _timer = setInterval(() => { const d = dayOf(Date.now()); if (d !== _segDay) { _segDay = d; _segs = []; _last = null; _first = true; } redraw(); }, 30000);
  }
  const _timer_ = () => _timer;
  function closeActivity() {
    clearInterval(_timer); _timer = 0;
    document.getElementById("activity-board")?.remove();
    _box = null;
  }
  window.openActivity = openActivity;
  window.closeActivity = closeActivity;

  const count = () => ((load().days[dayOf(Date.now())] || { rows: [] }).rows.length);
  /* 🚪 나가기=접속 종료 / 창 닫기=접속 끊김 / 새로고침 구분 (2026-11-19 콩)
     창을 닫을 때와 새로고침할 때는 브라우저가 똑같이 "떠난다" 신호만 줍니다. 그래서 일단 "창 닫음 · 접속 끊김" 으로
     적어 두고, 다음에 열린 페이지가 "새로고침으로 열린 것"이면 그 줄을 "새로고침" 으로 고칩니다. (이 기기 안에서만, 서버 0) */
  const EXITKEY = "actExit";
  function exitMark() {
    if (!on() || !nick()) return;
    const t = Date.now();
    add("out", "창 닫음 · 접속 끊김", { at: t, key: "exit-" + t });
    try { window.AppStore?.setItem(EXITKEY, JSON.stringify({ nick: nick(), t })); } catch (e) {}
  }
  function exitFix() {
    try {
      const m = JSON.parse(window.AppStore?.getItem(EXITKEY) || "null");
      if (!m || !m.t) return;
      window.AppStore?.removeItem?.(EXITKEY);
      const nav = (performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
      if (nav.type !== "reload" || Date.now() - m.t > 120000) return;
      const d = readStore(m.nick), b = d.days[dayOf(m.t)];
      const r = b && b.rows.find(x => x.key === "exit-" + m.t);
      if (!r) return;
      r.x = "새로고침";
      window.AppStore?.setItem(keyOf(m.nick), JSON.stringify(d));
    } catch (e) {}
  }
  exitFix();
  const has = (key) => !on() || !!(bucket(dayOf(Date.now())).rows.some(r => r.key === key));
  window.Activity = { add, has, exitMark, status, markAuto, count, redraw, _t: { load, board, marks, merge } };
})();
