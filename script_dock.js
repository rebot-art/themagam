/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_dock.js — 아래 알약 줄 (2026-08-12 부터 본 배치)
   ---------------------------------------------------------------------
   [무엇이 달라지나]
   지금은 화면이 세 칸입니다 — 채팅 · 접속자 · 뽀모.
   그런데 채팅은 출·퇴근 인사에 거의 다 쓰이고, 대부분은 접어 둡니다.
   접속자 카드는 위에서부터 차오르니 아래쪽이 놀고요.

   그래서 **접속자 창을 화면 전체로** 펴고, 나머지는 아래 알약 줄로
   내렸습니다. 알약을 누르면 그 자리에서 **위로** 펼쳐져요.

       📢 공지 · 💬 챗 · ☕ 수다방 · 📓 Letters 전체 기록
       📌 오늘 할 일 · 🏅 업적 · 🍅 뽀모도로 · ✍️ 글자수

   [새로 짜지 않고 옮겨 씁니다]
   ★ 채팅·뽀모·글자수는 **원래 있던 그 요소를 그대로 옮겨** 담습니다.
     새로 그리면 멘션·답장·스티커·반응이 전부 따라오지 않아요.
     요소를 통째로 옮기면 붙어 있던 손가락(이벤트)도 같이 갑니다.
     script_layout.js 가 칸을 다시 짤 때 쓰는 것과 같은 수법이에요.

   [여닫는 규칙이 둘로 갈립니다]
   · **머무는 판** (공지·챗·수다방·뽀모·글자수)
     글을 쓰거나 오래 들여다보는 곳입니다. 바깥을 눌러도 안 닫혀요.
     ✕ 나 같은 알약을 다시 눌러야 닫힙니다.
     ★ 채팅은 특히 중요합니다 — 쓰다가 실수로 한 번 잘못 누르면
       쓰던 글이 통째로 날아가니까요.
   · **스쳐 보는 판** (오늘 할 일·업적)
     한눈에 보고 마는 것이라 바깥을 누르면 닫힙니다.

   [📓 Letters 전체 기록만 가운데 창]
   한 달 달력이라 위로 펼치는 좁은 판에 안 들어갑니다. 원래 쓰던
   가운데 창을 그대로 엽니다.
   ===================================================================== */
(function () {
  "use strict";

  /* #dock 이 있는 화면에서만 돕니다.
     예전 세 칸 배치(index-classic.html)로 되돌려도 여기서 조용히 나가요. */
  if (!document.getElementById("dock")) return;

  const el = (id) => document.getElementById(id);

  /* =====================================================================
     알약 목록
     ---------------------------------------------------------------------
     stay : true  = 머무는 판 (✕ 로만 닫힘)
            false = 스쳐 보는 판 (바깥 누르면 닫힘)
     size : 판 크기. 업적 판을 1 로 보고 견준 값입니다.
     move : 원래 화면에서 옮겨 올 요소 (없으면 판을 새로 채웁니다)
     panel: 제 판을 안 갖고 **남의 판을 같이 쓰는** 알약 (수다방)
     tab  : 그 판에서 켜 둘 탭
     ===================================================================== */
  /* [2026-08-21 자리 옮김 — 콩]
     📢 공지 · 📁 자료실은 **머리말로 올라갔습니다** (대숲과 같은 결로
     가운데 창이 뜹니다). 📓 Letters 전체 기록은 알약에서 뺐어요 —
     알약 줄 위 📊 띠에서 각자 골라 보면 되니까요.
     남은 아래 줄은 "함께 떠드는 것 → 오늘 할 일 → 내가 쌓는 것" 순서입니다. */
  /* 🎮 my hero 만 본방에 먼저 엽니다 (2026-12-08 콩) — 나머지 12/18 리뉴얼 기능은 그대로 12/18 0시. 다시 닫으려면 false. */
  window.HERO_MAIN_OPEN = true;
  window.HERO_HEART_MAIN = true;   // 💘 하트 코인 — 하트 1번 = 코인 +1(하루 한도 밖). 혼자 방에서 먼저 시험한 뒤 본방에도 열었음 (2026-12-10 콩). 닫으려면 false
  window.HERO_LUCK_MAIN = false;   // 🍀 행운 코인 — 하트 쏠 때 첫 3번 9칸 긁기(꽝 30%·최고 15). 혼자 방(?solo=1)에서 먼저 시험 중 (2026-12-11 콩). 본방에 열려면 true
  window.HERO_COUPON_MAIN = true;   // 🎟 코인 쿠폰 — 혼자 방에서 먼저 시험한 뒤 본방에도 열었음 (2026-12-10 콩). 닫으려면 false
  const DOCK = [
    /* [2026-08-29] ⚙️ 비밀 대화방 — **챗 왼쪽 맨 앞**에 (콩 지정).
       이름표가 이모지 하나뿐입니다. 알약은 모두에게 보이지만, 명단 밖
       사람이 누르면 "준비중입니다." 만 떠요 (script_sroom.js).
       ★ 크기는 챗과 같은 1.2 — 하는 일이 같으니 몸집도 같아야 손에 익습니다.
       ★ 붉은 점(NEW_BOARDS)에 **안 넣습니다.** newmark 는 모두가 읽을 수
         있어서, 점 하나로 "저 방에서 지금 얘기 중" 이 새 나갑니다. */
    /* ⚙️ minRatio: 0.6 — [2026-10-03 콩] 기본 키(516px)의 60%(≈310px)까지 줄일 수 있게.
       기본으로 열리는 키는 그대로이고, 손잡이로 **내릴 수 있는 바닥**만 낮춥니다. */
    { id: "sroom",  label: "⚙️",      stay: true, size: 1.2, minRatio: 0.6, move: null, drag: true, resize: true },
    /* [2026-10-09 자리 옮김 — 콩] 📢 공지 · 📁 자료실이 머리말에서 **다시 아래 줄로** 내려왔습니다.
       공지는 챗 바로 왼쪽, 자료실은 Q&A 와 업적 사이. 뜨는 모양은 그대로 **가운데 창**이에요
       (modal 에 적힌 이름의 함수를 부릅니다 — 판을 안 만듭니다).
       ★ 안 읽은 공지 붉은 점은 #dock-dot-notice — script_notice.js 의 paintDot 이 칠합니다. */
    { id: "notice", label: "📢 공지", stay: false, size: 0, move: null, modal: "openNoticeBoard" },
    { id: "chat",   label: "💬 Chat",  stay: true, size: 1.2, move: ".chat-sidebar", drag: true, tab: "main", resize: true },
    /* =====================================================================
       ☕ 수다방 — 제 판을 갖습니다 (2026-08-12, 두 번째 고침)
       ---------------------------------------------------------------------
       [처음에 왜 한 판으로 묶었나]
       글 쓰는 칸(#message)과 보내기 단추가 **하나뿐**입니다. send() 가
       "지금 켜진 방" 을 보고 messages / messages2 로 갈라 보내요.
       그래서 판을 둘로 나누면 한쪽은 글칸 없는 판이 됩니다.

       [그런데 한 판으로 묶으니]
       챗을 열어 둔 채 수다방을 누르면 **같은 판이 키만 커지면서** 수다방이
       됐습니다. 둘이 따로 놀지도 않고, 돌아갈 길도 안 보였어요.

       [그래서 — 창은 둘, 펜은 하나]
       판은 각자 띄웁니다. 지난 이야기도 **둘 다 동시에 보입니다.**
       다만 **글칸은 방금 누른 판으로 옮겨 갑니다.** 책상에 공책 두 권을
       펴 두고 펜 하나로 번갈아 쓰는 셈이에요. 글칸이 없는 쪽에는
       "여기에 쓰기" 줄이 남아서, 누르면 펜이 그리로 옵니다.
       ===================================================================== */
    /* [2026-12-01] 🖥 화공방 — **챗과 뽀모방 사이** (콩 지정). 화면 공유(화공)를 켜면 자동 입장.
       ★ 화공 중이 아닌 사람이 누르면 **아무 반응도 없습니다** — 판도, 안내 문구도 안 뜹니다 (콩: "이거 뭐야 싶게").
         그 문지기는 아래 알약 클릭 처리의 gate 한 줄입니다 (script_groom.js 의 imInGroom). */
    { id: "groom",  label: "🖥 화공방", stay: true, size: 1.2, minRatio: 0.6, move: null, drag: true, resize: true, gate: "imInGroom" },
    /* [2026-08-29] ⏱️ 뽀모방 — **수다방 오른쪽**에 (콩 지정 08-30) — 뽀모가 **늘 돌고 있는** 방. 누구나 들어옵니다.
       ★ 알약 🍅 Pomodoro 와는 아무 상관 없습니다. 그건 각자 켜고 끄는
         것이고, 이쪽은 시계처럼 저 혼자 돌아요 (script_proom.js).
       ★ 이름에 🍅 를 안 씁니다 — 나란히 두면 둘이 헷갈려요 (콩). */
    /* ★ [높이 08-30 — 콩] 1.2 → **0.78** (챗의 65%).
       "수다가 주 목적이 아니라서" — 시계를 보는 자리라 대화 칸이 길 이유가
       없습니다. 516px → 335px. 필요하면 위 가장자리를 잡아 늘리면 되고,
       그 값은 기기에 남아요. ※ 폭은 그대로 챗과 같습니다(352px). */
    /* ★ note (08-30 — 콩): 제목 옆 잔글씨 한 마디.
       내리기(알약)와 나가기(✕)가 다른 일이 되면서 문구도 바뀌었습니다 —
       "내려도 방은 돌아가요 · ✕가 나가기". */
    { id: "proom",  label: "⏱️ 뽀모방", note: "내려도 방은 돌아가요 · ✕가 나가기", stay: true, size: 0.78, move: null, drag: true, resize: true },
    /* 🏢 출판사 품평 — 익명 게시판 (2026-08-12, script_pubreview.js).
       공지처럼 목록형이지만 댓글이 길게 달리는 곳이라 키울 수 있게 했어요. */
    { id: "pub", label: "🏢 출판사 품평", stay: true, size: 1.35, move: null, drag: true, resize: true },
    /* ♪ BGM (2026-08-13, script_music.js) — 유튜브 추천 리스트 + 작은
       플레이어. 접어도 소리가 이어집니다(판은 hidden 으로 가려질 뿐,
       iframe 은 DOM 에 남으니까). 키는 위 가장자리로 조절. */
    /* ★★★ [고침 2026-08-22 — 콩 신고 "사람들이 리스트를 못 찾아"]
       size 0.72(=310px) 였는데, 판 안쪽에서 **고정으로 먹는 것만 282px**
       입니다 — 머리말 33 + 영상(16:9) 173 + 볼륨 줄 28 + 곡 추가 칸 48.
       그래서 리스트에 남는 높이가 **0px**, 곡이 한 줄도 안 보였어요.
       "낮게 열어 두면 영상만 보여 좋겠다" 는 생각이었는데, 정작 리스트가
       통째로 사라진 줄은 몰랐습니다.
       → 1.06(=456px) 으로. 고정 282 + 구역 머리 28 + 곡 한 줄 29 × 5 = 455.
       ★ 이 값을 다시 줄이려면 **위 셈을 다시 해 보세요.** 판 안쪽 무엇을
         고쳐도(영상 비율·볼륨 줄·추가 칸) 남는 높이가 바뀝니다.
       ※ 낮게 쓰고 싶은 분은 위 가장자리를 잡고 줄이면 됩니다 —
         150px 까지 내려가고, 그 값은 기기에 남아요. */
    { id: "music", label: "♪ BGM", stay: true, size: 1.06, move: null, drag: true, resize: true },
    /* [2026-10-27 자리 옮김 — 콩] 🎋 대숲 — 머리말에서 **♪ BGM 오른쪽**으로. 뜨는 모양은 그대로 가운데 창입니다
       (modal 에 적힌 openForest 를 부릅니다 — 판을 안 만듭니다). */
    { id: "forest", label: "🎋 대숲", stay: false, size: 0, move: null, modal: "openForest" },
    /* 📌 오늘 할 일은 **판이 없습니다.** 방 전체의 진척을 한 줄로 보여줄
       뿐이라 펼칠 것이 없어요 — 알약 줄에 글자로 그대로 놓입니다.
       [2026-08-13] 자리를 기준선으로 — 왼쪽(함께 떠드는 것)과
       오른쪽(내가 쌓는 것)을 가릅니다. */
    { id: "todo",   label: "",                   stay: false, size: 0, move: null, inline: true },
    /* [2026-08-16] 🆘 살려주세요‼️ — "이거 맞나요?" 하고 후다닥 묻는
       익명 자리. 맞춤법·단어·문장. 채택도 하트도 없고 💡 아하 스티커만
       겹쳐 붙습니다 (채택은 은근히 자존심 문제라 아무도 답을 안 달게 돼요).
       ★ id 는 help 그대로 둡니다 — 이름표만 바뀐 것이고, id 를 바꾸면
         저장해 둔 판 높이·자리가 통째로 날아갑니다.
       [2026-08-21] 이름표만 📓 표현 공부‼️ 로 (콩). 하는 일은 그대로예요. */
    { id: "help",   label: "📓 표현 공부‼️",      stay: true,  size: 1.35, move: null, drag: true, resize: true },
    /* [2026-08-28] 🤔 Q&A — 업계에 관한 것이라면 무엇이든 (script_qna.js).
       표현 공부의 형제입니다 (콩: "표현공부와 동일한 형태면 돼").
       익명·판 열 때만 듣기까지 같고, 갈리는 것은 셋 —
         ① 💡 아하 → ❤️ 이 답 도움 됐어요   ② 14일 → **안 사라짐**
         ③ 답을 ❤️ 많은 차례로 세움
       ★ 표현 공부 **바로 옆**에 둡니다. 둘 다 "묻고 답하는" 자리라
         나란히 있어야 "여긴 표현, 저긴 업계" 로 갈래가 읽혀요. */
    { id: "qna",    label: "🤔 Q&A",             stay: true,  size: 1.35, move: null, drag: true, resize: true },
    { id: "files",  label: "📁 자료실", stay: false, size: 0, move: null, modal: "openFiles" },
    { id: "achv",   label: "🏅 업적",             stay: false, size: 1,   move: null },
    /* 고리가 자리를 많이 먹어서 1.1 → 0.77 (70%). 고리 자체도 아래
       CSS 에서 줄입니다 — 판만 줄이면 안이 잘려요. */
    { id: "pomo",   label: "🍅 Pomodoro",         stay: true,  size: 0.77, move: "#pomo-block", drag: true },
    /* [2026-12-07 콩] 🎮 my hero — 🍅 Pomodoro 와 🗂️ 나의 작업 **사이**. 판이 없습니다 —
       누르면 **내 카드 오른쪽에 캐릭터 카드**가 켜지고 꺼집니다 (script_pet.js 의 togglePetCard).
       ★ 혼자 방은 늘, 본방은 12/18 0시(KST) 크리스마스 에디션과 함께 (renewal: true). */
    { id: "pet",    label: "🎮 my hero",              stay: false, size: 0, move: null, inline: true, renewal: true },
    /* 글자수만 유독 높아서 카드 맨 윗줄까지 올라왔습니다. 1.45 → 1.23 (85%) */
    /* [2026-08-16] ✍️ Letters → Work Log.
       숫자만 적던 자리에 메모와 할 일 명령이 붙으면서, 이제 하는 일이
       "글자수" 보다 넓어졌습니다. 콩트에서 쓰던 이름을 그대로 씁니다.
       ★ resize: true — 일지가 길어지니 챗처럼 위 가장자리를 잡아
         키울 수 있어야 합니다 (2026-08-16 방장 요청). */
    /* [2026-10-27 되살림 — 콩] 🗂️ 나의 작업 — **🍅 Pomodoro 와 ✍️ Work Log 사이**.
       내 카드 아래칸으로도 열리고, 여기서도 열립니다 (둘 다 같은 openMyWork). 뜨는 모양은 그대로 가운데 창. */
    { id: "mywork", label: "🗂️ 나의 작업", stay: false, size: 0, move: null, modal: "openMyWork" },
    { id: "wc",     label: "✍️ Work Log",        stay: true,  size: 1.23, move: "#wordcount-block", drag: true, resize: true }
    /* [옮김 2026-10-07 — 콩] 🙋‍♂️ Member 알약은 여기서 빠졌습니다 — 혼자 방 화면 **오른쪽 끝의
       세로 탭**으로 갔어요 (script_member.js 가 탭과 명단을 직접 만듭니다). */
  ];


  /* 업적 판 높이를 1 로 봅니다 — 다른 판은 여기에 곱해서 정합니다 */
  const BASE_H = 430;

  /* 알약 id → 그 알약이 여는 판의 id.
     수다방만 남의 판(chat)을 가리키고, 나머지는 제 이름 그대로입니다.
     _open · 자리 기억 · 맨 위로 올리기 모두 **판 id** 로 셈합니다. */
  const _PANEL = {};
  DOCK.forEach(d => { _PANEL[d.id] = d.panel || d.id; });
  const panelOf = (id) => _PANEL[id] || id;

  /* =====================================================================
     판이 뜨는 자리 (2026-08-12)
     ---------------------------------------------------------------------
     [기본] **제 알약 바로 위**에서 뜹니다.
       알약 차례가 공지·챗·수다방 … 뽀모·글자수 이므로, 그것만으로
       "공지·챗·수다방은 왼쪽, 뽀모·글자수는 오른쪽, 업적은 업적 위"가
       저절로 지켜집니다. 규칙을 따로 적을 필요가 없어요.

     [옮기기] 머리말을 잡고 끌면 원하는 자리에 놓입니다 (챗·수다방·
       뽀모·글자수 넷). 놓은 자리는 **이 기기에** 남아요.
       머리말을 두 번 누르면 제자리로 돌아갑니다.

     ★ 화면 밖으로 못 나갑니다. 끌다가 놓쳐서 판이 사라지면 되찾을
       길이 없으니까요 — 늘 8px 은 화면 안에 남습니다.
     ===================================================================== */
  const POS_KEY = "dockPos";
  const EDGE = 8;

  function loadPos(id) {
    try {
      const raw = window.AppStore?.getItem(POS_KEY + ":" + id);
      const v = raw ? JSON.parse(raw) : null;
      return (v && Number.isFinite(v.x) && Number.isFinite(v.y)) ? v : null;
    } catch (e) { return null; }
  }
  function savePos(id, x, y) {
    try { window.AppStore?.setItem(POS_KEY + ":" + id, JSON.stringify({ x, y })); } catch (e) {}
  }
  function clearPos(id) {
    try { window.AppStore?.removeItem(POS_KEY + ":" + id); } catch (e) {}
  }

  /** 누른 알약 위 — 판 가운데가 알약 가운데에 오게
      (수다방처럼 남의 판을 여는 알약은 **누른 쪽** 위에서 뜹니다) */
  function defaultPos(id, pillId) {
    const pill = el("dock-pill-" + (pillId || id));
    const p = el("dock-panel-" + id);
    const host = el("dock-panels");
    if (!pill || !p || !host) return { x: 0, y: 0 };
    const pr = pill.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const w = p.offsetWidth || 360;
    /* ★★ [고침 2026-08-15] 여기도 자가 섞여 있었습니다.
       pr·hr 은 화면 값이고 w(offsetWidth)는 요소 값이에요.
       **화면에서 잰 거리**를 먼저 구하고, 그것만 배율로 나눠 판이 사는
       자리(요소 기준)로 옮깁니다. 그러면 알약이 되돌려 확대돼 있든
       아니든(머리말·알약 줄은 제 크기로 두니까요) 늘 맞습니다. */
    /* ★ [고침 2026-08-22] uiZoom() 이 아니라 Z() 입니다 — 판이 제 크기를
       지킬 때는 판의 자가 1 이라, 화면 배율로 나누면 자리가 어긋납니다. */
    const z = Z();
    const 알약가운데 = pr.left + pr.width / 2;      // 화면 기준
    return { x: (알약가운데 - hr.left) / z - w / 2, y: 0 };
  }

  /* 화면 배율 — 🧘 혼자 방의 확대·축소. 진짜 방에서는 늘 1 입니다.

     [왜 나눠야 하나] getBoundingClientRect 와 마우스 좌표는 **확대된 뒤**
     의 화면 값이고, style.left 와 offsetWidth 는 **확대 전** 요소 값입니다.
     섞어 쓰면 95% 에서 판이 오른쪽 끝에 닿기도 전에 막혔어요 — 화면
     너비(작아진 값)로 재고 판 너비(원래 값)를 빼니까요. */
  /* ★★★ [2026-08-22 두 번째 손질 — 콩] 여기 한때 판제크기() 라는 것이
     있었습니다. 판만 제 크기로 되돌리던 시절, CSS 선택자와 **똑같은 조건을
     손으로 한 번 더 적어** 자를 맞추던 자리였어요. 손으로 맞춘 짝은
     한쪽만 고치면 조용히 어긋납니다.

     배율 방식을 뒤집으면서 그럴 일이 없어졌습니다 — 뒤집힌 방은 뿌리를
     아예 안 줄이므로, 판은 손대지 않아도 제 크기이고 uiZoom() 이 알아서
     1 을 돌려줍니다. 조건을 두 번 적을 필요가 사라진 것입니다.
     ★ 판 좌표에 쓸 자는 **판 자(panelZoom)** 입니다. 카드 자(cardZoom)가
       아니에요 — 판은 카드 마당 밖에 삽니다.
     ★ [2026-08-22 2단계] 판 크기를 설정에서 따로 고를 수 있게 되면서,
       판에 걸린 배율이 뿌리 배율과 또 갈렸습니다. panelZoom() 이
       **뿌리 배율 × 판 배율** 을 한 곳에서 셈해 줍니다 — 여기서 다시
       곱하지 마세요. 판 배율을 안 쓰는 방에서는 uiZoom() 과 같습니다. */
  const Z = () => (window.panelZoom?.() || window.uiZoom?.() || 1);

  /** 화면 밖으로 나가지 않게 */
  function clampPos(p, x, y) {
    const host = el("dock-panels");
    const hr = host.getBoundingClientRect();
    const z = Z();
    /* 재는 자를 하나로 맞춥니다 — 전부 요소 기준(확대 전)으로 */
    const hostLeft = hr.left / z, hostTop = hr.top / z, hostW = hr.width / z;
    const w = p.offsetWidth || 360, h = p.offsetHeight || 300;
    const maxX = hostW - w - EDGE;
    const maxY = hostTop - EDGE;             // 위로 화면 끝까지
    return {
      x: Math.max(EDGE - hostLeft, Math.min(maxX, x)),
      y: Math.max(0, Math.min(maxY, y))
    };
  }

  function place(id, pos) {
    const p = el("dock-panel-" + id);
    if (!p) return;
    const c = clampPos(p, pos.x, pos.y);
    p.style.left = Math.round(c.x) + "px";
    p.style.bottom = Math.round(c.y) + "px";
  }

  /* =====================================================================
     🪟 [2026-08-22] 열려 있는 판들을 제자리로 다시 가둡니다.
     ---------------------------------------------------------------------
     설정에서 **판 크기를 키우면** 판이 화면 밖으로 삐져나갈 수 있습니다.
     자리는 그대로인데 몸집만 커지니까요. 그때 이 함수를 부릅니다
     (script_zoom.js 의 판배율적용 이 씁니다).
     ★ 자리를 옮기는 게 아니라 **가두기만** 합니다 — 안 삐져나갔으면
       clampPos 가 넣은 값을 그대로 돌려주므로 아무 일도 안 일어나요. */
  function reclampAll() {
    _open.forEach(id => {
      const p = el("dock-panel-" + id);
      if (!p || p.hidden) return;
      place(id, { x: parseFloat(p.style.left) || 0,
                  y: parseFloat(p.style.bottom) || 0 });
    });
  }
  window.dockReclampAll = reclampAll;

  /* =====================================================================
     열린 판들 — **여럿을 동시에** 열 수 있습니다 (2026-08-12)
     ---------------------------------------------------------------------
     처음에는 하나만 열리게 했는데, 실제로 쓰는 모습을 보면 뽀모와
     글자수를 같이 켜 두고 작업하고, 챗과 수다방도 함께 봅니다.
     판은 나란히 놓이고, 한 줄에 다 못 들어가면 위로 접힙니다.
     ===================================================================== */
  const _open = new Set();

  /* =====================================================================
     방금 만진 판이 맨 위로 (2026-08-12)
     ---------------------------------------------------------------------
     [무엇이 불편했나]
     판들이 만들어진 차례대로 쌓여서, **왼쪽 알약의 판이 늘 아래**로
     깔렸습니다. 챗을 왼쪽에 두고 수다방을 그 위에 겹쳐 놓으면, 새 글이
     와서 답하려 해도 챗이 가려져 있었어요. 옮기거나 닫는 수밖에요.

     [어떻게]
     판을 만지는 순간(누르거나 글칸에 커서를 두는 순간) 그 판을 맨 위로
     올립니다. 종이 여러 장을 책상에 늘어놓고 쓰는 것과 같아요 —
     방금 손댄 것이 위로 옵니다.

     ★ 자리(left·bottom)는 안 건드립니다. 위아래 차례만 바뀌어요.
     ===================================================================== */
  let _zTop = 10;

  function raise(id) {
    const p = el("dock-panel-" + id);
    if (!p) return;
    if (Number(p.style.zIndex) === _zTop) return;   // 이미 맨 위
    p.style.zIndex = String(++_zTop);
  }
  window.dockRaise = raise;

  /* =====================================================================
     판 만들기 — 알약마다 하나씩
     ===================================================================== */
  function build() {
    const bar = el("dock-bar");
    const host = el("dock-panels");
    if (!bar || !host) return;

    DOCK.forEach(d => {
      /* 혼자 방 전용 알약은 본방에서 아예 안 만듭니다 */
      if (d.solo && !window.SOLO) return;
      /* 🎄 신년 리뉴얼(크리스마스 에디션, 12/18 0시 KST)에 열리는 알약 — 혼자 방은 늘 열려 있습니다 */
      if (d.renewal && !window.SOLO && !(d.id === "pet" && window.HERO_MAIN_OPEN) && Date.now() < (window.RENEWAL_AT || Date.parse("2026-12-18T00:00:00+09:00"))) return;
      /* 알약 */
      const b = document.createElement("button");
      b.type = "button";
      b.className = "dock-pill";
      b.id = "dock-pill-" + d.id;
      b.dataset.dock = d.id;
      b.setAttribute("aria-expanded", "false");
      /* ★ 배지는 알약 **바깥**(오른쪽 위 모서리)에 띄웁니다.
         안쪽에 넣으면 배지가 뜰 때마다 알약이 넓어져서 줄 전체가
         밀립니다 — 새 글이 올 때마다 아래 줄이 들썩이면 눈에 거슬려요. */
      b.innerHTML = `<span class="dock-pill-label">${d.label}</span>` +
                    `<span class="dock-badge hidden" id="dock-badge-${d.id}">0</span>` +
                    `<span class="dock-dot hidden" id="dock-dot-${d.id}" aria-hidden="true"></span>`;
      bar.appendChild(b);

      if (d.inline) {
        /* 판이 없는 것 — 열 판은 없습니다.
           [2026-11-03 콩] 다만 이 알약은 이제 🖼️ 배경판의 표를 접고 펴는 단추예요
           (script_realtime.js 의 toggleBoardFold). 그래서 눌립니다. */
        b.classList.add("dock-inline");
        b.removeAttribute("aria-expanded");
        delete b.dataset.dock;
        b.disabled = false;
        return;
      }
      if (d.modal) { b.removeAttribute("aria-expanded"); return; }   // 가운데 창은 판을 안 만듭니다
      if (d.panel) return;   // 남의 판을 같이 쓰는 알약 (수다방)

      /* 판 */
      const p = document.createElement("div");
      p.className = "dock-panel" + (d.drag ? " can-drag" : "");
      p.id = "dock-panel-" + d.id;
      p.hidden = true;
      p.style.setProperty("--dock-h", Math.round(BASE_H * d.size) + "px");
      p.innerHTML =
        (d.resize ? `<div class="dock-grip" data-dock-grip="${d.id}"
                          role="separator" aria-orientation="horizontal"
                          title="위로 끌면 커져요 · 두 번 누르면 원래대로"></div>` : "") +
        `<div class="dock-head">
           <span class="dock-title">${d.label}</span>` +
        (d.note ? `<span class="dock-note">— ${d.note}</span>` : "") + `
           <button type="button" class="dock-x" data-dock-close="${d.id}"
                   aria-label="${d.label} 닫기" title="닫기">✕</button>
         </div>
         <div class="dock-body" id="dock-body-${d.id}"></div>`;
      host.appendChild(p);
    });
  }

  /* =====================================================================
     원래 있던 요소를 판 안으로 옮깁니다
     ---------------------------------------------------------------------
     ★ 새로 그리지 않고 **옮깁니다.** 붙어 있던 손가락(이벤트)과 그동안
       쌓인 내용이 그대로 따라와요. 새로 그리면 채팅의 멘션·답장·스티커가
       전부 죽습니다.
     ★ 글자수는 원래 뽀모 칸 **안**에 들어 있었습니다. 알약이 둘로
       갈렸으니 여기서 떼어 냅니다 — 떼는 순서가 중요해요.
       (뽀모를 먼저 옮기면 글자수가 딸려 들어갑니다)
     ===================================================================== */
  function relocate() {
    /* 글자수를 **먼저** 떼어 냅니다 */
    const wc = document.querySelector("#wordcount-block");
    const wcBody = el("dock-body-wc");
    if (wc && wcBody) wcBody.appendChild(wc);

    DOCK.forEach(d => {
      if (!d.move) return;
      const node = document.querySelector(d.move);
      const body = el("dock-body-" + d.id);
      if (node && body) body.appendChild(node);
    });

    /* [2026-08-21] 📢 공지 알맹이 옮기기 — **없앴습니다.**
       공지가 머리말로 올라가면서 제 가운데 창을 그대로 쓰게 됐어요.
       (예전엔 알맹이를 알약 판으로 끌어오고 겉창은 CSS 로 감췄습니다.
        styles.css 의 `.dock-mode #notice-modal{display:none}` 도 함께
        걷어냈으니, 되살릴 때는 둘을 같이 되돌려야 합니다.) */

    /* =====================================================================
       🏅 업적 — 원래 칸을 **지우지 말고 숨겨 둡니다** (고침 2026-08-12)
       ---------------------------------------------------------------------
       achvPanelHtml() 은 이렇게 돕니다.

           renderPanel();                        // #achv-panel 에 그리고
           return el("achv-panel")?.innerHTML;   // 그 알맹이를 돌려준다

       그런데 #achv-panel 은 .room-foot 안에 살고 있었습니다. 아래에서
       .room-foot 을 통째로 치우는 바람에 그릴 자리가 사라졌고,
       achvPanelHtml() 은 조용히 **빈 문자열**을 돌려줬어요.
       그래서 업적 알약이 새하얀 판으로 떴습니다.

       ★ 지우지 않고 화면 밖으로 옮겨 둡니다. script_mywork.js 의
         🏅 업적 탭도 같은 창구를 쓰므로, 살려 둬야 둘 다 삽니다.
       ===================================================================== */
    const achvBar = el("achv-bar");
    if (achvBar) {
      achvBar.classList.add("dock-offstage");
      document.body.appendChild(achvBar);
    }
    const achvBody = el("dock-body-achv");
    if (achvBody && window.achvPanelHtml) achvBody.innerHTML = window.achvPanelHtml();

    /* ✍️ 글칸이 앉을 자리 — 이제 챗 하나뿐입니다 (수다방을 접었어요) */
    const 자리 = (host, id, hint) => {
      if (!host) return;
      const s = document.createElement("div");
      s.className = "dock-write";
      s.id = id;
      s.dataset.hint = hint;
      host.appendChild(s);
    };
    자리(document.querySelector("#dock-body-chat .chat-sidebar") || el("dock-body-chat"),
         "dock-write-chat", "✍️ 여기에 쓰기");
    펜앉히기();

    /* 📌 오늘 할 일 — 방 전체 진척을 알약 자리에 **글자로** 놓습니다.
       원래 줄(.room-foot)에는 전체기록·업적 알약도 함께 들어 있었는데,
       그것들은 이제 아래 알약 줄이 맡으므로 진척 칸만 꺼내 옵니다. */
    const pillTodo = el("dock-pill-todo");
    const roomTodo = el("room-todo");
    if (pillTodo && roomTodo) {
      pillTodo.innerHTML = "";
      pillTodo.appendChild(roomTodo);
      roomTodo.hidden = false;
    }
    /* 남은 껍데기는 치웁니다 — 화면 어딘가에 떠 있으면 안 되니까요 */
    document.querySelector(".room-foot")?.remove();
  }

  /* =====================================================================
     좁은 화면 — 한 번에 한 판만 (2026-08-12)
     ---------------------------------------------------------------------
     예전 세 칸 배치에는 "폭이 좁으면 창 하나만" 규칙이 있었습니다
     (body.narrow-chat-focus). 알약 줄로 오면서 그 규칙이 갈 곳을 잃었어요.
     여기서 이어 받습니다 — 좁으면 판이 화면 폭을 다 쓰고, 새로 열면
     먼저 열려 있던 판은 닫힙니다. 손바닥만 한 화면에 판 두 개를 겹쳐
     놓아 봐야 둘 다 못 읽으니까요.

     기준 너비는 script_ui.js 의 applyNarrowChatFocus() 가 정합니다.
     ===================================================================== */
  function isNarrow() {
    return document.body.classList.contains("narrow-chat-focus");
  }

  /* =====================================================================
     ✍️ 펜은 챗에 붙박입니다 (2026-08-30 — 콩. 수다방을 접으면서)
     ---------------------------------------------------------------------
     예전에는 **창은 둘, 펜은 하나** 였습니다 — #message·보내기·답장
     미리보기를 챗과 수다방이 함께 쓰느라, 판을 누를 때마다 그 물건들을
     통째로 옮겨 다녔어요(moveInput).

     ★★★ 그 이사가 **2026-08-13 한글 자소 분리 사고의 자리**였습니다.
        요소를 appendChild 로 옮기면 DOM 에서 뽑았다 다시 꽂는 것이라,
        ① 초점이 조용히 떨어지고 ② 조합(ㅂ+ㅔ→베) 중이면 IME 가 깨져
        자모가 낱개로 흩어졌습니다("베ㄹㅔ니ㅁㅣ" 의 정체).
        조합이 끝날 때까지 미루고 커서를 되살리는 장치로 막아 뒀지만,
        **위험 자체는 그대로** 남아 있었어요.

     이제 방이 하나라 옮길 일이 없습니다 — 펜은 챗 판에 그냥 있습니다.
     장치도, 위험도 함께 사라졌습니다. **고치는 것보다 없애는 쪽이
     낫다**는 이 방의 방침이 또 한 번 통한 자리예요.
     ===================================================================== */
  const 펜 = ["reply-preview-bar", "mention-dropdown"];

  /** 글칸 식구를 챗 판의 제자리에 한 번 앉힙니다 */
  function 펜앉히기() {
    const host = el("dock-write-chat");
    if (!host) return;
    펜.forEach(id => { const n = el(id); if (n) host.appendChild(n); });
    const ia = document.querySelector(".input-area");
    if (ia) host.appendChild(ia);
    delete host.dataset.empty;
  }

  /* "그 방이 지금 보이나?" — 안 읽음을 셀 때 씁니다.
     [2026-08-30] 수다방이 사라져 물어볼 방이 챗 하나뿐입니다. */
  window.dockSeeing = () => _open.has("chat");

  /* =====================================================================
     판 높이 늘이기 — 챗과 수다방만 (2026-08-12)
     ---------------------------------------------------------------------
     대화가 길어지면 더 보고 싶고, 조용하면 자리만 먹습니다.
     머리말 **위 가장자리**를 잡고 위로 끌면 커져요. 판은 바닥에 붙어
     자라므로 위로 끄는 것이 곧 "키우기" 입니다.

     ★ 지금 높이보다 **작아지지는 않습니다.** 더 줄이면 말풍선 두어 줄만
       남아서 읽을 수가 없어요. 두 번 누르면 원래 높이로 돌아갑니다.
     ===================================================================== */
  const H_KEY = "dockH";

  function baseH(pid) {
    const d = DOCK.find(x => x.id === pid);
    return Math.round(BASE_H * (d ? d.size : 1));
  }
  /* CSS 의 max-height 와 같은 값이어야 합니다 — 어긋나면 끌리는 대로
     안 커지고 어중간한 데서 멎어 고장 난 것처럼 보여요. */
  /* 판 높이의 천장.
     ★★ styles.css 의 `.dock-panel{ max-height: calc(100vh - 190px) }` 와
       **같은 값**이어야 합니다. 여기가 더 크면 CSS 가 조용히 잘라내서,
       끌어도 안 늘어나는 것처럼 보여요.
     ★★★ [2026-08-22] 판 배율이 끼어들면서 나누기가 하나 붙었습니다.
       화면 단위(100vh)는 zoom 을 모릅니다 — 130% 로 키우면 `100vh` 가
       1.3 배로 그려져 화면 밖으로 나가요. 그래서 CSS 쪽도 배율로
       나눠 뒀고, 여기도 똑같이 나눕니다. */
  function maxH() {
    const z = window.panelZoom?.() || 1;
    return Math.max(240, ((window.innerHeight || 800) - 190) / z);
  }
  function setH(pid, h) {
    const p = el("dock-panel-" + pid);
    if (!p) return;
    /* 바닥 — 보통은 기본 키 아래로 못 줄입니다(내용이 뭉개져서).
       ♪ BGM 만 예외: 영상만 남기고 줄여 두는 쓰임(작업 중 리스트가
       거슬림)이 있어서 150px 까지 내려갑니다 (2026-08-14 콩 요청) */
    const d = DOCK.find(x => x.id === pid);
    const lo = pid === "music" ? 150 : Math.round(baseH(pid) * ((d && d.minRatio) || 1));
    const v = Math.round(Math.max(lo, Math.min(maxH(), h)));
    p.style.setProperty("--dock-h", v + "px");
    return v;
  }
  function loadH(pid) {
    const v = Number(window.AppStore?.getItem(H_KEY + ":" + pid) || 0);
    return Number.isFinite(v) && v > 0 ? v : baseH(pid);
  }
  function saveH(pid, h) {
    try { window.AppStore?.setItem(H_KEY + ":" + pid, String(h)); } catch (e) {}
  }
  function clearH(pid) {
    try { window.AppStore?.removeItem(H_KEY + ":" + pid); } catch (e) {}
    setH(pid, baseH(pid));
  }

  /** 알약의 눌린 표시를 지금 상태에 맞춥니다 (수다방은 탭까지 봅니다) */
  function syncPills() {
    DOCK.forEach(d => {
      if (d.inline || d.modal) return;
      el("dock-pill-" + d.id)?.setAttribute(
        "aria-expanded", _open.has(panelOf(d.id)) ? "true" : "false");
    });
    /* ⏱️ 내려뒀지만 방에는 있는 상태 — 알약에 옅은 참여 표시.
       판이 닫혀 보여도 "나 아직 방에 있구나" 를 알약이 말해 줍니다. */
    el("dock-pill-proom")?.classList.toggle(
      "joined", !!window.imInProom?.() && !_open.has("proom"));
    /* 🍅 개인 뽀모도 같은 결로 (2026-09-10 — 콩).
       ★ 여기서 class 를 직접 만지지 않고 **뽀모 쪽에 맡깁니다.**
         남은 시간·단계를 아는 것은 저쪽뿐이라, 이쪽에서 반쪽만 그리면
         글자와 배경이 어긋나요. 여닫는 순간 바로 맞으라고 부를 뿐입니다.
       ★ 뽀모방(proom)은 반대로 dock 이 class 를 붙입니다 — 그건 "방에
         있나"를 dock 이 알 수 있어서예요. 둘이 달라 보여도 각자 아는
         쪽이 맡는다는 원칙은 같습니다. */
    window.paintPomoPill?.();
  }

  /* =====================================================================
     여닫기
     ===================================================================== */
  /* [2026-10-27 콩] 🗂️ 나의 작업 알약 — 가운데 창이 **열려 있는 동안** 다른 알약처럼 붉게 (aria-expanded).
     창은 style.display 로 열고 닫히니 그 속성을 지켜봅니다. */
  (function () {
    const m = el("mywork-modal"), pill = el("dock-pill-mywork");
    if (!m || !pill) return;
    const sync = () => pill.setAttribute("aria-expanded", m.style.display && m.style.display !== "none" ? "true" : "false");
    new MutationObserver(sync).observe(m, { attributes: true, attributeFilter: ["style"] });
    sync();
  })();

  function open(id) {
    const d = DOCK.find(x => x.id === id);
    if (!d) return;

    /* 📓 전체 기록은 가운데 창 — 판을 안 씁니다.
       ★ 다른 판은 닫지 않습니다. 가운데 창이 뜬 동안 뒤에 뽀모가
         켜져 있어도 아쉬울 게 없어요. */
    if (d.modal) { (typeof d.modal === "string" ? window[d.modal] : window.openWcAll)?.(); return; }

    const pid = panelOf(id);
    /* 🖥 문이 닫힌 방은 어디서 불러도 열리지 않습니다 */
    if (d.gate && !window[d.gate]?.()) return;

    /* 같은 알약을 다시 누르면 닫힙니다 */
    if (_open.has(pid)) { close(pid); return; }

    const p = el("dock-panel-" + pid);
    if (!p) return;

    /* 좁은 화면이면 먼저 열려 있던 판을 접습니다 */
    if (isNarrow()) [..._open].forEach(o => { if (o !== pid) close(o); });

    p.hidden = false;
    _open.add(pid);
    if (d.resize) setH(pid, loadH(pid));       // 늘려·줄여 뒀던 키를 되살립니다
    /* 자리 — 놓아둔 곳이 있으면 거기, 없으면 제 알약 위 */
    place(pid, (d.drag && loadPos(pid)) || defaultPos(pid, id));
    raise(pid);                      // 방금 연 것이 맨 위로
    syncPills();
    document.getElementById("dock")?.setAttribute("data-open", [..._open].join(" "));

    /* 판마다 열 때 해줄 일 */
    if (pid === "achv") {
      const body = el("dock-body-achv");
      if (body && window.achvPanelHtml) body.innerHTML = window.achvPanelHtml();
      /* 제목이 두 줄이었습니다 — 판 머리말 "🏅 업적" 과 그 바로 아래
         "🏅 나의 업적". 안쪽 것은 CSS 로 감추고, 거기 붙어 있던
         **개수만** 머리말로 끌어올립니다 (11 / 49 는 아까우니까요). */
      const n = body?.querySelector(".achv-head span")?.textContent || "";
      const t = el("dock-panel-achv")?.querySelector(".dock-title");
      if (t) t.innerHTML = "🏅 업적" + (n ? ` <span class="dock-count">${n}</span>` : "");
    }
    /* 판을 열면 그 방은 읽은 것으로 — 쌓여 있던 숫자를 털어 냅니다 */
    if (pid === "chat") { window.markChatRead?.("main"); window.scrollChatToBottom?.(true); }
    if (pid === "pub")    window.openPubReview?.();
    if (pid === "help")   window.openHelp?.();
    if (pid === "qna")    window.openQna?.();
    if (pid === "sroom")  window.openSroom?.();
    if (pid === "groom")  window.openGroom?.();
    if (pid === "proom")  window.openProom?.();

    /* =====================================================================
       ★★★ 빈 판 지킴이 (2026-08-30 — 콩 신고 "뽀모방이 이렇게만 뜨고 있어")
       ---------------------------------------------------------------------
       판을 채우는 파일이 안 실렸거나 도중에 죽으면, 위 `window.openXxx?.()`
       가 **조용히 아무 일도 안 합니다.** 그러면 머리말만 있고 속이 텅 빈
       판이 떠요 — 사람은 "고장인지 원래 그런지" 알 길이 없습니다.
       (실제로 캐시에 옛 index.html 이 남아 뽀모방이 빈 채로 떴습니다.)

       ★ 이 지킴이는 **고쳐 주지 않습니다.** 다만 조용한 고장을 말이 되게
         바꿔요 — 무엇이 없는지 이름까지 적어 줍니다.
       ★ 판을 여는 함수가 비동기라 조금 늦게 채워질 수 있어서, 한 박자
         뒤에 봅니다. 그때까지도 비어 있으면 진짜 안 온 것입니다.
       ===================================================================== */
    {
      const 채우는것 = { pub: "openPubReview", help: "openHelp", qna: "openQna",
                        sroom: "openSroom", groom: "openGroom", proom: "openProom" }[pid];
      if (채우는것) setTimeout(() => {
        const body = el("dock-body-" + pid);
        if (!body || body.childElementCount > 0) return;
        body.innerHTML =
          `<div class="dock-blank">
             <b>이 판을 준비하지 못했어요.</b>
             <span>새로고침해 보세요 — 그래도 그러면 방장에게 알려 주세요.</span>
             <code>${채우는것} 없음</code>
           </div>`;
      }, 400);
    }

    /* 보고 있는 동안에는 표시를 지웁니다.
       ★ ⏱️ 뽀모방만 빼요 — 거기 배지는 "안 읽은 글" 이 아니라 **인원**이라,
         내가 들어가 있다고 지우면 안 됩니다 (3명인데 0으로 바뀌어 버려요). */
    if (id !== "proom") badge(id, 0);
    dot(id, false);
    if (NEW_BOARDS.indexOf(id) >= 0) 봤다(id, _newAt[id] || Date.now());
  }

  /** 하나만 닫기 — **판** id 를 받습니다.
      ★ 나가기 (2026-08-30 — 콩 "습관처럼 창을 내리는 멤버가 많아"):
        뽀모방은 **내리기와 나가기가 다른 일**입니다. 알약으로 내리면
        방엔 남고(시계·토마토·알림음 계속), ✕ 를 눌러야 나가져요.
        다른 판들은 이 구분이 없습니다 — 나가기 인자를 무시해요. */
  function close(id, 나가기) {
    const pid = panelOf(id);
    const p = el("dock-panel-" + pid);
    if (p) p.hidden = true;
    setTimeout(syncBadges, 0);      // 닫으면 다시 쌓이기 시작합니다
    _open.delete(pid);
    /* ⚙️ 비밀방은 닫으면 듣기를 끊습니다 — 안 끊으면 창을 닫아도 통신이
       이어지고, 무엇보다 명단에서 빠진 뒤에도 잠깐 들립니다 */
    if (pid === "sroom") window.closeSroom?.();
    if (pid === "groom") window.closeGroom?.();   // 내려도 방엔 남습니다 — 듣기는 화공을 끌 때 끊깁니다
    /* 🎧 [2026-09-21 — 콩] 게시판도 같습니다. 여태 한 번 열면 그 세션 내내
       듣고 있었어요 — 끊겼다 붙을 때마다 그 게시판을 통째로 다시 받았습니다.
       특히 🏢 품평은 **안 시드는** 자리라 계속 자랍니다.
       ★ 비밀방이 이미 이렇게 하고 있었어요. 같은 길을 씁니다. */
    if (pid === "pub")  window.closePubReview?.();
    if (pid === "help") window.closeHelp?.();
    if (pid === "qna")  window.closeQna?.();
    /* ⏱️ 뽀모방 — 알약으로 내리면 방에 남고, ✕ 라야 나갑니다.
       (예전엔 어느 쪽이든 나가져서, 습관처럼 창을 내린 멤버가
        영문도 모르고 퇴장당했어요 — 콩 2026-08-30) */
    if (pid === "proom") {
      if (나가기) window.closeProom?.();
      else window.hideProom?.();
    }
    syncPills();
    const dock = document.getElementById("dock");
    if (!dock) return;
    if (_open.size) dock.setAttribute("data-open", [..._open].join(" "));
    else dock.removeAttribute("data-open");
  }

  /** 전부 닫기 — 방을 나갈 때라, 뽀모방도 진짜 나가기입니다 */
  function closeAll() {
    [..._open].forEach(pid => close(pid, true));
    /* ★ 뽀모방을 **내려둔** 사람은 _open 에 없어서 위 고리가 못 닿습니다.
       내려둔 채 참여 중이면 여기서 마저 내보내요. */
    if (window.imInProom?.()) window.closeProom?.();
    DOCK.forEach(d => {
      const p = el("dock-panel-" + panelOf(d.id));
      if (p) p.hidden = true;
    });
    _open.clear();
    syncPills();
    document.getElementById("dock")?.removeAttribute("data-open");
  }

  /** 스쳐 보는 판만 닫기 — 바깥을 눌렀을 때 */
  function closeGlances() {
    [..._open].forEach(pid => {
      const d = DOCK.find(x => panelOf(x.id) === pid && !x.panel);
      if (d && !d.stay) close(pid);
    });
  }

  /** 안 읽음 숫자 — 0 이면 감춥니다 (챗·수다방) */
  function badge(id, n) {
    const b = el("dock-badge-" + id);
    if (!b) return;
    const v = Math.max(0, Number(n) || 0);
    b.textContent = v > 99 ? "99+" : String(v);
    b.classList.toggle("hidden", v === 0);
  }
  window.dockBadge = badge;

  /** 붉은 점 — 개수 없이 "새 것 있음" 만 (공지) */
  function dot(id, on) {
    el("dock-dot-" + id)?.classList.toggle("hidden", !on);
  }
  window.dockDot = dot;

  /* =====================================================================
     🔴 새 글 빨간 점 — 🏢 출판사 품평 · 🆘 살려주세요 · ♪ BGM (2026-08-17)
     ---------------------------------------------------------------------
     [무엇을 하나] 공지처럼, 안 본 새 글이 있으면 알약에 붉은 점이 뜹니다.
     판을 열면 사라져요. 개수는 세지 않습니다 — 게시판은 "몇 개" 보다
     "새 게 있나" 가 궁금한 자리라, 숫자는 도리어 부담이 됩니다.

     [★ 왜 게시판을 통째로 구독하지 않았나 — 여기가 핵심입니다]
     가장 쉬운 길은 세 게시판을 입장할 때부터 듣게 하는 것이었습니다.
     그런데 품평(pubreview)과 살려주세요(help)는 **판을 열 때에만**
     듣도록 일부러 그렇게 짜 두었어요. 안 여는 사람에게는 한 글자도
     안 보내려고요. 점 하나 띄우자고 이걸 풀면, 방에 들어온 **모든**
     사람이 매번 게시판 전체를 내려받습니다. 8월에 통신량이 15일 만에
     4.87GB 까지 갔던 걸 생각하면 그 반대로 가야 합니다.

     [그래서 — 표식만 봅니다]
     newmark/{게시판} 에 **마지막으로 글이 올라온 시각(숫자 하나)** 만
     적습니다. 셋을 다 합쳐 60바이트 남짓이에요. 글이 올라올 때마다
     이 숫자만 오갑니다. 글 내용은 판을 열 때 받는 그대로고요.
     ★ limitToLast(1) 로 해결하려다 접었습니다 — 품평은
       pubreview/{출판사}/{글} 로 한 겹 깊어서 자식이 글이 아니라
       출판사 묶음이고, help 는 .indexOn 없이 정렬하면 **전부**
       내려받은 뒤 브라우저에서 고릅니다. 아낀 게 없어져요.

     [처음 온 기기]
     본 적 없는 기기에 점 세 개가 켜져 있으면 반가운 게 아니라 숙제입니다.
     기억이 없으면 "지금까지는 다 본 것" 으로 치고 조용히 시작해요.
     ===================================================================== */
  /* [2026-08-28] qna 를 더했습니다 — 표현 공부와 같은 이유로, 판을
     열 때만 듣는 게시판이라 표식(newmark/qna) 숫자 하나만 봅니다. */
  /* [2026-10-09 콩] files 를 더했습니다 — script_files.js 는 진작 dockMarkNew("files") 를
     찍고 있었는데 이 목록에 없어서 점이 안 켜졌어요. newmark 는 한 묶음으로 이미 듣고
     있으니 숫자 하나 더 오는 것뿐 — 통신량은 사실상 그대로입니다. 보안규칙도 $board 라 그대로. */
  const NEW_BOARDS = ["pub", "help", "music", "qna", "files", "bookrec", "news"];   // (링크 탭은 2026-11-09 자료실에 합침) · bookrec: 📚 작품 추천 (2026-11-09)
  const SEEN_KEY = (id) => "dockSeen:" + id;
  const _newAt = {};

  function 본시각(id) {
    const v = window.AppStore?.getItem(SEEN_KEY(id));
    return (v == null || v === "") ? null : (Number(v) || 0);
  }
  function 봤다(id, at) {
    try { window.AppStore?.setItem(SEEN_KEY(id), String(Number(at) || 0)); } catch (e) {}
  }
  function 새글표시(id) {
    const at = Number(_newAt[id]) || 0;
    /* 판을 보고 있으면 곧 읽은 것입니다 — 보는 앞에서 점이 켜지면 이상해요 */
    if (_open.has(panelOf(id))) { 봤다(id, at); dot(id, false); return; }
    const 본 = 본시각(id);
    if (본 === null) { 봤다(id, at); dot(id, false); return; }   // 처음 온 기기
    dot(id, at > 본);
  }

  /** 글을 올린 쪽에서 부릅니다 — "여기 새 글" 이라고 표식만 찍어요 */
  window.dockMarkNew = function (board) {
    if (NEW_BOARDS.indexOf(board) < 0) return;
    _newAt[board] = Date.now();
    /* 내가 올린 글로 내 점이 켜지면 안 되니, 내 쪽은 먼저 본 것으로 */
    봤다(board, _newAt[board]);
    dot(board, false);
    try { window.db?.ref("newmark/" + board).set(_newAt[board]); } catch (e) {}
  };

  /** 표식 듣기 — 입장한 뒤에 한 번 부릅니다 (script_core.js) */
  window.dockWatchNew = function () {
    if (!window.db || window._dockNewOn) return;
    window._dockNewOn = true;
    window.db.ref("newmark").on("value", snap => {
      const v = snap.val() || {};
      NEW_BOARDS.forEach(id => { _newAt[id] = Number(v[id]) || 0; 새글표시(id); });
    }, err => console.warn("[새 글 표식] 못 받아왔어요", err));
  };

  /* =====================================================================
     안 읽음 표시를 원래 있던 것에서 그대로 가져옵니다
     ---------------------------------------------------------------------
     채팅은 script_chat.js 가, 공지는 script_notice.js 가 이미 세고
     있습니다. 여기서 다시 세면 **두 벌이 되어 언젠가 어긋나요.**
     그쪽이 만들어 둔 표시를 지켜보다가 그대로 옮겨 적습니다.

       #chat-tab-badge-main → 💬 Chat
       #notice-dot          → 📢 공지

     ★ 판이 **열려 있는 동안**에는 표시를 지웁니다. 보고 있는데 숫자가
       쌓이면 이상하니까요.
     ===================================================================== */
  function syncBadges() {
    const 읽기 = (id) => {
      const n = el(id);
      if (!n) return 0;
      if (n.classList.contains("hidden")) return 0;
      return parseInt(String(n.textContent).replace(/\D/g, ""), 10) || 0;
    };
    /* ★ 판이 떠 있으면 대화가 보이는 것이니 곧 읽은 것입니다 */
    badge("chat", _open.has("chat") ? 0 : 읽기("chat-tab-badge-main"));
    /* [2026-10-09] 공지 붉은 점은 script_notice.js 의 paintDot 이 #dock-dot-notice 를 직접 칠합니다. */
  }

  function watchBadges() {
    ["chat-tab-badge-main"].forEach(id => {
      const n = el(id);
      if (!n) return;
      try {
        new MutationObserver(syncBadges).observe(n, {
          attributes: true, attributeFilter: ["class"], childList: true, characterData: true, subtree: true
        });
      } catch (e) {}
    });
    /* 지켜보기가 안 되는 경우를 대비해 이따금 한 번씩 맞춥니다 */
    setInterval(syncBadges, 3000);
    syncBadges();
  }

  /* =====================================================================
     손가락
     ---------------------------------------------------------------------
     ★ 머무는 판은 바깥을 눌러도 안 닫힙니다. 채팅에서 쓰던 글이 날아가는
       일을 막으려는 것이라, 이 규칙이 이 화면의 핵심입니다.
     ===================================================================== */
  /* =====================================================================
     머리말을 잡고 끌기
     ---------------------------------------------------------------------
     ★ ✕ 위에서는 안 잡힙니다 — 닫으려다 끌려가면 안 되니까요.
     ★ pointer 를 잡아 둡니다(setPointerCapture). 안 그러면 빨리 끌 때
       손가락이 판 밖으로 나가면서 끌기가 끊깁니다.
     ===================================================================== */
  let _drag = null;

  /* =====================================================================
     위 가장자리를 잡고 키우기 (챗 · 수다방)
     ---------------------------------------------------------------------
     ★ 지금 높이보다 작아지지 않습니다. 아래로 끌어도 제자리에서 멈춰요.
     ★ 늘린 키는 이 기기에 남습니다. 두 번 누르면 원래대로.
     ===================================================================== */
  let _grip = null;

  function bindResize() {
    document.addEventListener("pointerdown", (e) => {
      const g = e.target.closest?.("[data-dock-grip]");
      if (!g) return;
      const pid = g.dataset.dockGrip;
      const p = el("dock-panel-" + pid);
      if (!p) return;
      /* ★ 여기도 자를 맞춥니다 — 잰 값(화면)과 넣을 값(요소)이 다릅니다.
         안 맞추면 95% 에서 판을 잡는 순간 5% 쪼그라듭니다. */
      _grip = { pid, y: e.clientY, h: p.getBoundingClientRect().height / Z() };
      p.classList.add("resizing");
      g.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });

    document.addEventListener("pointermove", (e) => {
      if (!_grip) return;
      /* 위로 끌수록(=clientY 가 작아질수록) 커집니다.
         마우스가 움직인 거리도 화면 값이라 요소 기준으로 바꿔 줍니다 */
      setH(_grip.pid, _grip.h + (_grip.y - e.clientY) / Z());
    });

    const 놓기 = () => {
      if (!_grip) return;
      const p = el("dock-panel-" + _grip.pid);
      p?.classList.remove("resizing");
      const h = Math.round((p?.getBoundingClientRect().height || 0) / Z());
      if (h) saveH(_grip.pid, h);
      _grip = null;
    };
    document.addEventListener("pointerup", 놓기);
    document.addEventListener("pointercancel", 놓기);

    document.addEventListener("dblclick", (e) => {
      const g = e.target.closest?.("[data-dock-grip]");
      if (g) clearH(g.dataset.dockGrip);
    });
  }

  function bindDrag() {
    document.addEventListener("pointerdown", (e) => {
      const head = e.target.closest(".dock-head");
      if (!head || e.target.closest("[data-dock-close]")) return;
      const panel = head.closest(".dock-panel");
      if (!panel) return;
      const id = panel.id.replace("dock-panel-", "");
      const d = DOCK.find(x => x.id === id);
      if (!d || !d.drag) return;                 // 옮길 수 있는 판만

      const r = panel.getBoundingClientRect();
      const host = el("dock-panels").getBoundingClientRect();
      const z = Z();
      _drag = {
        id, panel,
        dx: (e.clientX - r.left) / z,
        dy: (r.bottom - e.clientY) / z,
        hostLeft: host.left / z, hostBottom: host.bottom / z
      };
      panel.classList.add("dragging");
      head.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });

    document.addEventListener("pointermove", (e) => {
      if (!_drag) return;
      const z = Z();
      place(_drag.id, {
        x: e.clientX / z - _drag.dx - _drag.hostLeft,
        y: _drag.hostBottom - (e.clientY / z + _drag.dy)
      });
    });

    const 놓기 = () => {
      if (!_drag) return;
      const p = _drag.panel;
      p.classList.remove("dragging");
      savePos(_drag.id, parseFloat(p.style.left) || 0, parseFloat(p.style.bottom) || 0);
      _drag = null;
    };
    document.addEventListener("pointerup", 놓기);
    document.addEventListener("pointercancel", 놓기);

    /* 머리말을 두 번 누르면 제자리로 — 끌다가 이상해졌을 때의 되돌리기 */
    document.addEventListener("dblclick", (e) => {
      const head = e.target.closest(".dock-head");
      if (!head) return;
      const panel = head.closest(".dock-panel");
      if (!panel) return;
      const id = panel.id.replace("dock-panel-", "");
      if (!DOCK.find(x => x.id === id)?.drag) return;
      clearPos(id);
      place(id, defaultPos(id));
    });
  }

  function bind() {
    /* ★ 판을 만지면 맨 위로. capture 로 받는 이유 —
       글칸·단추가 이벤트를 멈추더라도(stopPropagation) 여기까지는
       먼저 오기 때문입니다. 채팅 입력칸을 눌렀는데 안 올라오면
       고친 뜻이 없어요. */
    const 올리기 = (e) => {
      const p = e.target.closest?.(".dock-panel");
      if (p) raise(p.id.replace("dock-panel-", ""));
    };
    document.addEventListener("pointerdown", 올리기, true);
    document.addEventListener("focusin", 올리기, true);

    /* ♪ BGM 알약만 더블클릭이 있습니다 — 두 번 누르면 재생/일시정지.
       더블클릭은 클릭 두 번이라 그냥 걸면 판이 열렸다 닫히며 깜빡여요.
       그래서 이 알약만 250ms 기다렸다가 "한 번이면 열기"를 실행합니다.
       (음악이 없을 때는 기다릴 이유가 없으니 바로 엽니다) */
    let _musicClickTimer = null;
    let _pomoClickTimer = null;
    document.addEventListener("click", (e) => {
      const pill = e.target.closest("[data-dock]");
      if (pill) {
        const id = pill.dataset.dock;
        /* 🖥 화공방 — 화공 중이 아니면 눌러도 아무 일 없음 (판·문구·소리 모두 없음) */
        { const g = DOCK.find(x => x.id === id)?.gate;
          if (g && !window[g]?.()) return; }
        /* 🍅 [2026-09-10 — 콩] 내려둔 뽀모 알약도 두 번 누르면 멈춤/이어가기.
           BGM 과 똑같은 길입니다 (250ms 기다렸다 한 번이면 열기).
           ★ **내려두고 도는 동안에만** 이 길로 갑니다 —
             ① 판이 펴져 있으면 판 안에 ⏸ 단추가 이미 있어요. 그때까지
                250ms 를 기다리게 하면 판 여닫기가 굼떠 보입니다.
             ② 안 도는 뽀모를 두 번 눌러 봐야 멈출 것이 없습니다.
           ★ pomoRunningAny 는 **멈춰 있어도 참**입니다 — 안 그러면 한 번
             멈춘 뒤로는 두 번 눌러도 안 이어져요. */
        if (id === "pomo" && window.pomoRunningAny?.() && !_open.has("pomo")) {
          if (_pomoClickTimer) {                       // 두 번째 클릭 — 멈춤/이어가기
            clearTimeout(_pomoClickTimer);
            _pomoClickTimer = null;
            window.togglePomoRun?.();
            window.paintPomoPill?.();                  // 1초를 안 기다리고 바로 반영
            return;
          }
          _pomoClickTimer = setTimeout(() => {         // 한 번뿐이면 — 열기
            _pomoClickTimer = null;
            open(id);
          }, 250);
          return;
        }
        if (id === "music" && window.musicHasPlayer?.()) {
          if (_musicClickTimer) {                      // 두 번째 클릭 — 일시정지 토글
            clearTimeout(_musicClickTimer);
            _musicClickTimer = null;
            window.musicTogglePlay?.();
            return;
          }
          _musicClickTimer = setTimeout(() => {        // 한 번뿐이면 — 열기
            _musicClickTimer = null;
            open(id);
          }, 250);
          return;
        }
        open(id);
        return;
      }

      const x = e.target.closest("[data-dock-close]");
      if (x) { close(x.dataset.dockClose, true); return; }   // ★ ✕ 는 진짜 나가기

      if (!_open.size) return;
      /* 판 안을 누른 것이면 아무것도 닫지 않습니다 */
      if (e.target.closest(".dock-panel")) return;
      /* 바깥을 눌렀을 때 — **스쳐 보는 판만** 닫습니다.
         머무는 판(챗·수다방…)은 그대로예요. 여럿이 열려 있어도
         각자 제 규칙을 지킵니다. */
      closeGlances();
    });

    /* =====================================================================
       ★★★ [사고 2026-08-22 — 콩] 판이 **오른쪽으로만** 새던 이유
       ---------------------------------------------------------------------
       "왼쪽으로는 막혀서 안 넘어가는데 오른쪽으로는 일정 부분 새어 버려."

       clampPos 의 두 한계가 서로 다른 성질이라 그렇습니다 —
         왼쪽 한계 = EDGE(8px)          → **창 너비와 무관**. 늘 맞음.
         오른쪽 한계 = hostW − 판너비 − EDGE → **창 너비에 달림.**
       자리는 기기에 저장되는데(POS_KEY), 창이 좁아지거나 판이 커진 뒤에
       **다시 가두는 곳이 아무 데도 없었습니다.** 그래서 넓을 때 오른쪽
       끝에 뒀던 판이 창을 줄이면 그대로 화면 밖으로 나갑니다.
       왼쪽은 8px 이 어떤 너비에서도 유효하니 티가 안 났고요.

       ★ 한계가 **한쪽만 창 크기에 달려 있으면**, 창이 바뀔 때 다시 재는
         손이 반드시 있어야 합니다.
       ===================================================================== */
    let _가둘까 = null;
    window.addEventListener("resize", () => {
      clearTimeout(_가둘까);
      _가둘까 = setTimeout(reclampAll, 120);   // 끄는 내내 말고 멈췄을 때
    });

    /* 넓다가 좁아지면 여러 판이 겹쳐 남습니다 — 맨 위 하나만 남깁니다 */
    window.addEventListener("resize", () => {
      if (!isNarrow() || _open.size < 2) return;
      const 남길 = [..._open].sort((a, b) =>
        (Number(el("dock-panel-" + a)?.style.zIndex) || 0) -
        (Number(el("dock-panel-" + b)?.style.zIndex) || 0)).pop();
      [..._open].forEach(o => { if (o !== 남길) close(o); });
    });

    /* Esc 는 어느 판이든 닫습니다 — 빠져나갈 길은 늘 있어야 하니까요.
       ★ 다만 글을 쓰는 중이면 한 번은 봐줍니다 (실수로 날리지 않게) */
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !_open.size) return;
      const t = document.activeElement;
      const 쓰는중 = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA") && t.value;
      if (쓰는중) { t.blur(); return; }
      closeAll();
    });
  }

  function start() {
    build();
    try { window.repaintNoticeDot?.(); } catch (e) {}   // [2026-10-09] 공지 붉은 점
    relocate();
    bind();
    bindDrag();
    bindResize();
    watchBadges();
    syncPills();
    /* 처음에는 다 닫아 둡니다 — 카드가 제일 넓게 보이는 상태 */
    closeAll();
    console.log("[dock] 알약 " + DOCK.length + "개 준비 완료");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  /* [2026-10-09] 옆 탭(script_sidetabs.js)이 판 대신 읽어 줄 때 — 붉은 점을 끄고 '봤다' 를 적습니다 */
  window.dockSeen = (id) => { dot(id, false); if (NEW_BOARDS.indexOf(id) >= 0) 봤다(id, _newAt[id] || Date.now()); };
  window.dockOpen  = open;
  window.dockClose = closeAll;
  window.dockCloseOne = close;
  window.dockOpened = () => [..._open];
  window.DOCK_LIST = DOCK;
})();
