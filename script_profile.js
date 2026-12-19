/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_profile.js — 채팅 접기 + 프로필 편집
   ---------------------------------------------------------------------
   기존 파일 수정을 최소화하려고 신규 모듈로 분리했습니다.
   index.html에서 script_realtime.js 다음에 로드됩니다.

   [1] 채팅 사이드바 접기/펼치기 (기기별 · localStorage)
   [2] 프로필 데이터 (닉네임별 · Firebase users/{닉}/profile)
   [3] 설정 모달 "프로필" 탭
   ===================================================================== */

/* =====================================================================
   [1] 채팅 사이드바 접기
   ===================================================================== */

let _chatCollapsed = false;
let _unreadWhileCollapsed = 0;

const COLLAPSE_KEY = "chatCollapsed";

/**
 * 접기 버튼을 쓸 수 있는 화면인지.
 * 모바일/좁은 화면은 이미 body.narrow-chat-focus(채팅만 남기는 모드)가
 * 동작 중이라, 여기서 또 접으면 화면에 아무것도 안 남습니다. → 비활성화.
 */
function _canCollapse() {
  if (window.isMobile) return false;
  return !document.body.classList.contains("narrow-chat-focus");
}

function applyChatCollapsed(collapsed, opts = {}) {
  const on = !!collapsed && _canCollapse();
  _chatCollapsed = on;

  document.body.classList.toggle("chat-collapsed", on);
  /* 채팅이 어느 자리에 있든 그 자리를 좁혀야 하므로 배치를 다시 만듭니다 */
  window.applyLayout?.();

  const rail = document.getElementById("chat-rail");
  const btn = document.getElementById("chat-collapse-btn");

  if (rail) rail.classList.toggle("hidden", !on);
  if (btn) {
    btn.setAttribute("aria-expanded", on ? "false" : "true");
    btn.setAttribute("aria-label", on ? "채팅 펼치기" : "채팅 접기");
  }

  if (!on) {
    // 펼치면 안 읽은 개수 초기화 + 하단으로
    _unreadWhileCollapsed = 0;
    renderRailBadge();
    setTimeout(() => window.scrollChatToBottom?.(true), 60);
  }

  if (!opts.silent) {
    try { AppStore.setItem(COLLAPSE_KEY, on ? "1" : "0"); } catch (e) {}
  }
}

function toggleChatCollapsed() {
  if (!_canCollapse()) return;
  applyChatCollapsed(!_chatCollapsed);
}

function applySavedChatCollapsed() {
  let saved = false;
  try { saved = AppStore.getItem(COLLAPSE_KEY) === "1"; } catch (e) {}
  applyChatCollapsed(saved, { silent: true });
}

function renderRailBadge() {
  const el = document.getElementById("chat-rail-badge");
  if (!el) return;
  const n = _unreadWhileCollapsed;
  el.textContent = n > 99 ? "99+" : String(n);
  el.classList.toggle("hidden", n <= 0);
}

/** 접힌 상태에서 새 메시지가 오면 레일 배지를 올린다 (chat 모듈에서 호출) */
function noteChatMessageWhileCollapsed() {
  if (!_chatCollapsed) return;
  _unreadWhileCollapsed += 1;
  renderRailBadge();
}

/* =====================================================================
   설정 → 개인정보 → "이 기기에서 설정 초기화"
   ---------------------------------------------------------------------
   원본부터 버튼만 있고 함수가 없어서, 누르면 콘솔에 에러만 나고
   아무 일도 일어나지 않던 자리입니다. 이제 실제로 동작합니다.

   지우는 것은 이 기기에만 저장되는 값들뿐입니다.
   프사·투두·목표처럼 닉네임에 묶여 서버에 있는 것은 건드리지 않습니다.
   ===================================================================== */
function resetLocalSettings() {
  const keys = [
    "writerTheme",          // 테마 (로그인 전 기본값)
    "writerFontSize",       // 글씨 크기
    "writerCardScale",      // 프로필 카드 크기
    "layoutOrient", "layoutOrientAsked",  // 모니터 방향
    "colChat", "colWork", "rowProf", "rowR1", "rowR2",   // 옛 칸 크기
    "splitSizeLand", "splitSizePort",  // 칸 크기
    "slotMapLand", "slotMapPort",      // 자리 배치
    "sidebarOrder",         // 채팅 좌/우 위치
    "timerHidden",          // 타이머 기본 숨김
    "warnMinutes",          // 임박 강조 기준
    "chatCollapsed",        // 채팅 접힘
    "pomoCollapsed"         // 뽀모도로 접힘
  ];

  if (!confirm(
    "이 기기에 저장된 화면 설정을 초기화할까요?\n\n" +
    "· 테마, 글씨 크기, 채팅 넓이와 위치, 접어둔 영역이 기본값으로 돌아갑니다.\n" +
    "· 프사, 투두, 오늘의 목표는 그대로 남습니다."
  )) return;

  try {
    keys.forEach(k => AppStore.removeItem(k));
    // 닉네임별로 저장된 테마 캐시도 함께 정리
    for (let i = AppStore.length - 1; i >= 0; i--) {
      const k = AppStore.key(i);
      if (k && k.startsWith("writerTheme_")) AppStore.removeItem(k);
    }
  } catch (e) {
    console.warn("[resetLocalSettings]", e);
  }

  alert("초기화했어요. 화면을 새로 불러올게요.");
  location.reload();
}
window.resetLocalSettings = resetLocalSettings;

/* =====================================================================
   칸 크기 조절
   ---------------------------------------------------------------------
   [이동] 예전엔 여기서 격자의 열·행 크기를 직접 다뤘습니다. 그런데
   격자는 세로선·가로선을 화면 전체가 공유해서, 손잡이 하나가 여러
   칸을 한꺼번에 밀어버렸습니다.

   이제 화면은 "둘로 쪼개기"를 겹쳐 쌓은 구조이고, 크기 조절은
   script_layout.js 가 각 쪼갬 안에서 따로 처리합니다.
   여기 있던 코드는 그쪽으로 옮겼습니다.
   ===================================================================== */
function applySavedColumnWidths() { /* script_layout.js 가 대신합니다 */ }
window.applySavedColumnWidths = applySavedColumnWidths;

function bindColumnGrips() { /* script_layout.js 가 대신합니다 */ }
window.bindColumnGrips = bindColumnGrips;

function bindChatCollapse() {
  const pairs = [
    ["chat-collapse-btn", toggleChatCollapsed],
    ["chat-rail-btn",     toggleChatCollapsed]
  ];

  pairs.forEach(([id, fn]) => {
    const el = document.getElementById(id);
    if (el && !el._collapseBound) {
      el._collapseBound = true;
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    }
  });

  // 좁은 화면으로 전환되면 접힘을 강제 해제 (저장값은 유지)
  window.addEventListener("resize", () => {
    if (!_canCollapse() && _chatCollapsed) applyChatCollapsed(false, { silent: true });
  });
}

/* =====================================================================
   [1-B] 패널 접기 — 뽀모도로 · 개인 영역
   ---------------------------------------------------------------------
   채팅 접기와 달리 레일이 필요 없어서, body 클래스만 토글하고
   나머지는 CSS가 처리합니다. 상태는 기기별(localStorage) 저장.
   ===================================================================== */

/* 개인 영역(투두) 접기는 없앴습니다. 지금은 뽀모도로만 접힙니다. */
const PANELS = [
  { key: "pomoCollapsed", btn: "pomo-collapse-btn", cls: "pomo-collapsed", label: "뽀모도로" }
];

function applyPanelCollapsed(panel, collapsed, opts = {}) {
  const on = !!collapsed;
  document.body.classList.toggle(panel.cls, on);

  const btn = document.getElementById(panel.btn);
  if (btn) {
    btn.setAttribute("aria-expanded", on ? "false" : "true");
    const label = `${panel.label} ${on ? "펼치기" : "접기"}`;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", label);
  }

  if (!opts.silent) {
    try { AppStore.setItem(panel.key, on ? "1" : "0"); } catch (e) {}
  }
}

function togglePanelCollapsed(panel) {
  applyPanelCollapsed(panel, !document.body.classList.contains(panel.cls));
}

function bindPanelCollapse() {
  PANELS.forEach(panel => {
    const btn = document.getElementById(panel.btn);
    if (btn && !btn._panelBound) {
      btn._panelBound = true;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePanelCollapsed(panel);
      });
    }

    let saved = false;
    try { saved = AppStore.getItem(panel.key) === "1"; } catch (e) {}
    applyPanelCollapsed(panel, saved, { silent: true });
  });
}
window.bindPanelCollapse = bindPanelCollapse;

window.toggleChatCollapsed = toggleChatCollapsed;
window.applySavedChatCollapsed = applySavedChatCollapsed;
window.noteChatMessageWhileCollapsed = noteChatMessageWhileCollapsed;
window.bindChatCollapse = bindChatCollapse;


/* =====================================================================
   [2] 프로필 데이터
   ---------------------------------------------------------------------
   저장 위치: users/{닉}/profile
   status/{닉}은 퇴장 시 onDisconnect().remove()로 통째로 지워지므로
   영구 데이터를 여기에 두면 안 됩니다.
   ===================================================================== */

window._profileCache = window._profileCache || {};

const WRITING_SLOTS = [
  { id: "",         label: "" },
  { id: "allday",   label: "종일반" },
  { id: "night",    label: "심야반" },
  { id: "dawn",     label: "새벽반" },
  { id: "morning",  label: "오전반" },
  { id: "anytime",  label: "아무때나" },
  { id: "seulbool", label: "스불재" }
];

/**
 * 예전 시간대 값 호환.
 * "낮 10–18시"(day), "저녁 18–24시"(evening)는 새 목록에 대응이 없어서,
 * 이미 저장해둔 사람의 설정이 조용히 사라지지 않도록 가까운 값으로 넘겨줍니다.
 */
const LEGACY_SLOT_ALIAS = {
  day: "anytime",
  evening: "night"
};

const ACCENT_PRESETS = [
  // 기존 8색
  "#7F77DD", // 라벤더
  "#1D9E75", // 그린
  "#D85A30", // 코랄
  "#D4537E", // 핑크
  "#378ADD", // 블루
  "#BA7517", // 앰버
  "#E24B4A", // 레드
  "#888780", // 그레이
  // 추가 5색 — 위와 색상환에서 겹치지 않는 구간으로 골랐고,
  // 라이트/다크 배경 양쪽에서 띠가 보이도록 명도를 중간대로 맞췄습니다.
  "#00A6A6", // 틸
  "#A855C7", // 바이올렛
  "#7CB342", // 라임
  "#9C6B4F", // 모카
  "#456B8C", // 슬레이트 블루

  // 파스텔 10색.
  // 카드 왼쪽 3px 띠로 쓰이므로 흰 배경에서도 식별되도록
  // 명도를 0.62~0.80 사이로만 잡았습니다. (더 밝으면 안 보임)
  "#F49AC1", // 파스텔 핑크
  "#F5A9A9", // 파스텔 코랄
  "#F7B267", // 파스텔 살구
  "#EBC85B", // 파스텔 레몬
  "#A8D26D", // 파스텔 연두
  "#6FCFA8", // 파스텔 민트
  "#7FC7E8", // 파스텔 하늘
  "#9BA8E8", // 파스텔 라벤더
  "#C79BE0", // 파스텔 라일락
  "#B9A48C"  // 파스텔 베이지
];

function normalizeSlot(id) {
  const raw = String(id || "");
  return LEGACY_SLOT_ALIAS[raw] || raw;
}

function writingSlotLabel(id) {
  const hit = WRITING_SLOTS.find(s => s.id === normalizeSlot(id));
  return hit ? hit.label : "";
}

/** 임의 문자열이 스타일 속성에 주입되지 않도록 화이트리스트로만 통과 */
function sanitizeAccent(v) {
  const s = String(v || "");
  return ACCENT_PRESETS.includes(s) ? s : "";
}

/* =====================================================================
   프사 사진
   ---------------------------------------------------------------------
   Firebase Storage 대신 브라우저에서 축소한 이미지를 data URL 문자열로
   Realtime Database(users/{닉}/profile/photo)에 넣습니다.
   128px 정사각 JPEG면 보통 5~12KB라 RTDB에 부담이 없습니다.
   ===================================================================== */

const PHOTO_SIZE = 128;          // 정사각 한 변(px)
const PHOTO_MAX_BYTES = 60 * 1024;  // data URL 문자열 상한
const PHOTO_INPUT_MAX = 12 * 1024 * 1024; // 원본 파일 상한(12MB)
/* [추가 2026-08-05] 움직이는 GIF 프사 — 캔버스에 넣으면 첫 프레임만
   남아 정지화면이 됩니다. GIF만은 변환 없이 원본을 그대로 담는데,
   여러 사람 화면에 매번 내려가는 값이라 크기 상한을 따로 둡니다.

   [막음 2026-08-22 — 콩] **새로 올리는 것은 이제 안 받습니다.**
   프사는 카드마다 붙어 접속자 수만큼 화면에 뜨는데, GIF 는 눌리지 않는
   원본이라 여느 프사의 대여섯 배예요.
   ★ 이 상수는 **아직 남깁니다** — 예전에 올려 둔 GIF 프사를 계속
     보여 주려면 검사(sanitizePhoto)가 그 크기를 알아야 하니까요.
     안 그러면 그분들 사진이 어느 날 갑자기 사라집니다. */
const PHOTO_GIF_MAX_BYTES = 300 * 1024;  // 옛 GIF 프사를 읽어 주기 위한 상한

/**
 * 저장된 사진 값 검증.
 * data:image/... 로 시작하는 문자열만 통과시켜, 외부 URL이나
 * javascript: 같은 스킴이 img src에 들어가는 경로를 막습니다.
 */
function sanitizePhoto(v) {
  const s = String(v || "");
  if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s)) return "";
  /* GIF 는 원본 그대로라 상한이 더 큽니다 (base64 는 원본의 약 4/3배).
     ★ 새 GIF 는 못 올리지만(2026-08-22), **예전에 올려 둔 것은 그대로
       보여 줍니다.** 여기서 막으면 그분들 프사가 통째로 사라져요. */
  const cap = s.startsWith("data:image/gif")
    ? Math.ceil(PHOTO_GIF_MAX_BYTES * 4 / 3) + 64
    : PHOTO_MAX_BYTES * 2;
  if (s.length > cap) return "";
  return s;
}

/* =====================================================================
   🗄️ 프사를 창고(Storage)로 (2026-09-21 — 콩)
   ---------------------------------------------------------------------
   [왜 옮기나]
   여태 프사는 사진을 글자로 바꿔 **실시간 DB 안에** 담았습니다. 그런데
   DB 자료는 브라우저가 **캐시하지 않아요** — 끊겼다 붙을 때마다 방에 있는
   사람 전원의 사진을 통째로 다시 받았습니다. 한 사람이 재접속할 때
   150~300KB, 넷이 한꺼번에 붙으면 1~2MB 가 순간에 오갔어요.
   (2026-09-21 사용량 그래프에서 실제로 보인 출렁임이 이것입니다.)

   창고에 두면 프사가 **주소를 가진 파일**이 됩니다. 브라우저가 캐시하니
   두 번째부터는 아예 안 받아요. DB 에는 주소 한 줄(200바이트)만 남습니다.

   [자리]  profileimg/{내 계정 uid}/{무작위}.webp
   ★ 계정 uid 를 경로에 넣는 것이 핵심입니다. 창고 규칙이 "이 폴더는 이
     계정만" 을 막아 줘요 — 프사 주소는 모두에게 보이는 값이라, 폴더를
     안 가르면 **남의 프사를 바꿔칠 수 있습니다.**
     (채팅 그림 chatimg 는 한 번 쓰고 마는 것이라 그대로 뒀습니다.)

   [무엇으로 줄이나] WebP 화질 70 (콩이 미리보기에서 고름). JPEG 82 와
   견줘 눈에 띄게 흐려지지 않으면서 절반 가까이 가볍습니다.
   ★ 🎞️ GIF 프사는 **손대지 않고 원본 그대로** 올립니다. 캔버스로 다시
     그리면 첫 프레임만 남아 정지화면이 되거든요. 크기는 크지만 캐시가
     되므로 지금보다 오히려 훨씬 낫습니다.

   [옛 것과 함께 살기]
   photoUrl 이 있으면 그것, 없으면 예전 photo(글자 사진)를 씁니다. 아직
   안 옮긴 분들 프사가 사라지면 안 되니까요. 옮기기는 각자 입장할 때
   조용히 한 번씩 일어납니다(migrateMyPhoto).
   ===================================================================== */

/** 창고가 내어 주는 주소만 통과시킵니다 — 바깥 주소는 막아요.
    ★ 여기를 열어 두면 남의 서버 그림을 프사로 걸 수 있습니다.
      그 서버는 우리 멤버 전원의 접속을 들여다보게 돼요(추적). */
function sanitizePhotoUrl(v) {
  const s = String(v || "");
  if (s.length > 700) return "";
  return /^https:\/\/firebasestorage\.googleapis\.com\/[^\s"'<>]*$/.test(s) ? s : "";
}

/** 이 사람 프사로 쓸 주소 — 새 것(창고) 먼저, 없으면 옛 것(글자 사진) */
function photoSrcOf(prof) {
  return sanitizePhotoUrl(prof && prof.photoUrl) || sanitizePhoto(prof && prof.photo);
}
window.sanitizePhotoUrl = sanitizePhotoUrl;
window.photoSrcOf       = photoSrcOf;

/* ── 창고에 올리고 내리는 손 ───────────────────────────────── */

const PHOTO_TYPE    = "image/webp";
const PHOTO_QUALITY = 0.70;          // 콩이 미리보기에서 고른 값 (2026-09-21)
const PHOTO_UP_MAX  = 400 * 1024;    // 창고 규칙과 같은 상한 (옛 GIF 를 감안)

function _창고() {
  try { return (window.firebase && firebase.storage) ? firebase.storage() : null; }
  catch (e) { return null; }
}
function _내uid() {
  try { return firebase.auth().currentUser?.uid || ""; } catch (e) { return ""; }
}
function _무작위(n) {
  const A = "abcdefghijklmnopqrstuvwxyz0123456789";
  const a = new Uint32Array(n || 20);
  (window.crypto || {}).getRandomValues?.(a);
  return [...a].map(x => A[x % A.length]).join("");
}

/** File 또는 Blob → 정사각 축소 WebP Blob.
    =====================================================================
    🎞️ GIF — **새로 올리는 것은 안 받고, 옛 것은 그대로 옮깁니다**
    ---------------------------------------------------------------------
    [내가 저지른 일 — 2026-09-21 → 2026-09-22 바로잡음]
    2026-08-22 에 콩이 움직이는 GIF 프사를 막았습니다(캔버스를 거치게 해서
    첫 프레임만 남기는 방식이었어요). 그런데 프사를 창고로 옮기면서 이
    함수를 새로 만들 때, **옛 GIF 프사의 움직임을 지키려고** 넣은
    "GIF 는 손대지 않고 통과" 한 줄이 **새로 올리는 길에서도** 쓰였습니다.
    그래서 차단이 조용히 풀렸고, 하루 만에 새 GIF 프사가 올라왔어요.

    [그래서 길을 가릅니다 — 같은 함수, 다른 문]
        새로 올리기(putMyPhoto)  → gif허용 없음 → **거절**
        옛 것 옮기기(migrateMyPhoto) → gif허용 → 원본 그대로 통과
    옮기는 길까지 막으면, 이미 GIF 프사인 분들이 **영영 옛 방식(글자 사진)
    으로 남아** 모두가 계속 내려받게 됩니다 — 막으려던 바로 그 일이에요.

    [왜 막나 — 콩 2026-08-22]
    프사는 접속자 수만큼 화면에 뜹니다. 움직이는 그림 스무 개가 한 화면에서
    계속 돌아요. 게다가 GIF 는 눌리지 않는 원본이라 여느 프사의 대여섯 배입니다.
    ===================================================================== */
function _프사줄이기(file, opts) {
  const gif허용 = !!(opts && opts.gif허용);
  return new Promise((resolve, reject) => {
    if (/^image\/gif$/i.test(file.type || "")) {
      if (gif허용) { resolve(file); return; }        // 옛 프사를 옮기는 길만
      reject(new Error("움직이는 GIF 는 프사로 쓸 수 없어요.\n정지 그림(JPG·PNG)으로 올려 주세요."));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
        const c = document.createElement("canvas");
        c.width = PHOTO_SIZE; c.height = PHOTO_SIZE;
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(img, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
        /* WebP 를 못 만드는 브라우저면 toBlob 이 JPEG 로 돌려줍니다 —
           그대로 써도 아무 문제 없어요(주소로 오가는 파일이라). */
        c.toBlob(b => b ? resolve(b) : reject(new Error("사진을 줄이지 못했어요.")),
                 PHOTO_TYPE, PHOTO_QUALITY);
      } catch (e) { reject(e); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("이 사진은 못 읽었어요.")); };
    img.src = url;
  });
}

/** 옛 프사 파일을 창고에서 지웁니다 — 안 지우면 바꿀 때마다 쌓여요.
    ★ 실패해도 조용히 넘어갑니다. 파일 하나 못 지운 것 때문에 새 프사가
      안 걸리면 그게 더 나쁩니다. */
async function _옛프사지우기(url) {
  const st = _창고();
  const 길 = window.imgUpPathOf?.(url);
  if (!st || !길 || !/^profileimg\//.test(길)) return;
  try { await st.ref(길).delete(); } catch (e) {}
}

/** Blob → 창고 → 주소. 실패하면 던집니다(부르는 쪽이 알려 줘야 해서). */
async function _프사창고에(blob) {
  const st = _창고();
  const uid = _내uid();
  if (!st)  throw new Error("창고에 연결되지 않았어요.");
  if (!uid) throw new Error("로그인 뒤에 쓸 수 있어요.");
  if (blob.size > PHOTO_UP_MAX) throw new Error("사진이 너무 커요. 다른 사진을 써주세요.");
  const 끝 = /webp/.test(blob.type) ? "webp" : /gif/.test(blob.type) ? "gif" : "jpg";
  const ref = st.ref(`profileimg/${uid}/${_무작위(20)}.${끝}`);
  await ref.put(blob, { contentType: blob.type || "image/webp" });
  return await ref.getDownloadURL();
}

/** 사진 파일 하나를 프사로 겁니다 — 줄이고 · 올리고 · 옛것 지우고 · 적기 */
async function putMyPhoto(file) {
  /* 고르는 창에 accept="image/*" 가 있지만, 끌어다 놓거나 옛 브라우저면
     아무 파일이나 들어올 수 있어요. 옛 길(fileToSquareDataUrl)이 보던
     것을 여기서도 봅니다 — 길을 옮기면서 빠뜨리면 안 되는 것들입니다. */
  if (!file || !/^image\//.test(file.type || "")) throw new Error("이미지 파일만 올릴 수 있어요.");
  if (file.size > PHOTO_INPUT_MAX) throw new Error("파일이 너무 커요. 12MB 이하로 올려주세요.");

  const 옛 = sanitizePhotoUrl(profileTargetData()?.photoUrl);
  const blob = await _프사줄이기(file);          // ★ gif허용 없음 — 새 GIF 는 거절
  const url  = await _프사창고에(blob);
  /* ★ photo(글자 사진)는 **null 로 지웁니다** — 남겨 두면 계속 내려받게 되어
     옮긴 보람이 없어요 (콩 2026-09-21: "옮기자마자 지우기"). */
  await saveMyProfile({ photoUrl: url, photo: null });
  _옛프사지우기(옛);
  return url;
}

/** 프사 떼기 — 창고 파일까지 함께 */
async function clearMyPhoto() {
  const 옛 = sanitizePhotoUrl(profileTargetData()?.photoUrl);
  await saveMyProfile({ photoUrl: null, photo: null });
  _옛프사지우기(옛);
}

/* =====================================================================
   🚚 조용한 이전 — 입장할 때 내 것만 한 번 (2026-09-21)
   ---------------------------------------------------------------------
   방장이 쉰두 명 것을 한꺼번에 옮기려면 창고 규칙을 느슨하게 풀어야
   합니다(남의 폴더에 쓸 수 있어야 하니까요). 그래서 **각자 자기 것만**
   옮깁니다 — 규칙은 단단한 채로, 본인은 아무것도 몰라도 됩니다.

   ★ 도장을 찍어 두지 않습니다. 실패하면 다음 입장 때 다시 해 보는 게
     맞아요 — 한 번 실패했다고 영영 옛 사진으로 남으면 안 됩니다.
   ★ 옮길 것이 없으면 **서버를 한 번도 안 건드립니다**(내 프로필은 이미
     _myProfile 에 들어와 있어요).
   ===================================================================== */
async function migrateMyPhoto() {
  try {
    if (!myNick || !_창고() || !_내uid()) return;
    const p = window._myProfile || {};
    if (sanitizePhotoUrl(p.photoUrl)) return;      // 이미 옮겼습니다
    const 옛사진 = sanitizePhoto(p.photo);
    if (!옛사진) return;                            // 프사가 없거나 못 믿을 값

    const blob = await (await fetch(옛사진)).blob();
    /* ★ 여기만 gif허용 — 이미 GIF 프사인 분의 움직임을 지키면서 창고로
       옮깁니다. 여기까지 막으면 그분들이 영영 옛 방식으로 남아요. */
    const 줄인것 = await _프사줄이기(blob, { gif허용: true });
    const url = await _프사창고에(줄인것);
    /* ★★ saveMyProfile 을 안 씁니다 — 그쪽은 **프로필 창이 보고 있는 사람**
       에게 씁니다(혼자 방에서 유령 카드를 꾸밀 때 필요한 길이에요).
       이전은 언제나 **내 것**이라야 하니, 닉을 박아서 씁니다.
       남의 프로필에 내 사진을 적는 일은 절대 없어야 합니다. */
    await db.ref(`users/${myNick}/profile`).update({ photoUrl: url, photo: null });
    window._myProfile = { ...(window._myProfile || {}), photoUrl: url, photo: null };
    window.rerenderUserCards?.();
    console.info("[프사] 창고로 옮겼어요");
  } catch (e) {
    /* 조용히 넘어갑니다 — 옛 사진이 그대로 보이니 아무도 불편하지 않아요 */
    console.warn("[프사 이전]", e);
  }
}
window.putMyPhoto      = putMyPhoto;
window.clearMyPhoto    = clearMyPhoto;
window.migrateMyPhoto  = migrateMyPhoto;

/** File → 정사각 크롭 + 축소 → data URL */
/* =====================================================================
   🖥️ 가짜 화면용 — 액자와 같은 비율로 자릅니다 (2026-08-15)
   ---------------------------------------------------------------------
   [★ 자르지 않습니다 — 2026-08-15 고침]
   처음에는 액자에 맞춰 16:10 으로, 다음엔 4:5 로 **잘라** 담았습니다.
   그런데 여기 올리는 건 대개 **화면 캡쳐**예요. 가로로 긴 그림을 세로
   액자에 맞춰 자르면 이렇게 됩니다:
       1920×1080 → 가운데 864×1080 만 남음 (가로의 45%)
   남은 좁은 조각이 액자 가득 늘어나니, 문서가 위아래로 길쭉하게 늘어진
   것처럼 보였어요. 실제 제보였고, 원본을 절반 넘게 버리고 있었습니다.

   이제 **비율을 그대로 두고 크기만 줄입니다.** 긴 변이 520px 이 되게요.
   액자에서는 object-fit: contain 으로 통째로 보여주고, 남는 자리는
   카드 바탕색이 비칩니다 — 진짜 화면 공유의 "전체 보기" 와 같은 방식이에요.

   진짜 공유가 보내는 그림(40KB)보다 넉넉하게 잡습니다 — 이건 5초마다
   다시 보내는 게 아니라 한 번 놓아두면 끝이라서요.
   ===================================================================== */
const SHOT_BOX = 520;                  // 긴 변을 이만큼으로 줄입니다 (비율은 그대로)
const SHOT_MAX_BYTES = 90 * 1024;

function fileToShotDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("파일이 없어요."));
    if (!/^image\//.test(file.type)) return reject(new Error("이미지 파일만 올릴 수 있어요."));
    if (file.size > PHOTO_INPUT_MAX) return reject(new Error("파일이 너무 커요. 12MB 이하로 올려주세요."));

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        /* 비율 그대로, 긴 변만 SHOT_BOX 로 줄입니다 (원본이 더 작으면 그대로) */
        const k = Math.min(1, SHOT_BOX / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * k));
        const h = Math.max(1, Math.round(img.height * k));
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);

        let out = "";
        for (const q of [0.82, 0.7, 0.6, 0.5, 0.4]) {
          out = canvas.toDataURL("image/jpeg", q);
          if (out.length <= SHOT_MAX_BYTES) break;
        }
        if (out.length > SHOT_MAX_BYTES) {
          return reject(new Error("이미지를 충분히 줄이지 못했어요. 다른 사진을 써주세요."));
        }
        resolve(out);
      } catch (e) { reject(new Error("이미지를 바꾸지 못했어요.")); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("이미지를 읽지 못했어요.")); };
    img.src = url;
  });
}

/* ⚠️ [2026-09-22] 이 함수는 **더 이상 프사를 올리는 길이 아닙니다.**
   프사는 창고(Storage)로 갑니다 — putMyPhoto 를 보세요. 여기 있던
   GIF 막음·크기 검사는 그쪽으로 옮겨 두었습니다. 남겨 둔 것은 밖에서
   부르는 곳이 있을까 해서예요(window.fileToSquareDataUrl). */
function fileToSquareDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error("파일이 없어요."));
    if (!/^image\//.test(file.type)) return reject(new Error("이미지 파일만 올릴 수 있어요."));
    if (file.size > PHOTO_INPUT_MAX) return reject(new Error("파일이 너무 커요. 12MB 이하로 올려주세요."));

    /* =====================================================================
       [철거 2026-08-22 — 콩] 움직이는 GIF 를 받지 않습니다.
       ---------------------------------------------------------------------
       [예전에는] 300KB 이하면 **변환 없이 원본 그대로** 내보냈습니다
       (캔버스를 거치면 첫 프레임만 남으니까요).

       [왜 막나]
       프사는 카드마다 붙어서 **접속자 수만큼 화면에 뜹니다.** 20명이면
       움직이는 그림 20개가 계속 돌아요. 게다가 GIF 는 눌리지 않는
       원본이라 300KB 짜리 하나가 여느 프사(30~60KB)의 대여섯 배입니다.
       한 사람이 바꿀 때마다 그게 방 전체로 다시 내려가고요.

       [이제는]
       .gif 도 다른 사진과 똑같이 캔버스를 거칩니다 — **첫 프레임만**
       남고 JPEG 로 눌립니다. 그림은 그대로 쓸 수 있고 움직임만 멎어요.
       ★ 되살리지 마세요. 되살리려면 통신량부터 다시 재 보고요.
       ===================================================================== */

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = PHOTO_SIZE;
        canvas.height = PHOTO_SIZE;
        const ctx = canvas.getContext("2d");

        // 가운데를 정사각으로 잘라 담습니다 (비율 왜곡 없음)
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;

        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, sx, sy, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

        // 상한을 넘으면 품질을 낮춰가며 다시 인코딩
        let out = "";
        for (const q of [0.82, 0.7, 0.6, 0.5, 0.4]) {
          out = canvas.toDataURL("image/jpeg", q);
          if (out.length <= PHOTO_MAX_BYTES) break;
        }
        if (out.length > PHOTO_MAX_BYTES) {
          return reject(new Error("이미지를 충분히 줄이지 못했어요. 다른 사진을 써주세요."));
        }
        resolve(out);
      } catch (e) {
        reject(e);
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지를 읽지 못했어요."));
    };

    img.src = url;
  });
}

/* =====================================================================
   기본 프사 — (옛 눈사람 → 2026-10-27 캐릭터 스물넷, 아래 AVATAR_CHARS). 함수 이름 snowmanSvg 는 부르는 곳이 많아 그대로 둡니다.
   ---------------------------------------------------------------------
   사진을 안 올린 사람에게 이모지 대신 보여줍니다.
   배경색은 닉네임에서 계산하므로 같은 사람은 늘 같은 색이고,
   서버에 따로 저장할 값이 없습니다.

   머리와 몸통을 각각 반투명 흰색으로 겹쳐서, 겹치는 부분만
   더 밝아지도록 했습니다.
   ===================================================================== */

const SNOW_COLORS = [
  "#9FA8B4", "#E8A0B4", "#7FB3D5", "#8FC49B", "#E0B267",
  "#A99BD4", "#6FC3B8", "#E09A7C", "#C99BC4", "#B9C47F",
  "#7FC4C4", "#D49B9B", "#8FA6D9", "#D9B78F", "#9BC9A0",
  "#C48FB3", "#8FBFD9", "#BFA88F", "#A8C48F", "#B38FC4"
];

function snowColor(nick) {
  const s = String(nick || "");
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash);
  return SNOW_COLORS[Math.abs(hash) % SNOW_COLORS.length];
}

/** 닉네임으로 만든 눈사람 SVG 문자열 */
/* 카드 무늬 — CSS 그라데이션으로 그리므로 이미지 파일이 필요 없습니다 */
const CARD_PATTERNS = [
  { id: "none",           label: "무늬 없음" },
  /* 도트 네 크기 — 원단 용어를 빌렸습니다: 핀도트(아주 잘게) ·
     도트(중간) · 코인도트(동전만큼 큼) · 폴카도트(엇갈려 배치) */
  { id: "dots-pin",       label: "핀도트 (자잘)" },
  { id: "dots",           label: "도트" },
  { id: "dots-coin",      label: "코인도트 (큼)" },
  { id: "dots-polka",     label: "폴카도트 (엇갈림)" },
  /* [추가 2026-08-26 — 콩] 링도트 — 채운 원이 아니라 테만 남긴 원.
     기존 넷은 전부 "꽉 찬 점" 계열이라, 속이 빈 것 하나로 결을 바꿨습니다. */
  { id: "dots-ring",      label: "링도트 (테두리만)" },
  /* [추가 2026-08-26 — 콩] 폴카도트 큰판 — 기존 폴카도트를 30% 키워
     미리보기로 보여드렸는데, 콩이 "그 미리보기의 80%로" 요청해서
     결과적으로 원래 크기의 약 1.04배(29px→23px 타일)가 됐습니다. */
  { id: "dots-polka-big", label: "폴카도트 (큰판)" },
  { id: "grid",           label: "그리드" },
  /* [추가 2026-08-26 — 콩] 원고지 — 콩이 보내준 캡처(빨간 격자)에서.
     기존 그리드(16px/1px)보다 칸을 넓히고 선도 굵혀(20px/1.5px) 원고지
     느낌을 냈습니다. 색은 무늬 색을 빨강으로 고르면 진짜 원고지 같아요 —
     이 방은 무늬마다 기본색을 따로 두지 않고 다 같은 색 고르개를
     씁니다(위 curPatColor). */
  { id: "grid-manuscript", label: "원고지" },
  { id: "grid-wide",      label: "성근 그리드" },
  { id: "grid-diamond",   label: "마름모 격자 ◇" },
  { id: "cross",          label: "십자" },
  { id: "check",          label: "체크" },
  /* [추가 2026-08-26 — 콩] 체스판 체크 — 선이 아니라 칸을 통째로 채우는
     진짜 체스판. conic-gradient 로 그립니다. 미리보기(20px)를 보고
     "80% 크기로" 요청해 16px 로 줄였습니다. */
  { id: "check-chess",    label: "체스판 체크" },
  { id: "check-gingham",  label: "깅엄 체크" },
  /* [추가 2026-08-26 — 콩] 타탄·버팔로 — 둘 다 체크의 결이지만 굵기가
     다릅니다. 타탄은 굵은 선 사이에 가는 선을 한 겹 더 넣어 격자무늬
     원단처럼, 버팔로는 굵은 두 줄만 큼직하게 — 남방 체크 느낌입니다.
     ★ 버팔로는 원래 굵기(14px/28px)를 미리보기에서 보고 콩이 "미리보기
       크기의 70%로" 요청해 10px/20px 로 줄였습니다. */
  { id: "check-tartan",   label: "타탄 체크" },
  { id: "check-buffalo",  label: "버팔로 체크" },
  /* [추가 2026-08-26 — 콩] 깅엄 큰판 — 폴카도트 큰판과 같은 사연으로
     30% 키운 미리보기를 다시 80%로 줄여, 원래보다 약간 큰 정도(8px/17px). */
  { id: "check-gingham-big", label: "깅엄 체크 (큰판)" },
  { id: "line",           label: "가로 줄무늬" },
  /* [추가 2026-08-26 — 콩] 세로·굵은 가로·굵은 세로 — 기존엔 가로 줄무늬
     (가는 것) 하나뿐이었습니다. 방향과 굵기를 갖췄습니다. */
  { id: "line-vert",      label: "세로 줄무늬" },
  { id: "line-bold",      label: "굵은 가로 줄무늬" },
  { id: "line-bold-vert", label: "굵은 세로 줄무늬" },
  { id: "stripe",         label: "사선 줄무늬 ／" },
  { id: "stripe-rev",     label: "사선 줄무늬 ＼" },
  /* [추가 2026-08-26 — 콩] 이중·굵은 사선 — 기존 사선(2px/10px)의 다른
     굵기 두 가지. 기존처럼 정방향(／)·역방향(＼)을 짝으로 둡니다. */
  { id: "stripe-double",     label: "이중 사선 ／" },
  { id: "stripe-double-rev", label: "이중 사선 ＼" },
  { id: "stripe-bold",       label: "굵은 사선 ／" },
  { id: "stripe-bold-rev",   label: "굵은 사선 ＼" },
  { id: "zigzag",         label: "지그재그" },
  { id: "scallop",        label: "비늘 (스캘럽)" },
  /* [추가 2026-08-26 — 콩] 물결 — 이 방에 없던 갈래. 비늘(scallop)과
     같은 반원 기법이지만, 위아래로 엇갈려 이으면 물결선이 됩니다.
     잔물결은 칸마다 동심원을 겹쳐 잔잔한 파문처럼 보입니다. */
  { id: "wave",           label: "물결" },
  { id: "wave-ripple",    label: "잔물결" },
  /* [추가 2026-08-26 — 콩] 벌집 — 캡처로 보여주신 육각형 무늬. 잘 알려진
     6겹 linear-gradient 기법으로 그립니다(이미지 없이). 표준 크기(40×70)
     그대로면 카드에서 너무 커서 0.8배(32×56)로 미리 줄여 보여드렸고,
     거기서 다시 "70%와 50%" 를 요청하셔서 두 크기만 넣습니다
     (0.8배 자체는 넣지 않음 — 콩이 고른 건 이 둘뿐이라). */
  { id: "hex",            label: "벌집" },
  { id: "hex-mini",       label: "잔벌집 (더 촘촘)" },
  { id: "shape-star",     label: "⭐ 별" },
  { id: "shape-sun",      label: "☀️ 해" },
  { id: "shape-moon",     label: "🌙 달" },
  { id: "shape-heart",    label: "💗 하트" },
  { id: "shape-flower",   label: "🌸 꽃" },
  { id: "shape-paw",      label: "🐾 발바닥" },
  { id: "shape-cloud",    label: "☁️ 구름" },
  { id: "shape-leaf",     label: "🌿 잎" },
  /* [추가 2026-08-26 — 콩] 카드 무늬 세 종 — 리본은 빼고 이 셋만.
     다른 shape-* 와 같은 틀(::before, mask-size 26px)을 그대로 쓰므로
     "기존 하트와 같은 사이즈" 가 저절로 됩니다 — 크기를 담당하는 규칙이
     shape-* 전체에 공용이라, 새로 넣기만 하면 자동으로 맞습니다. */
  { id: "shape-spade",    label: "♠️ 스페이드" },
  { id: "shape-diamond",  label: "♦️ 다이아" },
  { id: "shape-club",     label: "♣️ 클로버" }
];
function sanitizePattern(v) {
  const t = String(v || "none");
  return CARD_PATTERNS.some(p => p.id === t) ? t : "none";
}
window.CARD_PATTERNS = CARD_PATTERNS;
window.sanitizePattern = sanitizePattern;

/* =====================================================================
   🧲 꾸미기 스티커 (2026-08-13) — 냉장고 자석처럼

   카드의 지정 자리 넷(A·B·C·D)에 낱말이나 표정을 골라 붙입니다.
   자리는 고정이고 스티커만 고릅니다 — 자유 배치로 하면 드래그 저장·
   겹침·화면 크기별 어긋남이 줄줄이 딸려 오고, 카드가 난장판 되는 것도
   막을 수 없어요. 자석 느낌은 자리마다 다른 기울기가 냅니다(CSS).

   저장은 프로필(users/{닉})의 stickers: {a,b,c,d} — 규칙 변경 없음.
   목록제인 이유: 자유 입력은 좁은 카드에서 터지고, 목록이라야
   sanitize 로 이상한 값을 걸러낼 수 있습니다.
   ===================================================================== */
const DECO_WORDS = [
  /* 낱말 → 고정 색 (배경/글자). 단어마다 색이 정해져 있어야 멀리서도
     "아 쟤 마감이구나"가 읽힙니다.
     [바꿈 2026-08-13] 진한 단색 → 사탕 파스텔. 배경은 연하게, 글자는
     같은 계열을 진하게 낮춰서 어느 카드 배경에서도 읽힙니다. */
  { t: "마감",     bg: "#FFCDD2", fg: "#AF2330" },   /* 딸기 */
  { t: "스불재",   bg: "#FFE0B5", fg: "#8F5407" },   /* 살구 */
  { t: "라이브",   bg: "#BFEBD9", fg: "#0B6B4F" },   /* 민트 */
  { t: "갈엎",     bg: "#E5E0DA", fg: "#55504A" },   /* 잿빛 모래 */
  { t: "투고",     bg: "#C5E3FF", fg: "#11518F" },   /* 하늘 */
  { t: "심사",     bg: "#DCD3FB", fg: "#4A3C9E" },   /* 라벤더 */
  { t: "수정궁",   bg: "#FFD9EA", fg: "#A93A6B" },   /* 벚꽃 */
  { t: "영감님!!", bg: "#FFF3B0", fg: "#7A5E00" },   /* 레몬 */
  { t: "투도!",    bg: "#BEE9EA", fg: "#0F5F66" },   /* 소다 */
  { t: "아자자!",  bg: "#FFD9C2", fg: "#A34715" }    /* 귤 */
];
const DECO_EMOJIS = ["😇","😭","🤩","🔥","😳","😍","😣","🤬","😰","🫠","🥹","😴","🔞","💋","✈️","🚨","☕️"];
/* [늘림 2026-08-13] E 자리 추가 — B(프사 옆) 근처, 조금 아래.
   프사 왼쪽에 위아래로 두 장을 겹쳐 붙일 수 있게 됐습니다 */
const DECO_SLOTS = ["a", "b", "c", "d", "e"];

/* 이모지로만 된 글인가 — 직접 쓴 값이 표정 스티커인지 낱말 스티커인지 가릅니다 */
function isEmojiOnly(t) {
  try {
    return /^(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|\p{Emoji_Modifier}|\p{Regional_Indicator}|️|‍)+$/u
      .test(t);
  } catch (e) { return false; }
}
function sanitizeDeco(v) {
  const t = String(v || "").trim();
  if (!t) return "";
  if (DECO_WORDS.some(w => w.t === t)) return t;
  if (DECO_EMOJIS.includes(t)) return t;
  /* [2026-08-14] 직접 쓰기 — 8자까지 (콩이 정함). 목록이 아니어도
     짧으면 통과합니다. 그리는 쪽이 이스케이프하니 안전해요.
     이모지는 한 글자가 코드 여러 개라 이모지-전용이면 길이를 후하게. */
  if (isEmojiOnly(t) && t.length <= 16) return t;
  if (Array.from(t).length <= 8 && !t.includes("<") && !t.includes(">")) return t;
  return "";
}
function sanitizeStickers(obj) {
  const s = (obj && typeof obj === "object") ? obj : {};
  const out = {};
  DECO_SLOTS.forEach(k => { out[k] = sanitizeDeco(s[k]); });
  return out;
}
/* 자리별 색 (2026-08-13) — 낱말 스티커의 배경을 각자 고를 수 있습니다.
   비어 있으면 낱말의 기본 파스텔. 표정 스티커에는 색이 안 먹습니다. */
function sanitizeStickerColors(obj) {
  const s = (obj && typeof obj === "object") ? obj : {};
  const out = {};
  DECO_SLOTS.forEach(k => { out[k] = sanitizeHexColor(s[k]) || ""; });
  return out;
}
/* 스티커 모양 (2026-08-13) — 알약(pill) / 찢긴 종이테이프(tape).
   사람당 하나입니다: 한 카드에 두 양식이 섞이면 지저분하고,
   자리마다 고르게 하면 고르는 칸만 다섯 배가 돼요. */
function sanitizeStickerShape(v) {
  return v === "tape" ? "tape" : "pill";
}
/* 자유 배치 (2026-08-14) — 자리별 {x, y, r}. 없으면 기본 자리.
   x·y 는 카드 기준 %, 좌우 -14%까지 삐져나갈 수 있습니다(스티커 맛).
   r 은 ±20° — 더 돌리면 글자가 뒤집혀요. */
function sanitizeStickerPos(obj) {
  const s = (obj && typeof obj === "object") ? obj : {};
  const out = {};
  DECO_SLOTS.forEach(k => {
    const p = s[k];
    if (!p || typeof p !== "object") return;
    const x = Number(p.x), y = Number(p.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    out[k] = {
      x: Math.max(-14, Math.min(104, Math.round(x * 10) / 10)),
      y: Math.max(-10, Math.min(104, Math.round(y * 10) / 10)),
      r: Math.max(-20, Math.min(20, Math.round(Number(p.r) || 0)))
    };
    /* 길이(선택) — 일부러 늘인 폭. 24px 아래는 무의미, 230px 위는 카드 밖 */
    const w = Math.round(Number(p.w) || 0);
    if (w >= 24) out[k].w = Math.min(230, w);
  });
  return out;
}

/* 고른 배경색에서 읽히는 글자색을 만들어냅니다 — 같은 색상(hue)을
   진하게 낮춘 톤. 아무 색을 골라도 글자가 배경에 묻지 않아요.
   (검정/흰색 이지선다보다 파스텔 스티커의 결이 살아 있습니다) */
function decoInkFor(bgHex) {
  const c = sanitizeHexColor(bgHex);
  if (!c) return "#3B2A24";
  const r = parseInt(c.slice(1, 3), 16) / 255,
        g = parseInt(c.slice(3, 5), 16) / 255,
        b = parseInt(c.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0;
  const d = mx - mn;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (mx === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const s = mx === 0 ? 0 : d / mx;
  /* 같은 hue, 채도는 살리고, 밝기만 확 낮춘다 */
  const S = Math.min(Math.max(s * 1.15, s > .08 ? .5 : 0), .88);
  const V = .42;
  const i = Math.floor(h * 6), f = h * 6 - i;
  const p = V * (1 - S), q = V * (1 - f * S), t = V * (1 - (1 - f) * S);
  const [R, G, B] = [[V,t,p],[q,V,p],[p,V,t],[p,q,V],[t,p,V],[V,p,q]][i % 6];
  const hx = x => Math.round(x * 255).toString(16).padStart(2, "0");
  return "#" + hx(R) + hx(G) + hx(B);
}

/** 한 자리의 스티커 HTML — 카드를 그리는 쪽(script_realtime.js)이 씁니다.
    빈 자리는 빈 문자열: DOM 자체가 안 생겨서 카드에 흔적이 없어요.
    color 를 주면(낱말일 때만) 그 배경 + 어울리는 진한 글자색. */
function decoStickerHtml(slot, val, color, shape, pos) {
  const v = sanitizeDeco(val);
  if (!v) return "";
  /* 자유 배치 — 좌표가 있으면 그 자리에, 없으면 기본 자리(CSS 클래스).
     deco-free 가 기본 자리의 right/bottom 닻을 풀고, 오른쪽 벽에 밀리면
     글자가 세로로 서는 것도 이 클래스가 허용합니다(white-space).
     pos.w — 일부러 길게 늘인 폭. 테이프를 길게 찢어 붙이는 그 맛
     (원래 버그였는데 콩이 마음에 들어 해서 기능이 됨 ㅋㅋ) */
  const free = pos ? " deco-free" : "";
  const posStyle = pos
    ? `left:${pos.x}%;top:${pos.y}%;transform:rotate(${pos.r}deg);`
      + (pos.w ? `width:${pos.w}px;` : "")
    : "";
  const w = DECO_WORDS.find(x => x.t === v);
  const isEmo = !w && (DECO_EMOJIS.includes(v) || isEmojiOnly(v));
  if (!isEmo) {
    /* 목록 낱말이거나 직접 쓴 문구 — 직접 쓴 것은 잿빛 모래가 기본색 */
    const base = w || { bg: "#E5E0DA", fg: "#55504A" };
    const bg = sanitizeHexColor(color) || base.bg;
    const fg = sanitizeHexColor(color) ? decoInkFor(bg) : base.fg;
    const tape = sanitizeStickerShape(shape) === "tape" ? " is-tape" : "";
    return `<span class="card-deco card-deco-word deco-${slot}${tape}${free}"
      style="background:${bg};color:${fg};${posStyle}">${escapeHtml(v)}</span>`;
  }
  return `<span class="card-deco card-deco-emoji deco-${slot}${free}"
    style="${posStyle}">${v}</span>`;
}
window.DECO_WORDS = DECO_WORDS;
window.DECO_EMOJIS = DECO_EMOJIS;
window.sanitizeStickers = sanitizeStickers;
window.sanitizeStickerColors = sanitizeStickerColors;
window.sanitizeStickerShape = sanitizeStickerShape;
window.sanitizeStickerPos = sanitizeStickerPos;
window.decoStickerHtml = decoStickerHtml;

/* 채팅 말풍선 위에 뜨는 닉네임 색.
   프로필에서 고른 값이 없으면 테마 기본색을 그대로 씁니다. */
function nickColorOf(nick) {
  const prof = (window._profileCache || {})[String(nick || "")] || {};
  return sanitizeHexColor(prof.nickColor) || "";
}

/* =====================================================================
   🌙 다크 테마에서 닉네임 건져 올리기 (2026-08-22 — 콩이 고른 B안)
   ---------------------------------------------------------------------
   [무엇이 문제였나]
   닉네임 색은 각자 고른 값을 그대로 style="color:#xxx" 로 찍습니다.
   남색·고동색·먹색처럼 **어두운 색**을 고른 분은, 어두운 판 위에서
   글씨가 배경에 잠겨 누가 말했는지 안 보였어요.

   [고르지 않은 길]
   · 다 같은 색으로 덮기 — 고른 색은 그 사람의 표시입니다. 뺏지 않아요.
   · 뒤에 알약 배경 깔기 — 챗창이 시끄러워집니다.

   [B안 — 색은 그대로, 밝기만 끌어올리고 살짝 차분하게]
   고른 색을 HSL 로 풀어서
     · 색상(H)  그대로   ← 파랑은 파랑, 자주는 자주. 정체성은 여기 있습니다
     · 채도(S)  58% 이하 ← 밝히기만 하면 형광펜처럼 뜹니다. 눌러 줘요
     · 밝기(L)  68% 이상 ← 어두운 판에서 읽히는 선
   이미 밝고 차분한 색은 아무 일도 일어나지 않습니다 (그대로 통과).

   ★ 다크 테마일 때만 손댑니다. 밝은 테마는 한 글자도 안 건드려요.
   ★ 저장된 값은 그대로입니다 — 보이기만 바꿉니다. 되돌리려면
     아래 읽히는색() 이 hex 를 그대로 돌려주게 하면 끝이에요.
   ===================================================================== */
const 닉_최소밝기 = 68;
const 닉_최대채도 = 58;

/** #RRGGBB → [색상, 채도, 밝기] (0~360, 0~100, 0~100) */
function hexToHsl(hex) {
  let h = String(hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  let s = 0, H = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    H = mx === r ? ((g - b) / d + (g < b ? 6 : 0))
      : mx === g ? ((b - r) / d + 2)
      :            ((r - g) / d + 4);
    H *= 60;
  }
  return [H, s * 100, l * 100];
}
window.hexToHsl = hexToHsl;

function 어두운테마인가() {
  return document.documentElement.getAttribute("data-is-dark") === "true";
}

/** 화면에 실제로 찍을 색 — 밝은 테마면 고른 색 그대로 */
function 읽히는색(hex) {
  if (!hex) return "";
  if (!어두운테마인가()) return hex;
  const [H, S, L] = hexToHsl(hex);
  if (S <= 닉_최대채도 && L >= 닉_최소밝기) return hex;   // 이미 잘 보임
  const s2 = Math.min(S, 닉_최대채도);
  const l2 = Math.max(L, 닉_최소밝기);
  return `hsl(${Math.round(H)} ${Math.round(s2)}% ${Math.round(l2)}%)`;
}
window.닉읽히는색 = 읽히는색;

function nickColorStyle(nick) {
  const c = 읽히는색(nickColorOf(nick));
  return c ? ` style="color:${c}"` : "";
}
window.nickColorOf = nickColorOf;
window.nickColorStyle = nickColorStyle;

/** 이미 그려진 말풍선의 닉네임 색을 갱신합니다 */
function refreshChatNickColors() {
  document.querySelectorAll("[data-name-of]").forEach(el => {
    const c = 읽히는색(nickColorOf(el.dataset.nameOf));
    el.style.color = c || "";
  });
}
window.refreshChatNickColors = refreshChatNickColors;

/** #RGB / #RRGGBB 만 통과시킵니다 (임의 CSS 주입 차단) */
function sanitizeHexColor(v) {
  const t = String(v || "").trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t) ? t : "";
}
window.sanitizeHexColor = sanitizeHexColor;

/** 눈사람 배경색 — 본인이 고른 색이 있으면 그것, 없으면 닉네임으로 자동 배정 */
function snowBgFor(nick) {
  const prof = (window._profileCache || {})[nick] || {};
  const mine = (nick === (typeof myNick !== "undefined" ? myNick : null))
    ? (window._myProfile || {})
    : {};
  return sanitizeHexColor(mine.snowBg) || sanitizeHexColor(prof.snowBg) || snowColor(nick);
}
window.snowBgFor = snowBgFor;

/* =====================================================================
   기본 프사 캐릭터 스물넷 — 닉네임으로 하나가 정해집니다 (2026-10-27 콩: 눈사람 → 캐릭터)
   ---------------------------------------------------------------------
   각 그림은 100×100 안에 들어가고, 몸통에는 흰 테두리(O)를 둘러 어떤 배경색에서도
   또렷하게 보이게 했습니다. 눈·입은 늘 같은 진한 갈색(E).
   ★ 토끼는 두 귀가 모두 보이게 (안쪽 분홍).
   ★ 이미지 파일이 아니라 SVG 글자라서 저장소·통신량이 따로 안 듭니다.
   ===================================================================== */
const AVATAR_CHARS = (() => {
  const O = 'stroke="#fff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"';
  const E = "#3A2E28";
  const eye = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${E}"/>`;
  const smile = (x, y, w = 5) => `<path d="M${x - w} ${y} Q${x} ${y + w * 0.9} ${x + w} ${y}" stroke="${E}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const cheek = (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="#FF9FB0" opacity=".7"/>`;
  const rays = (() => { let s = ""; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const x1 = 50 + Math.cos(a) * 31, y1 = 50 + Math.sin(a) * 31, x2 = 50 + Math.cos(a) * 43, y2 = 50 + Math.sin(a) * 43; s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#fff" stroke-width="10" stroke-linecap="round"/><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFB92E" stroke-width="5" stroke-linecap="round"/>`; } return s; })();
  const petals = (() => { let s = ""; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; s += `<circle cx="${(50 + Math.cos(a) * 24).toFixed(1)}" cy="${(50 + Math.sin(a) * 24).toFixed(1)}" r="15" fill="#FFF" ${O}/>`; } return s; })();
  return [
    /* 토끼 */
    `<ellipse cx="35" cy="26" rx="9" ry="21" fill="#fff" ${O}/><ellipse cx="65" cy="26" rx="9" ry="21" fill="#fff" ${O}/>
     <ellipse cx="35" cy="28" rx="4.5" ry="14" fill="#FFC2D1"/><ellipse cx="65" cy="28" rx="4.5" ry="14" fill="#FFC2D1"/>
     <circle cx="50" cy="62" r="27" fill="#fff" ${O}/>${eye(41, 59)}${eye(59, 59)}${smile(50, 67, 4.5)}${cheek(33, 67)}${cheek(67, 67)}`,
    /* 고양이 */
    `<path d="M22 44 L26 14 L46 30Z M78 44 L74 14 L54 30Z" fill="#9A94AA" ${O}/><circle cx="50" cy="56" r="31" fill="#B9B3C8" ${O}/>
     <path d="M29 28 L33 22 L40 29Z M71 28 L67 22 L60 29Z" fill="#FFC2D1"/>${eye(39, 54)}${eye(61, 54)}${smile(50, 65, 5)}${cheek(30, 63)}${cheek(70, 63)}
     <path d="M18 60 L30 62 M18 68 L30 66 M82 60 L70 62 M82 68 L70 66" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
    /* 곰 */
    `<circle cx="25" cy="28" r="12" fill="#B98355" ${O}/><circle cx="75" cy="28" r="12" fill="#B98355" ${O}/><circle cx="50" cy="57" r="32" fill="#C99366" ${O}/>
     <ellipse cx="50" cy="65" rx="13" ry="10" fill="#FFF0D8"/>${eye(38, 50)}${eye(62, 50)}<ellipse cx="50" cy="61" rx="4.2" ry="3" fill="${E}"/>`,
    /* 달 */
    `<path d="M62 12 A40 40 0 1 0 90 62 A31 31 0 1 1 62 12Z" fill="#FFE08A" ${O}/>${eye(34, 52)}${smile(34, 64, 6)}${cheek(26, 62)}
     <circle cx="80" cy="22" r="3.5" fill="#fff"/><circle cx="87" cy="40" r="2.3" fill="#fff"/><circle cx="68" cy="10" r="2" fill="#fff"/>`,
    /* 고래 */
    `<path d="M8 58 Q8 28 44 28 Q82 28 90 56 Q94 70 80 76 Q58 88 28 80 Q8 74 8 58Z" fill="#6FB7E3" ${O}/>
     <path d="M86 40 Q99 28 97 46 Q95 54 88 52Z" fill="#5AA3D3" ${O}/><path d="M18 66 Q40 82 74 72 Q40 74 18 66Z" fill="#DFF1FB"/>
     ${eye(30, 52, 3.4)}${smile(26, 62, 5)}<path d="M42 28 Q38 14 46 9 M50 28 Q54 14 62 17" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    /* 펜 */
    `<g transform="rotate(35 50 50)"><rect x="38" y="6" width="24" height="62" rx="6" fill="#7C6CF0" ${O}/><path d="M38 68 L62 68 L50 92Z" fill="#F4E3C1" ${O}/><path d="M45 82 L55 82 L50 92Z" fill="#3A2E28"/><rect x="38" y="16" width="24" height="7" fill="#fff" opacity=".55"/></g>
     ${eye(46, 40)}${eye(60, 40)}${cheek(41, 47)}${cheek(65, 47)}`,
    /* 책 */
    `<path d="M10 26 Q30 18 50 28 Q70 18 90 26 L90 78 Q70 70 50 80 Q30 70 10 78Z" fill="#7F8FE0" ${O}/><path d="M50 28 L50 80" stroke="#fff" stroke-width="2.4" opacity=".8"/>
     ${eye(34, 52)}${eye(66, 52)}${smile(50, 60, 5)}${cheek(26, 60)}${cheek(74, 60)}`,
    /* 별 */
    `<path d="M50 8 L62 36 L92 39 L69 59 L77 89 L50 73 L23 89 L31 59 L8 39 L38 36Z" fill="#FFD04A" ${O}/>${eye(42, 50)}${eye(58, 50)}${smile(50, 59, 5)}${cheek(34, 58)}${cheek(66, 58)}`,
    /* 양 */
    `<g fill="#fff" ${O}><circle cx="28" cy="40" r="15"/><circle cx="50" cy="30" r="17"/><circle cx="72" cy="40" r="15"/><circle cx="33" cy="60" r="15"/><circle cx="67" cy="60" r="15"/></g>
     <g transform="rotate(-14 22 52)"><ellipse cx="22" cy="52" rx="12" ry="6.5" fill="#5A4B40" ${O}/><ellipse cx="22" cy="52" rx="8" ry="4" fill="#E8A9A0"/></g><g transform="rotate(14 78 52)"><ellipse cx="78" cy="52" rx="12" ry="6.5" fill="#5A4B40" ${O}/><ellipse cx="78" cy="52" rx="8" ry="4" fill="#E8A9A0"/></g>
     <ellipse cx="50" cy="57" rx="19" ry="21" fill="#5A4B40" ${O}/><g fill="#fff"><circle cx="40" cy="40" r="6.5"/><circle cx="50" cy="36" r="7.5"/><circle cx="60" cy="40" r="6.5"/></g><circle cx="43" cy="54" r="3" fill="#fff"/><circle cx="57" cy="54" r="3" fill="#fff"/><path d="M45 65 Q50 69 55 65" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    /* 머그컵 */
    `<path d="M70 42 Q92 40 90 58 Q87 74 68 72" stroke="#fff" stroke-width="12" fill="none"/><path d="M70 42 Q92 40 90 58 Q87 74 68 72" stroke="#E39A6B" stroke-width="6" fill="none"/>
     <path d="M16 34 H72 V68 Q72 88 52 88 H36 Q16 88 16 68Z" fill="#E39A6B" ${O}/>${eye(36, 60)}${eye(54, 60)}${smile(45, 68, 5)}${cheek(28, 68)}${cheek(62, 68)}
     <path d="M32 26 Q27 17 34 10 M45 26 Q40 17 47 10 M58 26 Q53 17 60 10" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    /* 구름 */
    `<path d="M26 76 Q6 76 8 58 Q10 44 28 46 Q30 24 52 24 Q72 24 76 44 Q96 44 93 62 Q90 76 74 76Z" fill="#fff" ${O}/>${eye(39, 56)}${eye(63, 56)}${smile(51, 64, 5)}${cheek(30, 64)}${cheek(72, 64)}`,
    /* 여우 */
    `<path d="M12 14 L38 34 L62 34 L88 14 L86 56 Q82 86 50 88 Q18 86 14 56Z" fill="#F08A4B" ${O}/><path d="M30 68 Q50 94 70 68 Q50 60 30 68Z" fill="#FFF3DF"/>
     <path d="M20 24 L32 34 L22 42Z M80 24 L68 34 L78 42Z" fill="#FFD0A8"/>${eye(38, 55, 3.4)}${eye(62, 55, 3.4)}<ellipse cx="50" cy="68" rx="4" ry="3" fill="${E}"/>`,
    /* 해 */ `${rays}<circle cx="50" cy="50" r="27" fill="#FFD84D" ${O}/>${eye(41, 48)}${eye(59, 48)}${smile(50, 57, 6)}${cheek(36, 56)}${cheek(64, 56)}`,
    /* 나뭇잎 */ `<path d="M50 88 C18 70 14 36 50 10 C86 36 82 70 50 88Z" fill="#6FCF7A" ${O}/><path d="M50 88 L50 24" stroke="#3E9B55" stroke-width="3" stroke-linecap="round"/><path d="M50 46 L36 36 M50 58 L64 48 M50 70 L38 60" stroke="#3E9B55" stroke-width="2.4" stroke-linecap="round"/>${eye(41, 54)}${eye(59, 54)}${smile(50, 63, 5)}${cheek(35, 62)}${cheek(65, 62)}`,
    /* 꽃 */ `${petals}<circle cx="50" cy="50" r="17" fill="#FFC93C" ${O}/>${eye(44, 48, 2.8)}${eye(56, 48, 2.8)}${smile(50, 55, 4)}${cheek(39, 55)}${cheek(61, 55)}`,
    /* 딸기 */ `<path d="M50 90 C20 76 12 46 22 34 C34 24 66 24 78 34 C88 46 80 76 50 90Z" fill="#FF5E6C" ${O}/><path d="M50 30 L38 16 L50 22 L62 16Z" fill="#4CB86B" ${O}/><g fill="#FFE8A3"><ellipse cx="34" cy="50" rx="2.2" ry="3.4"/><ellipse cx="66" cy="50" rx="2.2" ry="3.4"/><ellipse cx="42" cy="72" rx="2.2" ry="3.4"/><ellipse cx="58" cy="72" rx="2.2" ry="3.4"/><ellipse cx="50" cy="80" rx="2.2" ry="3.4"/></g>${eye(41, 56)}${eye(59, 56)}${smile(50, 64, 5)}<circle cx="35" cy="63" r="4" fill="#8FCBF0" opacity=".8"/><circle cx="65" cy="63" r="4" fill="#8FCBF0" opacity=".8"/>`,
    /* 병아리 */ `<circle cx="50" cy="56" r="32" fill="#FFE066" ${O}/><path d="M50 14 Q46 22 52 26 M44 16 Q40 24 46 26" stroke="#F4B400" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 62 L56 62 L50 70Z" fill="#FF9A3C" ${O}/>${eye(39, 52)}${eye(61, 52)}${cheek(32, 60)}${cheek(68, 60)}`,
    /* 펭귄 */ `<ellipse cx="50" cy="56" rx="30" ry="34" fill="#4A5568" ${O}/><ellipse cx="50" cy="62" rx="20" ry="25" fill="#fff"/><path d="M44 54 L56 54 L50 62Z" fill="#FF9A3C" ${O}/>${eye(40, 46)}${eye(60, 46)}${cheek(34, 54)}${cheek(66, 54)}<ellipse cx="22" cy="62" rx="6" ry="14" fill="#4A5568" ${O} transform="rotate(12 22 62)"/><ellipse cx="78" cy="62" rx="6" ry="14" fill="#4A5568" ${O} transform="rotate(-12 78 62)"/>`,
    /* 버섯 */ `<path d="M34 56 L34 80 Q50 90 66 80 L66 56Z" fill="#FFF3DF" ${O}/><path d="M20 56 C14 24 86 24 80 56Z" fill="#F0556A" ${O}/><circle cx="36" cy="40" r="5" fill="#fff"/><circle cx="58" cy="34" r="6" fill="#fff"/><circle cx="68" cy="48" r="4" fill="#fff"/>${eye(43, 66)}${eye(57, 66)}${smile(50, 72, 4)}${cheek(39, 72)}${cheek(61, 72)}`,
    /* 무지개 */ `<path d="M12 72 A38 38 0 0 1 88 72" fill="none" stroke="#FF6B6B" stroke-width="6"/><path d="M18 72 A32 32 0 0 1 82 72" fill="none" stroke="#FFC24D" stroke-width="6"/><path d="M24 72 A26 26 0 0 1 76 72" fill="none" stroke="#5CC97B" stroke-width="6"/><path d="M30 72 A20 20 0 0 1 70 72" fill="none" stroke="#5B9BFF" stroke-width="6"/><g fill="#fff" ${O}><circle cx="16" cy="76" r="9"/><circle cx="28" cy="78" r="8"/><circle cx="84" cy="76" r="9"/><circle cx="72" cy="78" r="8"/></g>`,
    /* 하트 */ `<path d="M50 88 C14 62 10 34 28 24 C40 18 50 26 50 34 C50 26 60 18 72 24 C90 34 86 62 50 88Z" fill="#9FD3F5" ${O}/>${eye(39, 48)}${eye(61, 48)}${smile(50, 57, 5)}${cheek(33, 56)}${cheek(67, 56)}`,
    /* 선인장 */ `<path d="M40 62 L26 62 Q22 62 22 56 L22 44 Q22 40 26 40 Q30 40 30 44 L30 54 L40 54Z" fill="#5CBF7E" ${O}/><path d="M60 54 L70 54 L70 36 Q70 32 74 32 Q78 32 78 36 L78 56 Q78 62 72 62 L60 62Z" fill="#5CBF7E" ${O}/><path d="M40 88 L40 40 Q40 18 50 18 Q60 18 60 40 L60 88Z" fill="#5CBF7E" ${O}/><path d="M50 26 L50 30 M46 40 L46 44 M54 48 L54 52" stroke="#2E8B57" stroke-width="2" stroke-linecap="round"/>${eye(45, 62, 2.8)}${eye(55, 62, 2.8)}${smile(50, 68, 4)}<circle cx="50" cy="14" r="5" fill="#FF8FB1" ${O}/>`,
    /* 컵케이크 */ `<path d="M24 56 L32 88 L68 88 L76 56Z" fill="#E8A87C" ${O}/><path d="M36 58 L38 86 M50 58 L50 86 M64 58 L62 86" stroke="#C98757" stroke-width="2.2"/><path d="M20 56 C14 40 28 34 34 38 C34 22 66 22 66 38 C72 34 86 40 80 56Z" fill="#FFB6C8" ${O}/><circle cx="50" cy="20" r="6" fill="#F0556A" ${O}/>${eye(41, 48)}${eye(59, 48)}${smile(50, 54, 4)}${cheek(34, 53)}${cheek(66, 53)}`,
    /* 도넛 */ `<path fill-rule="evenodd" d="M12 50 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0Z M38 50 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0Z" fill="#E8B27A" ${O}/><path fill-rule="evenodd" d="M16 50 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0Z M38 50 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0Z" fill="#FF9EC0"/><circle cx="50" cy="50" r="12" fill="none" stroke="#fff" stroke-width="3.5"/><g stroke-width="3" stroke-linecap="round"><line x1="30" y1="30" x2="36" y2="34" stroke="#FFF"/><line x1="66" y1="28" x2="62" y2="35" stroke="#6BC5FF"/><line x1="76" y1="52" x2="70" y2="52" stroke="#FFE066"/><line x1="26" y1="56" x2="32" y2="54" stroke="#6BE0A0"/><line x1="64" y1="72" x2="60" y2="66" stroke="#FFF"/><line x1="36" y1="74" x2="40" y2="68" stroke="#6BC5FF"/></g>`,
  ];
})();


/* =====================================================================
   🎃 할로윈 기본 프사 (2026-10-31 — 콩)
   ---------------------------------------------------------------------
   "B 로 통째로 교체. 새로 프사 지정한 사람들도 내일까지는 할로윈 프사로. 월욜엔 돌아오게."
   · [2026-11-04 콩] **매년 저절로** — 해마다 10/28 0시 ~ 11/2 0시(한국시간).
     할로윈(10/31) 3일 전부터 바로 다음 날까지 5일입니다. 따로 올릴 파일 없음.
     (올해만 11/4 0시까지 늘려 걸었고, 내년부터 이 규칙대로 돕니다.)
   · 기간 중에는 **사진을 올린 사람도** 보여 줄 때만 할로윈 캐릭터로 바뀝니다
     (photoShown). 올린 사진·프로필은 하나도 안 건드려요 — 프로필 꾸밈 창은
     photoSrcOf 를 그대로 써서 내 사진이 그대로 보이고, 저장도 그대로입니다.
   · 캐릭터는 열두 종, 닉네임 해시로 배정. 방장은 손으로 프랑켄(5번).
   · 끝나는 순간 열려 있는 창도 저절로 원래 프사로 돌아옵니다.
   · 서버를 쓰지 않습니다 — 통신량 0, 보안규칙 그대로.
   ★ 걷어내려면: 이 덩어리 · snowmanSvg 의 한 줄 · photoShown 을 쓰는 네 곳.
   ===================================================================== */
/* 해마다 10/28 0시 ~ 11/2 0시 (한국시간) — 시작 날은 포함, 끝 시각은 미포함 */
function halloweenWindow(y) {
  return [Date.parse(`${y}-10-28T00:00:00+09:00`), Date.parse(`${y}-11-02T00:00:00+09:00`)];
}
let _hwYear = 0, _hwStart = 0, _hwEnd = 0;
function halloweenOn() {
  const now = Date.now();
  const y = new Date(now + 9 * 3600 * 1000).getUTCFullYear();      // 한국시간 기준 해
  if (y !== _hwYear) { _hwYear = y; [_hwStart, _hwEnd] = halloweenWindow(y); }
  return now >= _hwStart && now < _hwEnd;
}
window.halloweenOn = halloweenOn;

/* =====================================================================
   🎄 크리스마스 기본 프사 (2026-11-04 — 콩) — 할로윈과 같은 틀
   ---------------------------------------------------------------------
   · **매년 저절로** — 해마다 12/18 0시 ~ 12/27 0시(한국시간). 크리스마스(12/25)
     7일 전부터 27일 0시까지 10일. 따로 올릴 파일 없음.
   · 기간 중에는 **사진을 올린 사람도** 보여 줄 때만 이 캐릭터로 바뀝니다 (photoShown).
     올린 사진·프로필은 하나도 안 건드립니다. 끝나면 저절로 돌아와요.
   · 캐릭터는 열두 종, 닉네임 해시로 배정. 방장은 손으로 산타(0번).
   · 서버를 쓰지 않습니다 — 통신량 0, 보안규칙 그대로.
   · 전구 가랜드와 눈은 script_christmas.js — 기간은 이 함수(christmasOn) 하나로 정합니다.
   ===================================================================== */
function christmasWindow(y) {
  return [Date.parse(`${y}-12-18T00:00:00+09:00`), Date.parse(`${y}-12-27T00:00:00+09:00`)];
}
let _xmYear = 0, _xmStart = 0, _xmEnd = 0;
function christmasOn() {
  const now = Date.now();
  const y = new Date(now + 9 * 3600 * 1000).getUTCFullYear();      // 한국시간 기준 해
  if (y !== _xmYear) { _xmYear = y; [_xmStart, _xmEnd] = christmasWindow(y); }
  return now >= _xmStart && now < _xmEnd;
}
window.christmasOn = christmasOn;
/* 🎛 장식 스위치 (2026-12-20 콩) — 머리말 시계 옆. 가랜드·눈(할로윈 가랜드도)을 이 기기에서 켜고 끕니다.
   기본 프사 캐릭터는 그대로 — 전구·눈처럼 계속 움직이는 것만 끕니다. */
window.seasonFxOn = function () { try { return window.AppStore?.getItem("seasonFx") !== "0"; } catch (e) { return true; } };
/** 할로윈이든 크리스마스든 — 기본 프사를 시즌 캐릭터로 바꾸는 기간인가 */
function seasonOn() { return halloweenOn() || christmasOn(); }
window.seasonOn = seasonOn;
const CHRISTMAS_CHARS = (() => {
const O='stroke="#fff" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke"';
const D='#3A2E28';
const eyes=(y=58,dx=9,r=3)=>`<circle cx="${50-dx}" cy="${y}" r="${r}" fill="${D}"/><circle cx="${50+dx}" cy="${y}" r="${r}" fill="${D}"/>`;
const smile=(y=68,w=6)=>`<path d="M${50-w} ${y} Q50 ${y+6} ${50+w} ${y}" stroke="${D}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
const blush=(y=65,dx=16)=>`<circle cx="${50-dx}" cy="${y}" r="3.6" fill="#FF9FB0" opacity=".7"/><circle cx="${50+dx}" cy="${y}" r="3.6" fill="#FF9FB0" opacity=".7"/>`;
/* 겹치는 모양을 한 덩어리 윤곽으로 — 흰 테두리를 먼저 굵게 깔고 그 위에 색을 얹습니다 */
const blob=(shapes,fill)=>`<g fill="${fill}" stroke="#fff" stroke-width="7" stroke-linejoin="round">${shapes}</g><g fill="${fill}">${shapes}</g>`;

const CHARS=[
 ["산타",`<circle cx="50" cy="60" r="25" fill="#FFE2CC" ${O}/><circle cx="50" cy="68" r="4.5" fill="#FF9FB0"/>${eyes(60)}<path d="M26 66 Q50 106 74 66 Q62 78 50 76 Q38 78 26 66Z" fill="#fff" ${O}/><path d="M24 46 Q24 10 58 8 Q56 28 76 46 Q50 38 24 46Z" fill="#E5383B" ${O}/><rect x="21" y="41" width="58" height="12" rx="6" fill="#fff" ${O}/><circle cx="60" cy="8" r="7.5" fill="#fff" ${O}/>`],
 ["루돌프",`<path d="M34 42 L26 14 M26 14 L16 20 M26 14 L34 12 M66 42 L74 14 M74 14 L84 20 M74 14 L66 12" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none"/><path d="M34 42 L26 14 M26 14 L16 20 M26 14 L34 12 M66 42 L74 14 M74 14 L84 20 M74 14 L66 12" stroke="#8A5A36" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="20" cy="52" rx="9" ry="6" fill="#B9835A" ${O}/><ellipse cx="80" cy="52" rx="9" ry="6" fill="#B9835A" ${O}/><ellipse cx="50" cy="62" rx="27" ry="27" fill="#B9835A" ${O}/><ellipse cx="50" cy="73" rx="15" ry="11" fill="#E8C39E"/>${eyes(56,12)}<circle cx="50" cy="70" r="7.5" fill="#E5383B"/><circle cx="47.5" cy="67.5" r="2" fill="#fff" opacity=".7"/>${smile(80,5)}`],
 ["눈사람",`<circle cx="50" cy="76" r="22" fill="#fff" ${O}/><circle cx="50" cy="40" r="19" fill="#fff" ${O}/><path d="M32 54 Q50 64 68 54 L68 63 Q50 73 32 63Z" fill="#E5383B" ${O}/><rect x="59" y="58" width="10" height="22" rx="3" fill="#E5383B" ${O}/><ellipse cx="50" cy="24" rx="23" ry="5" fill="#2E2A33" ${O}/><rect x="37" y="6" width="26" height="19" rx="3" fill="#2E2A33" ${O}/><rect x="37" y="17" width="26" height="5" fill="#E5383B"/>${eyes(38,7,2.6)}<path d="M50 42 L65 45 L50 48Z" fill="#FF8A1F"/><circle cx="50" cy="74" r="2.8" fill="${D}"/><circle cx="50" cy="85" r="2.8" fill="${D}"/>`],
 ["트리",`<rect x="43" y="82" width="14" height="12" rx="2" fill="#8B5A2B" ${O}/><path d="M50 12 L70 38 H60 L80 62 H65 L88 86 H12 L35 62 H20 L40 38 H30Z" fill="#2E8B57" ${O}/><path d="M50 2 L53 9 L61 9 L55 14 L57 22 L50 17 L43 22 L45 14 L39 9 L47 9Z" fill="#FFD166" ${O}/>${eyes(56,8,2.8)}${smile(64,5)}<circle cx="32" cy="76" r="4.2" fill="#E5383B"/><circle cx="68" cy="74" r="4.2" fill="#FFD166"/><circle cx="50" cy="78" r="4.2" fill="#4DA3FF"/><circle cx="40" cy="42" r="3.4" fill="#E5383B"/><circle cx="60" cy="46" r="3.4" fill="#FFD166"/>`],
 ["진저브레드",blob(`<circle cx="50" cy="28" r="18"/><rect x="33" y="42" width="34" height="34" rx="10"/><rect x="12" y="44" width="76" height="16" rx="8"/><rect x="33" y="66" width="17" height="28" rx="8"/><rect x="50" y="66" width="17" height="28" rx="8"/>`,"#C98A4B")+`<g stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M17 52 H23 M77 52 H83 M36 86 H46 M54 86 H64"/></g><circle cx="43" cy="26" r="2.6" fill="#4A2C17"/><circle cx="57" cy="26" r="2.6" fill="#4A2C17"/><path d="M44 34 Q50 39 56 34" stroke="#4A2C17" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="50" cy="52" r="3.6" fill="#E5383B"/><circle cx="50" cy="63" r="3.6" fill="#2E8B57"/><circle cx="37" cy="31" r="3" fill="#FF9FB0" opacity=".7"/><circle cx="63" cy="31" r="3" fill="#FF9FB0" opacity=".7"/>`],
 ["엘프",`<path d="M28 60 L8 50 L29 52Z" fill="#FFE2CC" ${O}/><path d="M72 60 L92 50 L71 52Z" fill="#FFE2CC" ${O}/><circle cx="50" cy="62" r="23" fill="#FFE2CC" ${O}/>${eyes(62,9)}${smile(71,6)}${blush(68,15)}<path d="M25 50 Q28 18 60 12 Q76 8 90 26 Q72 22 75 50 Q50 40 25 50Z" fill="#2E8B57" ${O}/><rect x="22" y="44" width="56" height="10" rx="5" fill="#E5383B" ${O}/><circle cx="90" cy="26" r="6.5" fill="#FFD166" ${O}/>`],
 ["선물상자",`<rect x="20" y="42" width="60" height="46" rx="6" fill="#E5383B" ${O}/><rect x="44" y="42" width="12" height="46" fill="#FFD166"/><rect x="15" y="32" width="70" height="16" rx="5" fill="#C1121F" ${O}/><rect x="44" y="32" width="12" height="16" fill="#FFD166"/><ellipse cx="38" cy="24" rx="13" ry="9" transform="rotate(-20 38 24)" fill="#FFD166" ${O}/><ellipse cx="62" cy="24" rx="13" ry="9" transform="rotate(20 62 24)" fill="#FFD166" ${O}/><circle cx="50" cy="29" r="5" fill="#E8A92A"/><circle cx="33" cy="60" r="3" fill="${D}"/><circle cx="67" cy="60" r="3" fill="${D}"/><path d="M45 69 Q50 75 55 69" stroke="${D}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="29" cy="70" r="4" fill="#7EC8F5" opacity=".9"/><circle cx="71" cy="70" r="4" fill="#7EC8F5" opacity=".9"/>`],
 ["양말",blob(`<rect x="34" y="14" width="32" height="44" rx="4"/><path d="M34 50 L66 50 Q70 66 90 72 Q96 86 82 92 Q64 96 40 72 Q32 62 34 50Z"/>`,"#E5383B")+`<rect x="30" y="10" width="40" height="15" rx="6" fill="#fff" ${O}/><path d="M74 84 Q86 82 88 90 Q80 94 74 90Z" fill="#fff"/><circle cx="46" cy="40" r="3" fill="${D}"/><circle cx="58" cy="40" r="3" fill="${D}"/><path d="M47 48 Q52 53 57 48" stroke="${D}" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="41" cy="46" r="3" fill="#FF9FB0" opacity=".8"/><circle cx="63" cy="46" r="3" fill="#FF9FB0" opacity=".8"/>`],
 ["종",`<path d="M50 14 Q26 18 26 54 L16 74 H84 L74 54 Q74 18 50 14Z" fill="#FFC93C" ${O}/><circle cx="50" cy="80" r="7.5" fill="#E8A92A" ${O}/><path d="M50 14 Q38 2 28 10 Q38 18 50 14 Q62 18 72 10 Q62 2 50 14Z" fill="#2E8B57" ${O}/><circle cx="50" cy="14" r="4.5" fill="#E5383B"/>${eyes(52,10,3.2)}${smile(62,6)}${blush(60,17)}<path d="M34 34 Q36 26 44 24" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".6"/>`],
 ["캔디케인",`<path d="M62 92 V36 Q62 12 42 12 Q22 12 22 34" stroke="#fff" stroke-width="25" stroke-linecap="round" fill="none"/><path d="M62 92 V36 Q62 12 42 12 Q22 12 22 34" stroke="#E5383B" stroke-width="17" stroke-linecap="round" fill="none"/><path d="M62 92 V36 Q62 12 42 12 Q22 12 22 34" stroke="#fff" stroke-width="17" fill="none" stroke-dasharray="6 11"/><circle cx="56" cy="66" r="2.8" fill="${D}"/><circle cx="68" cy="66" r="2.8" fill="${D}"/><path d="M58 73 Q62 77 66 73" stroke="${D}" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="53" cy="72" r="2.6" fill="#FF9FB0" opacity=".9"/><circle cx="71" cy="72" r="2.6" fill="#FF9FB0" opacity=".9"/>`],
 ["펭귄",`<ellipse cx="50" cy="60" rx="29" ry="32" fill="#2F3A56" ${O}/><ellipse cx="50" cy="68" rx="17" ry="21" fill="#fff"/><path d="M44 52 L56 52 L50 62Z" fill="#FF8A1F"/><circle cx="41" cy="46" r="4.2" fill="#fff"/><circle cx="59" cy="46" r="4.2" fill="#fff"/><circle cx="41.5" cy="46.5" r="2" fill="${D}"/><circle cx="58.5" cy="46.5" r="2" fill="${D}"/><path d="M24 60 Q16 66 22 78 M76 60 Q84 66 78 78" stroke="#2F3A56" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M26 62 Q50 74 74 62 L74 72 Q50 84 26 72Z" fill="#2E8B57" ${O}/><path d="M32 30 Q34 6 56 8 Q54 20 70 30 Q50 24 32 30Z" fill="#E5383B" ${O}/><rect x="29" y="27" width="44" height="8" rx="4" fill="#fff" ${O}/><circle cx="56" cy="8" r="5.5" fill="#fff" ${O}/>`],
 ["별",`<ellipse cx="50" cy="9" rx="14" ry="4.5" fill="none" stroke="#fff" stroke-width="7"/><ellipse cx="50" cy="9" rx="14" ry="4.5" fill="none" stroke="#FFD166" stroke-width="3.2"/><path d="M50 14 L61 42 L92 44 L68 63 L77 93 L50 76 L23 93 L32 63 L8 44 L39 42Z" fill="#FFD166" ${O}/>${eyes(56,9,3)}${smile(65,6)}${blush(63,16)}`]
];
  return CHARS.map(c => c[1]);      // 산타 · 루돌프 · 눈사람 · 트리 · 진저브레드 · 엘프 · 선물상자 · 양말 · 종 · 캔디케인 · 펭귄 · 별
})();
const CHRISTMAS_ADMIN_PICK = 0;       // 방장은 산타
function christmasIndex(nick) {
  const s = String(nick || "");
  const pick = window.AVATAR_CHAR_PICK;
  if (pick && Object.prototype.hasOwnProperty.call(pick, s)) return CHRISTMAS_ADMIN_PICK;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) % CHRISTMAS_CHARS.length;
}
const HALLOWEEN_CHARS = [
    /* 호박 */ "<path d=\"M50 20 Q50 10 60 8\" stroke=\"#4a7c3a\" stroke-width=\"4.5\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"50\" cy=\"58\" rx=\"36\" ry=\"30\" fill=\"#FF8A1F\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M50 28 Q36 58 50 88 M50 28 Q64 58 50 88 M30 34 Q18 58 30 82 M70 34 Q82 58 70 82\" stroke=\"#D96F10\" stroke-width=\"2.5\" fill=\"none\"/><path d=\"M33 52 L42 52 L37.5 44Z M58 52 L67 52 L62.5 44Z\" fill=\"#3A2E28\"/><path d=\"M36 68 Q50 80 64 68 L60 66 L56 70 L50 66 L44 70 L40 66Z\" fill=\"#3A2E28\"/>",
    /* 유령 */ "<path d=\"M20 90 L20 48 Q20 14 50 14 Q80 14 80 48 L80 90 L70 82 L60 90 L50 82 L40 90 L30 82Z\" fill=\"#fff\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><ellipse cx=\"40\" cy=\"48\" rx=\"4\" ry=\"6\" fill=\"#3A2E28\"/><ellipse cx=\"60\" cy=\"48\" rx=\"4\" ry=\"6\" fill=\"#3A2E28\"/><ellipse cx=\"50\" cy=\"64\" rx=\"5\" ry=\"6.5\" fill=\"#3A2E28\"/><circle cx=\"33\" cy=\"60\" r=\"4\" fill=\"#FFB1C2\" opacity=\".7\"/><circle cx=\"67\" cy=\"60\" r=\"4\" fill=\"#FFB1C2\" opacity=\".7\"/>",
    /* 박쥐 */ "<path d=\"M6 42 Q20 26 36 38 L36 66 Q22 56 6 62 Q12 52 6 42Z M94 42 Q80 26 64 38 L64 66 Q78 56 94 62 Q88 52 94 42Z\" fill=\"#5b4b73\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M34 34 L30 12 L46 28Z M66 34 L70 12 L54 28Z\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"56\" r=\"25\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"41\" cy=\"52\" r=\"5\" fill=\"#fff\"/><circle cx=\"59\" cy=\"52\" r=\"5\" fill=\"#fff\"/><circle cx=\"41\" cy=\"53\" r=\"2.5\" fill=\"#3A2E28\"/><circle cx=\"59\" cy=\"53\" r=\"2.5\" fill=\"#3A2E28\"/><path d=\"M44 66 L47 72 L50 66 L53 72 L56 66Z\" fill=\"#fff\"/>",
    /* 마녀 고양이 */ "<path d=\"M22 50 L26 22 L46 38Z M78 50 L74 22 L54 38Z\" fill=\"#3a3340\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"62\" r=\"28\" fill=\"#3a3340\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"40\" cy=\"60\" r=\"5\" fill=\"#C8F06A\"/><circle cx=\"60\" cy=\"60\" r=\"5\" fill=\"#C8F06A\"/><ellipse cx=\"40\" cy=\"60\" rx=\"1.6\" ry=\"4\" fill=\"#3A2E28\"/><ellipse cx=\"60\" cy=\"60\" rx=\"1.6\" ry=\"4\" fill=\"#3A2E28\"/><path d=\"M46 70 Q50 74 54 70\" stroke=\"#fff\" stroke-width=\"2\" fill=\"none\"/><path d=\"M18 40 Q50 32 82 40 Q50 48 18 40Z\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M33 38 L50 6 L67 38Z\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><rect x=\"36\" y=\"30\" width=\"28\" height=\"5\" fill=\"#FF8A1F\"/>",
    /* 해골 */ "<path d=\"M50 12 C24 12 18 32 22 50 C24 58 30 60 30 66 L30 80 L70 80 L70 66 C70 60 76 58 78 50 C82 32 76 12 50 12Z\" fill=\"#fff\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><ellipse cx=\"38\" cy=\"48\" rx=\"8\" ry=\"9\" fill=\"#3A2E28\"/><ellipse cx=\"62\" cy=\"48\" rx=\"8\" ry=\"9\" fill=\"#3A2E28\"/><path d=\"M50 58 L46 68 L54 68Z\" fill=\"#3A2E28\"/><path d=\"M38 70 V80 M46 70 V80 M54 70 V80 M62 70 V80\" stroke=\"#3A2E28\" stroke-width=\"2.5\"/>",
    /* 프랑켄 */ "<rect x=\"22\" y=\"22\" width=\"56\" height=\"62\" rx=\"14\" fill=\"#B9E08A\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M22 36 Q50 20 78 36 L78 28 Q50 8 22 28Z\" fill=\"#3a3340\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><rect x=\"14\" y=\"52\" width=\"8\" height=\"12\" rx=\"3\" fill=\"#8A93A8\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><rect x=\"78\" y=\"52\" width=\"8\" height=\"12\" rx=\"3\" fill=\"#8A93A8\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M34 46 H46 M54 46 H66\" stroke=\"#3A2E28\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"40\" cy=\"52\" r=\"3\" fill=\"#3A2E28\"/><circle cx=\"60\" cy=\"52\" r=\"3\" fill=\"#3A2E28\"/><path d=\"M38 70 H62\" stroke=\"#3A2E28\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M44 66 V74 M50 66 V74 M56 66 V74\" stroke=\"#3A2E28\" stroke-width=\"2\"/><path d=\"M62 28 L68 34 L64 38\" stroke=\"#3A2E28\" stroke-width=\"2\" fill=\"none\"/>",
    /* 미라 */ "<rect x=\"22\" y=\"14\" width=\"56\" height=\"72\" rx=\"24\" fill=\"#F4EBD3\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M24 36 H76 M22 52 H78 M24 68 H76\" stroke=\"#CFC2A0\" stroke-width=\"3.5\"/><rect x=\"30\" y=\"40\" width=\"40\" height=\"14\" rx=\"6\" fill=\"#3A2E28\"/><circle cx=\"40\" cy=\"47\" r=\"4\" fill=\"#fff\"/><circle cx=\"60\" cy=\"47\" r=\"4\" fill=\"#fff\"/><circle cx=\"40\" cy=\"47\" r=\"1.8\" fill=\"#3A2E28\"/><circle cx=\"60\" cy=\"47\" r=\"1.8\" fill=\"#3A2E28\"/><path d=\"M44 68 Q50 72 56 68\" stroke=\"#3A2E28\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/>",
    /* 드라큘라 */ "<path d=\"M14 90 L22 52 L36 74Z M86 90 L78 52 L64 74Z\" fill=\"#2E2540\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"52\" r=\"26\" fill=\"#F7E7E0\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M26 44 Q50 18 74 44 Q64 34 50 38 Q36 34 26 44Z\" fill=\"#2a2030\"/><circle cx=\"41\" cy=\"54\" r=\"3.2\" fill=\"#3A2E28\"/><circle cx=\"59\" cy=\"54\" r=\"3.2\" fill=\"#3A2E28\"/><path d=\"M42 66 Q50 72 58 66\" stroke=\"#3A2E28\" stroke-width=\"2.4\" fill=\"none\"/><path d=\"M44 67 L46 73 L48 68Z M52 68 L54 73 L56 67Z\" fill=\"#fff\" stroke=\"#3A2E28\" stroke-width=\"1\"/><circle cx=\"35\" cy=\"62\" r=\"4\" fill=\"#FF9FB0\" opacity=\".7\"/><circle cx=\"65\" cy=\"62\" r=\"4\" fill=\"#FF9FB0\" opacity=\".7\"/>",
    /* 사탕 */ "<path d=\"M14 40 L30 50 L30 70 L14 80 Z M86 40 L70 50 L70 70 L86 80 Z\" fill=\"#FF8AB8\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"60\" r=\"26\" fill=\"#FF8A1F\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M50 34 A26 26 0 0 1 76 60\" stroke=\"#fff\" stroke-width=\"6\" fill=\"none\" opacity=\".6\"/><circle cx=\"41\" cy=\"56\" r=\"3.2\" fill=\"#3A2E28\"/><circle cx=\"59\" cy=\"56\" r=\"3.2\" fill=\"#3A2E28\"/><path d=\"M43 66 Q50 73 57 66\" stroke=\"#3A2E28\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/>",
    /* 거미 */ "<path d=\"M28 52 Q8 36 6 60\" stroke=\"#3B2A55\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M30 60 Q10 60 8 82\" stroke=\"#3B2A55\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M70 52 Q92 36 94 60\" stroke=\"#3B2A55\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M70 60 Q90 60 92 82\" stroke=\"#3B2A55\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"50\" cy=\"58\" r=\"26\" fill=\"#6A4C93\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"41\" cy=\"52\" r=\"6\" fill=\"#fff\"/><circle cx=\"59\" cy=\"52\" r=\"6\" fill=\"#fff\"/><circle cx=\"41\" cy=\"53\" r=\"2.8\" fill=\"#3A2E28\"/><circle cx=\"59\" cy=\"53\" r=\"2.8\" fill=\"#3A2E28\"/><path d=\"M43 68 Q50 74 57 68\" stroke=\"#fff\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M50 4 V32\" stroke=\"#B9A6D6\" stroke-width=\"2\"/>",
    /* 외눈 괴물 */ "<path d=\"M20 86 Q14 40 50 18 Q86 40 80 86Z\" fill=\"#7BD88F\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"50\" r=\"15\" fill=\"#fff\"/><circle cx=\"50\" cy=\"50\" r=\"7\" fill=\"#7A4FD0\"/><circle cx=\"50\" cy=\"50\" r=\"3\" fill=\"#3A2E28\"/><path d=\"M38 72 Q50 80 62 72\" stroke=\"#3A2E28\" stroke-width=\"2.6\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M34 22 L30 8 M66 22 L70 8\" stroke=\"#4FB868\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"30\" cy=\"8\" r=\"4\" fill=\"#FF8A1F\"/><circle cx=\"70\" cy=\"8\" r=\"4\" fill=\"#FF8A1F\"/>",
    /* 마녀 */ "<path d=\"M24 50 Q20 84 34 90 L66 90 Q80 84 76 50Z\" fill=\"#E8793C\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><circle cx=\"50\" cy=\"56\" r=\"24\" fill=\"#FFE2CC\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M26 52 Q50 36 74 52 Q70 40 50 38 Q30 40 26 52Z\" fill=\"#E8793C\"/><circle cx=\"41\" cy=\"58\" r=\"3.2\" fill=\"#3A2E28\"/><circle cx=\"59\" cy=\"58\" r=\"3.2\" fill=\"#3A2E28\"/><path d=\"M44 68 Q50 73 56 68\" stroke=\"#3A2E28\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\"/><circle cx=\"35\" cy=\"64\" r=\"4\" fill=\"#FF9FB0\" opacity=\".7\"/><circle cx=\"65\" cy=\"64\" r=\"4\" fill=\"#FF9FB0\" opacity=\".7\"/><path d=\"M16 38 Q50 28 84 38 Q50 48 16 38Z\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><path d=\"M32 36 L50 2 L68 36Z\" fill=\"#3B2A55\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linejoin=\"round\" paint-order=\"stroke\"/><rect x=\"36\" y=\"29\" width=\"28\" height=\"5\" fill=\"#FF8A1F\"/>",
];
const HALLOWEEN_ADMIN_PICK = 5;
function halloweenIndex(nick) {
  const s = String(nick || "");
  const pick = window.AVATAR_CHAR_PICK;
  if (pick && Object.prototype.hasOwnProperty.call(pick, s)) return HALLOWEEN_ADMIN_PICK;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) % HALLOWEEN_CHARS.length;
}
/** 보여 줄 사진 — 할로윈 기간엔 모두 "사진 없음"으로 (기본 프사 자리에 할로윈 캐릭터가 뜹니다) */
function photoShown(prof) { return seasonOn() ? "" : photoSrcOf(prof); }
window.photoShown = photoShown;

/* ── 사진이 깨지면 기본 캐릭터로 ───────────────────────────────
   (2026-11-18 콩: 카드·채팅 프사가 깨진 그림으로 보임)
   창고 사진이 지워졌거나 잠깐 못 받아져도 깨진 아이콘 대신 기본 프사가 뜹니다.
   img 의 error 는 거품이 안 올라와서 capture 로 한 번만 걸어 둡니다 (통신량 0). */
document.addEventListener("error", (e) => {
  try {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    const box = img.closest("[data-avatar-of], .card-avatar");
    if (!box || !box.classList.contains("has-photo")) return;
    const nick = box.dataset.avatarOf || box.closest("[data-card-nick]")?.dataset.cardNick || "";
    box.classList.remove("has-photo"); box.classList.add("has-snow");
    box.innerHTML = snowmanSvg(nick);
  } catch (err) {}
}, true);
/* 켜 둔 창에서도 기간이 시작·끝나는 순간 프사가 저절로 바뀝니다.
   setTimeout 은 약 24일이 한계라 **최대 6시간마다 다시 살펴보며** 다음 경계에 맞춥니다 (통신량 0). */
let _hwShown = seasonOn();
(function 경계살피기() {
  const 바꾸기 = () => {
    try {
      document.querySelectorAll("[data-avatar-of]").forEach(el => {
        const nick = el.dataset.avatarOf || "";
        const photo = photoShown((window._profileCache || {})[nick]);
        if (photo) {
          el.classList.remove("has-snow"); el.classList.add("has-photo");
          el.innerHTML = `<img src="${escapeHtml(photo)}" alt="" loading="lazy">`;
        } else {
          el.classList.remove("has-photo"); el.classList.add("has-snow");
          el.innerHTML = snowmanSvg(nick);
        }
      });
    } catch (e) {}
    try { window.rerenderUserCards?.(); } catch (e) {}
  };
  const 한바퀴 = () => {
    const 지금켜짐 = seasonOn();
    if (지금켜짐 !== _hwShown) { _hwShown = 지금켜짐; 바꾸기(); }
    const now = Date.now();
    const y = new Date(now + 9 * 3600 * 1000).getUTCFullYear();
    /* 할로윈·크리스마스 두 기간 중 가장 가까운 시작·끝 */
    let 다음 = 0;
    [halloweenWindow(y), christmasWindow(y)].forEach(([시작, 끝]) => {
      [시작, 끝].forEach(t => { if (t > now && (!다음 || t < 다음)) 다음 = t; });
    });
    const 남은 = 다음 ? 다음 - now + 800 : 6 * 3600 * 1000;
    setTimeout(한바퀴, Math.max(1000, Math.min(남은, 6 * 3600 * 1000)));
  };
  setTimeout(한바퀴, 1000);
})();

/* 🦊 손으로 정해 둔 캐릭터 (2026-10-28 콩 — 방장의 특권) — 표는 window.AVATAR_CHAR_PICK ({닉: 캐릭터 번호}).
   ★ 표는 script_realtime.js 에 있습니다 — 방장 닉(ADMIN_NICK)이 거기 있어서, 닉을 여기 또 베껴 적지 않으려고요.
   여기 없는 닉은 아래 해시로 자동 배정됩니다. */
/** 닉네임으로 캐릭터 번호 (배경색과 따로 흔들리도록 해시를 한 번 더 섞습니다) */
function avatarCharIndex(nick) {
  const s = String(nick || "");
  const pick = window.AVATAR_CHAR_PICK;
  if (pick && Object.prototype.hasOwnProperty.call(pick, s) && AVATAR_CHARS[pick[s]]) return pick[s];
  let h = 2166136261;                       // FNV-1a — 한글 닉네임도 골고루 흩어집니다
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) % AVATAR_CHARS.length;
}

function snowmanSvg(nick, bgOverride) {
  const bg = sanitizeHexColor(bgOverride) || snowBgFor(nick);
  return `<svg class="snowman" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"
               role="img" aria-label="기본 프로필 캐릭터" focusable="false">
            <rect width="100" height="100" fill="${bg}"/>
            ${halloweenOn() ? HALLOWEEN_CHARS[halloweenIndex(nick)] : (christmasOn() ? CHRISTMAS_CHARS[christmasIndex(nick)] : AVATAR_CHARS[avatarCharIndex(nick)])}
          </svg>`;
}

window.snowColor = snowColor;
window.snowmanSvg = snowmanSvg;

/* ---------------------------------------------------------------------
   채팅 말풍선 아바타
   ---------------------------------------------------------------------
   메시지에는 보낸 시점의 이모지(data.emoji)만 저장돼 있습니다.
   사진을 메시지마다 복사하면 10KB씩 불어나므로, 렌더 시점에 프로필에서
   찾아옵니다. 대신 프사를 바꾸면 과거 말풍선까지 함께 갱신됩니다.
   ------------------------------------------------------------------- */
function chatAvatarHtml(user) {
  const nick = String(user || "");
  const prof = (window._profileCache || {})[nick] || {};
  const photo = photoShown(prof);
  const attrs = `data-avatar-of="${escapeHtml(nick)}"`;

  return photo
    ? `<div class="profile-emoji has-photo" ${attrs}><img src="${escapeHtml(photo)}" alt="" loading="lazy"></div>`
    : `<div class="profile-emoji has-snow" ${attrs}>${snowmanSvg(nick)}</div>`;
}

/** 프로필이 갱신되면 이미 그려진 말풍선 아바타도 바꿔치기 */
function refreshChatAvatars() {
  const box = document.getElementById("chat-box");
  if (!box) return;

  box.querySelectorAll("[data-avatar-of]").forEach(el => {
    const nick = el.dataset.avatarOf || "";
    const photo = photoShown((window._profileCache || {})[nick]);

    if (photo) {
      const img = el.querySelector("img");
      if (img && img.getAttribute("src") === photo) return;  // 변화 없음
      el.classList.remove("has-snow");
      el.classList.add("has-photo");
      el.innerHTML = `<img src="${escapeHtml(photo)}" alt="" loading="lazy">`;
    } else if (el.classList.contains("has-photo") || seasonOn()) {
      el.classList.remove("has-photo");
      el.classList.add("has-snow");
      el.innerHTML = snowmanSvg(nick);
    }
  });
}

window.writingSlotLabel = writingSlotLabel;
window.sanitizeAccent = sanitizeAccent;
window.sanitizePhoto = sanitizePhoto;
window.fileToSquareDataUrl = fileToSquareDataUrl;
window.chatAvatarHtml = chatAvatarHtml;
window.refreshChatAvatars = refreshChatAvatars;

/* =====================================================================
   프로필 구독 — 사람별로 따로 답니다

   [예전 방식과 왜 바꿨나]
   전에는 users 전체를 통째로 구독했습니다. 짧은 코드였지만 두 가지가
   걸렸어요.

     ① 남이 투두를 한 글자 칠 때마다 이 콜백이 돌았습니다.
        투두·오늘 목표가 프로필과 같은 users 아래 있으니까요.
        직전 값과 비교해 다시 그리는 것만 막아 뒀을 뿐, **받아오는 것 자체는
        막지 못했습니다.** 사람이 많을수록 계속 오갔어요.
     ② users 를 통째로 읽을 수 있어야 하니, 남의 할 일도 읽을 수 있는
        상태로 열어 둘 수밖에 없었습니다.

   그래서 **필요한 가지만** 봅니다 — users/{닉}/profile.
   지금 방에 있는 사람만 달고, 나가면 뗍니다. 카드에 쓰는 값은 그대로라
   보는 쪽(window._profileCache)은 아무것도 달라지지 않습니다.
   ===================================================================== */
let _profileRefs = {};        // { 닉: ref } — 지금 듣고 있는 사람들
let _profileSignature = null;
let _profileSyncBound = false;

function _profilesChanged() {
  const sig = JSON.stringify(window._profileCache || {});
  if (sig === _profileSignature) return;
  _profileSignature = sig;

  window.rerenderUserCards?.();
  try { refreshChatAvatars(); } catch (e) {}
  try { refreshChatNickColors(); } catch (e) {}
}

/* 방에 있는 사람 목록에 맞춰 리스너를 붙이고 뗍니다.
   status 가 바뀔 때마다 불려도 괜찮게, 이미 달린 사람은 건너뜁니다. */
function syncProfileRefs() {
  const cache = window._statusCache || {};
  /* ★ [2026-10-16 콩 "오프인 벨벨님 프사가 지난 채팅에 보여 — 원래 나가면 눈사람"]
       status 줄은 창을 갑자기 닫거나 새로고침 도중 끊기면 **끊김 표시만 단 채 남아** 있을 수 있어요
       (카드는 isOnline 이 숨기지만 줄 자체는 그대로). 줄이 있다고 다 "방에 있는 사람"으로 치면
       나간 사람의 프사가 계속 보입니다 → 접속 중으로 **판정된 줄만** 셉니다. */
  const 지금 = (window.serverNow ? window.serverNow() : Date.now());
  const 방에있나 = (row) => (window.SOLO || typeof window.isOnline !== "function") ? true : window.isOnline(row, 지금);
  const want = new Set(Object.keys(cache).filter(n => 방에있나(cache[n])));
  if (myNick) want.add(myNick);          // 내 것은 늘 봅니다

  /* 나간 사람 — 리스너를 뗍니다 */
  Object.keys(_profileRefs).forEach(nick => {
    if (want.has(nick)) return;
    try { _profileRefs[nick].off(); } catch (e) {}
    delete _profileRefs[nick];
  });

  /* 캐시도 함께 정리합니다.

     리스너 목록을 기준으로 지우면 빈 곳이 생깁니다 — 리스너를 이미 뗀
     뒤에 캐시에만 남아 있는 사람은 영영 안 지워져요. 그래서 "지금 방에
     있는 사람"을 기준으로 캐시 쪽을 훑습니다. */
  const cacheNow = window._profileCache || {};
  Object.keys(cacheNow).forEach(nick => {
    if (!want.has(nick)) delete cacheNow[nick];
  });

  /* 새로 들어온 사람 */
  want.forEach(nick => {
    if (_profileRefs[nick]) return;
    const ref = db.ref(`users/${nick}/profile`);
    _profileRefs[nick] = ref;
    ref.on("value", snap => {
      const p = snap.val();
      window._profileCache = window._profileCache || {};
      if (p) window._profileCache[nick] = p;
      else delete window._profileCache[nick];
      _profilesChanged();
    });
  });

  _profilesChanged();
}

function listenProfiles() {
  window._profileCache = window._profileCache || {};
  syncProfileRefs();

  /* 접속자 목록이 바뀔 때마다 따라갑니다. renderUserCards 는 status 가
     올 때마다 불리므로 여기에 얹으면 딱 맞아요. */
  if (_profileSyncBound) return;
  _profileSyncBound = true;
  const _render = window.renderUserCards;
  if (typeof _render === "function" && !_render.__profileSynced) {
    const wrapped = function () {
      try { syncProfileRefs(); } catch (e) {}
      return _render.apply(this, arguments);
    };
    wrapped.__profileSynced = true;
    window.renderUserCards = wrapped;
  }
}

async function loadMyProfile() {
  if (!myNick) return {};
  try {
    const snap = await db.ref(`users/${myNick}/profile`).once("value");
    const p = snap.val() || {};

    return p;
  } catch (e) {
    console.warn("[loadMyProfile failed]", e);
    return {};
  }
}

/* [2026-08-15] 꾸밀 카드 고르기 — 🧘 혼자 방에서 유령 카드를 누르면
   그 카드를 편집합니다. 평소(진짜 방)에는 늘 내 카드예요. */
function profileTargetNick() {
  return window._profTargetNick || myNick;
}
window.getProfileTarget = profileTargetNick;

/** 그 카드의 지금 꾸밈 — 내 것이면 _myProfile, 남(유령)이면 캐시에서 */
function profileTargetData() {
  const t = profileTargetNick();
  if (t === myNick) return window._myProfile || {};
  return (window._profileCache || {})[t] || {};
}

async function saveMyProfile(patch) {
  const nick = profileTargetNick();
  if (!nick) return;
  const next = { ...profileTargetData(), ...patch };
  if (nick === myNick) {
    window._myProfile = next;
  } else {
    /* 유령 카드 — 캐시에 바로 반영해야 화면이 즉시 바뀝니다 */
    window._profileCache = window._profileCache || {};
    window._profileCache[nick] = next;
  }

  try {
    await db.ref(`users/${nick}/profile`).update(next);
  } catch (e) {
    console.warn("[saveMyProfile failed]", e);
  }
}

async function afterJoinLoadProfile() {
  if (!myNick) return;
  listenProfiles();

  const p = await loadMyProfile();
  window._myProfile = p;

  /* 🚚 [2026-09-21] 내 프사가 아직 옛 방식(글자 사진)이면 조용히 창고로.
     ★ 기다리지 않습니다 — 입장이 이것 때문에 늦어지면 안 돼요.
     ★ 옮길 것이 없으면 안쪽에서 곧장 돌아가므로 값이 0 입니다. */
  try { migrateMyPhoto(); } catch (e) {}
}

window.listenProfiles = listenProfiles;
window.loadMyProfile = loadMyProfile;
window.saveMyProfile = saveMyProfile;
window.afterJoinLoadProfile = afterJoinLoadProfile;


/* =====================================================================
   [3] 설정 모달 — 프로필 탭
   ===================================================================== */

/* [뺌 2026-08-08] mountGoalBlocks — 카드 아래칸 팝업(#goals-modal)이
   없어지면서 함께 걷어냈습니다. 목표·할 일은 이제 🗂️ 나의 작업 창
   한 곳에서만 봅니다. 창이 두 벌이면 어느 쪽이 진짜인지 헷갈려요. */

/* [2026-08-06] 목표 덩어리만 따로 옮기기 — 🗂️ 나의 작업 창의 🎯 목표 탭용.
   그 탭에는 오늘 목표와 [⏱️ 오늘 작업 시간 초기화] 만 있으면 되고,
   할 일은 옆의 📌 할 일 탭이 날짜별로 따로 보여주니까요.
   (둘 다 #status-block 한 덩어리 안에 들어 있습니다)

   덩어리는 문서 전체에 하나뿐이라, 프로필 팝업을 열면 그쪽이 도로
   가져갑니다. 값이 두 벌로 갈라지지 않으니 그래도 괜찮습니다. */
function mountStatusBlock(host) {
  if (!host) return;
  const el = document.getElementById("status-block");
  if (!el) return;
  el.classList.add("in-profile");
  host.appendChild(el);
}
window.mountStatusBlock = mountStatusBlock;

/* [뺌 2026-08-08] openGoals · closeGoals — 카드 아래칸을 누르면 이제
   🗂️ 나의 작업 창이 열립니다 (script_timelog.js 의 카드 클릭 처리). */

/* =====================================================================
   🧘 혼자 방 — 카드 수와, 지금 고른 카드의 이름·목표·작업 스티커
   ---------------------------------------------------------------------
   진짜 방에서는 이런 게 있을 수 없습니다(남의 이름을 내가 정할 수는
   없으니까요). 혼자 방은 카드가 전부 자기 것이라, 프꾸 창 맨 위에서
   바로 고치는 게 가장 짧은 길입니다.
   ===================================================================== */
function soloProfileBlockHtml(tgt) {
  const isGhost = tgt !== myNick;
  const row = (window._statusCache || {})[tgt] || {};
  const tags = window.WORKTAGS || [];
  const n = Number(window.soloGetCount?.() || 9);
  const m = Number(window.soloGetShow?.() || n);
  /* data:image 인 것만 통과 — 다른 주소가 끼어들 자리를 안 만듭니다 */
  const _raw = (profileTargetData() || {}).shareImg;
  const shot = (typeof _raw === "string" && /^data:image\/(png|jpe?g|webp);base64,/.test(_raw))
    ? _raw : "";
  /* 잘라 보기(cover) 가 기본입니다 — 액자를 꽉 채워야 카드 줄이 가지런해요.
     가로로 긴 화면 캡쳐처럼 잘리면 곤란한 사진은 전체 보기로 바꿉니다. */
  const fitC = ((profileTargetData() || {}).shareFit === "contain") ? "contain" : "cover";
  return `
  <div class="solo-row">
    <div class="set-block solo-block">
      <div class="set-title">🧘 혼자 방</div>
      <div class="set-row">
        <label for="solo-count">만들어 둘 자리</label>
        <input type="range" id="solo-count" min="1" max="20" step="1" value="${n}">
        <span id="solo-count-val" class="solo-count-val">${n}</span>
      </div>
      <div class="set-row">
        <label for="solo-show">오늘 나올 수</label>
        <input type="range" id="solo-show" min="1" max="${n}" step="1" value="${m}">
        <span id="solo-show-val" class="solo-count-val">${m}</span>
      </div>
      <div class="set-row">
        <button type="button" class="ghost-btn compact" id="solo-reshuffle">🎲 다시 섞기</button>
        <span class="hint" style="margin:0;">
          ${m >= n ? "만들어 둔 자리가 전부 나옵니다." : `${n}자리 중 ${m}명이 그때그때 뽑혀요.`}
        </span>
      </div>
      <!-- [2026-09-07] "📖 카드 가로형 미리보기" 스위치는 본방 기본이 되며
           걷어냈습니다 (styles.css .card-wide). -->
      <div class="set-row">
        <label for="solo-card-nick">${isGhost ? "이 카드 이름" : "내 이름"}</label>
        <input type="text" id="solo-card-nick" maxlength="12"
               value="${escapeHtml(tgt)}" autocomplete="off" spellcheck="false">
      </div>
      ${isGhost ? `
      <div class="set-row">
        <label for="solo-card-goal">오늘 목표</label>
        <input type="text" id="solo-card-goal" maxlength="30"
               value="${escapeHtml(row.todayGoalText || "")}" autocomplete="off">
      </div>
      <div class="set-row">
        <label for="solo-card-tag">작업 스티커</label>
        <select id="solo-card-tag">
          <option value="">(없음)</option>
          ${tags.map(t => `<option value="${t.v}"${row.tag === t.v ? " selected" : ""}>${t.emoji} ${t.label}</option>`).join("")}
        </select>
      </div>
      <p class="hint">이름을 바꾸면 이 카드에 붙여둔 꾸밈도 함께 따라갑니다.</p>
      ` : `<p class="hint">내 이름을 바꾸면 꾸밈·메모를 데리고 방을 다시 엽니다. 다른 카드는 눌러서 고르면 목표와 작업 스티커도 여기서 정할 수 있어요.</p>`}
    </div>

    <div class="set-block solo-block">
      <div class="set-title">🖥️ ${escapeHtml(tgt)}의 화면</div>
      <div class="solo-shot-prev${shot ? " has-shot" : ""} fit-${fitC}" id="solo-shot-prev">
        ${shot ? `<img src="${escapeHtml(shot)}" alt="">`
               : `<span class="solo-shot-empty">🖥️<br>아직 놓아둔 화면이 없어요</span>`}
        <span class="solo-shot-foot">${escapeHtml(tgt)}의 화면</span>
      </div>
      <div class="set-row" style="margin-top:8px;">
        <button type="button" class="ghost-btn compact" id="solo-shot-btn">사진 올리기</button>
        <button type="button" class="ghost-btn compact${shot ? "" : " hidden"}" id="solo-shot-clear">치우기</button>
        <input type="file" id="solo-shot-file" accept="image/*" class="hidden">
      </div>
      ${shot ? `
      <div class="solo-fit-row">
        <button type="button" class="solo-fit-btn" data-solo-fit="cover"
                aria-pressed="${fitC === "cover" ? "true" : "false"}">꽉 채우기</button>
        <button type="button" class="solo-fit-btn" data-solo-fit="contain"
                aria-pressed="${fitC === "contain" ? "true" : "false"}">전체 보기</button>
        <span class="hint">${fitC === "cover"
          ? "액자를 꽉 채워요. 넘치는 쪽은 잘립니다."
          : "사진을 통째로 보여줘요. 남는 쪽은 바탕색."}</span>
      </div>` : ""}
      ${shot ? `
      <!-- =====================================================================
           [2026-08-21 — 콩] 뭉갬 정도를 **여기서** 시험합니다.
           예전에는 카드의 빨간 불을 눌러야 했는데, 혼자 방에는 그 불이
           안 떴어요. 사진을 올리는 자리 바로 아래에 두는 게 자연스럽습니다.
           ★ 움직이는 값은 진짜 방과 **같은 값**(shareLevel)입니다 —
             여기서 맞춰 두면 진짜 방에도 그대로 적용돼요.
           ===================================================================== -->
      <div class="solo-blur-row">
        <label for="solo-blur">화면 뭉갬 정도</label>
        <input type="range" id="solo-blur"
               min="${(window.shareWRange?.() || {}).min ?? 80}"
               max="${(window.shareWRange?.() || {}).max ?? 256}"
               step="${(window.shareWRange?.() || {}).step ?? 16}"
               value="${window.shareWidthNow?.() || 256}">
        <output id="solo-blur-out">${window.shareWidthNow?.() || 256}px</output>
      </div>
      <p class="hint">
        움직이면 위 미리보기가 <b>진짜 방에서 보일 그대로</b> 뭉개집니다.
        올린 사진은 그대로 두고 <b>보여줄 때만</b> 줄이는 것이라,
        아무리 움직여도 원본은 안 상하고 서버로 나가는 것도 없어요.
      </p>` : ""}
      <p class="hint">
        진짜 화면 공유와 같은 액자에, 고른 사진을 걸어 둡니다. 카드 옆에
        나란히 서요. 위 미리보기가 실제 크기 그대로입니다 —
        <b>사진은 자르지 않고 통째로</b> 넣습니다. 액자보다 납작하면
        위아래에 카드 바탕색이 비쳐요.
      </p>
    </div>
  </div>`;
}

function renderProfilePanel() {
  const host = document.getElementById("panel-profile");
  if (!host) return;

  if (!myNick) {
    host.innerHTML = `<div class="set-block"><p class="hint">입장 후에 프로필을 설정할 수 있어요.</p></div>`;
    return;
  }

  /* 꾸밀 카드 — 평소엔 내 카드, 혼자 방에서 유령 카드를 누르면 그 카드 */
  const _tgt = profileTargetNick();
  const p = profileTargetData();
  const photo = photoSrcOf(p);
  const curSnowBg = sanitizeHexColor(p.snowBg) || snowColor(_tgt);
  const curCardBg = sanitizeHexColor(p.cardBg) || "#FFFFFF";
  const curPat = sanitizePattern(p.cardPattern);
  const curPatColor = sanitizeHexColor(p.patColor) || "#D8DEE8";
  const curNickColor = sanitizeHexColor(p.nickColor) || "#5A6473";
  /* 📚 낱장 색 — 빈 값이면 "테마 기본" (인라인 변수를 아예 안 붙임) */
  const curPg1 = sanitizeHexColor(p.pageC1) || "";
  const curPg2 = sanitizeHexColor(p.pageC2) || "";
  /* 카드 글자색 3종 — 옛 단일색(cardTextColor)이 있으면 그걸 물려받습니다 */
  const _legacyInk = sanitizeHexColor(p.cardTextColor) || "";
  const curInkNick = sanitizeHexColor(p.cardNickColor) || _legacyInk;
  const curInkGoal = sanitizeHexColor(p.cardGoalColor) || _legacyInk;
  const curInkWh   = sanitizeHexColor(p.cardWhColor)   || _legacyInk;

  /* [2026-08-14] 두 칸 배치 — 탭이 세로로 너무 길었습니다. 왼쪽은 색·배경,
     오른쪽은 스티커(고르기 → 배치가 세로로 이어지는 동선). 좁은 화면에서는
     CSS 가 한 칸으로 되돌립니다. */
  host.innerHTML = `
    ${(_tgt !== myNick) ? `<div class="prof-target-bar">
      지금 <b>${escapeHtml(_tgt)}</b> 카드를 꾸미는 중이에요
      <button type="button" class="ghost-btn compact" id="prof-target-mine">내 카드로</button>
    </div>` : ""}
    ${window.SOLO ? soloProfileBlockHtml(_tgt) : ""}
    ${(_tgt === myNick && window.cardMemoOn?.()) ? `<div class="set-block cmemo-block">
      <div class="set-title">📝 카드 메모</div>
      <p class="hint">마감 중이거나 답이 늦을 때 카드에 메모를 붙여 두세요 · 내 카드 시간 칸을 더블클릭해도 열려요</p>
      <button type="button" class="ghost-btn compact" onclick="openCardMemo()">메모 붙이기 · 고치기</button>
    </div>` : ""}
    <div class="prof-cols">
    <div class="prof-col">
    <div class="set-block">
      <div class="set-title">프사 사진</div>
      <div class="profile-emoji-row">
        <div class="profile-photo-preview${photo ? " has-photo" : ""}" id="prof-photo-preview">
          ${photo ? `<img src="${escapeHtml(photo)}" alt="">` : snowmanSvg(_tgt)}
        </div>
        <div class="profile-emoji-meta">
          <div class="profile-emoji-name">${escapeHtml(_tgt)}</div>
          <div class="set-row" style="margin-top:8px;">
            <button type="button" class="ghost-btn compact" id="prof-photo-btn">사진 올리기</button>
            <button type="button" class="ghost-btn compact danger${photo ? "" : " hidden"}" id="prof-photo-clear">지우기</button>
          </div>
          <div class="hint" id="prof-photo-hint">${
            photo ? "카드와 채팅에 이 사진이 보여요."
                  : "정사각형으로 잘라 128px로 줄여서 저장해요. 안 올리면 닉네임에 맞는 색의 귀여운 캐릭터가 보여요."
          }</div>
        </div>
      </div>
      <input type="file" id="prof-photo-input" accept="image/*" class="sr-only">
    </div>

    ${(_tgt === myNick && window.heroOpen?.()) ? `<div class="set-block" id="prof-hero-block">
      <div class="set-title">🎮 my hero</div>
      <label class="hero-toggle">
        <input type="checkbox" id="prof-hero-show"${profileTargetData().heroShow ? " checked" : ""}>
        <span>프사 자리에 <b>내 영웅</b> 보이기</span>
      </label>
      <p class="hint">켜면 카드에 영웅이 배경과 함께 통통 움직이고, 작은 <b>Lv. 딱지</b>가 붙어요. 며칠 굶으면 <b>배고파하는 모습</b>도 모두에게 보여요 😆 언제든 끄면 원래 프사로 돌아와요.</p>
    </div>` : ""}

    <div class="set-block">
      <div class="set-title">카드 글자색</div>
      ${[
        ["nick", "닉네임",       curInkNick],
        /* 🍅·⏱ 는 2026-09-07 부터 테마 고정색이라 여기서 뺐습니다
           (콩: "고정값으로 바뀌었으니 목록에서 없애줘") */
        ["goal", "목표",         curInkGoal],
        ["wh",   "작업 시간",    curInkWh]
      ].map(([k, label, val]) => `
      <div class="color-row" style="margin-bottom:7px;">
        <span style="flex:0 0 84px;font-size:12.5px;font-weight:700;">${label}</span>
        <input type="color" id="prof-ink-${k}" class="color-well"
               value="${val || "#2B2620"}" aria-label="${label} 색 고르기">
        <input type="text" id="prof-ink-${k}-hex" class="color-hex"
               value="${val}" maxlength="7" spellcheck="false"
               placeholder="테마 기본" aria-label="${label} 색 코드">
        <button type="button" class="ghost-btn compact" data-ink-reset="${k}">기본</button>
      </div>`).join("")}
      <p class="hint">카드 아래칸의 글자색을 <b>세 군데 따로</b> 고를 수 있어요.
      비워두면(기본) 테마 색을 따라갑니다. 다른 분들 화면에도 이 색으로 보여요.</p>
    </div>

    <div class="set-block">
      <div class="set-title">카드 배경</div>
      <div class="color-row">
        <input type="color" id="prof-cardbg" class="color-well"
               value="${curCardBg}" aria-label="카드 배경색 고르기">
        <input type="text" id="prof-cardbg-hex" class="color-hex"
               value="${curCardBg}" maxlength="7" spellcheck="false" aria-label="배경색 코드">
        <button type="button" class="ghost-btn compact" id="prof-cardbg-reset">기본값</button>
      </div>

      <div class="set-row" style="margin-top:10px; gap:8px; align-items:center;">
        <label class="slot-name" for="prof-cardpat" style="flex:0 0 60px;">무늬</label>
        <select id="prof-cardpat" class="slot-sel">
          ${CARD_PATTERNS.map(pt => `
            <option value="${pt.id}"${pt.id === curPat ? " selected" : ""}>${pt.label}</option>
          `).join("")}
        </select>
        <input type="color" id="prof-patcolor" class="color-well"
               value="${curPatColor}" aria-label="무늬 색 고르기" title="무늬 색">
      </div>

      <div class="card-preview" id="prof-card-preview" aria-hidden="true">
        <span class="card-preview-foot" id="prof-foot-preview">닉네임 · 목표 · 진척</span>
      </div>
      <p class="hint">
        닉네임 · 목표 · 진척 바를 감싸는 <b>글자 상자는 반투명</b>이라
        고른 배경색과 무늬가 은은하게 비쳐 보입니다.<br>
        내 카드에만 적용되고, 다른 분들 화면에도 이 색으로 보입니다.
      </p>
    </div>
    </div><!-- /1칸 -->

    <div class="prof-col">
    <div class="set-block">
      <div class="set-title">채팅 닉네임 색</div>
      <div class="color-row">
        <input type="color" id="prof-nickcolor" class="color-well"
               value="${curNickColor}" aria-label="닉네임 색 고르기">
        <input type="text" id="prof-nickcolor-hex" class="color-hex"
               value="${curNickColor}" maxlength="7" spellcheck="false" aria-label="닉네임 색 코드">
        <button type="button" class="ghost-btn compact" id="prof-nickcolor-reset">기본값</button>
      </div>
      <div class="nick-preview" id="prof-nick-preview">${escapeHtml(_tgt)}</div>
      <p class="hint">채팅 말풍선 위에 뜨는 <b>내 이름 색</b>이에요. 다른 분들 화면에도 이 색으로 보입니다.</p>
    </div>

    <!-- 🧲 꾸미기 스티커 — 자리 다섯, 각자 낱말/표정/비움 -->
    <div class="set-block">
      <div class="set-title">꾸미기 스티커</div>
      <div class="set-row" style="margin-bottom:10px; gap:8px; align-items:center;">
        <span class="slot-name" style="flex:0 0 84px;">모양</span>
        <select id="prof-deco-shape" class="slot-sel" data-deco-shape="1">
          <option value="pill"${sanitizeStickerShape(p.stickerShape) !== "tape" ? " selected" : ""}>알약 (매끈)</option>
          <option value="tape"${sanitizeStickerShape(p.stickerShape) === "tape" ? " selected" : ""}>종이테이프 (찢긴)</option>
        </select>
      </div>
      ${[
        ["a", "오른쪽 위"],
        ["b", "프사 옆"],
        ["e", "프사 옆 아래"],
        ["c", "오른쪽 아래"],
        ["d", "왼쪽 허리"]
      ].map(([k, label]) => {
        const cur = (window.sanitizeStickers(p.stickers))[k];
        const curC = (window.sanitizeStickerColors(p.stickerColors))[k];
        return `
      <div class="set-row" style="margin-bottom:7px; gap:8px; align-items:center;">
        <span class="slot-name" style="flex:0 0 84px;">${label}</span>
        <select id="prof-deco-${k}" class="slot-sel" data-deco-slot="${k}">
          <option value="">(비움)</option>
          <option value="__custom">✏️ 직접 쓰기…</option>
          ${cur && !DECO_WORDS.some(w => w.t === cur) && !DECO_EMOJIS.includes(cur)
            ? `<option value="${escapeHtml(cur)}" selected>✏️ ${escapeHtml(cur)}</option>` : ""}
          <optgroup label="낱말">
            ${DECO_WORDS.map(w => `
              <option value="${w.t}"${w.t === cur ? " selected" : ""}>${w.t}</option>`).join("")}
          </optgroup>
          <optgroup label="표정">
            ${DECO_EMOJIS.map(e => `
              <option value="${e}"${e === cur ? " selected" : ""}>${e}</option>`).join("")}
          </optgroup>
        </select>
        <input type="color" id="prof-deco-${k}-color" class="color-well" data-deco-color="${k}"
               value="${curC || "#FFCDD2"}" aria-label="${label} 스티커 색" title="낱말 스티커 색">
        <button type="button" class="ghost-btn compact" data-deco-color-reset="${k}"
                title="낱말의 기본색으로">기본</button>
      </div>`;
      }).join("")}
      <p class="hint">
        캐리어에 스티커 붙이듯 카드의 <b>정해진 자리 다섯</b>에 골라 붙여요.
        <b>✏️ 직접 쓰기</b>로 나만의 문구(8자까지)나 아무 이모지나 넣을 수 있어요.
        비워도 되고 다 붙여도 됩니다. 다른 분들 화면에도 보여요.<br>
        색은 <b>낱말 스티커에만</b> 먹어요 — 글자색은 고른 색에서 읽히게
        저절로 맞춰집니다. [기본]을 누르면 낱말의 원래 색으로 돌아가요.
      </p>
    </div>


    <!-- 눈사람 배경색 — 사진을 안 올린 사람만 의미가 있으므로 그때만 보입니다 -->
    <div class="set-block${photo ? " hidden" : ""}" id="prof-snowbg-block">
      <div class="set-title">프사 배경색</div>
      <div class="color-row">
        <input type="color" id="prof-snowbg" class="color-well"
               value="${curSnowBg}" aria-label="프사 배경색 고르기">
        <input type="text" id="prof-snowbg-hex" class="color-hex"
               value="${curSnowBg}" maxlength="7" spellcheck="false"
               autocapitalize="off" aria-label="색상 코드 직접 입력">
        <button type="button" class="ghost-btn compact" id="prof-snowbg-reset">기본값</button>
      </div>
      <div class="color-presets" id="prof-snowbg-presets" role="group" aria-label="추천 색">
        ${SNOW_COLORS.map(c => `
          <button type="button" class="color-chip${c.toLowerCase() === curSnowBg.toLowerCase() ? " selected" : ""}"
                  data-color="${c}" style="--sw:${c}" aria-label="${c}"></button>
        `).join("")}
      </div>
      <p class="hint">색 상자를 누르면 자세한 색상 선택 창이 열려요. 코드(#RRGGBB)를 직접 적어도 됩니다.</p>
    </div>
    </div><!-- /2칸 -->

    <!-- 🧷 3칸 — 스티커 배치. 카드가 **실물 크기**(214px)에 실제 CSS 그대로라,
         여기서 놓은 자리가 진짜 카드와 1:1 로 같습니다 (2026-08-14 콩 지적:
         미니 카드는 실제와 어긋나서 까다로웠음) -->
    <div class="prof-col">
    <div class="set-block" id="prof-stk-place-block">
      <div class="set-title">스티커 배치</div>
      <p class="hint" style="margin-top:0">
        <b>내 진짜 카드</b> 그대로예요 — 스티커를 <b>끌어서</b> 자리를 옮기고,
        아래 슬라이더로 <b>기울기</b>를 돌려요. 여기서 놓은 그대로
        모두의 화면에 붙습니다. 오른쪽 벽에 바짝 붙이면 글자가 세로로 서요.
      </p>
      <!-- 🃏/📖 모양 탭 (2026-09-07 — 콩) — 자리는 모양별로 따로 기억합니다.
           세로형 = stickerPos, 가로형 = stickerPosWide. 기본 탭은 내가 지금
           보는 모양. 안 만진 모양은 기본 모서리 자리로 보여요.
           ★ 같은 날 저녁, 가로형이 본방에서 빠지면서 이 탭은 🧘 혼자 방에서만
             보입니다(hidden). 본방은 늘 세로형이라 탭이 뜻이 없어요. -->
      <div class="set-row" id="prof-stk-shape" style="gap:14px; align-items:center; margin:0 0 6px;; display:none" hidden><!-- 🃏 세로형 걷어냄 (2026-10-03 콩) — 늘 가로형 -->
        <label style="display:flex; gap:5px; align-items:center; cursor:pointer;">
          <input type="radio" name="prof-stk-shape" value="tall"><span>🃏 세로형</span>
        </label>
        <label style="display:flex; gap:5px; align-items:center; cursor:pointer;">
          <input type="radio" name="prof-stk-shape" value="wide"><span>📖 가로형</span>
        </label>
        <button type="button" class="ghost-btn compact" id="prof-stk-copy" title="다른 모양에서 옮긴 자리를 이 모양으로 가져와요">↔ 자리 가져오기</button>
      </div>
      <div class="stk-card" id="prof-stk-card" aria-label="스티커 배치 카드 (내 카드 그대로)"></div>
      <p class="hint" id="prof-stk-shape-hint" style="margin:6px 0 0;; display:none" hidden></p>
      <div class="set-row" style="gap:8px; align-items:center; margin-top:9px;">
        <span class="slot-name" style="flex:0 0 44px;">기울기</span>
        <input type="range" id="prof-stk-rot" min="-20" max="20" step="1" value="0" disabled
               aria-label="고른 스티커 기울기">
        <span id="prof-stk-rotv" style="flex:0 0 34px; text-align:right; font-size:12px;">–</span>
        <button type="button" class="ghost-btn compact" id="prof-stk-reset">제자리로</button>
      </div>
      <!-- 길이 — 낱말 스티커를 마스킹테이프처럼 길게 찢어 붙이기.
           맨 왼쪽은 "자동"(글자만큼). 이모지에는 안 먹습니다 -->
      <div class="set-row" style="gap:8px; align-items:center; margin-top:5px;">
        <span class="slot-name" style="flex:0 0 44px;">길이</span>
        <input type="range" id="prof-stk-len" min="0" max="230" step="2" value="0" disabled
               aria-label="고른 스티커 길이 (맨 왼쪽은 자동)">
        <span id="prof-stk-lenv" style="flex:0 0 34px; text-align:right; font-size:12px;">–</span>
      </div>
      <p class="hint">고른 스티커: <b id="prof-stk-sel">없음</b> —
        스티커를 누르면 골라져요. 안 만진 스티커는 기본 자리 그대로입니다.</p>
    </div>

    <!-- 📚 낱장 색 (2026-08-18) — 카드 오른쪽·아래 겹친 종이 두 장.
         스티커 배치 바로 아래(콩 지정 자리). 위의 배치 카드가 내 진짜
         카드의 복제본이라, 색을 고르면 저 카드에서 바로 보입니다. -->
    <div class="set-block">
      <div class="set-title">📚 낱장 색</div>
      <p class="hint" style="margin-top:0">
        카드 가장자리 겹친 종이 두 장이에요. 고른 색이 그대로 진하게
        들어가요. [기본값]을 누르면 테마 낱장으로 돌아갑니다.</p>
      <div class="color-row">
        <span class="slot-name" style="flex:0 0 52px;">첫째 장</span>
        <input type="color" id="prof-pg1" class="color-well"
               value="${curPg1 || "#C9BB98"}" aria-label="첫째 장 색 고르기">
        <input type="text" id="prof-pg1-hex" class="color-hex"
               value="${curPg1}" placeholder="기본" maxlength="7" spellcheck="false">
        <button type="button" class="ghost-btn compact" id="prof-pg1-reset">기본값</button>
      </div>
      <div class="color-row" style="margin-top:6px;">
        <span class="slot-name" style="flex:0 0 52px;">둘째 장</span>
        <input type="color" id="prof-pg2" class="color-well"
               value="${curPg2 || "#C9BB98"}" aria-label="둘째 장 색 고르기">
        <input type="text" id="prof-pg2-hex" class="color-hex"
               value="${curPg2}" placeholder="기본" maxlength="7" spellcheck="false">
        <button type="button" class="ghost-btn compact" id="prof-pg2-reset">기본값</button>
      </div>
      <label class="hint" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-top:8px;">
        <input type="checkbox" id="prof-pg-link"> 🔗 두 장 같은 색으로 움직이기
      </label>
    </div>
    </div><!-- /3칸 -->
    </div><!-- /prof-cols -->

  `;

  bindProfilePanel();
}

function bindSoloProfileBlock() {
  /* 카드가 줄거나 다시 뽑혀서 지금 고른 카드가 사라졌으면 내 카드로 */
  const 되돌리기 = () => {
    if (!(window._statusCache || {})[profileTargetNick()]) {
      window._profTargetNick = myNick;
    }
    renderProfilePanel();
  };

  const cnt = document.getElementById("solo-count");
  const cntVal = document.getElementById("solo-count-val");
  if (cnt) {
    cnt.oninput = () => { if (cntVal) cntVal.textContent = cnt.value; };
    /* 놓았을 때만 다시 짓습니다 — 끄는 동안 매번 지으면 눈이 어지러워요 */
    cnt.onchange = () => { window.soloSetCount?.(Number(cnt.value)); 되돌리기(); };
  }

  const shw = document.getElementById("solo-show");
  const shwVal = document.getElementById("solo-show-val");
  if (shw) {
    shw.oninput = () => { if (shwVal) shwVal.textContent = shw.value; };
    shw.onchange = () => { window.soloSetShow?.(Number(shw.value)); 되돌리기(); };
  }

  const shuf = document.getElementById("solo-reshuffle");
  if (shuf) shuf.onclick = () => { window.soloReshuffle?.(); 되돌리기(); };


  /* 🖥️ 가짜 화면 사진 */
  /* 🖥️ 뭉갬 슬라이더 — 미리보기를 진짜 방에서 보일 모습으로 (2026-08-21) */
  const blurR = document.getElementById("solo-blur");
  if (blurR) {
    const out = document.getElementById("solo-blur-out");
    const prevImg = document.querySelector("#solo-shot-prev img");
    const 원본 = prevImg?.getAttribute("data-원본") || prevImg?.src || "";
    if (prevImg && 원본) prevImg.setAttribute("data-원본", 원본);
    let 타이머 = null;
    blurR.addEventListener("input", () => {
      const v = Number(blurR.value);
      if (out) out.textContent = v + "px";
      /* 값은 진짜 방과 같은 자리에 저장합니다 (quiet: 지금 보내지는 않음) */
      try { window.setShareWidth?.(v, { quiet: true }); } catch (e) {}
      clearTimeout(타이머);
      타이머 = setTimeout(async () => {
        if (!prevImg || !원본) return;
        try {
          const 뭉갠 = await window.soloBlurShotAsync?.(원본, v);
          if (뭉갠) prevImg.src = 뭉갠;
        } catch (e) {}
        /* 카드 쪽 액자도 같이 맞춥니다 */
        try { window.soloSyncScreens?.(); } catch (e) {}
      }, 120);
    });
    /* 창을 열자마자 지금 값으로 한 번 */
    blurR.dispatchEvent(new Event("input"));
  }

  const shotBtn = document.getElementById("solo-shot-btn");
  const shotFile = document.getElementById("solo-shot-file");
  const shotClr = document.getElementById("solo-shot-clear");
  if (shotBtn && shotFile) {
    shotBtn.onclick = () => shotFile.click();
    shotFile.onchange = async () => {
      const f = shotFile.files?.[0];
      shotFile.value = "";
      if (!f) return;
      const 옛 = shotBtn.textContent;
      shotBtn.disabled = true; shotBtn.textContent = "줄이는 중…";
      try {
        const url = await fileToShotDataUrl(f);
        await saveMyProfile({ shareImg: url });
        window.soloSyncScreens?.();
        window.renderUserCards?.();
        renderProfilePanel();
      } catch (e) {
        alert(e?.message || "사진을 올리지 못했어요.");
        shotBtn.disabled = false; shotBtn.textContent = 옛;
      }
    };
  }
  document.querySelectorAll("[data-solo-fit]").forEach(b => {
    b.onclick = async () => {
      await saveMyProfile({ shareFit: b.dataset.soloFit });
      window.soloSyncScreens?.();
      window.renderUserCards?.();
      renderProfilePanel();
    };
  });

  if (shotClr) shotClr.onclick = async () => {
    await saveMyProfile({ shareImg: "" });
    window.soloSyncScreens?.();
    window.renderUserCards?.();
    renderProfilePanel();
  };

  const tgt = profileTargetNick();
  const nickIn = document.getElementById("solo-card-nick");
  const goalIn = document.getElementById("solo-card-goal");
  const tagSel = document.getElementById("solo-card-tag");

  const 적용 = (patch) => {
    const next = window.soloEditCard?.(tgt, patch);
    if (!next) return;
    if (next !== tgt) {
      window._profTargetNick = next;
      renderProfilePanel();
    }
  };

  if (nickIn) nickIn.onchange = () => {
    const v = nickIn.value.trim();
    if (!v || v === tgt) { nickIn.value = tgt; return; }
    if ((window._statusCache || {})[v]) {
      alert("같은 이름의 카드가 이미 있어요.");
      nickIn.value = tgt;
      return;
    }
    /* 내 카드는 방을 다시 여는 쪽 — myNick 을 여러 곳이 붙들고 있어서
       그 자리에서 갈아끼우면 반쪽만 바뀝니다 */
    if (tgt === myNick) {
      if (!confirm(`내 이름을 "${v}" 로 바꾸고 방을 다시 열까요?`)) {
        nickIn.value = tgt;
        return;
      }
      if (window.soloRename?.(v) === false) {
        alert("그 이름은 쓸 수 없어요.");
        nickIn.value = tgt;
      }
      return;
    }
    적용({ nick: v });
  };
  if (goalIn) goalIn.onchange = () => 적용({ goal: goalIn.value });
  if (tagSel) tagSel.onchange = () => 적용({ tag: tagSel.value });
}

function bindProfilePanel() {
  /* 🧘 혼자 방 — 카드 수 · 이 카드의 이름·목표·스티커 */
  if (window.SOLO) bindSoloProfileBlock();

  /* 🧘 혼자 방 — [내 카드로] 되돌리기 */
  const backBtn = document.getElementById("prof-target-mine");
  if (backBtn) backBtn.onclick = () => {
    window._profTargetNick = myNick;
    renderProfilePanel();
  };

  /* ---- 카드 글자색 3종 (2026-08-03) ---- */
  [["nick", "cardNickColor"], ["goal", "cardGoalColor"], ["wh", "cardWhColor"]]
    .forEach(([k, field]) => {
      const well  = document.getElementById(`prof-ink-${k}`);
      const hexIn = document.getElementById(`prof-ink-${k}-hex`);
      const reset = document.querySelector(`[data-ink-reset="${k}"]`);
      const save = (hex, opts = {}) => {
        const c = sanitizeHexColor(hex);
        if (!c) return;
        if (well && !opts.fromWell) well.value = c;
        if (hexIn && !opts.fromHex) hexIn.value = c;
        saveMyProfile({ [field]: c });
      };
      if (well) well.oninput = () => save(well.value, { fromWell: true });
      if (hexIn) {
        hexIn.oninput = () => { if (sanitizeHexColor(hexIn.value)) save(hexIn.value, { fromHex: true }); };
        hexIn.onblur  = () => { if (hexIn.value && !sanitizeHexColor(hexIn.value)) hexIn.value = ""; };
      }
      if (reset) reset.onclick = () => {
        if (hexIn) hexIn.value = "";
        saveMyProfile({ [field]: null });   // 지우면 테마 기본색
      };
    });

  /* ---- 채팅 닉네임 색 ---- */
  const ncWell  = document.getElementById("prof-nickcolor");
  const ncHex   = document.getElementById("prof-nickcolor-hex");
  const ncReset = document.getElementById("prof-nickcolor-reset");
  const ncPrev  = document.getElementById("prof-nick-preview");

  function saveNickColor(hex, opts = {}) {
    const c = sanitizeHexColor(hex);
    if (!c) return;
    if (ncWell && !opts.fromWell) ncWell.value = c;
    if (ncHex  && !opts.fromHex)  ncHex.value  = c;
    if (ncPrev) ncPrev.style.color = c;
    saveMyProfile({ nickColor: c });
    try { refreshChatNickColors(); } catch (e) {}
  }

  if (ncWell) {
    if (ncPrev) ncPrev.style.color = ncWell.value;
    ncWell.oninput = () => saveNickColor(ncWell.value, { fromWell: true });
  }
  if (ncHex) {
    ncHex.oninput = () => {
      if (sanitizeHexColor(ncHex.value)) saveNickColor(ncHex.value, { fromHex: true });
    };
    ncHex.onblur = () => {
      if (!sanitizeHexColor(ncHex.value) && ncWell) ncHex.value = ncWell.value;
    };
  }
  if (ncReset) ncReset.onclick = () => saveNickColor("#5A6473");

  /* ---- 📚 낱장 색 (2026-08-18) ----
     저장은 pageC1 · pageC2 두 칸. 빈 문자열이면 "테마 기본"으로 돌아가요
     (카드 그리기가 빈 값에는 인라인 변수를 아예 안 붙입니다).
     배치 카드(#prof-stk-card)가 내 진짜 카드의 복제본이라, 저장 →
     rerenderUserCards → 복제본 갱신으로 바로 보입니다. */
  function bindPageColor(which) {
    const well  = document.getElementById(`prof-pg${which}`);
    const hex   = document.getElementById(`prof-pg${which}-hex`);
    const reset = document.getElementById(`prof-pg${which}-reset`);
    const link  = document.getElementById("prof-pg-link");

    function apply(c, fromLink) {
      c = sanitizeHexColor(c) || "";
      if (well && c) well.value = c;
      if (hex) hex.value = c;
      saveMyProfile(which === 1 ? { pageC1: c } : { pageC2: c });
      window.rerenderUserCards?.();
      setTimeout(() => window._renderStkEditor?.(), 250);   // 배치 카드도 새 낱장으로
      /* 🔗 켜져 있으면 다른 장도 — fromLink 깃발이 무한 왕복을 막습니다 */
      if (!fromLink && link?.checked) window[`_applyPg${which === 1 ? 2 : 1}`]?.(c, true);
    }
    window[`_applyPg${which}`] = apply;

    if (well) well.oninput = () => apply(well.value);
    if (hex) hex.oninput = () => {
      const c = sanitizeHexColor(hex.value);
      if (c) apply(c);
    };
    if (reset) reset.onclick = () => apply("");
  }
  bindPageColor(1);
  bindPageColor(2);
  /* 🔗 를 켜는 순간 둘째 장을 첫째 장에 맞춥니다 */
  /* 🎮 my hero 보이기 — 켜고 끄는 것은 각자 (script_pet.js 가 올리고 지웁니다) */
  document.getElementById("prof-hero-show")?.addEventListener("change", (e) => { window.setHeroShow?.(e.target.checked); });
  document.getElementById("prof-pg-link")?.addEventListener("change", (e) => {
    const c = document.getElementById("prof-pg1")?.value;
    if (e.target.checked && sanitizeHexColor(c)) window._applyPg2?.(c, true);
  });

  /* ---- 카드 배경 · 무늬 ---- */
  const cbWell  = document.getElementById("prof-cardbg");
  const cbHex   = document.getElementById("prof-cardbg-hex");
  const cbReset = document.getElementById("prof-cardbg-reset");
  const patSel  = document.getElementById("prof-cardpat");
  const patCol  = document.getElementById("prof-patcolor");
  const preview = document.getElementById("prof-card-preview");
  function paintPreview() {
    if (!preview) return;
    const bg = sanitizeHexColor(cbWell?.value) || "#FFFFFF";
    const pc = sanitizeHexColor(patCol?.value) || "#D8DEE8";
    preview.style.setProperty("--cbg", bg);
    preview.style.setProperty("--cpat", pc);
    preview.className = "card-preview pat-" + sanitizePattern(patSel?.value);
  }

  function saveCard() {
    const bg = sanitizeHexColor(cbWell?.value) || "#FFFFFF";
    const pc = sanitizeHexColor(patCol?.value) || "#D8DEE8";
    const pt = sanitizePattern(patSel?.value);
    if (cbHex) cbHex.value = bg;
    paintPreview();
    saveMyProfile({ cardBg: bg, cardPattern: pt, patColor: pc });
    window.rerenderUserCards?.();
  }

  if (cbWell) cbWell.oninput = saveCard;
  if (patSel) patSel.onchange = saveCard;
  if (patCol) patCol.oninput = saveCard;
  if (cbHex) {
    cbHex.oninput = () => {
      const c = sanitizeHexColor(cbHex.value);
      if (c && cbWell) { cbWell.value = c; saveCard(); }
    };
    cbHex.onblur = () => { if (!sanitizeHexColor(cbHex.value) && cbWell) cbHex.value = cbWell.value; };
  }
  if (cbReset) cbReset.onclick = () => {
    if (cbWell) cbWell.value = "#FFFFFF";
    if (patSel) patSel.value = "none";
    if (patCol) patCol.value = "#D8DEE8";
    saveCard();
  };
  paintPreview();

  /* ---- 🧲 꾸미기 스티커 — 넷 중 하나만 바꿔도 넷을 모아 저장합니다.
     낱개로 저장하면 "빈 값으로 되돌리기"가 지워지지 않고 남는 수가 있어요.

     [고침 2026-08-13 당일] host → document. 여기는 bindProfilePanel 안이라
     host 변수가 없습니다(그건 renderProfilePanel 것). ReferenceError 로
     이 연결이 즉사해서 "골라도 카드에 안 붙는" 상태였고, 아래 눈사람
     배경색 연결까지 같이 죽었습니다. */
  function _saveDeco() {
    const stickers = {}, stickerColors = {};
    ["a", "b", "c", "d", "e"].forEach(k => {
      stickers[k] = sanitizeDeco(
        document.getElementById("prof-deco-" + k)?.value || "");
      /* dirty 표시가 있는 자리만 색을 저장 — 색 우물의 기본값(#FFCDD2)이
         "고른 색"으로 잘못 저장되는 걸 막습니다 */
      const well = document.getElementById(`prof-deco-${k}-color`);
      stickerColors[k] = (well && well.dataset.dirty === "1")
        ? (sanitizeHexColor(well.value) || "") : "";
    });
    const stickerShape = sanitizeStickerShape(
      document.getElementById("prof-deco-shape")?.value);
    saveMyProfile({ stickers, stickerColors, stickerShape });
    window.rerenderUserCards?.();
    window._renderStkEditor?.();   // 배치 편집기의 미니 카드도 함께 갱신
  }
  document.querySelectorAll("[data-deco-slot]").forEach(sel => {
    sel.onchange = () => {
      /* ✏️ 직접 쓰기 — 문구(8자)든 이모지든 하나로 받습니다 */
      if (sel.value === "__custom") {
        const t = String(prompt("스티커에 쓸 말 (8자까지 · 이모지도 돼요)") || "").trim();
        const okv = sanitizeDeco(t);
        if (!okv || okv === "__custom") { sel.value = ""; _saveDeco(); return; }
        let opt = Array.from(sel.options).find(o => o.value === okv);
        if (!opt) {
          opt = document.createElement("option");
          opt.value = okv; opt.textContent = "✏️ " + okv;
          /* ★ 낱말 묶음(optgroup) **앞에** 끼웁니다. sel.options[n] 으로
             집으면 묶음 안의 자식이 잡혀서 insertBefore 가 거부됩니다 —
             "직접 쓰기가 적용이 안 돼요"의 범인이 이 한 줄이었어요 */
          sel.insertBefore(opt, sel.querySelector("optgroup"));
        }
        sel.value = okv;
      }
      _saveDeco();
    };
  });
  const shapeSel = document.getElementById("prof-deco-shape");
  if (shapeSel) shapeSel.onchange = _saveDeco;
  document.querySelectorAll("[data-deco-color]").forEach(well => {
    /* 저장된 색이 있던 자리는 dirty 로 시작해야 색이 유지됩니다 */
    const k = well.dataset.decoColor;
    const saved = (sanitizeStickerColors(window._myProfile?.stickerColors))[k];
    if (saved) well.dataset.dirty = "1";
    well.oninput = () => { well.dataset.dirty = "1"; _saveDeco(); };
  });
  document.querySelectorAll("[data-deco-color-reset]").forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.decoColorReset;
      const well = document.getElementById(`prof-deco-${k}-color`);
      if (well) { delete well.dataset.dirty; well.value = "#FFCDD2"; }
      _saveDeco();
    };
  });

  /* ---- 🧷 스티커 배치 편집기 (2026-08-14, 같은 날 재수술) ----
     처음엔 축소판 카드였는데 실제 카드와 위치가 어긋나 까다로웠습니다.
     이제 **실물 크기(214px) + 실제 CSS 클래스 그대로**를 씁니다 —
     기본 자리는 진짜 카드의 deco-a…e 규칙이 그대로 적용되고,
     끌기 시작하는 순간 좌표(deco-free)로 갈아탑니다. 그래서 여기서
     보이는 그대로가 진짜 카드입니다. 만진 스티커만 좌표가 저장돼요. */
  let _stkSel = "";
  const _stkCard = document.getElementById("prof-stk-card");

  /* ★ [2026-09-07 — 콩] 편집 중인 카드 모양. 자리는 모양별로 따로 —
       세로형(tall) → stickerPos, 가로형(wide) → stickerPosWide.
     카드 폭(120%)·높이가 달라 같은 %가 딴 자리라서, 하나로 두면 한쪽에서
     프사 모서리에 맞춘 스티커가 다른 쪽에선 빈 여백에 떠 버립니다.
     기본 탭은 "내가 지금 보는 모양"(좁은 화면 안전장치까지 거친 값). */
  /* 본방은 이제 늘 가로형이라 기본 탭도 가로형입니다(좁은 화면이면 세로형).
     탭 자체는 🧘 혼자 방에서만 보입니다 — 본방에서는 고를 것이 없어요. */
  /* [2026-10-03 콩] 세로형 걷어냄 — 좁은 화면은 가볍게 보기가 맡아서 세로형 카드를 볼 일이 없어요. 늘 가로형. */
  let _stkShape = "wide";
  const _stkPosKey = (shape) => (shape === "wide" ? "stickerPosWide" : "stickerPos");

  function _stkState(shape) {
    const p = profileTargetData();
    const sh = shape || _stkShape;
    return {
      stickers: sanitizeStickers(p.stickers),
      colors: sanitizeStickerColors(p.stickerColors),
      shape: sanitizeStickerShape(p.stickerShape),
      pos: sanitizeStickerPos(p[_stkPosKey(sh)])
    };
  }

  function _stkSaveDebounced() {
    clearTimeout(_stkSaveDebounced._t);
    _stkSaveDebounced._t = setTimeout(() => {
      const pos = {};
      _stkCard?.querySelectorAll("[data-stk]").forEach(s => {
        if (s.dataset.custom !== "1") return;
        pos[s.dataset.stk] = {
          x: Number(s.dataset.x), y: Number(s.dataset.y), r: Number(s.dataset.r)
        };
        if (Number(s.dataset.w) >= 24) pos[s.dataset.stk].w = Number(s.dataset.w);
      });
      /* 지금 탭의 모양 자리에만 저장 — 다른 모양은 손끝 하나 안 닿습니다 */
      saveMyProfile({ [_stkPosKey(_stkShape)]: pos });
      window.rerenderUserCards?.();
    }, 250);
  }

  function _stkPaint(s) {
    s.style.left = s.dataset.x + "%";
    s.style.top = s.dataset.y + "%";
    s.style.transform = `rotate(${s.dataset.r}deg)`;
    const w = Number(s.dataset.w) || 0;
    s.style.width = w >= 24 ? w + "px" : "";
  }

  /* 기본 자리(CSS 닻) 스티커를 좌표(deco-free)로 갈아태웁니다 —
     지금 보이는 자리 그대로, 카드 기준 %로 환산해서 */
  function _stkToFree(s) {
    if (s.dataset.custom === "1") return;
    const r = _stkCard.getBoundingClientRect();
    const sr = s.getBoundingClientRect();
    s.dataset.x = Math.round(((sr.left - r.left) / r.width) * 1000) / 10;
    s.dataset.y = Math.round(((sr.top - r.top) / r.height) * 1000) / 10;
    s.dataset.custom = "1";
    s.classList.add("deco-free");
    _stkCard.appendChild(s);        // 프사 칸에 있던 B·E 도 카드 기준으로
    _stkPaint(s);
  }

  function _stkSelect(slot) {
    _stkSel = slot;
    const rot = document.getElementById("prof-stk-rot");
    const rotv = document.getElementById("prof-stk-rotv");
    const len = document.getElementById("prof-stk-len");
    const lenv = document.getElementById("prof-stk-lenv");
    const sel = document.getElementById("prof-stk-sel");
    _stkCard?.querySelectorAll("[data-stk]").forEach(x => {
      x.classList.toggle("is-sel", x.dataset.stk === slot);
    });
    const s = _stkCard?.querySelector(`[data-stk="${slot}"]`);
    if (sel) sel.textContent = s ? s.textContent : "없음";
    if (rot) { rot.disabled = !s; rot.value = s ? s.dataset.r : 0; }
    if (rotv) rotv.textContent = s ? `${s.dataset.r}°` : "–";
    /* 길이 — 낱말 스티커에만. 이모지는 잠급니다 */
    const isWord = !!(s && s.classList.contains("card-deco-word"));
    if (len) { len.disabled = !isWord; len.value = isWord ? (Number(s.dataset.w) || 0) : 0; }
    if (lenv) lenv.textContent = !isWord ? "–"
      : (Number(s.dataset.w) >= 24 ? `${s.dataset.w}px` : "자동");
  }

  /* [재수술 2026-08-14 2차 — 콩 제안: "아예 찐을 보여주자"]
     흉내 카드를 그리는 대신 **접속자 목록의 내 카드를 통째로 복제**해서
     그 위에서 붙입니다. 배경·무늬·사진·목표 글까지 전부 진짜라,
     어긋날 것이 원리적으로 없어요. 복제본이라 카드의 클릭 세 곳도
     안 움직입니다 (위임 리스너가 보드에만 붙어 있으니까). */
  function renderStkEditor() {
    if (!_stkCard) return;
    _stkCard.innerHTML = "";
    const src0 = Array.from(
      document.querySelectorAll("#user-cards > .user-card:not(.share-card)"))
      .find(el => el.getAttribute("data-card-nick") === profileTargetNick());
    /* 🪶 [2026-10-04] 단순 카드로 보는 중이면 방에 놓인 내 카드엔 꾸밈이 없습니다.
       그리는 쪽이 맡겨 둔 **꾸민 카드**로 미리보기를 지어요 (script_realtime.js). */
    let src = src0;
    const 꾸민 = window._fullCardHtml?.[profileTargetNick()];
    if (src && src.classList.contains("lite-card") && 꾸민) {
      const 틀 = document.createElement("div");
      틀.innerHTML = 꾸민.trim();
      src = 틀.firstElementChild || src;
    }
    if (!src) {
      _stkCard.innerHTML = `<p class="hint" style="padding:22px 8px;text-align:center;">
        카드를 준비하는 중이에요… 잠시 뒤 다시 열어 주세요.</p>`;
      return;
    }
    const clone = src.cloneNode(true);
    clone.classList.add("stk-clone");
    clone.classList.remove("is-me");
    clone.removeAttribute("data-card-nick");   // 진짜 카드 셈(fixLonelyCard 등)에 안 잡히게
    clone.style.width = "100%";
    clone.style.maxWidth = "none";
    /* ★ 탭의 모양대로 액자에 .card-wide 를 붙였다 뗍니다 — 안쪽 배치와
       폭(120%)이 함께 따라옵니다(styles.css .card-wide …). 진짜 카드가
       무슨 모양이든 여기서는 탭이 정합니다. */
    _stkCard.classList.toggle("card-wide", _stkShape === "wide");
    _stkCard.appendChild(clone);
    /* 🪶 가볍게 보기일 때는 꾸민 카드 HTML 을 날것으로 꺼내 온 거라
       가로형 줄 세우기를 안 거쳤어요 — 여기서 똑같이 한 번 세워 줍니다. */
    if (src !== src0) window.cardWideArrange?.(_stkShape === "wide", [clone]);

    /* 스티커는 복제본 것을 버리고 **탭 모양의 자리**로 새로 붙입니다 —
       복제된 카드는 "내가 보는 모양"의 자리로 그려져 있어, 딴 모양 탭을
       열면 어긋나거든요. 진짜 카드와 같은 규칙: 기본 자리인 B·E 만 프사
       칸 안(프사를 따라다님), 나머지는 카드에 직접. */
    const st = _stkState();
    clone.querySelectorAll(".card-deco").forEach(el => el.remove());
    const wrap = clone.querySelector(".card-avatar-wrap") || clone;
    ["a", "b", "c", "d", "e"].forEach(k => {
      const html = decoStickerHtml(k, st.stickers[k], st.colors[k], st.shape, st.pos[k]);
      if (!html) return;
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      const el = tmp.firstElementChild;
      if (!el) return;
      const p = st.pos[k];
      el.dataset.stk = k;
      el.dataset.custom = p ? "1" : "0";
      el.dataset.r = p ? p.r : 0;
      if (p) { el.dataset.x = p.x; el.dataset.y = p.y; if (p.w) el.dataset.w = p.w; }
      /* D 의 기본 자리는 아래칸 안 (진짜 카드와 같은 규칙 — script_realtime.js decoFoot) */
      ((k === "b" || k === "e") && !p ? wrap : (k === "d" && !p ? (clone.querySelector(".card-foot") || clone) : clone)).appendChild(el);
    });

    /* 탭·안내 */
    document.querySelectorAll("input[name='prof-stk-shape']").forEach(r => { r.checked = r.value === _stkShape; });
    const other = _stkShape === "wide" ? "tall" : "wide";
    const otherHas = Object.keys(_stkState(other).pos).length > 0;
    const hint = document.getElementById("prof-stk-shape-hint");
    if (hint) {
      const 이름 = _stkShape === "wide" ? "📖 가로형" : "🃏 세로형";
      const 다른 = other === "wide" ? "📖 가로형" : "🃏 세로형";
      hint.textContent = Object.keys(st.pos).length
        ? `${이름} 자리를 고치는 중이에요. ${다른}은 따로 기억돼서 여기서 옮겨도 안 바뀌어요.`
        : `${이름}은 아직 기본 자리예요. ${otherHas ? `[↔ 자리 가져오기]로 ${다른} 자리를 얼추 옮겨 온 뒤 살짝 다듬어도 돼요.` : "스티커를 끌면 이 모양의 자리로 기억돼요."}`;
    }
    const copyBtn = document.getElementById("prof-stk-copy");
    if (copyBtn) copyBtn.disabled = !otherHas;

    _stkSelect(_stkSel && _stkCard.querySelector(`[data-stk="${_stkSel}"]`) ? _stkSel : "");
  }
  window._renderStkEditor = renderStkEditor;   // 스티커 선택이 바뀌면 다시 그리게

  if (_stkCard && !_stkCard.__bound) {
    _stkCard.__bound = true;
    let drag = null;

    _stkCard.addEventListener("pointerdown", (e) => {
      const s = e.target.closest("[data-stk]");
      if (!s) return;
      _stkSelect(s.dataset.stk);
      const r = _stkCard.getBoundingClientRect();
      const sr = s.getBoundingClientRect();
      drag = { s, dx: e.clientX - sr.left, dy: e.clientY - sr.top, r,
               sx: e.clientX, sy: e.clientY };
      s.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    _stkCard.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const { s, r } = drag;
      /* 4px 문턱 — 고르기만 한 클릭이 "만졌다"가 되지 않게 */
      if (s.dataset.custom !== "1" &&
          Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
      _stkToFree(s);
      /* 좌우 -14% 까지 삐져나갈 수 있게 (양쪽 같은 허용치).
         오른쪽 벽에 바짝 붙이면 글자가 세로로 서는 것도 여기서 나옵니다 */
      let x = ((e.clientX - r.left - drag.dx) / r.width) * 100;
      let y = ((e.clientY - r.top - drag.dy) / r.height) * 100;
      x = Math.max(-14, Math.min(94, x));
      y = Math.max(-10, Math.min(96, y));
      s.dataset.x = Math.round(x * 10) / 10;
      s.dataset.y = Math.round(y * 10) / 10;
      _stkPaint(s);
    });
    const drop = () => {
      if (!drag) return;
      const moved = drag.s.dataset.custom === "1";
      drag = null;
      if (moved) _stkSaveDebounced();
    };
    _stkCard.addEventListener("pointerup", drop);
    _stkCard.addEventListener("pointercancel", drop);

    document.getElementById("prof-stk-rot")?.addEventListener("input", (e) => {
      const s = _stkCard.querySelector(`[data-stk="${_stkSel}"]`);
      if (!s) return;
      _stkToFree(s);                      // 기본 자리였으면 그 자리 그대로 좌표화
      s.dataset.r = e.target.value;
      document.getElementById("prof-stk-rotv").textContent = `${e.target.value}°`;
      _stkPaint(s);
      _stkSaveDebounced();
    });
    /* 길이 — 마스킹테이프처럼 길게. 24px 아래로 내리면 "자동"으로 */
    document.getElementById("prof-stk-len")?.addEventListener("input", (e) => {
      const s = _stkCard.querySelector(`[data-stk="${_stkSel}"]`);
      if (!s || !s.classList.contains("card-deco-word")) return;
      _stkToFree(s);
      const v = Number(e.target.value);
      s.dataset.w = v >= 24 ? v : 0;
      document.getElementById("prof-stk-lenv").textContent = v >= 24 ? `${v}px` : "자동";
      _stkPaint(s);
      _stkSaveDebounced();
    });
    document.getElementById("prof-stk-reset")?.addEventListener("click", () => {
      const s = _stkCard.querySelector(`[data-stk="${_stkSel}"]`);
      if (!s) return;
      s.dataset.custom = "0";             // 좌표를 지우면 CSS 기본 자리로 돌아갑니다
      _stkSaveDebounced();
      setTimeout(renderStkEditor, 300);   // 저장 뒤 기본 자리로 다시 그림
    });
    /* 🃏/📖 모양 탭 — 저장은 안 건드리고 보는 모양만 바꿉니다 */
    document.querySelectorAll("input[name='prof-stk-shape']").forEach(r => {
      r.addEventListener("change", () => {
        if (!r.checked) return;
        _stkShape = r.value === "wide" ? "wide" : "tall";
        renderStkEditor();
      });
    });
    /* ↔ 자리 가져오기 — 다른 모양에서 옮겨 둔 %좌표를 이 모양에 복사합니다.
       폭·높이가 달라 딱 맞진 않고 **얼추** 비슷한 자리 — 그 뒤 손으로
       다듬으라고 안내합니다. 원래 있던 이 모양의 자리는 덮어씁니다. */
    document.getElementById("prof-stk-copy")?.addEventListener("click", () => {
      const other = _stkShape === "wide" ? "tall" : "wide";
      const src = _stkState(other).pos;
      if (!Object.keys(src).length) return;
      saveMyProfile({ [_stkPosKey(_stkShape)]: src });
      window.rerenderUserCards?.();
      setTimeout(renderStkEditor, 300);
    });
  }
  renderStkEditor();

  /* ---- 눈사람 배경색 ---- */
  const bgWell  = document.getElementById("prof-snowbg");
  const bgHex   = document.getElementById("prof-snowbg-hex");
  const bgReset = document.getElementById("prof-snowbg-reset");
  const bgPre   = document.getElementById("prof-snowbg-presets");

  function applySnowBg(hex, opts = {}) {
    const c = sanitizeHexColor(hex);
    if (!c) return;

    if (bgWell && !opts.fromWell) bgWell.value = c;
    if (bgHex  && !opts.fromHex)  bgHex.value  = c;

    bgPre?.querySelectorAll(".color-chip").forEach(b => {
      b.classList.toggle("selected", (b.dataset.color || "").toLowerCase() === c.toLowerCase());
    });

    // 설정 창 안 미리보기도 즉시 갱신
    const prev = document.getElementById("prof-photo-preview");
    if (prev && !prev.classList.contains("has-photo")) {
      prev.innerHTML = snowmanSvg(profileTargetNick(), c);
    }

    saveMyProfile({ snowBg: c });
    window.rerenderUserCards?.();
    window.refreshChatAvatars?.();
  }

  if (bgWell) bgWell.oninput = () => applySnowBg(bgWell.value, { fromWell: true });
  if (bgHex) {
    bgHex.oninput = () => {
      // 다 치기 전에는 저장하지 않습니다 (#a 만 쳐도 반응하면 곤란해요)
      if (sanitizeHexColor(bgHex.value)) applySnowBg(bgHex.value, { fromHex: true });
    };
    bgHex.onblur = () => {
      if (!sanitizeHexColor(bgHex.value)) bgHex.value = bgWell ? bgWell.value : "";
    };
  }
  if (bgReset) bgReset.onclick = () => applySnowBg(snowColor(profileTargetNick()));
  bgPre?.querySelectorAll(".color-chip").forEach(btn => {
    btn.onclick = () => applySnowBg(btn.dataset.color);
  });

  /* ---- 사진 ---- */
  const photoBtn = document.getElementById("prof-photo-btn");
  const photoInput = document.getElementById("prof-photo-input");
  const photoClear = document.getElementById("prof-photo-clear");
  const photoPrev = document.getElementById("prof-photo-preview");
  const photoHint = document.getElementById("prof-photo-hint");

  if (photoBtn && photoInput) {
    photoBtn.onclick = () => photoInput.click();

    photoInput.onchange = async () => {
      const file = photoInput.files?.[0];
      photoInput.value = "";           // 같은 파일을 다시 골라도 change가 뜨게
      if (!file) return;

      photoBtn.disabled = true;
      const prevLabel = photoBtn.textContent;
      photoBtn.textContent = "줄이는 중…";

      try {
        /* 🗄️ [2026-09-21] 창고(Storage)로 올립니다 — DB 에는 주소만 남아요 */
        photoBtn.textContent = "올리는 중…";
        const dataUrl = await putMyPhoto(file);

        if (photoPrev) {
          photoPrev.classList.add("has-photo");
          photoPrev.innerHTML = "";
          const img = document.createElement("img");
          img.src = dataUrl;
          img.alt = "";
          photoPrev.appendChild(img);
        }
        photoClear?.classList.remove("hidden");
        if (photoHint) {
          /* 이제 주소라서 길이로 크기를 잴 수 없습니다 — 안내만 바꿉니다 */
          photoHint.textContent = "카드와 채팅에 이 사진이 보여요.";
        }
        window.rerenderUserCards?.();
        // 사진을 올리면 눈사람이 안 보이므로 배경색 칸도 숨깁니다
        document.getElementById("prof-snowbg-block")?.classList.add("hidden");
      } catch (e) {
        alert(e?.message || "사진을 올리지 못했어요.");
      } finally {
        photoBtn.disabled = false;
        photoBtn.textContent = prevLabel;
      }
    };
  }

  if (photoClear) {
    photoClear.onclick = async () => {
      await clearMyPhoto();
      if (photoPrev) {
        photoPrev.classList.remove("has-photo");
        photoPrev.innerHTML = snowmanSvg(profileTargetNick());
      }
      photoClear.classList.add("hidden");
      if (photoHint) {
        photoHint.textContent =
          "정사각형으로 잘라 128px로 줄여서 저장해요. 안 올리면 닉네임에 맞는 색의 귀여운 캐릭터가 보여요.";
      }
      window.rerenderUserCards?.();
      document.getElementById("prof-snowbg-block")?.classList.remove("hidden");
    };
  }

}

window.renderProfilePanel = renderProfilePanel;

/**
 * 설정 모달을 열고 곧바로 프로필 탭으로 이동.
 * 내 카드의 ✏️ 버튼과, 필요하면 다른 곳에서도 호출할 수 있게 노출합니다.
 */
function openProfileEditor(nick) {
  if (!myNick) {
    alert("입장 후에 프로필을 설정할 수 있어요.");
    return;
  }
  /* [2026-08-15] 🧘 혼자 방 — 유령 카드를 누르면 그 카드를 꾸밉니다.
     진짜 방에서는 남의 카드를 건드릴 수 없으니 늘 내 카드로 되돌립니다. */
  window._profTargetNick = (window.SOLO && nick) ? String(nick) : myNick;
  window.openSettings?.();
  window.openTab?.("profile");
}
window.openProfileEditor = openProfileEditor;

/**
 * 카드는 status가 바뀔 때마다 통째로 다시 그려지므로
 * 버튼마다 리스너를 다는 대신 컨테이너에 위임합니다.
 */
function bindCardEditDelegate() {
  const host = document.getElementById("user-cards");
  if (!host || host._editDelegateBound) return;
  host._editDelegateBound = true;

  host.addEventListener("click", (e) => {
    /* [2026-08-09] 스티커 자리는 한 번 눌러서는 아무 일도 없습니다.
       카드 구석의 빈 자리라, 지나가다 스치듯 눌리기 쉬워요. 고르기 판은
       아래 dblclick 에서만 엽니다. 여기서는 다른 손잡이로 새어 나가지
       않게 막기만 합니다. */
    if (e.target?.closest?.("[data-pick-worktag]")) {
      e.preventDefault(); e.stopPropagation();
      return;
    }
    /* 📮 프사 모서리의 쪽지 리본 (2026-09-07) — 프사 칸 안에 있어서
       프로필 창보다 먼저 가려내야 합니다. 여는 일은 script_note.js 몫. */
    if (e.target?.closest?.("[data-note-open]")) return;
    /* 💘 프사 모서리의 하트 (2026-09-30) — 같은 이유. script_heart.js 몫. */
    if (e.target?.closest?.("[data-heart-open]")) return;
    /* 🎖️ 배지 줄 (2026-09-08) — 이름 상자 안에 있어서 아래칸 손보다 먼저.
       내 카드면 🗂️ 나의 작업이, 남의 카드면 📮 쪽지가 열리던 자리예요. */
    const 배지 = e.target?.closest?.("[data-badge-of]");
    if (배지) {
      e.preventDefault(); e.stopPropagation();
      window.openBadgeInfo?.(배지.getAttribute("data-badge-of"));
      return;
    }
    /* 프사 → 프로필 설정 */
    if (e.target?.closest?.("[data-edit-profile]")) {
      e.preventDefault(); e.stopPropagation();
      openProfileEditor(myNick);
      return;
    }
    /* 🧘 혼자 방 — 유령 카드의 프사를 눌러도 그 카드를 꾸밉니다.
       (진짜 방에는 [data-edit-profile] 가 내 카드에만 붙어 있어서
        여기까지 오지 않습니다) */
    if (window.SOLO) {
      const wrap = e.target?.closest?.(".card-avatar-wrap");
      const card = wrap && wrap.closest("[data-card-nick]");
      if (card) {
        e.preventDefault(); e.stopPropagation();
        openProfileEditor(card.getAttribute("data-card-nick"));
        return;
      }
    }
    /* 상태표 → 고르기 판 (2026-08-03: 4가지로 확장하며 팝업 방식 복귀) */
    if (e.target?.closest?.("[data-pick-status]")) {
      e.preventDefault(); e.stopPropagation();
      window.openStatusPicker?.(e.target.closest("[data-pick-status]"));
      return;
    }
  });

  /* [2026-08-09] 오늘의 작업 스티커 — **더블클릭**으로만 열립니다. */
  host.addEventListener("dblclick", (e) => {
    const slot = e.target?.closest?.("[data-pick-worktag]");
    if (!slot) return;
    e.preventDefault(); e.stopPropagation();
    window.openWorkTagPicker?.(slot);
  });

  /* 키보드로도 열 수 있게 (Enter · Space) */
  host.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const t = e.target;
    if (t?.closest?.("[data-pick-worktag]")) { e.preventDefault(); window.openWorkTagPicker?.(t); }
    else if (t?.closest?.("[data-edit-profile]")) { e.preventDefault(); openProfileEditor(myNick); }
    else if (t?.closest?.("[data-pick-status]")) { e.preventDefault(); window.openStatusPicker?.(t); }
  });
}
window.bindCardEditDelegate = bindCardEditDelegate;


/* =====================================================================
   [4] 기존 함수에 훅 연결
   ---------------------------------------------------------------------
   기존 파일을 크게 고치는 대신, 이미 정의된 함수를 감싸는 방식으로
   진입점을 추가합니다. (로드 순서상 여기가 마지막이라 안전)
   ===================================================================== */
(function installHooks() {

  // 설정 모달 탭 전환 시 프로필 패널 렌더
  const _openTab = window.openTab;
  if (typeof _openTab === "function" && !_openTab.__profilePatched) {
    const wrapped = function (name) {
      _openTab.apply(this, arguments);
      if (name === "profile") renderProfilePanel();
      /* [2026-08-06] 설정의 🎯 목표·투두 탭은 없앴습니다 (중복이라서).
         덩어리는 카드 아래칸 팝업과 🗂️ 나의 작업이 나눠 씁니다. */
      /* [2026-08-06] "📊 나의 작업" 탭은 설정에서 뺐습니다 —
         머리말의 [🗂️ 나의 작업] → 📊 기록 탭이 같은 것을 그립니다. */
    };
    wrapped.__profilePatched = true;
    window.openTab = wrapped;
  }

  /* 입장 완료 후 프로필 로드 + 시간 기록 시작

     [왜 입장 뒤인가] startTimelog 는 닉네임이 있어야 동작합니다.
     페이지 로드(init) 시점에는 닉네임이 아직 없어서 첫 줄에서 그냥
     돌아가므로, 입장한 뒤에 다시 불러줍니다. 여러 번 불려도
     안전하도록 만들어져 있습니다. */
  const _join = window.join;
  if (typeof _join === "function" && !_join.__profilePatched) {
    const wrapped = async function () {
      await _join.apply(this, arguments);
      if (myNick) {
        try { await afterJoinLoadProfile(); } catch (e) { console.warn("[afterJoinLoadProfile]", e); }
        try { window.startTimelog?.(); }      catch (e) { console.warn("[startTimelog]", e); }
        try { window.startWordcount?.(); }    catch (e) {}
      }
    };
    wrapped.__profilePatched = true;
    window.join = wrapped;
  }

  // init 시 접힘 상태 복원 + 바인딩
  const _init = window.init;
  if (typeof _init === "function" && !_init.__profilePatched) {
    const wrapped = function () {
      _init.apply(this, arguments);
      try { bindChatCollapse(); } catch (e) { console.warn("[bindChatCollapse]", e); }
      try { applySavedChatCollapsed(); } catch (e) { console.warn("[applySavedChatCollapsed]", e); }
      try { bindColumnGrips(); } catch (e) { console.warn("[bindColumnGrips]", e); }
      try { applySavedColumnWidths(); } catch (e) { console.warn("[applySavedColumnWidths]", e); }
      try { bindCardEditDelegate(); } catch (e) { console.warn("[bindCardEditDelegate]", e); }
      try { bindPanelCollapse(); } catch (e) { console.warn("[bindPanelCollapse]", e); }
      /* 시간 기록 — 카드 아래 상자 클릭, 상태변경 감지, 구간 기록 시작 */
      try { window.bindRecordOpen?.(); }    catch (e) { console.warn("[bindRecordOpen]", e); }
      try { window.hookTimelogStatus?.(); } catch (e) { console.warn("[hookTimelogStatus]", e); }
      try { window.startTimelog?.(); }      catch (e) { console.warn("[startTimelog]", e); }
    };
    wrapped.__profilePatched = true;
    window.init = wrapped;
  }

  // 퇴장 시 프로필 구독 해제
  const _leave = window.leaveRoom;
  if (typeof _leave === "function" && !_leave.__profilePatched) {
    const wrapped = async function () {
      /* 사람별로 달아 둔 리스너를 모두 뗍니다 */
      Object.values(_profileRefs).forEach(r => { try { r.off(); } catch (e) {} });
      _profileRefs = {};
      _profileSignature = null;
      window._profileCache = {};
      window._myProfile = null;
      return _leave.apply(this, arguments);
    };
    wrapped.__profilePatched = true;
    window.leaveRoom = wrapped;
  }

  // 접힌 상태에서 새 메시지 → 레일 배지
  const _render = window.renderChatMessage;
  if (typeof _render === "function" && !_render.__profilePatched) {
    const wrapped = function (box, data, key) {
      const r = _render.apply(this, arguments);
      try {
        /* 접힘 중 레일 카운트 — 메인 Chat 전용
           ([2026-08-30] 수다방이 사라져 가를 것이 없어졌습니다) */
        if (data && data.type !== "system" && data.user !== myNick) {
          noteChatMessageWhileCollapsed();
        }
      } catch (e) {}
      return r;
    };
    wrapped.__profilePatched = true;
    window.renderChatMessage = wrapped;
  }
})();

/**
 * status 리스너를 다시 태우지 않고 카드만 다시 그리기.
 * script_realtime.js가 분리·노출한 renderUserCards를 캐시된 status로 호출합니다.
 */
window.rerenderUserCards = function () {
  try {
    if (window._statusCache) window.renderUserCards?.(window._statusCache);
  } catch (e) {}
};

/* =====================================================================
   TheMagam — 상태표를 누르면 뜨는 작은 고르기 판

   왜 돌려막기(누를 때마다 다음 상태)가 아니라 목록인가.
     네 가지를 돌리면 자리비움까지 가는 데 세 번을 눌러야 합니다.
     그리고 지금 무엇을 고르는 중인지가 안 보입니다.
     목록은 한 번에 원하는 것을 짚을 수 있습니다.

   실제 저장은 기존 <select id="db-status"> 를 대신 조작해서 합니다.
   그러면 이미 있는 저장·집계 흐름을 그대로 타므로, 시간 기록도
   따로 손댈 필요가 없습니다.
   ===================================================================== */
(function () {
  /* 🆕 [2026-12-06 — 콩] 상태표 개편. 저장값(v)은 그대로, 이름만 바뀝니다.
       ⌨️착석 90% · 🔥빡집중 100% · 📱딴짓 70% · 💡설렁설렁 80% · 휴식·자리비움 0%
     (규칙은 script_timelog.js 의 WORK_WEIGHT 한 곳에 — 2026-12-07 부터 적용.)
     ★ ready 는 새 값입니다. 접속하면 늘 이 상태로 시작해요(script_data.js 의 _startStatus).
     ★ 🛠️REPAIR 는 방장에게만 보입니다 — 아래 고를수있나() 가 거릅니다. 시간 기록에서는
       30% 로 쌓입니다(script_timelog.js). */
  const CHOICES = [
    { v: "writing", label: "🔥빡집중🔥",     cls: "status-writing" },   /* 100% */
    { v: "ready",   label: "⌨️착석⌨️", cls: "status-ready"   },   /* 90% */
    { v: "multi",   label: "💡설렁설렁💡",   cls: "status-multi"   },   /* 80% */
    { v: "focus",   label: "📱딴짓📱",       cls: "status-focus"   },   /* 70% */
    { v: "rest",    label: "☕휴식☕",        cls: "status-rest"    },   /* 0% */
    { v: "away",    label: "💤자리비움💤",   cls: "status-away"    },   /* 0% */
    { v: "repair",  label: "🛠️REPAIR🛠️",    cls: "status-repair", 방장만: true }
  ];

  /* 이 사람이 고를 수 있는 상태만 남깁니다.
     ★ 이름을 견주는 것은 **잠금장치가 아닙니다** — 개발자도구를 열면
       누구나 값을 바꿀 수 있어요. 여기 뜻은 "실수로 누르지 않게" 와
       "남의 판을 어지럽히지 않게" 입니다. 방장 스티커와 같은 결이에요. */
  function 고를수있나(c) {
    if (!c.방장만) return true;
    /* ★ 닉을 여기 베끼지 않습니다 — ADMIN_NICK 은 이미 두 파일을 손으로
       맞추고 있어서, 세 번째가 생기면 언젠가 어긋납니다.
       window.isRoomOwner() 는 script_realtime.js 가 내주는 창구예요.
       (canAdmin() 이 아닌 이유: 그쪽은 운영진까지 포함합니다) */
    try { return !!window.isRoomOwner?.(); } catch (e) { return false; }
  }

  let _pop = null;

  function close() {
    if (!_pop) return;
    _pop.remove();
    _pop = null;
    document.removeEventListener("click", onDocClick, true);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", close);
    window.removeEventListener("scroll", close, true);
  }
  function onDocClick(e) { if (_pop && !_pop.contains(e.target)) close(); }
  function onKey(e) { if (e.key === "Escape") close(); }

  function pick(v) {
    /* 🛠️ [고침 2026-08-22 — 콩 신고] REPAIR 는 **고르는 그 순간** 기기에
       적어 둡니다.

       [왜] 입장 메시지 문지기가 이 값을 봅니다. 그런데 여태는 그 값이
       *디바운스 700ms → savePersonalData → backupLocal* 이라는 **긴 사슬**
       끝에 적혔어요. 사슬이 길면 어긋날 자리가 많습니다 —
         · 고르자마자 새로고침하면 아직 안 적힘
         · 자동감지가 away 로 바꾸면 그 값으로 덮임
         · 딴 이유로 savePersonalData 가 안 돌면 옛 값 그대로
       그래서 REPAIR 만은 **사슬을 끊고** 여기서 곧장 적습니다.
       (다른 상태는 예전 그대로 — 이 표는 방장 혼자 쓰는 것이라
        기기 열쇠 하나를 더 두는 값이 쌉니다) */
    try {
      const 나 = (typeof myNick === "string" && myNick) ? myNick : (window.myNick || "");
      if (나) {
        if (v === "repair") window.AppStore?.setItem(`repair_${나}`, "1");
        else window.AppStore?.removeItem(`repair_${나}`);
      }
    } catch (e) {}

    const sel = document.getElementById("db-status");
    if (sel) {
      sel.value = v;
      /* 원래 화면에서 고르는 것과 똑같이 취급되도록 알림을 냅니다.
         (이 select 에는 oninput 이 걸려 있습니다) */
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      window.renderQuickStatusBtn?.();
    }
    close();
  }

  window.openStatusPicker = function (anchor) {
    close();
    if (!anchor) return;

    const cur = document.getElementById("db-status")?.value || "";
    /* 🪶 [2026-10-04 콩] 단순 카드로 보는 중이면 판도 단순하게 —
       이모지·색 바탕 없이 색 글자만, 지금 고른 것은 앞의 점 하나로.
       카드의 상태 칸과 같은 말투예요 (styles.css .status-pop.is-lite). */
    const 단순 = !!window.isLiteCards?.();
    const 글자만 = (l) => String(l).replace(/[^A-Za-z가-힣]/g, "");
    const pop = document.createElement("div");
    pop.className = "status-pop" + (단순 ? " is-lite" : "");
    pop.setAttribute("role", "menu");
    pop.innerHTML = CHOICES.filter(고를수있나).map(c => `
      <button type="button" class="status-pop-item ${c.cls}${c.v === cur ? " on" : ""}"
              role="menuitem" data-status-val="${c.v}">${단순 ? 글자만(c.label) : c.label}</button>`).join("");

    document.body.appendChild(pop);

    /* 카드 위에 겹치지 않게 상태표 바로 아래에 붙입니다.
       화면 오른쪽·아래로 넘치면 안쪽으로 밀어 넣습니다. */
    const r = anchor.getBoundingClientRect();
    /* 🧘 혼자 방의 확대·축소 — 재는 자를 하나로 맞춥니다 (진짜 방은 늘 1) */
    const _z = (window.uiZoom?.() || 1);
    const VW = innerWidth / _z, VH = innerHeight / _z;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let left = r.left / _z;
    let top  = r.bottom / _z + 6;
    if (left + w > VW - 8) left = VW - w - 8;
    if (top  + h > VH - 8) top  = r.top / _z - h - 6;
    pop.style.left = Math.max(8, left) + "px";
    pop.style.top  = Math.max(8, top)  + "px";

    pop.addEventListener("click", (e) => {
      const b = e.target.closest("[data-status-val]");
      if (b) pick(b.dataset.statusVal);
    });

    _pop = pop;
    setTimeout(() => {
      document.addEventListener("click", onDocClick, true);
      document.addEventListener("keydown", onKey, true);
      window.addEventListener("resize", close);
      window.addEventListener("scroll", close, true);
    }, 0);
  };
})();
