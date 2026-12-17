/* TheMagam © 링가링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_groom.js — 🖥 화공방 (2026-12-01, 콩)

   [무엇인가]
   화면 공유(화공)를 켠 사람들만 들어오는 대화방. 화공을 켜는 순간 자동으로
   "입장" 되고, 끄면 나갑니다. 알약은 챗과 뽀모방 사이에 늘 있지만,
   화공 중이 아닌 사람이 눌러도 **아무 일도 일어나지 않습니다.**
   (콩: "이거 뭐야 싶게")

   [모양] 비밀방(script_sroom.js)과 같은 판·같은 글칸·같은 스티커·그림·반응.
   그쪽 파일을 이름만 바꿔 옮겼고, 명단(승인) 대신 "지금 내가 화공 중인가" 가
   문지기입니다. 화면 클래스(sr-)는 그대로 씁니다 — 모양을 한 몸으로 두려고요.

   ★★ 잠금은 화면이 아니라 보안규칙이 합니다
       gongallow/{uid} = "닉"   ← 화공을 켜면 내가 적고, 끄거나 연결이 끊기면
                                  지워집니다 (onDisconnect).
       groom/{id} = { user, msg, time }
       greactions/{글}/{이모지}/{닉} = true
   규칙은 gongallow/{내 uid} 가 있는 사람만 groom 을 읽고 쓰게 합니다.
   (규칙은 uid 만 알 수 있어서, 화공 여부를 uid 로 적어 둔 노드가 필요해요.)

   ★ 글은 **그날 것만** 보입니다 — 내가 들어오기 전에 올라온 오늘 글도 보이고,
     어제 이전 글은 자정 청소(자정방청소)가 지웁니다. 쿼리도 오늘 0시부터만 받아요.
   ★ 새 글 숫자 배지는 화공 중(=입장 중)이고 판이 닫혀 있을 때만 붙습니다.
   ★ 판을 내려도(알약) 방엔 남아 듣습니다. 화공을 끄면 듣기도 끊깁니다.
   ===================================================================== */
(function () {
  "use strict";
  let _groomPin = 0;          // 열 때 바닥에 붙여 두는 시한 (아래 groom바닥으로 참고) — 맨 위에 둡니다

  const GROOM_MAX  = 400;          // 한 번에 들고 있는 줄 수
  const GROOM_LEN  = 2000;         // 한 줄 최대 글자
  /* 🔤 글씨 크기 — 이 판에서만 씁니다 (기기별로 기억) */
  const GROOM_FS_KEY = "groomFont";
  const GROOM_FS_MIN = 11, GROOM_FS_MAX = 20, GROOM_FS_DEF = 13;

  let _groomRef = null;
  let _groomRows = [];
  let _groomOk = false;            // 지금 내가 화공 중(=입장 중)인가
  let _groomBound = false;
  let _groomBusy = false;
  const GROOM_SEEN_KEY = "groomSeenT";   // 마지막으로 읽은 글의 시각 — 기기에 남겨서, 화공을 껐다 켜도 읽은 글은 다시 안 셉니다
  let _groomSeen = Number(window.AppStore?.getItem(GROOM_SEEN_KEY)) || 0;
  let _groomOpen = false;          // 판이 펼쳐져 있나
  let _groom틀 = "";               // 지금 지어 둔 틀의 모양 (아래 그리기 참고)

  /* =====================================================================
     😊 반응 · ↩ 답글 (2026-08-30 — 콩. 수다방을 접으면서 옮겨 왔습니다)
     ---------------------------------------------------------------------
     ★★★ 반응을 **`reactions` 에 안 넣습니다.** 챗이 쓰는 그 노드는
        읽기가 **누구에게나 열려** 있어요. 거기 넣으면 "어느 비밀방 글에
        반응이 몇 개 붙었나" 가 방 밖에서도 보입니다. 글자는 안 새도
        **오갔다는 사실**이 새는 것이고, 이 방은 그걸 감추려고 만든
        자리예요 (붉은 점을 일부러 안 다는 것과 같은 이유 — 위 주석).
        → `greactions` 를 따로 파고 **groom 과 똑같이** 잠급니다.

     ★ 답글은 글에 `replyTo` 칸을 하나 얹습니다. 원문이 지워져도(자정
       청소) 인용은 남아요 — 그 편이 대화가 안 끊깁니다.
     ===================================================================== */
  const GROOM_반응 = [
    { id: "heart", emoji: "❤️", label: "하트" },
    { id: "up",    emoji: "👍", label: "따봉" },
    { id: "laugh", emoji: "😂", label: "웃김" },
    { id: "wow",   emoji: "😮", label: "놀람" },
    { id: "sad",   emoji: "🥹", label: "뭉클" },
    { id: "fire",  emoji: "🔥", label: "불타오르네" }
  ];
  const GROOM_반응맵 = Object.fromEntries(GROOM_반응.map(r => [r.id, r]));

  let _srReactRef = null;
  let _srReact = {};               // { 글키: { 반응id: { 닉: true } } }
  let _sr답할것 = null;            // { key, user, msg } — 지금 답글 다는 대상

  /* ↗ 따로 창(script_srpop.js)으로 판을 옮겨 두면 이 문서에는 없습니다 —
     그 창의 문서도 함께 봅니다. 옮기는 것이지 새로 그리는 게 아니라서
     글칸·손가락은 그대로예요 (2026-10-02 콩). */
  const el = (id) => document.getElementById(id) || window.srpopDoc?.()?.getElementById(id) || null;
  const esc = (s) => (window.escapeHtml ? window.escapeHtml(String(s ?? "")) : String(s ?? ""));

  /* ★ script_core.js 의 myNick 은 최상위 let 이라 window 에 안 붙습니다.
     이 방에서 여러 번 데인 자리예요 (자료실·Work Log 도 같은 함수를 둡니다). */
  function groomMe() {
    try { if (typeof myNick === "string" && myNick) return myNick; } catch (e) {}
    return window.myNick || "";
  }
  function groomUid() {
    try { return firebase.auth().currentUser?.uid || ""; } catch (e) { return ""; }
  }

  function 때(t) {
    const d = new Date(Number(t) || Date.now());
    const h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
    return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${m}`;
  }

  /* =====================================================================
     입장 — 지금 화공 중인가
     ★ 화면의 문지기는 "내가 지금 화공 중인가" 하나뿐입니다. 진짜 잠금은
       보안규칙(gongallow)이 겁니다 — 화면을 우회해도 못 읽어요.
     ===================================================================== */
  function groom들었나() {
    return !!window.isScreenSharing?.();
  }

  /* =====================================================================
     그리기
     ===================================================================== */

  /* =====================================================================
     💬 말풍선 (2026-08-30 — 콩 "카톡처럼 보이게, 스티커도")
     ---------------------------------------------------------------------
     ★★★ 챗의 렌더러(renderChatMessage)를 **안 빌립니다.** 그쪽 말풍선에는
        반응 단추가 박혀 있고, 그 단추는 공개된 `reactions` 노드를 씁니다.
        빌려 쓰는 순간 비밀방 반응이 방 밖에서 보여요 — 방금 greactions 로
        따로 잠가 둔 뜻이 통째로 무너집니다. 그래서 겉모습만 같게 짓고
        속은 이 방 것으로 둡니다.
     ★ 스티커·프사·닉색은 **함수만 빌립니다** — 그건 그리는 일만 하고
       서버를 안 건드려서 새는 것이 없어요.
       · window.stickerHtml    `[[스티커:id]]` → 그림
       · window.chatAvatarHtml 프사
       · window.nickColorStyle 각자 고른 닉네임 색
     ===================================================================== */

  /** 이모지 한 글자인가 — 그러면 말풍선 없이 크게 놓습니다 */
  function 이모지하나(t) {
    if (!t || t.trim() !== t) return false;
    try {
      if (typeof Intl !== "undefined" && Intl.Segmenter) {
        const 조각 = [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(t)];
        if (조각.length !== 1) return false;
        return /\p{Emoji}/u.test(조각[0].segment) && !/^[0-9#*]$/.test(조각[0].segment);
      }
    } catch (e) {}
    return /^(\p{Emoji_Presentation}|\p{Extended_Pictographic})(‍(\p{Emoji_Presentation}|\p{Extended_Pictographic})|️|⃣)*$/u.test(t);
  }

  /** @내이름 이 불렸나 — 챗과 같은 뜻입니다 */
  function 나를불렀나(t) {
    const 나 = groomMe();
    if (!나 || !t) return false;
    try { return window.msgContainsMyMention?.(t) === true; } catch (e) {}
    return String(t).includes("@" + 나);
  }

  const 날키 = (t) => {
    const d = new Date(Number(t) || Date.now());
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  };

  /** 한 줄 — 앞줄(전)을 보고 묶을지 정합니다 */
  function groom줄HTML(r, 전) {
    const 내것 = r.user === groomMe();

    /* 📅 날짜가 바뀌면 가로줄 하나 — 카톡의 그 줄입니다 */
    let 날줄 = "";
    if (!전 || 날키(전.time) !== 날키(r.time)) {
      const d = new Date(Number(r.time) || Date.now());
      날줄 = `<div class="sr-date"><span></span>
        <b>${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일</b><span></span></div>`;
    }

    /* 같은 사람이 5분 안에 잇달아 말하면 이름·프사를 생략하고 붙입니다.
       ★ 날짜가 바뀌었으면 묶지 않습니다 — 줄 아래위로 갈라져야 하니까요. */
    const 묶음 = !날줄 && 전 && 전.user === r.user &&
                 Math.abs(Number(r.time) - Number(전.time)) < 5 * 60 * 1000;

    /* ↩ 답글 인용 — 원문이 자정 청소로 지워져도 이건 남습니다 */
    const 인용 = r.replyTo ? `
      <div class="sr-quote" data-groom-goto="${esc(r.replyTo.key || "")}" title="원문으로">
        <b>↪ ${esc(r.replyTo.user || "")}</b>
        <span>${esc(r.replyTo.msg || "")}</span>
      </div>` : "";

    /* 🖼 스티커 · 😀 큰 이모지 — 둘 다 말풍선 옷을 벗깁니다 */
    const 스티커 = window.stickerHtml?.(r.msg) || "";
    const 큰이모지 = !스티커 && 이모지하나(r.msg);
    const 불렸나 = !내것 && 나를불렀나(r.msg);
    const 풍선칸 = "sr-bubble" + (스티커 ? " sticker" : 큰이모지 ? " emoji" : "")
                 + (불렸나 ? " mention" : "");
    /* [2026-09-11 — 콩] 주소를 눌러서 열 수 있게.
       ★ 챗이 쓰던 함수를 그대로 빌립니다 (script_chat.js: linkifyEscaped).
         같은 일을 두 곳에 적으면 언젠가 한쪽만 고쳐져요.
       ★ 이 한 줄로 **그림 주소가 그림으로 펼쳐지는 것까지** 따라옵니다 —
         🖼 그림 보내기가 "주소를 글로 보내는" 방식인 이유가 이것입니다.
       ★ 반드시 esc() 로 먼저 막은 뒤에 링크만 되살립니다 (태그 주입 불가). */
    const 속 = 스티커 || (window.linkifyEscaped?.(esc(r.msg)) ?? esc(r.msg));

    /* 프사 — 남의 말에만, 묶이지 않은 첫 줄에만 (카톡과 같은 결) */
    const 프사 = (!내것 && !묶음)
      ? (window.chatAvatarHtml?.(r.user, "") || `<div class="sr-ava-x">✍️</div>`)
      : `<div class="sr-ava-gap"></div>`;

    return `${날줄}
      <div class="sr-row${내것 ? " mine" : ""}${묶음 ? " grouped" : ""}"
           data-groom-key="${esc(r.id)}">
        ${내것 ? "" : 프사}
        <div class="sr-body">
          ${(내것 || 묶음) ? "" :
            `<div class="sr-who" data-name-of="${esc(r.user)}"${window.nickColorStyle?.(r.user) || ""}>${esc(r.user)}</div>`}
          ${인용}
          <div class="sr-line">
            <div class="${풍선칸}">${속}</div>
            <div class="sr-t">${esc(때(r.time))}</div>
            <span class="sr-tools">
              <button type="button" data-groom-react="1" aria-label="반응" title="반응 남기기">☺</button>
              <button type="button" data-groom-reply="1" aria-label="답글" title="답글">↩</button>
            </span>
          </div>
          ${groom반응줄HTML(r.id)}
        </div>
      </div>`;
  }

  /** 그 글에 붙은 반응 알약들 — 아무도 안 눌렀으면 줄 자체가 없습니다 */
  function groom반응줄HTML(키) {
    const 것 = _srReact[키];
    if (!것) return "";
    const 나 = groomMe();
    const 알약 = GROOM_반응.map(({ id, emoji }) => {
      const 누구 = 것[id];
      const n = 누구 ? Object.keys(누구).length : 0;
      if (!n) return "";
      const 내가 = !!(나 && 누구[나]);
      return `<button type="button" class="sr-react${내가 ? " on" : ""}"
                      data-groom-toggle="${id}" title="${esc(Object.keys(누구).join(", "))}"
              >${emoji} ${n}</button>`;
    }).join("");
    return 알약 ? `<div class="sr-reacts">${알약}</div>` : "";
  }

  /* ★ [고침 2026-08-29 — 콩] 명단을 **가로로** 늘어놓습니다.
     세로로 한 줄씩 쌓으면 사람이 늘 때마다 대화가 밀려 내려가요.
     이름표(칩)로 옆으로 흐르게 두면 열 명이 넘어도 두어 줄에 들어갑니다.
     ★ "들어올 수 있는 사람" 이라는 머리글도 뺐습니다 — 👥 하나로 뜻이
       통하고, 좁은 판에서 한 줄은 큰 자리예요. */
  function groom글씨() {
    const v = Number(window.AppStore?.getItem(GROOM_FS_KEY));
    return Number.isFinite(v) && v >= GROOM_FS_MIN && v <= GROOM_FS_MAX ? v : GROOM_FS_DEF;
  }
  function groom글씨바꾸기(d) {
    const v = Math.max(GROOM_FS_MIN, Math.min(GROOM_FS_MAX, groom글씨() + d));
    try { window.AppStore?.setItem(GROOM_FS_KEY, String(v)); } catch (e) {}
    /* ★★ 여기서 **다시 그리지 않습니다.** CSS 값 하나만 갈아 끼워요.
       다시 그리면 글칸이 새로 태어나 쓰던 글과 커서가 날아갑니다. */
    const 판 = el("dock-body-groom")?.querySelector(".sr-board");
    if (판) 판.style.setProperty("--sr-fs", v + "px");
    const 숫 = el("groom-fs");
    if (숫) 숫.textContent = v;
  }

  /* =====================================================================
     ★★★ [고침 2026-08-29 — 콩] 틀은 한 번만 짓고, 줄만 갈아 끼웁니다
     ---------------------------------------------------------------------
     [무슨 일이 있었나]
     콩: "엔터쳐서 대화 하나 날리고 나면 커서가 날아가서 연속으로 치기가
          어려워." — 글을 보내면 서버가 알려주고, 그때 판 **전체**를
     다시 그렸습니다. 그러면 <textarea> 가 통째로 새로 태어나요. 커서는
     물론이고 초점도 사라집니다.

     ★ 남이 글을 보내도 똑같이 일어났습니다. 게다가 그 순간 내가 한글을
       **조합 중이었다면 그것까지 날아가요** — 2026-08-13 자소 분리 사고와
       같은 집안입니다. 그때 얻은 교훈이 이거였어요:
       **글 쓰는 칸은 다시 만들지 말 것.**

     [그래서]
       · groom틀짓기() — 판의 뼈대를 짓습니다. 모양이 달라질 때만 부릅니다.
       · groom줄그리기() — .sr-log 속만 갈아 끼웁니다. 글칸은 안 건드려요.
     "모양이 달라졌나" 는 _groom틀 에 적어 두고 견줍니다.
     ===================================================================== */
  function groom틀모양() {
    return String(_groomOk);
  }

  function groom틀짓기() {
    const box = el("dock-body-groom");
    if (!box) return;
    _groom틀 = groom틀모양();

    if (!_groomOk) { box.innerHTML = ""; return; }

    /* ★★ 아래 글 쓰는 칸은 **제 것**입니다 (#groom-in).
       챗·수다방의 글칸을 옮겨 오지 않아요 — 그 이사가 2026-08-13
       한글 자소 분리 사고의 자리였습니다 (맨 위 머리말 참고).
       ※ 화면에 그려지는 조각에는 옛 이름을 적지 않습니다. 검사가
         "옛 얼개가 돌아왔나" 를 글자로 훑거든요. */
    box.innerHTML = `
      <div class="sr-board" style="--sr-fs:${groom글씨()}px">
        <div class="sr-top">
          <span class="sr-sp"></span>
          <!-- 🔤 글씨 크기 — 이 판에서만, 이 기기에서만 (콩 2026-08-29) -->
          <span class="sr-fs" title="이 방의 글씨 크기 (이 기기에서만)">
            <button type="button" data-groom-font="-1" aria-label="글씨 작게">－</button>
            <b id="groom-fs">${groom글씨()}</b>
            <button type="button" data-groom-font="1" aria-label="글씨 크게">＋</button>
          </span>
        </div>
        <div class="sr-log"></div>
        <div class="sr-write">
          <!-- 🖼 스티커 — 챗과 같은 것을 씁니다. 고르기 판이 "어느 글칸에
               놓을지" 를 받도록 고쳤어요 (script_sticker.js) -->
          <!-- 🖼 그림 (2026-09-11) — 폰에는 Ctrl+V 가 없어서 이 단추가
               사진을 보내는 **유일한 길**입니다 -->
          <button type="button" class="sr-stk" id="groom-img-btn"
                  aria-label="그림 보내기" title="그림 보내기 (Ctrl+V 도 돼요)">🖼</button>
          <button type="button" class="sr-stk" id="groom-sticker-btn"
                  data-groom-sticker="1" aria-label="스티커" title="스티커">🙂</button>
          <textarea id="groom-in" class="sr-in" rows="1" maxlength="${GROOM_LEN}"
                    placeholder="여기에 적어요"></textarea>
          <button type="button" class="sr-send" data-groom-send="1"
                  aria-label="보내기" title="보내기">↑</button>
        </div>
      </div>`;
    groom줄그리기();
    /* 🖼 판을 다시 그릴 때마다 부릅니다 — 단추가 새로 생기니까요.
       (붙여넣기는 안에서 한 번만 달립니다) */
    window.imgUpAttach?.({
      folder: "sroomimg", inputId: "groom-in",
      btnId: "groom-img-btn", hostId: "dock-body-groom",
      send: () => groom보내기()
    });
  }

  /** 대화 줄만 갈아 끼웁니다 — 글칸은 손대지 않아요 (커서·조합 지킴) */

  /* ⬇️ 판을 열면 **가장 최신 대화**가 보이게 (2026-12-02 콩 — 탭을 열고 닫으면 맨 위로 올라가 버렸어요).
     닫혀 있던 판은 스크롤이 0 으로 돌아가고, 열자마자 그리면 높이가 아직 안 잡혀 있어서
     "바닥 근처였나" 판정이 빗나갑니다. 열 때 잠깐(1.5초) **바닥에 붙여 두고**, 그 사이 그려지는 줄도 바닥을 따라갑니다.
     (그림이 늦게 불러와져 키가 늘어나는 경우까지 덮으려고 몇 번 더 내립니다.) */
  function groom바닥으로() {
    _groomPin = Date.now() + 1500;
    const 내리기 = () => { const c = el("dock-body-groom")?.querySelector(".sr-log"); if (c) c.scrollTop = c.scrollHeight; };
    내리기();
    [60, 250, 700].forEach(ms => setTimeout(내리기, ms));
  }

  function groom줄그리기() {
    const 목록칸 = el("dock-body-groom")?.querySelector(".sr-log");
    if (!목록칸) return;
    /* 바닥 언저리를 보고 있었으면 새 줄을 따라 내려갑니다. 위를 읽는
       중이었으면 그 자리를 지켜요 — 남의 글에 끌려다니지 않게. */
    const 바닥 = 목록칸.scrollHeight - 목록칸.scrollTop - 목록칸.clientHeight < 60 || Date.now() < _groomPin;
    const 전 = 목록칸.scrollTop;
    목록칸.innerHTML = _groomRows.map((r, i) => groom줄HTML(r, _groomRows[i - 1])).join("")
      || `<p class="sr-empty">아직 아무 말도 없어요.</p>`;
    목록칸.scrollTop = 바닥 ? 목록칸.scrollHeight : 전;
  }

  /** 모양이 달라졌으면 틀부터, 아니면 줄만 */
  function groom그리기() {
    const box = el("dock-body-groom");
    if (!box) return;
    if (_groom틀 !== groom틀모양() || !box.querySelector(".sr-board")) groom틀짓기();
    else groom줄그리기();
  }

  /* =====================================================================
     서버 — 판을 열 때에만 듣습니다
     ===================================================================== */
  function groom듣기() {
    if (_groomRef || !window.db) return;
    /* 🧹 자정 방 청소 (콩 2026-08-30) — 어제까지의 대화를 그날 처음 여는
       사람이 쓸어냅니다. 비밀방 대화는 그날의 것 — 쌓아 두지 않아요.
       승인 멤버는 $id 쓰기 권한이 있어 규칙 변경 없이 지울 수 있습니다. */
    window.자정방청소?.("groom", "groomSweepDay");
    groom반응듣기();
    /* 오늘 0시부터만 받습니다 — 어제 글은 청소가 오기 전이라도 안 보입니다 */
    const 오늘0시 = new Date(); 오늘0시.setHours(0, 0, 0, 0);
    _groomRef = window.db.ref("groom").orderByChild("time")
      .startAt(오늘0시.getTime()).limitToLast(GROOM_MAX);
    _groomRef.on("value", snap => {
      const raw = snap.val() || {};
      _groomRows = Object.keys(raw)
        .map(id => {
          const v = raw[id] || {};
          const msg = String(v.msg || "");
          if (!msg.trim()) return null;
          const 답 = v.replyTo && typeof v.replyTo === "object"
            ? { key: String(v.replyTo.key || ""), user: String(v.replyTo.user || ""),
                msg: String(v.replyTo.msg || "") }
            : null;
          return { id, user: String(v.user || ""), msg: msg.slice(0, GROOM_LEN),
                   time: Number(v.time) || 0, replyTo: 답 };
        })
        .filter(Boolean)
        /* ★ 시각이 같으면 push 열쇠로 — 열쇠는 만들어진 차례를 품고 있어서
           동률에서도 줄이 그릴 때마다 뒤바뀌지 않습니다 */
        .sort((a, b) => a.time - b.time || String(a.id).localeCompare(String(b.id)));
      groom그리기();
      groom안읽음();
      /* 🧹 방을 열어둔 채 자정을 넘겼으면, 다음 말이 올 때 쓸립니다
         (도장 덕에 평소에는 첫 줄에서 곧장 돌아와요) */
      window.자정방청소?.("groom", "groomSweepDay");
    });
  }
  /* 😊 반응 듣기 — 판을 열 때만. 글 단위로 와서 그 줄만 다시 그립니다 */
  function groom반응듣기() {
    if (_srReactRef || !window.db) return;
    _srReactRef = window.db.ref("greactions");
    const 얹기 = (snap) => { _srReact[snap.key] = snap.val() || {}; groom반응줄갱신(snap.key); };
    _srReactRef.on("child_added", 얹기);
    _srReactRef.on("child_changed", 얹기);
    _srReactRef.on("child_removed", (snap) => {
      delete _srReact[snap.key]; groom반응줄갱신(snap.key);
    });
  }
  function groom반응그만듣기() {
    try { _srReactRef?.off(); } catch (e) {}
    _srReactRef = null; _srReact = {};
  }

  /** 그 글의 반응 줄만 갈아 끼웁니다 — 판 전체를 다시 그리지 않아요
      (다시 그리면 쓰던 글과 커서가 날아갑니다 — 이 방의 제1원칙) */
  function groom반응줄갱신(키) {
    const 줄 = el("dock-body-groom")?.querySelector(`.sr-row[data-groom-key="${CSS.escape(키)}"]`);
    if (!줄) return;
    const 있던 = 줄.querySelector(".sr-reacts");
    const 새 = groom반응줄HTML(키);
    if (!새) { 있던?.remove(); return; }
    if (있던) 있던.outerHTML = 새;
    else 줄.insertAdjacentHTML("beforeend", 새);
  }

  /** 반응 켜고 끄기 — 누른 그 자리에서 먼저 그리고, 서버는 뒤따라옵니다 */
  async function groom반응토글(키, id) {
    const 나 = groomMe();
    if (!나 || !키 || !GROOM_반응맵[id] || !window.db || !_groomOk) return;
    const 내가있나 = !!(_srReact[키]?.[id]?.[나]);
    _srReact[키] = _srReact[키] || {};
    _srReact[키][id] = _srReact[키][id] || {};
    if (내가있나) delete _srReact[키][id][나];
    else _srReact[키][id][나] = true;
    groom반응줄갱신(키);
    try {
      const ref = window.db.ref(`greactions/${키}/${id}/${나}`);
      await (내가있나 ? ref.remove() : ref.set(true));
    } catch (e) { /* 실패하면 서버 값이 곧 되돌려 줍니다 */ }
  }

  /* 😊 반응 고르기 — 여섯 개짜리 작은 판 */
  function groom반응판닫기() {
    el("dock-body-groom")?.querySelectorAll(".sr-pick").forEach(p => p.remove());
  }
  function groom반응판열기(단추) {
    const 줄 = 단추.closest(".sr-row");
    const 키 = 줄?.dataset.groomKey;
    if (!키) return;
    const 이미 = 줄.querySelector(".sr-pick");
    groom반응판닫기();
    if (이미) return;                       // 같은 걸 또 누르면 닫기
    줄.insertAdjacentHTML("beforeend",
      `<div class="sr-pick">${GROOM_반응.map(({ id, emoji, label }) =>
        `<button type="button" data-groom-toggle="${id}" title="${label}">${emoji}</button>`).join("")}</div>`);
  }

  function groom그만듣기() {
    try { _groomRef?.off(); } catch (e) {}
    _groomRef = null;
    groom반응그만듣기();
    _sr답할것 = null;
  }

  /* =====================================================================
     ↩ 답글 — 글칸 위에 "누구에게 답하는 중" 띠를 띄웁니다
     ★ 띠는 **틀을 다시 짓지 않고** 그 자리에서 넣고 뺍니다. 틀을 다시
       지으면 글칸이 새로 태어나 쓰던 글이 날아가요 (이 방의 제1원칙).
     ===================================================================== */
  function groom답글띠() {
    const 판 = el("dock-body-groom")?.querySelector(".sr-board");
    if (!판) return;
    let 띠 = 판.querySelector(".sr-replybar");
    if (!_sr답할것) { 띠?.remove(); return; }
    const 속 = `<span class="sr-replybar-l">↪ <b>${esc(_sr답할것.user)}</b> 님에게 답글</span>
                <span class="sr-replybar-t">${esc(_sr답할것.msg.slice(0, 60))}</span>
                <button type="button" data-groom-replyx="1" aria-label="답글 그만">✕</button>`;
    if (띠) { 띠.innerHTML = 속; return; }
    const 쓰는칸 = 판.querySelector(".sr-write");
    쓰는칸?.insertAdjacentHTML("beforebegin", `<div class="sr-replybar">${속}</div>`);
  }
  function groom답글켜기(단추) {
    const 줄 = 단추.closest(".sr-row");
    const 키 = 줄?.dataset.groomKey;
    const r = _groomRows.find(x => x.id === 키);
    if (!r) return;
    _sr답할것 = { key: r.id, user: r.user, msg: r.msg };
    groom답글띠();
    el("groom-in")?.focus();
  }
  function groom답글끄기() {
    _sr답할것 = null;
    groom답글띠();
  }

  /** 인용을 누르면 원문으로 — 없으면(자정에 쓸렸으면) 조용히 알려 줍니다 */
  function groom원문으로(키) {
    const 줄 = el("dock-body-groom")?.querySelector(`.sr-row[data-groom-key="${CSS.escape(키)}"]`);
    if (!줄) return;
    줄.scrollIntoView({ block: "center", behavior: "smooth" });
    줄.classList.add("sr-blink");
    setTimeout(() => 줄.classList.remove("sr-blink"), 1200);
  }

  async function groom보내기() {
    const 칸 = el("groom-in");
    const raw = String(칸?.value || "").trim().slice(0, GROOM_LEN);
    if (!raw || _groomBusy || !window.db || !_groomOk) return;
    /* 🖍 /토닥 처럼 슬래시로 친 것도 스티커 그림으로 나가게 (2026-09-01 —
       콩 신고 "스티커 명령어가 안 먹혀"). 판정은 script_sticker.js 것을
       그대로 빌립니다 — 챗과 같은 규칙이어야 어느 방에서 쳐도 결과가
       같습니다. 판(🙂)에서 골라 이미 [[스티커:id]] 로 들어온 경우엔
       걸리는 게 없어 raw 그대로 나갑니다. */
    const t = window.stickerCmdText?.(raw) || raw;
    _groomBusy = true;
    if (칸) { 칸.value = ""; 칸.focus(); }   // ★ 보낸 뒤에도 손이 그대로 있게
    try {
      /* ★★★ [고침 2026-08-30 — 콩 신고 "간발의 차로 먼저 올린 챗이 밀려"]
         time 을 Date.now() 로 찍고 있었습니다 — **각자 기기 시계**예요.
         이 판은 그릴 때마다 time 으로 줄을 세우는데, 기기 시계가 몇 초
         어긋난 사람의 글은 '과거'에 찍혀서 먼저 온 글 위로 끼어듭니다.
         → 서버가 받는 순간의 시각(ServerValue.TIMESTAMP)으로 바꿨어요.
           도장 찍는 자가 하나면 줄이 안 엉킵니다. */
      const 글 = {
        user: groomMe(), msg: t, time: firebase.database.ServerValue.TIMESTAMP
      };
      /* ↩ 답글이면 인용을 함께 싣습니다 — 원문이 지워져도 남게
         (자정 청소가 도는 방이라 '원문 찾아가기' 만으론 끊깁니다) */
      if (_sr답할것) {
        글.replyTo = {
          key: String(_sr답할것.key || ""),
          user: String(_sr답할것.user || "").slice(0, 40),
          msg: String(_sr답할것.msg || "").slice(0, 120)
        };
      }
      await window.db.ref("groom").push().set(글);
      groom답글끄기();
    } catch (e) {
      if (칸) 칸.value = raw;             // 못 보냈으면 쓰던 글을 그대로 돌려줍니다 (변환 전 글로)
      alert("보내지 못했어요. 연결을 확인해 주세요.");
    } finally {
      _groomBusy = false;
      /* ★ 연달아 칠 수 있게 초점을 다시 둡니다 (콩 2026-08-29).
         ※ 이건 덤이에요 — 진짜 고침은 "글칸을 다시 안 만드는 것"입니다. */
      el("groom-in")?.focus();
    }
  }

  /* =====================================================================
     손가락 — 판 안쪽에 답니다
     ===================================================================== */
  function groom묶기() {
    const host = el("dock-body-groom");
    if (!host || _groomBound) return;
    _groomBound = true;

    host.addEventListener("click", async (e) => {
      const 글씨 = e.target.closest("[data-groom-font]");
      if (글씨) { groom글씨바꾸기(Number(글씨.dataset.groomFont)); el("groom-in")?.focus(); return; }
      if (e.target.closest("[data-groom-send]")) { groom보내기(); return; }
      /* 🖼 스티커 — 이 방의 글칸과 이 방의 보내기로 (챗과 같은 판을 씁니다) */
      if (e.target.closest("[data-groom-sticker]")) {
        window.toggleStickerPicker?.({ btnId: "groom-sticker-btn",
                                       inputId: "groom-in", send: groom보내기 });
        return;
      }
      /* 😊 반응 · ↩ 답글 (2026-08-30) */
      const 켜기 = e.target.closest("[data-groom-toggle]");
      if (켜기) {
        const 키 = 켜기.closest(".sr-row")?.dataset.groomKey;
        groom반응판닫기();
        if (키) groom반응토글(키, 켜기.dataset.groomToggle);
        return;
      }
      const 반응 = e.target.closest("[data-groom-react]");
      if (반응) { groom반응판열기(반응); return; }
      const 답 = e.target.closest("[data-groom-reply]");
      if (답) { groom답글켜기(답); return; }
      if (e.target.closest("[data-groom-replyx]")) { groom답글끄기(); el("groom-in")?.focus(); return; }
      const 가기 = e.target.closest("[data-groom-goto]");
      if (가기) { groom원문으로(가기.dataset.groomGoto); return; }

      /* 반응 고르기 판 바깥을 누르면 닫습니다 */
      groom반응판닫기();
    });

    /* 엔터로 보내기 — ★ 한글 조합 중은 무시합니다 (이 방에서 여러 번 데인 자리) */
    host.addEventListener("keydown", (e) => {
      if (e.target?.id !== "groom-in") return;
      if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      groom보내기();
    });
  }

  /* =====================================================================
     입장 · 퇴장 — 화공을 켜고 끄는 것이 곧 입장과 퇴장입니다
     ===================================================================== */
  /** 안 읽은 남의 글이 있나 → 알약 붉은 점 (개수는 세지 않습니다 — 비밀방과 같은 결). 판이 열려 있으면 곧 읽은 것. */
  function groom읽음저장(t) {
    if (t <= _groomSeen) return;
    _groomSeen = t;
    try { window.AppStore?.setItem(GROOM_SEEN_KEY, String(t)); } catch (e) {}
  }
  function groom안읽음() {
    if (!_groomOk) { window.dockDot?.("groom", false); return; }
    const 나 = groomMe();
    const 끝 = _groomRows.length ? _groomRows[_groomRows.length - 1].time : 0;
    if (_groomOpen) { groom읽음저장(끝); window.dockDot?.("groom", false); return; }
    window.dockDot?.("groom", _groomRows.some(r => r.time > _groomSeen && r.user !== 나));
  }

  function groom알약칠하기() {
    document.getElementById("dock-pill-groom")
      ?.classList.toggle("joined", !!_groomOk && !_groomOpen);
  }

  async function groom들어가기() {
    if (_groomOk || !window.db) return;
    const uid = groomUid(), 닉 = groomMe();
    if (!uid || !닉) return;
    try {
      const r = window.db.ref("gongallow/" + uid);
      await r.set(닉);
      try { r.onDisconnect().remove(); } catch (e) {}
    } catch (e) { return; }                 // 규칙이 아직 안 올라갔으면 조용히 포기
    if (!groom들었나()) {                    // 기다리는 사이 공유를 껐다면 되돌립니다
      try { await window.db.ref("gongallow/" + uid).remove(); } catch (e) {}
      return;
    }
    _groomOk = true;
    _groomSeen = Math.max(_groomSeen, Number(window.AppStore?.getItem(GROOM_SEEN_KEY)) || 0);   // 껐다 켜도 읽은 글은 읽은 채로
    groom묶기();
    groom듣기();
    groom그리기();
    groom알약칠하기();
  }

  function groom나가기() {
    const 있었나 = _groomOk;
    _groomOk = false;
    groom그만듣기();
    _groomRows = [];
    _groomOpen = false;
    try { window.dockCloseOne?.("groom"); } catch (e) {}
    try { groom그리기(); } catch (e) {}
    window.dockDot?.("groom", false);
    groom알약칠하기();
    if (!있었나 || !window.db) return;
    const uid = groomUid();
    if (uid) { try { window.db.ref("gongallow/" + uid).remove(); } catch (e) {} }
  }

  /** 알약 판이 열릴 때 부릅니다 — 화공 중이 아니면 판을 비워 두고 끝 */
  function openGroom() {
    if (!_groomOk) return;
    _groomOpen = true;
    groom바닥으로();
    groom묶기();
    groom그리기();
    groom안읽음();
    groom알약칠하기();
    setTimeout(() => el("groom-in")?.focus(), 60);
  }
  /** 판을 내릴 때 — 방엔 남아서 계속 듣고, 새 글은 배지로만 알립니다 */
  function hideGroom() {
    _groomOpen = false;
    groom안읽음();
    groom알약칠하기();
  }
  window.openGroom = openGroom;
  window.closeGroom = hideGroom;
  window.imInGroom = () => !!_groomOk;

  /* script_share.js 가 화공을 켜고 끌 때 알려 줍니다 */
  window.addEventListener("share-state", (e) => {
    if (e?.detail?.on) groom들어가기(); else groom나가기();
  });
  /* 이 파일이 늦게 실려서 이미 공유 중인 경우를 위해 */
  if (groom들었나()) setTimeout(groom들어가기, 0);
  /* =====================================================================
     📶 연결이 잠깐 끊겼다 돌아오면 입장 표를 다시 적습니다 (2026-12-17 콩 "화공방 채팅이 됐다 안 됐다 해요")
     ---------------------------------------------------------------------
     [원인] gongallow/{uid} 는 연결이 끊기는 순간 서버가 **스스로 지웁니다**(onDisconnect).
       와이파이가 1~2초만 흔들려도 지워져요. 그런데 화면은 "아직 화공 중"이라 표를 다시 안 적었고,
       보안규칙은 표가 없으면 글을 읽지도 쓰지도 못하게 막습니다 → 글이 안 뜨거나 안 보내지다가,
       화공을 껐다 켜야 풀렸어요. (화면 공유 카드가 깜빡 사라지던 것과 같은 뿌리입니다)
     [고침] 연결이 돌아오면: 표를 다시 적고 → 끊는 순간 지우기를 다시 걸고 →
       (규칙이 막아 끊겨 버린) 듣기를 처음부터 다시 켭니다.
     ★ 화공 중이 아니면 아무것도 안 합니다.
     ===================================================================== */
  let _groom재연결중 = false;
  try {
    window.db?.ref(".info/connected").on("value", async (snap) => {
      if (snap.val() !== true || !_groomOk || _groom재연결중) return;
      const uid = groomUid(), 닉 = groomMe();
      if (!uid || !닉) return;
      _groom재연결중 = true;
      try {
        const r = window.db.ref("gongallow/" + uid);
        await r.set(닉);
        try { r.onDisconnect().remove(); } catch (e) {}
        if (!_groomOk) { try { await r.remove(); } catch (e) {} return; }
        groom그만듣기();
        groom듣기();
        groom묶기();
        groom그리기();
      } catch (e) {} finally { _groom재연결중 = false; }
    });
  } catch (e) {}

  /* 창을 닫거나 새로고침하면 onDisconnect 가 지워 주지만, 한 번 더 */
  window.addEventListener("pagehide", () => {
    try { const uid = groomUid(); if (uid && _groomOk) window.db?.ref("gongallow/" + uid).remove(); } catch (e) {}
  });
})();
