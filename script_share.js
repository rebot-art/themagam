/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   TheMagam — 🖥️ 화면 공유 (자체 모자이크) · script_share.js
   ---------------------------------------------------------------------
   ★ 원본 화면은 내 컴퓨터를 벗어나지 않습니다.

   브라우저 화면 캡쳐(getDisplayMedia)로 창을 하나 잡습니다. 그 영상은
   이 컴퓨터 안에서만 흐릅니다. 5초에 한 번, **내 컴퓨터에서 먼저**
   아주 작은 캔버스(가로 80~360px)에 옮겨 그려 글자를 못 읽게 뭉갠 다음,
   그 작은 그림 한 장만 서버로 보냅니다. 원본 해상도의 프레임은 서버로도
   다른 사람에게도 절대 나가지 않습니다. 나가는 것은 언제나 뭉갠 뒤입니다.

   [무엇이 서버에 남는가]
     screens/{닉} = { img: 뭉갠 JPEG dataURL, at: 서버시각, level: 가로 픽셀 }
   한 장이 보통 12~30KB, 상한 40KB. 5초에 한 번이니 한 사람이 공유하는 동안
   시간당 대략 10~25MB 정도가 오갑니다. 낡은 그림은 덮어쓰기라 쌓이지 않고,
   공유를 끄거나 창이 닫히면(onDisconnect) 서버에서 사라집니다.

   [보기 규칙 — 공유 중인 사람끼리만]
   내가 공유 중일 때만 screens 를 구독합니다. 공유를 끄면 구독을 끊고
   화면에서도 치웁니다. 서버 규칙만으로는 "공유하는 사람만 읽기"를 강제할
   수 없어서(읽기는 로그인한 사람 전체에 열려 있습니다) 화면 차원의
   약속으로 둡니다. 대신 쓰기는 자기 닉에만 되도록 규칙으로 막습니다.

   [알려진 한계]
     · 크롬·엣지 같은 PC 브라우저 전용입니다. 휴대폰에서는 화면 캡쳐 자체가
       안 되므로 버튼이 흐려집니다.
     · 공유한 창에 뜨는 알림·팝업도 그대로 찍힙니다. 뭉개져 있긴 하지만
       "무엇이 떴다"는 사실 자체는 보일 수 있어요.
     · 탭을 오래 재우면 브라우저가 타이머를 늦춰 갱신이 느려질 수 있습니다.
   ===================================================================== */
(function () {
  /* 모자이크 강도 — 작은 캔버스의 가로 픽셀 수가 곧 강도입니다.
     가로 80px 이면 화면 전체가 여든 칸으로 뭉개집니다.

     [바뀜 2026-08-10] 세 단계 → **연속 조절**.

     예전에는 약함(320) · 보통(160) · 강함(80) 셋 중에 골랐습니다. 그런데
     "320 은 좀 흐리고 160 은 너무 뭉개진다" 같은 자리가 없었어요.
     이제 빨간 불을 눌러 막대로 원하는 지점을 잡습니다.

     ★ 상한 360 은 함부로 올리면 안 됩니다.
       1920px 화면 기준으로 가로 400px 부터 **큰 제목이 읽히기 시작합니다**
       (32px 글자 → 6.7px, 획이 살아남는 크기). 본문은 한참 뒤에야
       읽히지만 제목만 읽혀도 무엇을 쓰는지 드러나요. 그래서 400 에서
       한 뼘 물러선 360 을 상한으로 뒀습니다. 검사도 이걸 막고 있습니다. */
  /* =====================================================================
     그림을 카드에 맞추는 방식 (2026-08-11)
     ---------------------------------------------------------------------
     "채우기" 는 칸을 꽉 채우고 넘치는 쪽을 잘라냅니다. 원고 창처럼
     세로로 긴 그림에는 이게 낫습니다.

     그런데 타임좌 같은 **가로로 길쭉한 창**은 높이에 맞춰 늘어나면서
     양옆이 잘려 나갑니다 — 정작 숫자가 있는 자리가 사라져요.
     그래서 "전체 보기" 를 함께 둡니다. 잘라내지 않고 통째로 넣어요.

     ★ 이 값은 **공유하는 사람**이 정하고 **모두의 화면에 그대로** 갑니다.
       보는 사람이 각자 고르게 하면, 정작 타임좌를 띄운 본인이 남들
       화면을 고쳐 줄 수 없습니다. 카드가 잘려 보이는 걸 아는 사람은
       공유하는 본인이니까요.
     ===================================================================== */
  const FIT_KEY = "shareFit";           // "cover"(채우기) | "contain"(전체 보기)
  /* [2026-11-04 콩] 기본은 **전체 보기**. 잘라내지 않고 통째로 보이는 쪽이 더 무난해서요.
     이 기기에서 이미 "채우기"를 골라 둔 분은 그 선택이 그대로 남습니다 (저장된 값을 먼저 봅니다). */
  let _shareFit = "contain";

  /* =====================================================================
     👀 남의 화면 안 보기 (2026-08-21 — 콩)
     ---------------------------------------------------------------------
     내 화면은 그대로 보여 주되, **남의 것은 안 받는** 선택입니다.
     · 집중하고 싶은 사람에게 좋고,
     · 받는 양이 그대로 **0** 이 되니 통신량도 크게 줍니다.
       (화면 공유는 공유자끼리 서로 받아서 **제곱**으로 늘어나거든요.)
     ★ 기기별로 기억합니다 — 노트북에서 끈 게 폰까지 따라가지 않게.
     ===================================================================== */
  const WATCH_KEY = "shareWatch";       // "0" 이면 안 봅니다
  function watchOn() {
    try { return window.AppStore?.getItem(WATCH_KEY) !== "0"; } catch (e) { return true; }
  }
  window.isShareWatchOn = watchOn;
  window.setShareWatch = function (on) {
    try { window.AppStore?.setItem(WATCH_KEY, on ? "1" : "0"); } catch (e) {}
    if (on) { if (_sharing || window.SOLO) listenScreens(); }
    else    { detachScreens(); _screensCache = null; }
    renderShareCards();
  };

  const SHARE_W_MIN  = 80;    // 가장 뭉갠 쪽
  /* [고침 2026-08-21 — 콩] 360 → 256.
     화면 공유가 이 방에서 가장 큰 통신량이 됐습니다 (하루 6시간·공유자
     5명이면 월 25GB). 픽셀은 **제곱**으로 주니까 폭을 2/3 로 줄이면
     용량은 절반 아래로 떨어져요.
     ★ 원래 글자를 읽는 용도가 아닙니다 — "저 사람 지금 뭐 하는구나" 를
       보는 것이라 256 으로도 문단 덩어리와 창 모양은 그대로 보입니다.
     ★ 이 값을 다시 올리려면 SHARE_INTERVAL_MS 도 같이 봐야 합니다. */
  const SHARE_W_MAX  = 256;   // 가장 선명한 쪽 (400 미만이어야 합니다)
  /* ★★ [고침 2026-08-21 — 콩 신고] 눈금이 20 이라 **끝까지 안 갔습니다.**
     80 → 256 은 176px 인데 20 씩 뛰면 240 에서 멈춰요 (91%).
     상한을 360 → 256 으로 내리면서 눈금을 안 맞춘 탓입니다.
         (256 − 80) ÷ 16 = 11   ← 딱 떨어짐
     ★ 앞으로 MIN·MAX 를 건드리면 **(MAX − MIN) 이 STEP 으로 나누어
       떨어지는지** 꼭 보세요. 검사(checks.js)가 지키고 있습니다. */
  const SHARE_W_STEP = 16;

  /* 예전 저장값(0·1·2)을 새 값(가로 픽셀)으로 옮기는 표.
     쓰던 사람이 다시 들어왔을 때 갑자기 딴 값이 되면 안 되니까요. */
  const SHARE_LEGACY_W = [320, 160, 80];
  /* [얼마나 선명해지나]  1920px 화면 기준으로 —
         가로  80px  24배 축소. 색 덩어리만 보입니다
         가로 320px   6배 축소. 문단 덩어리와 그림 윤곽까지
     글자를 읽으려면 획이 5px 쯤 남아야 하는데, 320 에서 본문 16px 은
     2.7px 로 줄어 회색 띠가 됩니다. 큰 제목 32px 도 5.3px 라 형태만
     겨우 보이는 정도예요. */
  const SHARE_DEFAULT_W = 256;            // [2026-08-21] 320 → 256 (상한과 같게)

  /* [고침 2026-08-15] 5초 → 10초.
     화면 공유는 **공유 중인 사람끼리만** 봅니다. 그래서 통신량이
     공유자 수의 **제곱**으로 늘어요 — 하루 2시간씩 다섯 명이 켜면
     월 33GB(무료치 10GB의 세 배)입니다. 간격을 두 배로 늘리면 딱 절반.
     원래 뭉갠 그림이라 글자를 읽는 용도가 아니고 "저 사람 지금 뭐
     하는구나" 를 보는 것이라, 10초로도 충분합니다.

     [고침 2026-08-17] 10초 → 15초. 화공을 켜는 작가가 늘어서요.
     하루 2시간·한 장 20KB 기준 월 통신량:
       동시 3명  3.7 → 2.5GB  ·  4명  6.6 → 4.4GB  ·  5명  10.3 → 6.9GB
     무료치가 월 10GB 라, 이 한 줄로 동시 공유 상한이 4명 → 5명이 됩니다. */
  const SHARE_INTERVAL_MS = 15000;        // 15초에 한 장
  /* 그림이 커지면 상한도 함께 올려야 합니다. 상한을 낮게 두면 대부분의
     프레임이 걸려 통째로 버려지고, 화면이 10초가 아니라 몇십 초에 한 번씩만
     바뀝니다 (뭉개짐보다 이게 더 답답해요).
     320px 이면 한 장이 보통 12~30KB, 10초마다 보내니 한 사람당 시간당
     5~12MB 남짓입니다. */
  /* =====================================================================
     🚦 사람이 많을수록 뜸하게 (2026-09-19 — 콩 "지금 화공을 6명 쓰는 중")
     ---------------------------------------------------------------------
     화면 공유는 **사람 수의 제곱**으로 무거워집니다. 여섯이면
     「여섯이 보내고 × 여섯이 받고」 = 서른여섯 자리예요.

       동시 2명 · 15초 →  0.63MB/분
       동시 6명 · 15초 →  5.63MB/분      ← 아홉 배
       동시 6명 · 30초 →  2.81MB/분      ← 절반으로

     그래서 **셋까지는 예전 그대로 15초**, 넷부터 30초, 일곱부터 45초로
     저절로 늦춥니다. 사람이 줄면 다시 빨라져요.
     ★ 평소(한둘)에는 아무것도 안 바뀝니다 — 드문 날만 눌립니다.
     ★ 화질은 그대로예요. 뜸해질 뿐입니다. */
  const SHARE_CROWD_STEP   = 3;           // 세 명마다 한 칸씩
  const SHARE_INTERVAL_MAX = 45000;       // 아무리 많아도 45초까지만

  const SHARE_MAX_BYTES   = 40 * 1024;    // 한 장 상한 40KB
  const SHARE_QUALITIES   = [0.5, 0.4, 0.3, 0.22];  // 상한을 넘으면 품질을 낮춰 다시

  /* ★★ 아래 둘은 **간격을 기준으로** 잡습니다 — 간격만 바꾸고 이걸 두면
     멀쩡히 공유 중인 사람이 흐려지고 사라집니다.
     예전 5초 시절에 20초/30초였으니 각각 "네 장 · 여섯 장 놓침" 이
     기준이었어요. 그 뜻을 그대로 지킵니다.
     [고침 2026-08-17] 사라짐만 ×6 → ×5. 간격이 15초가 되면서 ×6이면
     끈 사람의 마지막 화면이 90초나 남습니다. ×5(75초)로 당겼어요 —
     "여섯 장 놓침" 에서 "다섯 장 놓침" 으로, 흐려짐(×4)보다는 뒤. */
  /* =====================================================================
     🔄 [뒤엎음 2026-08-22 — 콩] 나이로 판정하는 일을 그만둡니다
     ---------------------------------------------------------------------
     [예전 얼개] 45초 강제 전송 · 60초 흐려짐 · 75초 사라짐. 셋이 15초씩
     붙어 서로를 떠받치고 있었습니다. 그런데 —

     ① **같은 일을 두 번** 하고 있었어요. 공유를 켤 때 이미
        `screens/{닉}.onDisconnect().remove()` 를 걸어 둡니다. 연결이
        끊기면 **서버가 그 자리에서** 지워요. 나이는 그걸 **추측**으로
        흉내 내던 것뿐입니다. 사실이 있는데 추측을 겹쳐 둔 셈이에요.

     ② **간격이 위태로웠습니다.** 크롬은 가려진 탭의 타이머를 최소 60초로
        늦춥니다. 화면 공유 중에는 그 탭이 늘 뒤에 있어요(한글·워드에서
        쓰니까). 그러면 15초 타이머가 60초가 되고, 45초 강제 전송이 60초
        뒤에나 돌아 흐려짐 문턱(60초)을 넘습니다.
        → 콩이 본 "주기적으로 흐려졌다 돌아오는" 것이 이것이었어요.

     ③ **안 바뀌는 화면을 45초마다 보내고 있었습니다.** 글 쓰는 사람의
        화면은 멈춰 있는 시간이 깁니다. 3명이 70% 를 멈춰 있으면
        월 4.94GB → 2.78GB. 5명이면 13.7 → 7.7GB 를 그냥 버리고 있었어요.

     [지금] 변하면 보냅니다. 안 변하면 **마지막 그림을 그대로 둡니다** —
     흐려지지도, 사라지지도 않아요. 치우는 일은 onDisconnect 와
     "공유 끄기" 가 맡습니다. 추측이 아니라 사실로.

     ★ 아주 드문 경우(전원이 나가거나 아주 이상하게 끊길 때) onDisconnect
       가 못 돌 수 있습니다. 그때 껍데기가 영영 남지 않게 **느슨한 빗자루**
       하나만 남깁니다 — 30분. 이건 판정이 아니라 청소예요.
     ===================================================================== */
  /* ★★★ [고침 2026-08-22 · 2차 — 콩 신고] 여기 30분짜리 나이 청소를
     뒀다가 **멀쩡히 공유 중인 사람을 치웠습니다.** 폰을 만지느라 화면이
     30분 넘게 안 바뀌면 카드가 사라졌어요. "청소" 라고 이름 붙였지만
     하는 일은 결국 **판정**이었습니다 — 걷어내려던 바로 그것을.

     ★ 껍데기인지 아닌지는 **나이가 아니라 그 사람이 접속해 있는가**로
       가릅니다. 접속자 정보(status)에 각자 `shareOn` 을 적어 보내고
       있어서 새로 읽을 것도 없어요.
         · 명단에 있고 shareOn 이면 → 살아 있는 공유. 화면이 몇 시간
           멈춰 있어도 **그대로 둡니다.**
         · 명단에 없거나 shareOn 이 아니면 → 껍데기. 치웁니다.
     ★ 명단을 아직 못 받았으면(cache 가 null) 아무도 안 치웁니다 —
       모를 때는 지우지 않는 편이 늘 안전합니다. */
  function 껍데기인가(nick) {
    if (window.SOLO) return false;                  // 혼자 방 사진은 늙지 않습니다
    const cache = window._statusCache;
    if (!cache) return false;                       // 아직 모릅니다 — 두고 봅니다
    const row = cache[nick];
    if (!row || row.shareOn !== true) return true;  // 나갔거나 공유를 껐습니다
    if (typeof window.isOnline === "function" && !window.isOnline(row, Date.now())) return true;
    return false;
  }
  const SHARE_LEVEL_KEY   = "shareLevel";
  const SHARE_NOTICE_KEY  = "shareNoticeSeen";

  /* [고침 2026-08-06] 한 줄로 길게 잇지 않고 짧은 문장 넷으로 나눕니다.
     "알림도 함께 찍힌다"는 문장은 사실과 달라 고쳤습니다 — 크롬의 선택
     창에서 [창] 하나만 고르면 그 창만 잡히고, 위에 겹친 알림·다른 창은
     찍히지 않습니다(운영체제가 그 창만 따로 그려 주기 때문). */
  const SHARE_NOTICE_LINES = [
    "뭉갠 그림만 나가고 원본은 내 컴퓨터를 벗어나지 않아요",
    "5초마다 한 장씩 송출, 끊어져 보일 수 있어요",
    "크롬·엣지 브라우저 사용 시에만 돼요",
    "창 하나만 고르면 그 위에 뜨는 알림은 안 찍혀요"
  ];
  /* 툴팁·알림창처럼 한 줄이 필요한 자리에서 씁니다 */
  const SHARE_NOTICE = SHARE_NOTICE_LINES.join(" · ");
  const SHARE_UNSUPPORTED = "화면 공유는 크롬·엣지 PC에서만 쓸 수 있어요.";

  let _sharing    = false;   // 지금 내가 공유 중인가
  let _stream     = null;    // getDisplayMedia 가 준 영상 줄기
  let _video      = null;    // 숨긴 <video> — 화면에는 보이지 않습니다
  let _canvas     = null;    // 뭉개는 작은 캔버스 (한 장을 계속 재사용)
  let _timer      = null;    // 5초 타이머
  let _agoTimer   = null;    // 끊김 살피는 타이머 (1초)
  let _screensRef = null;    // screens 구독 — 공유 중일 때만 삽니다
  let _screensH = null;      // 그 구독의 손잡이 셋 (added·changed·removed)
  let _공유인원 = 1;         // 지금 같이 공유 중인 사람 수 (주기를 정하는 값)
  let _받기멈춤 = false;     // 🙈 딴 창을 보는 동안 받기를 멈췄는가
  let _screensCache = null;
  let _shareW     = SHARE_DEFAULT_W;      // 지금 뭉갬 정도 (가로 픽셀)
  let _lastShareHtml = null; // 만든 HTML 이 직전과 같으면 DOM 을 안 건드립니다

  function esc(s) {
    return window.escapeHtml ? window.escapeHtml(s) : String(s == null ? "" : s);
  }
  function now() {
    return (typeof window.serverNow === "function") ? window.serverNow() : Date.now();
  }
  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  }

  /* 서버에서 온 그림은 그대로 믿지 않습니다.
     우리가 만드는 것과 똑같은 모양(작은 JPEG dataURL)만 화면에 답니다. */
  function sanitizeShot(url) {
    if (typeof url !== "string") return "";
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url)) return "";
    if (url.length > 200000) return "";
    return url;
  }

  function dataUrlBytes(url) {
    const i = url.indexOf(",");
    return Math.round((url.length - i - 1) * 3 / 4);
  }

  /* ---------------------------------------------------------------
     모자이크 만들기 — 여기서 원본이 사라집니다

     작은 캔버스에 그리는 순간 픽셀이 뭉개지고, 그 캔버스에서 꺼낸
     그림만 밖으로 나갑니다. 크게 보이는 것은 받는 쪽에서 CSS
     image-rendering: pixelated 로 늘려 보여주기 때문입니다.
     --------------------------------------------------------------- */
  function grabMosaic() {
    if (!_video) return null;
    const vw = _video.videoWidth || 0, vh = _video.videoHeight || 0;
    if (!vw || !vh) return null;             // 아직 첫 프레임이 안 왔습니다

    /* =====================================================================
       ★ [고침 2026-08-11] 여기서 그림을 **눌러 납작하게** 만들고 있었습니다.

       예전 줄:
           const h = Math.min(round(w * vh/vw), round(w * 0.6));
           ctx.drawImage(_video, 0, 0, w, h);

       세로를 "가로의 0.6배" 로 못박아 두었어요. 뜻은 "세로로 긴 창이
       와도 용량이 커지지 않게" 였는데, drawImage 에 목적지 크기만 주면
       **원본을 그 상자에 밀어 넣습니다.** 잘라내는 게 아니라 눌러요.

       그래서 1216×1332 짜리 거의 정사각 창도 360×216 으로 찍눌려서,
       무슨 창을 띄우든 납작하게 나왔습니다. 카드에서 "위아래가 잘린다"
       고 보였던 것의 진짜 원인이 이거였어요.

       [이제는]
       비율을 **언제나** 지킵니다. 용량은 세로를 자르는 대신 **넓이(픽셀 수)**
       로 잡아요 — 지금까지의 가장 큰 그림(360×216)과 같은 양을 상한으로
       두고, 그보다 넓어지면 비율을 지킨 채 통째로 줄입니다.

       ※ 세로로 긴 창은 그만큼 가로가 줄어듭니다. 글자는 더 안 읽히게
         되니 사생활 쪽으로도 안전한 방향이에요.
       ===================================================================== */
    const PIX_BUDGET = SHARE_W_MAX * Math.round(SHARE_W_MAX * 0.6);   // 360×216

    let w = _shareW;
    let h = Math.max(1, Math.round(w * (vh / vw)));
    if (w * h > PIX_BUDGET) {
      const k = Math.sqrt(PIX_BUDGET / (w * h));
      w = Math.max(1, Math.round(w * k));
      h = Math.max(1, Math.round(h * k));
    }

    const cv = _canvas || (_canvas = document.createElement("canvas"));
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.drawImage(_video, 0, 0, w, h);

    /* 320px 폭 JPEG 0.5 품질이면 보통 12~30KB 입니다. 그림이 복잡해서
       40KB 를 넘으면 품질을 0.4 → 0.3 → 0.22 로 낮춰 다시 만들고,
       그래도 넘으면 이 프레임은 통째로 건너뜁니다. */
    for (const q of SHARE_QUALITIES) {
      const url = cv.toDataURL("image/jpeg", q);
      if (dataUrlBytes(url) <= SHARE_MAX_BYTES) return url;
    }
    return null;
  }

  /* =====================================================================
     ★ 안 바뀌었으면 안 보냅니다 (2026-08-21 — 콩)
     ---------------------------------------------------------------------
     글쓰기는 화면이 **멈춰 있는 시간이 깁니다.** 자료 찾고, 멍 때리고,
     자리 비우고. 그동안에도 15초마다 꼬박꼬박 올리던 것을 멈춥니다.
     status 다이어트에서 쓴 것과 같은 수법이에요.

     [왜 "똑같을 때" 가 아니라 "거의 안 바뀌었을 때" 인가]
     글을 치는 동안에는 커서가 깜빡이고 글자가 한 자씩 늘어서, 픽셀이
     **완전히 같은 순간은 거의 없습니다.** 똑같을 때만 건너뛰면 하나도
     못 건너뛰어요. 그래서 아주 작은 지문(64×40 회색)을 떠서 견주고,
     **눈에 띄게 달라진 점의 비율**로 판단합니다.

     [실제로 재 본 값 — 1280×800 원고 화면 기준]
         아무것도 안 함     0.00%   ⏭️ 건너뜀
         커서만 깜빡        0.04%   ⏭️ 건너뜀
         ────────────────── 문턱 1.2% ──────────────────
         한 줄 더 씀        1.41%   📤 보냄
         세 줄 더 씀        4.30%   📤 보냄
         조금 스크롤        7.77%   📤 보냄
         많이 스크롤       19.06%   📤 보냄
         창을 바꿈        100.00%   📤 보냄

     ★ 문턱을 1.2% 로 잡은 까닭: **한 줄만 더 써도 보내는** 자리가
       여기입니다. 더 올리면 글이 몇 줄 쌓일 때까지 화면이 멈춰 보여요.
       더 아끼고 싶으면 올리되, 1.4 를 넘기면 "한 줄" 이 안 나갑니다.

     ★★ [바뀜 2026-08-22] 예전에는 "아무리 안 바뀌어도 45초에 한 번은
        무조건 보낸다" 는 줄이 여기 있었습니다. 안 보내면 남들 화면에서
        흐려졌거든요. 그 흐려짐 자체를 걷어내면서 **억지 전송도 없앴습니다.**
        이제 안 바뀌면 정말로 아무것도 안 보냅니다 (위 상수 덩어리 참고).
     ===================================================================== */
  const 지문W = 64, 지문H = 40;
  const 지문점문턱 = 12;      // 이만큼 달라진 점만 "바뀐 점" 으로 셉니다
  const 보낼비율   = 0.012;   // 바뀐 점이 1.2% 이상이면 보냅니다 (중간에서 높은 쪽)
  /* [뺌 2026-08-22 — 콩] 강제MS(45초) — 안 바뀐 화면을 억지로 보내던 값.
     흐려짐 판정이 사라졌으니 억지로 보낼 이유도 사라졌습니다.
     ★ 되살리지 마세요. 되살리려면 흐려짐부터 되살려야 하고, 그러면
       가려진 탭의 타이머 늦춤에 다시 걸립니다(위 ② 참고). */
  let _지문 = null, _지문캔 = null, _마지막보냄 = 0, _건너뛴 = 0;
  let _내마지막 = null;          // 내가 보낸 마지막 그림 (안 보기 중에도 내 카드는 뜨게)

  function 지문뜨기() {
    if (!_video) return null;
    try {
      const cv = _지문캔 || (_지문캔 = document.createElement("canvas"));
      cv.width = 지문W; cv.height = 지문H;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(_video, 0, 0, 지문W, 지문H);
      const d = ctx.getImageData(0, 0, 지문W, 지문H).data;
      const out = new Uint8Array(지문W * 지문H);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        out[p] = (d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 8;   // 회색 한 칸
      }
      return out;
    } catch (e) { return null; }              // 못 뜨면 그냥 보냅니다
  }

  function 많이바뀌었나(전, 후) {
    if (!전 || !후 || 전.length !== 후.length) return true;
    let 바뀐 = 0;
    for (let i = 0; i < 전.length; i++) {
      if (Math.abs(전[i] - 후[i]) > 지문점문턱) 바뀐++;
    }
    return (바뀐 / 전.length) >= 보낼비율;
  }
  /* 방장이 콘솔에서 들여다볼 수 있게 — 문턱을 조일 때 씁니다 */
  window.shareSkipStat = () => ({ 건너뛴: _건너뛴, 문턱: 보낼비율 });

  /** 지금 보낼 주기 — 같이 공유하는 사람이 많을수록 길어집니다 */
  function 보낼주기() {
    const n = Math.max(1, _공유인원);
    return Math.min(SHARE_INTERVAL_MAX,
                    SHARE_INTERVAL_MS * Math.ceil(n / SHARE_CROWD_STEP));
  }
  window.shareIntervalNow = 보낼주기;   // 방장이 콘솔에서 들여다볼 수 있게

  async function pushFrame() {
    if (!_sharing || !myNick) return;

    /* 🚦 아직 주기가 안 됐으면 여기서 돌아갑니다 — 모자이크를 뜨기
       **전**이라 그림 만드는 품도 같이 아낍니다.
       ★ 타이머는 15초 그대로 둡니다. 사람이 줄어 주기가 짧아졌을 때
         바로 따라가려면 자주 물어봐야 해요. */
    if (_마지막보냄 && Date.now() - _마지막보냄 < 보낼주기() - 900) return;

    /* ★ 무거운 일(모자이크 만들기)보다 **먼저** 물어봅니다 */
    const 지문 = 지문뜨기();
    /* 안 바뀌었으면 **그냥 안 보냅니다.** 보는 쪽은 마지막 그림을
       그대로 띄워 두므로 아무 일도 일어나지 않아요. */
    if (지문 && !많이바뀌었나(_지문, 지문)) { _건너뛴++; return; }

    const img = grabMosaic();
    if (!img) return;
    try {
      await db.ref("screens/" + myNick).set({
        img,
        at: firebase.database.ServerValue.TIMESTAMP,
        level: _shareW,
        fit: _shareFit,         // 카드에 어떻게 맞출지 — 보는 쪽이 그대로 따릅니다
        /* 📝 화공 메모 (2026-11-21 콩) — set 이 노드를 통째로 덮어쓰므로 메모도 같이 싣습니다.
           없으면 null(안 적힘). 바꿀 때는 script_cheer.js 가 따로 update 합니다. */
        memo: (window.myShareMemo?.() || {}).t || null,
        memoStyle: (window.myShareMemo?.() || {}).s || null,
        memoStk: (window.myShareMemo?.() || {}).k || null
      });
      _지문 = 지문;                 // 보낸 것만 기준으로 삼습니다
      _마지막보냄 = Date.now();
      /* ★★ 내가 보낸 마지막 그림을 손안에도 남깁니다 (2026-08-21).
         "남의 화면 안 보기" 를 켜면 screens 구독을 끊는데, **내 그림도
         거기서 오고 있었습니다.** 그래서 내 카드까지 사라지고, 그 카드에
         달린 빨간 불이 되돌아가는 유일한 문이라 갇혔어요 (콩 신고). */
      _내마지막 = { nick: myNick, img, fit: _shareFit };
    } catch (e) {
      console.warn("[화면 공유 — 저장 실패]", e);
      _지문 = null;                   // 실패했으면 다음엔 무조건 보냅니다
    }
  }

  /* ---------------------------------------------------------------
     구독 — 공유 중인 동안에만 삽니다
     --------------------------------------------------------------- */
  /* =====================================================================
     ★★★ 바뀐 사람 것만 받습니다 (2026-09-14 — 콩 "다운로드가 또 솟았어")
     ---------------------------------------------------------------------
     [무엇이 문제였나]
     예전에는 screens 를 통째로 `.on("value")` 로 들었습니다. 그러면
     **누구 한 사람의 화면이 바뀔 때마다 공유 중인 전원의 그림이 다시**
     내려옵니다. 한 장이 최대 40KB 니까 —

       혼자 공유      : 15초마다 40KB      (그대로)
       넷이 공유      : 15초마다 160KB × 4번 = 받는 양이 **네 배**
                        (내 것 한 장 바뀔 때마다 넷 다 다시 오니까요)

     동시에 공유하는 사람이 늘수록 제곱으로 붑니다. 9월 13일에 솟은
     것도 여기였어요.

     [고친 것]
     child_added / child_changed / child_removed 로 바꿔서, **바뀐 그
     사람 한 칸만** 받습니다. 화면에 보이는 것은 완전히 똑같아요 —
     손에 든 목록(_screensCache)을 한 칸씩 고쳐 갈 뿐입니다.
     출석 도장이 쓰는 것과 같은 수법입니다(script_realtime.js 참고).

     ★ 처음 붙을 때는 있는 만큼 child_added 가 한 번씩 옵니다 — 첫 화면에
       받는 양은 예전과 같습니다. 줄어드는 것은 **그 뒤로 계속**이에요.
     ===================================================================== */
  function listenScreens() {
    /* ★ 안 보기로 해 둔 사람은 **아예 안 붙습니다** — 받는 양이 0 입니다 */
    if (!watchOn()) { detachScreens(); return; }
    if (_받기멈춤) return;                 // 🙈 딴 창 보는 중 — 아래 참고
    if (_screensRef) return;
    _screensRef = db.ref("screens");
    if (!_screensCache) _screensCache = {};

    const 인원세기 = () => {
      _공유인원 = Math.max(1, Object.keys(_screensCache || {}).length);
    };
    const 한칸바뀜 = (snap) => {
      if (!_screensCache) _screensCache = {};
      _screensCache[snap.key] = snap.val();
      인원세기();
      renderShareCards();
    };
    const 한칸빠짐 = (snap) => {
      if (_screensCache) delete _screensCache[snap.key];
      인원세기();
      renderShareCards();
    };
    /* ★ 손잡이를 들고 있어야 나중에 **이 구독만** 뗄 수 있습니다.
       off() 를 맨손으로 부르면 남이 같은 자리에 붙여 둔 것까지 떨어져요. */
    _screensH = {
      added:   _screensRef.on("child_added",   한칸바뀜),
      changed: _screensRef.on("child_changed", 한칸바뀜),
      removed: _screensRef.on("child_removed", 한칸빠짐)
    };
  }
  function detachScreens() {
    try {
      if (_screensRef && _screensH) {
        _screensRef.off("child_added",   _screensH.added);
        _screensRef.off("child_changed", _screensH.changed);
        _screensRef.off("child_removed", _screensH.removed);
      }
    } catch (e) {}
    _screensRef = null;
    _screensH = null;
  }

  /* =====================================================================
     🙈 딴 창을 보는 동안에는 남의 화면을 안 받습니다
        (2026-09-19 — 콩 "통신량을 더 줄일 방법이 있을까?")
     ---------------------------------------------------------------------
     화면 공유를 켜 놓고 한글·워드로 넘어가 작업하는 일이 아주 흔합니다.
     그 동안에는 **남의 화면을 볼 일이 없는데도 계속 받고** 있었어요.
     여섯이 공유 중이면 1분에 1MB 넘게 그냥 흘려보내는 셈입니다.

     그래서 탭이 가려진 채 1분이 지나면 받기를 멈추고, 돌아오면 다시
     받습니다.
     ★ **보내는 것은 안 멈춥니다** — 내 화면은 남들이 봐야 하니까요.
     ★ 1분을 기다리는 이유: 잠깐 딴 창 봤다 오는 것까지 끊으면, 돌아올
       때마다 모두의 그림을 다시 받아 오히려 손해예요 (여섯이면 240KB).
     ★ 멈춰 있는 동안에도 마지막 그림은 화면에 그대로 남아 있습니다
       (_screensCache 를 안 비웁니다) — 돌아왔을 때 허전하지 않게.
     ===================================================================== */
  const HIDE_PAUSE_MS = 60 * 1000;
  let _숨김타이머 = null;

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (_숨김타이머 || _받기멈춤 || !_screensRef) return;
      _숨김타이머 = setTimeout(() => {
        _숨김타이머 = null;
        if (!document.hidden || !_screensRef) return;
        _받기멈춤 = true;
        detachScreens();
      }, HIDE_PAUSE_MS);
      return;
    }
    /* 돌아왔습니다 */
    if (_숨김타이머) { clearTimeout(_숨김타이머); _숨김타이머 = null; }
    if (_받기멈춤) {
      _받기멈춤 = false;
      if (_sharing || window.SOLO) listenScreens();
      renderShareCards();
    }
  });

  /* =====================================================================
     🚦 사람이 많을 때는 화면 공유를 잠시 쉬어 둡니다 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     [왜]
     화면 공유의 통신량은 **올리는 쪽보다 내려받는 쪽**이 큽니다. 한 사람이
     올린 그림을 공유 중인 전원이 각자 받으니까요 — 그래서 사람이 늘면
     제곱으로 붑니다. 같은 통로로 채팅·글자수도 흐르니, 몰리는 때에는
     잠깐 쉬어 두는 편이 방 전체에 낫습니다.

     [문턱은 방장이 정합니다 — config/share]
         config/share = { on: true, max: 14, maxShare: 5 }
           on       : 이 장치를 쓸까 말까
           max      : 접속 인원이 이만큼 **이상**이면 새로 못 켭니다
           maxShare : 동시에 공유할 수 있는 사람 수 (이만큼까지만)

     ★ config 는 이미 **누구나 읽기 · 방장만 쓰기** 입니다. 그래서
       **보안규칙을 안 고쳐도 됩니다** (콘솔에 붙여넣을 것이 없어요).
     ★ 판단은 각자의 브라우저가 합니다. 서버가 막아 주는 것이 아니라,
       "지금 몇 명이지?" 를 각자 세어 보는 화면 차원의 약속이에요 —
       공유를 '공유 중인 사람끼리만' 보는 것과 같은 결입니다.

     [세는 값 — 서버에 한 번도 안 묻습니다]
       접속 인원 : window._statusCache + isOnline — 머리말의 "n명 집필 중"과
                   **똑같은 잣대**입니다. 두 숫자가 다르면 바로 의심받아요.
       공유 인원 : othersSharing() — status 의 shareOn 만 셉니다. screens 를
                   읽으면 **그림까지 통째로 내려받습니다**(한 장 12~40KB).
                   막으려고 통신량을 쓰는 건 앞뒤가 안 맞아요.

     [못 읽었으면 막지 않습니다]
     _제한읽음 이 서기 전에는 늘 허용입니다. 통신이 잠깐 흔들렸다고
     공유가 통째로 막히면 그게 더 곤란하니까요.

     [★★★ 공유 중이어도 접속 인원이 넘으면 꺼집니다 — 고침 2026-09-21 (콩)]
     처음에는 "이미 켠 사람은 그대로" 였습니다. 그런데 콩이 짚었어요 —
     **그러면 미리 켜 두는 것이 이득**이 됩니다. 한산할 때 얼른 켜 두고,
     사람이 몰려도 혼자 계속 틀어 두게 돼요. 막으려던 바로 그 시간대에
     제일 무거워지는 셈이라, 규칙이 거꾸로 일합니다.

     그래서 **접속 인원**이 문턱을 넘으면 공유 중이어도 스스로 꺼집니다.
       · 갑자기 끄지 않습니다 — 넘은 채로 GRACE_MS(1분) 이어질 때만.
         인원은 출렁여요. 14명↔13명을 오갈 때마다 껐다 켰다 하면 최악입니다.
       · 끄기 전에 **토스트로 먼저 알립니다.** 예고 없이 꺼지면 고장으로
         읽혀요 (그게 원래 '안 끊는다'를 고른 까닭이었으니, 예고가 그 값을
         대신합니다).
       · 1분 안에 인원이 내려가면 조용히 없던 일이 됩니다.

     ★ **동시 공유 수(maxShare)로는 끄지 않습니다** (콩이 콕 집음).
       다섯이 켜 둔 것은 그 자체로 정상이에요 — 여섯째를 막으면 충분합니다.
       끄는 방아쇠는 **접속 인원 하나뿐**입니다.
     ===================================================================== */
  const SHARE_LIMIT_BASE = { on: true, max: 14, maxShare: 5 };
  let _제한 = Object.assign({}, SHARE_LIMIT_BASE);
  let _제한읽음 = false;       // 한 번이라도 서버에서 읽었나 (읽기 전엔 허용)
  let _제한붙음 = false;

  function 제한적용(v) {
    v = v || {};
    _제한 = {
      on:       v.on !== false,
      max:      Number(v.max)      > 0 ? Number(v.max)      : SHARE_LIMIT_BASE.max,
      maxShare: Number(v.maxShare) > 0 ? Number(v.maxShare) : SHARE_LIMIT_BASE.maxShare
    };
    _제한읽음 = true;
  }

  function 제한듣기() {
    if (_제한붙음) return;
    const d = window.db;
    if (!d) return;            // 아직 준비 전 — 다음에 부를 때 다시
    _제한붙음 = true;
    try {
      d.ref("config/share").on("value", (snap) => {
        제한적용(snap.val());
        /* 방장이 값을 바꾸면 모두의 버튼 말풍선도 곧바로 따라갑니다 */
        try { renderShareButton(); } catch (e) {}
      }, () => { _제한붙음 = false; });   // 못 읽었으면 다음에 다시 시도
    } catch (e) { _제한붙음 = false; }
  }

  /* =====================================================================
     🐛 [고침 2026-09-21 — 콩이 잡음] **첫 번째 누름이 늘 통과하던 자리**
     ---------------------------------------------------------------------
     처음에는 켜도되나() 가 제한듣기() 를 부르고 곧바로 _제한읽음 을 봤습니다.
     그런데 `.on("value")` 의 답은 **한 박자 뒤에** 옵니다. 그 사이에
     _제한읽음 은 아직 false 라서 "못 읽었으니 막지 말자" 로 빠져나갔어요.

     판을 열 때 미리 붙여 두면 대개 늦지 않지만, 한 번이라도 어긋나면
     그대로 뚫립니다 — 실제로 뚫렸어요:
       · 입장 **전**에 붙었는데 그때 규칙이 막으면 → 영영 false
       · 붙기 전에 버튼을 누르면 → 그 누름은 통과

     그래서 켜기 직전에 **기다렸다가** 봅니다. 값이 이미 있으면 한 글자도
     더 안 읽고, 없을 때만 한 번(40바이트 남짓) 읽어요.
     ★ 그래도 못 읽으면 막지 않습니다 — 그 약속은 그대로입니다.
     ===================================================================== */
  async function 제한보장() {
    제한듣기();
    if (_제한읽음) return;
    try {
      const snap = await window.db.ref("config/share").once("value");
      제한적용(snap.val());
    } catch (e) { /* 못 읽었으면 막지 않습니다 */ }
  }

  /* 🔎 방장이 콘솔에서 들여다볼 수 있게 (shareIntervalNow 와 같은 결).
     "왜 안 막히지?" 를 눈으로 확인하는 자리입니다. */
  window.shareLimitNow = function () {
    const 접속 = 지금접속수(), 공유 = othersSharing();
    return {
      설정읽음: _제한읽음,
      설정: Object.assign({}, _제한),
      지금접속: 접속,
      지금공유중: 공유,
      나는방장: 방장인가(),
      막히나: !_제한읽음 ? "아니오 (설정을 아직 못 읽음)"
            : !_제한.on  ? "아니오 (제한이 꺼져 있음)"
            : 방장인가()  ? "아니오 (방장은 예외)"
            : (_제한.max > 0 && 접속 >= _제한.max) ? `예 — 접속 ${접속}명 ≥ ${_제한.max}명`
            : (_제한.maxShare > 0 && 공유 >= _제한.maxShare) ? `예 — 공유 ${공유}명 ≥ ${_제한.maxShare}명`
            : "아니오 (문턱 아래)"
    };
  };

  /* 🤫 방장만 조용히 지나갑니다 — 화면에 "예외" 라고 적지 않습니다.
     ★ 운영진은 포함하지 않습니다 (콩 2026-09-21). canAdmin() 을 쓰면
       운영진까지 딸려 들어와요. */
  const SHARE_ADMIN_UID = "ABM1ZJndrqaV3gpYUs03SV9qglr1";
  function 방장인가() {
    try { return firebase.auth().currentUser?.uid === SHARE_ADMIN_UID; }
    catch (e) { return false; }
  }

  /** 지금 접속 중인 사람 수 — 머리말 "n명 집필 중" 과 같은 잣대 */
  function 지금접속수() {
    const cache = window._statusCache;
    if (!cache) return 0;
    const t = (typeof window.serverNow === "function") ? window.serverNow() : Date.now();
    let n = 0;
    for (const nick in cache) {
      const row = cache[nick];
      if (!row) continue;
      if (typeof window.isOnline === "function" && !window.isOnline(row, t)) continue;
      n++;
    }
    return n;
  }

  /** 지금 켜도 되나 — 안 되면 팝업을 띄우고 false
      ★ **동기**입니다. 기다리는 일(제한보장)은 부르는 쪽에서 미리 끝내요 —
        아래 startScreenShare 의 🍎 사파리 주석을 보세요. */
  function 켜도되나() {
    제한듣기();
    if (!_제한읽음) return true;        // 그래도 못 읽었으면 막지 않습니다
    if (!_제한.on)  return true;
    if (방장인가()) return true;        // 🤫 조용히

    const 접속 = 지금접속수();
    if (_제한.max > 0 && 접속 >= _제한.max) {
      막힘팝업("접속", 접속, _제한.max);
      return false;
    }
    /* ★ 나는 아직 안 켰으니 othersSharing() 이 곧 '이미 켜진 사람 수' 입니다.
       다섯까지 허용이면, 이미 다섯이면 내가 여섯째라 막힙니다. */
    const 공유 = othersSharing();
    if (_제한.maxShare > 0 && 공유 >= _제한.maxShare) {
      막힘팝업("공유", 공유, _제한.maxShare);
      return false;
    }
    return true;
  }

  /* =====================================================================
     🔻 공유 중 자동 끄기 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     tickShare(1초)가 부릅니다. 세는 일은 순수 산수라(메모리의 _statusCache)
     서버에 한 번도 안 묻습니다.
     ===================================================================== */
  const SHARE_OVER_GRACE_MS = 60 * 1000;   // 이만큼 이어서 넘어 있을 때만 끕니다
  let _넘은때  = 0;      // 문턱을 넘기 시작한 시각 (0 이면 안 넘음)
  let _예고함  = false;  // 이번 넘김에 토스트를 띄웠나

  function 자동끄기살피기() {
    if (!_sharing) { _넘은때 = 0; _예고함 = false; return; }
    if (!_제한읽음 || !_제한.on || 방장인가()) { _넘은때 = 0; _예고함 = false; return; }

    const 접속 = 지금접속수();
    const 넘음 = _제한.max > 0 && 접속 >= _제한.max;

    if (!넘음) {
      /* 1분 안에 내려갔습니다 — 조용히 없던 일로. 다시 한산해졌다고
         또 토스트를 띄우면 그게 더 시끄러워요. */
      _넘은때 = 0; _예고함 = false;
      return;
    }

    const t = Date.now();
    if (!_넘은때) { _넘은때 = t; }

    if (!_예고함) {
      _예고함 = true;
      const 초 = Math.round(SHARE_OVER_GRACE_MS / 1000);
      try {
        window.showCommandToast?.(
          `🖥️ 지금 ${접속}명 접속 중이에요 — 안정적인 접속을 위해 ${초}초 뒤 화면 공유가 꺼져요 🙏`);
      } catch (e) {}
      return;
    }

    if (t - _넘은때 < SHARE_OVER_GRACE_MS) return;

    /* 시간이 다 됐고 여전히 넘어 있습니다 — 끕니다 */
    _넘은때 = 0; _예고함 = false;
    stopScreenShare();
    막힘팝업("자동", 접속, _제한.max);
  }

  /* 안내 팝업 — alert 이 아니라 방의 다른 팝업과 같은 모양입니다.
     ★ 나무라지 않습니다. "지금은 곤란해요, 조금 있다 다시" 까지가 전부예요. */
  function 막힘팝업(어느쪽, 값, 문턱) {
    const box  = document.getElementById("share-block-modal");
    const body = document.getElementById("share-block-body");
    const 글 = {
      접속: {
        html: `<p>지금 방에 <b>${값}명</b>이나 계셔요 🙂</p>
               <p>안정적인 접속을 위해 <b>${문턱}명</b> 이상 접속 중에는
                  화면 공유가 어려워요.</p>
               <p class="share-block-tail">조금 한산해지면 다시 켜 주세요!</p>`,
        plain: `지금 방에 ${값}명이나 계셔요 🙂\n안정적인 접속을 위해 ${문턱}명 이상 접속 중에는 화면 공유가 어려워요.\n조금 한산해지면 다시 켜 주세요!`
      },
      공유: {
        html: `<p>지금 <b>${값}명</b>이 화면을 나누고 있어요 🙂</p>
               <p>안정적인 접속을 위해 화면 공유는 <b>${문턱}명</b>까지만
                  함께 켤 수 있어요.</p>
               <p class="share-block-tail">한 자리 나면 다시 눌러 주세요!</p>`,
        plain: `지금 ${값}명이 화면을 나누고 있어요 🙂\n안정적인 접속을 위해 화면 공유는 ${문턱}명까지만 함께 켤 수 있어요.\n한 자리 나면 다시 눌러 주세요!`
      },
      /* 🔻 공유 중에 인원이 불어나 스스로 꺼진 경우 (2026-09-21).
         ★ "꺼졌다" 를 먼저 말합니다 — 무슨 일이 일어났는지가 먼저고,
           까닭은 그 다음이에요. 고장이 아니라는 것도 분명히. */
      자동: {
        html: `<p>방에 <b>${값}명</b>이 모여서<br>화면 공유를 <b>잠시 멈췄어요</b> 🙂</p>
               <p>안정적인 접속을 위해 <b>${문턱}명</b> 이상일 때는
                  공유를 쉬어 두고 있어요.</p>
               <p class="share-block-tail">한산해지면 다시 켜 주세요!</p>`,
        plain: `방에 ${값}명이 모여서 화면 공유를 잠시 멈췄어요 🙂\n안정적인 접속을 위해 ${문턱}명 이상일 때는 공유를 쉬어 둡니다.\n한산해지면 다시 켜 주세요!`
      }
    }[어느쪽];
    if (!box || !body) { alert("🖥️ 화면 공유\n\n" + 글.plain); return; }   // 껍데기가 없으면
    body.innerHTML = 글.html;
    box.style.display = "flex";
  }
  function closeShareBlock() {
    const box = document.getElementById("share-block-modal");
    if (box) box.style.display = "none";
  }
  window.closeShareBlock = closeShareBlock;

  /* ---------------------------------------------------------------
     켜기 · 끄기
     --------------------------------------------------------------- */
  /* 창 고르기 판을 띄웁니다. 취소하거나 막히면 null 을 돌려줍니다. */
  async function _pickWindow() {
    try {
      return await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 } });
    } catch (e) {
      return null;
    }
  }

  /* 고른 화면을 숨긴 <video> 에 물립니다.
     이미 물려 있던 것이 있으면 먼저 떼어 냅니다 — 창 바꾸기가 이 함수 하나로
     끝나게 하려고 시작과 바꾸기가 같은 길을 씁니다. */
  function _attachStream(stream) {
    /* 옛 것 정리 — 새 것을 받은 뒤에 하는 이유는, 고르기를 취소했을 때
       지금 나가던 화면이 끊기면 안 되기 때문입니다. */
    try {
      _stream && _stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
    } catch (e) {}
    try { _video && _video.remove(); } catch (e) {}

    _stream = stream;

    /* 숨긴 <video>. 화면 밖에 두되 문서에는 붙여 둡니다
       (문서 밖 video 는 브라우저에 따라 프레임이 멈추기도 합니다) */
    _video = document.createElement("video");
    _video.className = "share-video";
    _video.muted = true;
    _video.autoplay = true;
    _video.playsInline = true;
    _video.srcObject = stream;
    document.body.appendChild(_video);
    _video.play().catch(() => {});

    /* 브라우저가 띄우는 "공유 중지" 막대를 직접 누른 경우에도 정리.
       단, 창을 바꾸느라 방금 우리가 끈 것은 위에서 onended 를 떼어 뒀으므로
       여기 걸리지 않습니다. */
    const track = stream.getVideoTracks()[0];
    if (track) track.onended = () => { stopScreenShare(); };
  }

  /* [2026-08-07] 공유 중에 보여줄 창을 바꿉니다.
     카드 아래 "○○의 화면" 글씨를 누르면 여기로 옵니다.

     끄고 다시 켜도 되지만 그러면 남들 화면에서 내 카드가 잠깐 사라졌다
     다시 생기고, 서버에 지웠다 쓰는 일이 한 번씩 더 붙습니다.
     공유 상태는 그대로 두고 물려 있는 화면만 갈아 끼웁니다. */
  async function switchShareWindow() {
    if (!_sharing) return;
    const stream = await _pickWindow();
    if (!stream) return;      // 취소 — 보던 화면 그대로 계속 나갑니다
    _attachStream(stream);
    pushFrame();              // 바뀐 창을 기다리지 않고 바로 한 장
  }

  /* =====================================================================
     🔌 끊기면 서버가 지우게 — 예약과 **다시 예약** (2026-08-22)
     ---------------------------------------------------------------------
     onDisconnect 예약은 **그 연결 하나에만** 걸립니다. 인터넷이 한 번
     끊겼다 붙으면 새 연결이 되고, 예약은 **사라져 있어요.**
     예전에는 나이(75초)가 뒤를 받쳐 줘서 티가 안 났습니다. 그 나이를
     걷어냈으니, 이제 이 예약이 **유일한 안전망**입니다 — 다시 걸어야 해요.

     ★ script_core.js 가 접속 표시(status)에 쓰는 것과 같은 수법입니다.
       거기서 배운 것을 여기에도 옮깁니다.
     ===================================================================== */
  async function 끊길때지우기예약() {
    if (!myNick) return;
    try { await db.ref("screens/" + myNick).onDisconnect().remove(); } catch (e) {}
  }

  let _맥보는중 = false;
  function 맥살피기() {
    if (_맥보는중) return;
    _맥보는중 = true;
    db.ref(".info/connected").on("value", (snap) => {
      if (!snap.val()) return;        // 끊김 — 서버가 알아서 지웁니다
      if (!_sharing || !myNick) return;
      /* 다시 붙었습니다. 예약을 새로 걸고, 그림도 한 장 올려 둡니다 —
         끊긴 사이에 서버 쪽 내 그림이 지워졌을 테니까요. */
      끊길때지우기예약();
      _지문 = null;                    // 지문을 비워 다음 판에 무조건 한 장
      /* [2026-12-11 콩 신고] "카드가 1~2분 사라졌다 돌아와요" — 인터넷이 잠깐 끊기면 서버가 screens/{닉} 을 지웁니다.
         예전에는 다음 15초 시계가 돌 때까지 기다렸는데, 가려진 탭은 시계가 60초 넘게 늦어져 그만큼 카드가 비었어요.
         이제는 붙자마자 그림을 한 장 바로 올립니다 (주기 검사도 건너뜀). */
      _마지막보냄 = 0;
      setTimeout(() => { try { pushFrame(); } catch (e) {} }, 800);
    });
  }

  async function startScreenShare() {
    if (!supported()) { alert(SHARE_UNSUPPORTED); return; }
    if (!myNick) { alert("먼저 입장한 뒤에 쓸 수 있어요."); return; }
    if (_sharing) return;
    /* 🚦 사람이 많으면 여기서 멈춥니다 — **창 고르기 판이 뜨기 전**입니다.
       창을 다 고른 뒤에 "안 됩니다" 라고 하면 훨씬 허탈해요.

       🍎 [사파리 — 기다리는 자리를 여기 둔 까닭]
       getDisplayMedia(창 고르기)는 **누른 직후**에 불러야 합니다. 사이에
       기다리는 일이 끼면 브라우저가 "사람이 누른 것" 으로 안 쳐 주고,
       사파리가 특히 깐깐해요. 그래서:
         · 설정을 **이미 읽어 뒀으면 한 번도 안 기다립니다** (거의 늘 이 길)
         · 아직 못 읽었을 때만 딱 한 번 기다립니다 (40바이트, 눈 깜짝할 새)
       판단 자체(켜도되나)는 순수 산수라 기다림이 없습니다. */
    if (!_제한읽음) await 제한보장();
    if (!켜도되나()) return;

    const stream = await _pickWindow();
    if (!stream) return;      // 고르기를 취소했거나 권한이 막혔습니다

    _attachStream(stream);

    _sharing = true;
    /* 🖥 화공방(script_groom.js)에 알립니다 — 화공을 켜는 순간 자동 입장 */
    try { window.dispatchEvent(new CustomEvent("share-state", { detail: { on: true } })); } catch (e) {}
    try { window.Activity?.add("share", "화면 공유 시작"); } catch (e) {}
    _표시남기기(true);

    /* 창이 그냥 닫혀도 내 그림이 서버에 남지 않게 예약해 둡니다.

       ★★★ [고침 2026-09-29 — 콩 "크롬은 되는데 사파리만 안 돼"]
       ---------------------------------------------------------------------
       여기에 `await` 가 붙어 있었습니다. 그런데 이 부탁은 **서버가 받았다고
       답해 줘야** 끝나요. 답이 안 오면 오류도 안 나고 **그냥 영영 기다립니다.**
       그러면 아래 여섯 줄이 통째로 안 돌아갑니다 —
           listenScreens · 시계 둘 · renderShareButton · updateStatus · pushFrame
       화면 줄기는 이미 잡혀 있으니(_attachStream 이 위에서 끝났습니다)
       운영체제에는 "찍는 중" 표시가 뜨는데, 정작 더마감은 아무것도 모르는
       상태가 됩니다. 콩이 본 그대로예요 —
           사파리 공유 표시 ✅ / 단추 ❌ / 닉네임 옆 아이콘 ❌ / 공유 카드 ❌
       그리고 `_sharing` 만 참이라 다시 눌러도 맨 앞에서 막히고요.

       [왜 사파리만] 창 고르기 판이 떠 있는 동안 사파리가 이 페이지의 연결을
       끊는 일이 있습니다. 그러면 파이어베이스는 이 부탁을 **다시 붙을 때까지
       손에 들고만** 있어요 — 크롬은 연결이 안 끊겨서 바로 답이 오고요.
       같은 코드가 한쪽에서만 멎은 까닭입니다.

       [고침] **기다리지 않습니다.** 부탁은 그대로 나가고, 답은 오는 대로
       받습니다. 우리가 그 답을 기다려야 할 이유가 없어요 — 뒤따르는 일들은
       모두 이 기기 안에서 하는 일이니까요.
       ★ 여기에 await 를 다시 붙이지 마세요. 그 순간 사파리가 또 멎습니다.
       ★ 예약이 늦어져도 잃는 것은 거의 없습니다. 연결이 돌아올 때마다
         맥살피기() 가 다시 걸고, 정상으로 끌 때는 stopScreenShare 가 치웁니다. */
    끊길때지우기예약();
    맥살피기();

    listenScreens();
    _timer    = setInterval(pushFrame, SHARE_INTERVAL_MS);
    _agoTimer = setInterval(tickShare, 1000);
    renderShareButton();
    window.updateStatus?.();           // 남들 버튼에도 "공유 중"이 뜨게
    noticeOnce();
    pushFrame();                       // 첫 장은 기다리지 않고 바로
  }

  async function stopScreenShare() {
    const wasSharing = _sharing;
    _sharing = false;
    if (wasSharing) { try { window.dispatchEvent(new CustomEvent("share-state", { detail: { on: false } })); } catch (e) {} }
    if (wasSharing) { try { window.Activity?.add("share", "화면 공유 종료"); } catch (e) {} }
    _표시남기기(false);          // 내 손으로 껐으니 다음에 안 물어봅니다

    if (_timer)    { clearInterval(_timer);    _timer = null; }
    if (_agoTimer) { clearInterval(_agoTimer); _agoTimer = null; }
    /* 머리에 모아둔 초를 마저 적습니다 — 안 그러면 30초까지 날아갑니다 */
    try { window.achvShareFlush?.(); } catch (e) {}

    try {
      _stream && _stream.getTracks().forEach(t => { t.onended = null; t.stop(); });
    } catch (e) {}
    _stream = null;
    try { _video && _video.remove(); } catch (e) {}
    _video = null;

    /* ★★★ [고침 2026-08-22 · 2차 — 콩 신고] 지문을 **반드시** 비웁니다.
       지문은 "마지막으로 보낸 화면의 모양" 이라, 안 비우고 끄면 다시 켰을 때
       첫 판에서 "안 바뀌었네" 하고 건너뜁니다. 화면이 실제로 바뀔 때까지
       **영영 아무것도 안 보내요** — 서버에 그림이 없으니 카드도 안 뜹니다.
       콩이 겪은 그대로예요: "껐다 켜도 안 나오다가, 원고를 좀 쓰니 나오더라".
       ★ 다시 켤 때는 늘 한 장부터. 재연결 때도 같은 이유로 비웁니다. */
    _지문 = null;
    _마지막보냄 = 0;

    detachScreens();
    _screensCache = null;
    _lastShareHtml = null;

    renderShareCards();                // 공유를 끄면 남의 화면도 치웁니다
    renderShareButton();
    if (wasSharing) window.updateStatus?.();   // 남들 버튼에서도 표시를 뗍니다

    if (wasSharing && myNick) {
      try { await db.ref("screens/" + myNick).onDisconnect().cancel(); } catch (e) {}
      try { await db.ref("screens/" + myNick).remove(); } catch (e) {}
    }
  }

  /* =====================================================================
     🖥️ 돌아오면 다시 켤지 물어봅니다 (2026-08-15)
     ---------------------------------------------------------------------
     [먼저, 자동으로는 안 됩니다 — 브라우저가 막습니다]
     화면 공유는 "이 창을 보여줄게" 를 **그때그때 사람이 고르는** 방식이라,
     카메라·마이크처럼 한 번 허락해 두는 권한이 아예 없습니다. 크롬은
     사람이 누른 직후가 아니면 고르기 창을 띄우는 것 자체를 거부해요.
     새로고침하면 화면 줄기도 함께 끊깁니다. 그래서 "저절로 다시 켜기" 는
     지금의 웹에서는 만들 수 없어요 — 남의 화면이 몰래 다시 나가는 일을
     막으려는 규칙이라, 뚫을 방법을 찾는 것도 옳지 않습니다.

     [대신 할 수 있는 것]
     "아까 공유 중이었다" 는 것만 이 기기에 적어 두고, 돌아오면 머리말
     단추를 **깜빡여서** 알려 줍니다. 한 번 누르면 바로 고르기 창이
     떠요 — 메뉴를 찾아 들어갈 일이 없어집니다.

     ★ 내 손으로 끈 경우에는 표시를 지웁니다. 끝낸 사람에게 다시
       권하는 건 참견이니까요. 표시는 6시간만 삽니다 — 어제 켰던 것을
       오늘 아침에 묻는 건 눈치 없는 짓이에요.
     ===================================================================== */
  const RESUME_KEY = "shareWasOn";
  const RESUME_TTL = 6 * 60 * 60 * 1000;

  function _표시남기기(켬) {
    try {
      if (켬) window.AppStore?.setItem(RESUME_KEY, String(Date.now()));
      else    window.AppStore?.removeItem(RESUME_KEY);
    } catch (e) {}
  }
  function _표시있나() {
    try {
      const t = Number(window.AppStore?.getItem(RESUME_KEY) || 0);
      if (!t) return false;
      if (Date.now() - t > RESUME_TTL) { _표시남기기(false); return false; }
      return true;
    } catch (e) { return false; }
  }

  /** 입장한 뒤에 한 번 — 아까 공유 중이었으면 단추를 깜빡입니다
      ⚠️ [2026-09-21에 알게 됨] window.offerShareResume 을 **부르는 곳이
         없습니다.** 만들어만 두고 아직 안 이어 붙인 자리예요. 그래서 여기에
         무언가를 얹으면 헛돕니다 — 실제로 🚦 제한듣기() 를 여기 얹었다가
         안 도는 걸 보고 renderShareButton 으로 옮겼습니다. */
  function offerResume() {
    if (_sharing || !supported() || !myNick) return;
    if (!_표시있나()) return;
    const btn = document.getElementById("share-btn");
    if (!btn) return;
    btn.classList.add("share-resume");
    btn.title = "아까 화면을 공유하고 있었어요 — 눌러서 다시 켜기";
    /* 깜빡임은 눌렀을 때 · 30초 뒤에 스스로 멎습니다. 계속 깜빡이면
       "안 끄면 안 되나" 싶어져요 */
    const 그만 = () => btn.classList.remove("share-resume");
    btn.addEventListener("click", 그만, { once: true });
    setTimeout(그만, 30000);
  }
  window.offerShareResume = offerResume;

  async function toggleScreenShare() {
    if (!supported()) { alert(SHARE_UNSUPPORTED); return; }
    if (_sharing) { await stopScreenShare(); return; }
    await startScreenShare();
  }

  /* 공유를 처음 켜는 사람에게 한 번만 알려 줍니다.
     (그 뒤로는 내 공유 카드 안에 같은 문구가 늘 적혀 있습니다) */
  function noticeOnce() {
    try {
      if (window.AppStore && window.AppStore.getItem(SHARE_NOTICE_KEY)) return;
      window.AppStore && window.AppStore.setItem(SHARE_NOTICE_KEY, "1");
    } catch (e) {}
    alert("🖥️ 화면 공유\n\n" + SHARE_NOTICE);
  }

  /* ---------------------------------------------------------------
     강도 고르기 — 공유 중일 때 내 카드 안에만 나옵니다
     (공유를 안 하면 볼 일이 없는 버튼이라 머리말에 두지 않았습니다)
     --------------------------------------------------------------- */
  /** 가로 픽셀로 직접 정합니다 (80 ~ 360). 범위를 벗어나면 잘라 맞춥니다. */
  /* 맞추는 방식 바꾸기 — 이 기기에 적어 두고, 공유 중이면 곧바로 한 장 보냅니다 */
  function setShareFit(v, opts) {
    _shareFit = (v === "contain") ? "contain" : "cover";
    try { window.AppStore?.setItem(FIT_KEY, _shareFit); } catch (e) {}
    /* 내 카드는 서버를 기다리지 않고 바로 바뀌게 — 누른 느낌이 살아야 해요 */
    document.querySelectorAll('.share-card.is-me .share-img').forEach(im => {
      im.classList.toggle("is-contain", _shareFit === "contain");
      im.classList.toggle("is-cover", _shareFit !== "contain");
    });
    if (!opts || !opts.quiet) pushFrame();
  }

  function setShareWidth(w, opts) {
    const n = Math.round(Number(w) / SHARE_W_STEP) * SHARE_W_STEP;
    _shareW = Math.max(SHARE_W_MIN, Math.min(SHARE_W_MAX, n || SHARE_DEFAULT_W));
    try { window.AppStore && window.AppStore.setItem(SHARE_LEVEL_KEY, "w" + _shareW); } catch (e) {}
    /* 막대를 끄는 동안에는 매번 보내지 않습니다 — 손을 뗄 때 한 번만.
       5초에 한 장이라는 약속을 지키면서도 결과는 바로 보입니다. */
    if (!opts || !opts.quiet) pushFrame();
  }

  /* 예전 방식(0·1·2)으로 부르던 곳을 위해 남겨 둡니다 */
  function setShareLevel(i) {
    const w = SHARE_LEGACY_W[Number(i)];
    if (w) setShareWidth(w);
  }

  function loadShareLevel() {
    try {
      const raw = String(window.AppStore && window.AppStore.getItem(SHARE_LEVEL_KEY) || "");
      if (raw.startsWith("w")) {                    // 새 방식 — 가로 픽셀
        const w = Number(raw.slice(1));
        /* ★★ [고침 2026-08-21] 예전에는 상한을 넘는 값이면 **그냥 버리고**
           기본값을 썼습니다. 상한을 360 → 256 으로 내리면서 그 길로는
           320 으로 맞춰 둔 사람이 조용히 256 이 되는데, 그건 맞지만
           **본인이 고른 값에 가장 가까운 쪽**으로 데려다 놓는 게 낫습니다.
           (예: 200 으로 낮춰 둔 사람은 200 을 그대로 지켜야 해요.) */
        if (w >= SHARE_W_MIN) _shareW = Math.min(w, SHARE_W_MAX);
        return;
      }
      const v = Number(raw);                        // 옛 방식 — 0·1·2
      if (SHARE_LEGACY_W[v]) _shareW = Math.min(SHARE_LEGACY_W[v], SHARE_W_MAX);
    } catch (e) {}
  }

  /* [2026-11-04 콩] 기본이 '전체 보기'로 바뀌면서, 예전에 골라 둔 값도 **딱 한 번** 전체 보기로 되돌립니다.
     표식(FIT_RESET_KEY)이 없는 기기만 되돌리고 표식을 남겨서, 그 뒤에 직접 고른 '채우기'는 그대로 지켜집니다. */
  const FIT_RESET_KEY = "shareFitReset1104";
  function loadShareFit() {
    try {
      if (window.AppStore && window.AppStore.getItem(FIT_RESET_KEY) !== "1") {
        window.AppStore.setItem(FIT_KEY, "contain");
        window.AppStore.setItem(FIT_RESET_KEY, "1");
        _shareFit = "contain";
        return;
      }
      const raw = String(window.AppStore && window.AppStore.getItem(FIT_KEY) || "");
      _shareFit = (raw === "cover") ? "cover" : "contain";     // 골라 둔 적 없으면 전체 보기
    } catch (e) { _shareFit = "contain"; }
  }

  /* ---------------------------------------------------------------
     머리말 버튼
     --------------------------------------------------------------- */
  function renderShareButton() {
    const btn = document.getElementById("share-btn");
    if (!btn) return;
    const label = btn.querySelector(".icon-btn-label");
    if (!supported()) {
      /* 미지원 브라우저(휴대폰·사파리 등) — 흐리게.
         눌러도 안내만 나옵니다 */
      btn.classList.add("dim");
      btn.style.opacity = ".45";
      btn.title = "화면 공유 — 크롬·엣지 PC 전용";
      if (label) label.textContent = "화면 공유";
      return;
    }
    /* [2026-08-07] 세 가지 모습이 있습니다.
         내가 공유 중        → 꽉 찬 붉은색 (예전 그대로)
         남이 공유 중        → 옅은 붉은색  ← 새로 생긴 것
         아무도 공유 안 함   → 평소 회색
       "지금 볼 게 있다"는 신호가 없으면, 켜 놓고도 아무도 안 보는 일이
       생깁니다. 눌러야 비로소 보이는 기능이라 더 그래요. */
    const others = othersSharing();
    btn.classList.toggle("share-on", _sharing);
    btn.classList.toggle("share-others", !_sharing && others > 0);

    /* [2026-11-03 콩] 인원은 **공유를 안 켠 사람**에게만 보입니다 — [🖥️ 6/8 화면 공유]
       앞 숫자 = 지금 공유 중인 사람 수, 뒤 숫자 = 관리자 페이지에서 정한 동시
       공유 상한(maxShare). 켠 사람은 화면으로 알 수 있으니 [🖥️ 공유 중] 만 보입니다.
       상한 규칙을 꺼 두었으면 숫자는 빼고 예전 그대로 "화면 공유".
       ★ 글자가 길어진 만큼 머리말 양끝 여백을 줄인 값(한쪽 10px)이 styles.css 의
         .app-head 에 있습니다. 글자를 더 늘리면 그쪽도 같이 고치세요. */
    if (label) {
      label.textContent = _sharing
        ? "공유 중"
        : ((_제한.on && _제한.maxShare > 0) ? `${others}/${_제한.maxShare} 화면 공유` : "화면 공유");
    }
    /* 🚦 지금 못 켜는 상태면 말풍선으로 미리 알려 줍니다 — 누르기 전에
       알면 팝업까지 안 가도 되니까요 (버튼을 흐리게 하지는 않습니다:
       한산해지면 다시 켜지는 버튼이라 '고장' 으로 보이면 안 돼요). */
    /* 🚦 [고침 2026-09-21] 문턱 듣기를 **여기서** 붙입니다.
       판을 열 때(installShareHooks)는 아직 **로그인 전**이라 못 붙을 수 있어요.
       이 함수는 접속자 정보가 바뀔 때마다 도니 입장 직후에 반드시 한 번은
       돕니다. 이미 붙었으면 첫 줄에서 바로 돌아가므로 값이 싸요. */
    제한듣기();

    const 막힘 = !_sharing && 지금막혔나();
    btn.title = _sharing
      ? "화면 공유 끄기"
      : (막힘
          ? 막힘
          : others > 0
            ? `${others}명이 화면을 공유하고 있어요 — 나도 켜면 볼 수 있어요`
            : "내 창 하나를 뭉갠 그림으로 공유합니다 (원본은 나가지 않아요)");
  }

  /* 나 말고 몇 명이 공유 중인가.

     접속자 정보(status)에 각자 적어 보내는 shareOn 만 셉니다 — 그림은
     보지 않아요. 끊긴 사람의 낡은 기록까지 세면 아무도 없는데 버튼이
     붉어지므로, 접속 중인 사람만 셉니다. */
  function othersSharing() {
    const cache = window._statusCache;
    if (!cache) return 0;
    const t = Date.now();
    let n = 0;
    for (const nick in cache) {
      if (nick === myNick) continue;
      const row = cache[nick];
      if (!row || row.shareOn !== true) continue;
      if (typeof window.isOnline === "function" && !window.isOnline(row, t)) continue;
      n++;
    }
    return n;
  }

  /* 지금 켜면 막히는가 — 막히면 말풍선에 쓸 한 줄, 아니면 "" (2026-09-21).
     ★ 팝업과 **같은 판단**을 씁니다. 여기만 따로 세면 말풍선과 팝업이
       다른 말을 하게 돼요. */
  function 지금막혔나() {
    if (!_제한읽음 || !_제한.on || 방장인가()) return "";
    const 접속 = 지금접속수();
    if (_제한.max > 0 && 접속 >= _제한.max) {
      return `지금 ${접속}명 접속 중 — 안정적인 접속을 위해 ${_제한.max}명 이상일 때는 잠시 쉬어 둬요`;
    }
    const 공유 = othersSharing();
    if (_제한.maxShare > 0 && 공유 >= _제한.maxShare) {
      return `화면 공유는 ${_제한.maxShare}명까지 — 한 자리 나면 켤 수 있어요`;
    }
    return "";
  }

  /* ---------------------------------------------------------------
     카드 그리기 — 접속자 카드 목록 뒤에 나란히 덧붙입니다

     접속자 카드를 그리는 renderUserCards 는 결과 HTML 이 직전과 같으면
     DOM 을 건드리지 않습니다. 그래서 공유 카드는 그 목록의 자식으로
     "덧붙이고", 카드가 통째로 새로 그려져 사라지면 다시 붙입니다.
     --------------------------------------------------------------- */
  function shareRows() {
    const t = now();
    const rows = [];
    for (const nick in (_screensCache || {})) {
      const r = _screensCache[nick] || {};
      const img = sanitizeShot(r.img);
      if (!img) continue;
      const at = Number(r.at || 0);
      const age = t - at;
      /* [고침 2026-08-22 · 2차] 나이가 아니라 **아직 공유 중인가**로 가릅니다.
         화면이 몇 시간 멈춰 있어도 접속해 있으면 그대로 둡니다. */
      if (껍데기인가(nick)) continue;
      /* 모르는 값이 오면 예전처럼 "채우기" — 옛 기록과 섞여도 안 깨집니다 */
      const fit = (r.fit === "contain") ? "contain" : "cover";
      rows.push({ nick, img, at, age, fit, memo: r.memo, memoStyle: r.memoStyle, memoStk: r.memoStk });
    }
    /* [2026-12-11 콩 신고] 내가 공유 중인데 내 카드만 없을 때(끊김으로 서버 쪽이 비었을 때) — 손안의 마지막 그림으로 채웁니다 */
    if (_sharing && _내마지막 && !rows.some(r => r.nick === myNick)) {
      rows.push({ ..._내마지막, at: t, age: 0 });
    }
    // 내 카드가 맨 앞 (자기 것 확인용)
    rows.sort((a, b) => (a.nick === myNick ? -1 : 0) - (b.nick === myNick ? -1 : 0));
    return rows;
  }

  /* [2026-08-06] 강도 고르기 버튼은 화면에서 뺐습니다.
     [2026-08-10] 이제 카드의 빨간 불을 누르면 조절 막대가 열립니다.
     setShareLevel(0|1|2) 도 남겨 뒀어요 — 옛 저장값과 콘솔용입니다. */

  /* 카드 HTML 에는 "끊김" 표시를 넣지 않습니다. 시계만 흘러도 달라지므로
     만든 HTML 이 매번 달라져 그림이 새로 붙고(=깜빡이고) 맙니다.
     끊김은 tickShare 가 1초마다 클래스만 고쳐 씁니다. */
  /* [고침 2026-08-06] 카드를 프로필 카드와 같은 크기로 고정합니다.

     화면이 주인공이라, 그림이 카드를 꽉 채우고 아래 한 줄만 남깁니다.
       · 강도 고르기 버튼과 안내 문구는 뺐습니다 (기본 "약함" 고정)
       · 아래 한 줄 = "닉네임의 화면" + [off] 나란히
     그림은 카드 비율에 맞춰 잘라 넣습니다(양옆이 잘려도 괜찮습니다). */
  /* 📝 화공 메모 (2026-11-21 콩) — 화공 카드 위에 카드 메모와 같은 모양(.card-memo)으로 얹습니다.
     ★ 내 것은 손안의 값(window.myShareMemo)을 바로 씁니다 — 서버를 돌아오길 기다리지 않아요.
     ★ 남의 값은 글자만 믿습니다: 30자 · 두 줄 · 모양은 A/B/C 만 (그 밖엔 A). 그릴 때는 textContent/esc. */
  function 메모조각(row) {
    let t, st, k;
    if (row.nick === myNick) { const m = window.myShareMemo?.(); t = m && m.t; st = m && m.s; k = m && m.k; }
    else { t = row.memo; st = row.memoStyle; k = row.memoStk; }
    /* 🖍 스티커 — id 모양·실제 있는 스티커만 그립니다 (2026-11-25 콩) */
    k = (/^[a-z]{1,20}$/.test(String(k || "")) && (window.stickerImgHtml?.(String(k)) || "")) ? String(k) : "";
    t = String(t == null ? "" : t).replace(/\r/g, "").split("\n").slice(0, 2).join("\n").trim().slice(0, 30);
    return { t, s: (st === "B" || st === "C") ? st : "A", k };
  }
  /** 메모 안쪽 — 스티커(그림만)가 있으면 위에, 글은 아래 */
  function 메모속(m) {
    return m.k ? `<span class="cm-stk">${window.stickerImgHtml(m.k)}</span>${m.t ? `<span class="cm-t">${esc(m.t)}</span>` : ""}` : esc(m.t);
  }
  function shareCardHtml(row) {
    /* =====================================================================
       손잡이 둘을 **따로** 답니다 (2026-08-21 고침 — 콩 신고)
       ---------------------------------------------------------------------
       예전에는 하나(mine)로 묶어서, 혼자 방이면 [off] 도 빨간 불도
       통째로 사라졌습니다. 그런데 둘은 뜻이 달라요 —

         내것끄기 : [off] 공유 끄기. **진짜 공유에만** 뜻이 있습니다.
         내것뭉갬 : 빨간 불 → 뭉갬 슬라이더. 혼자 방에도 **있어야** 합니다.
                    거기가 시험장인데 정작 뭉갬을 못 시험했어요.
       ===================================================================== */
    const 내것 = (row.nick === myNick);
    const mine = 내것 && !window.SOLO;          // [off] · 카드 강조용
    const 뭉갬조절 = 내것 || window.SOLO;        // 🧘 혼자 방은 모든 카드가 내 것
    const off = mine
      ? `<button type="button" class="share-off" data-share-stop="1"
                 title="화면 공유 끄기" aria-label="화면 공유 끄기">off</button>`
      : "";
    return `
      <div class="user-card share-card${mine ? " is-me" : ""}"
           data-share-nick="${esc(row.nick)}" data-share-at="${row.at}"
           title="${esc(SHARE_NOTICE)}">
        <div class="share-shot">
          <img class="share-img is-${row.fit === "contain" ? "contain" : "cover"}"
               src="${row.img}" alt="${esc(row.nick)} 님이 공유 중인 화면 (모자이크)">
          <!-- [2026-08-10] 글자를 빼고 **빨간 불 하나**로. 녹음실 ON 램프처럼.
               글자가 사라져도 뜻이 남도록 title 과 aria-label 을 답니다 —
               마우스를 올리면 "공유 중" 이 뜨고, 화면 낭독기도 그렇게 읽어요. -->
          ${뭉갬조절
            ? `<button type="button" class="share-live is-mine" data-blur-open="1"
                       aria-label="공유 중 — 눌러서 뭉갬 정도 조절"
                       title="공유 중 · 눌러서 뭉갬 정도 조절"><i></i></button>`
            : `<span class="share-live" role="img" aria-label="공유 중" title="공유 중"><i></i></span>`}
          <!-- [2026-08-09] 이름 줄을 그림 아래가 아니라 **그림 위**에 얹습니다.
               아래에 두면 그만큼 그림이 짧아지는데, 이 카드의 주인공은
               화면이니까요. 반투명이라 뒤가 비쳐 보입니다. -->
          <div class="share-foot">
            ${mine
              ? `<button type="button" class="share-who is-mine" data-share-switch="1"
                         title="누르면 보여줄 창을 바꿀 수 있어요">${esc(row.nick)}의 화면</button>`
              : `<span class="share-who">${esc(row.nick)}의 화면</span>`}
            ${off}
          </div>
        </div>
        ${(() => { const m = 메모조각(row); return (m.t || m.k) ? `<div class="card-memo${m.k ? " has-stk" : ""} s${m.s}" data-sig="${esc(m.t + "\u0001" + m.k)}" aria-label="메모: ${esc(m.t)}">${메모속(m)}</div>` : ""; })()}
      </div>`;
  }

  function renderShareCards() {
    const list = document.getElementById("user-cards");
    if (!list) return;

    /* 🧘 혼자 방은 내가 공유 중이 아니어도 그립니다 (전부 내가 놓아둔 사진) */
    let rows = (_sharing || window.SOLO) ? shareRows() : [];
    /* =====================================================================
       👀 안 보기 — 남의 것만 안 받습니다
       ---------------------------------------------------------------------
       ★ 🧘 혼자 방에서는 **아무 일도 하지 않습니다.** 거기 뜨는 화면은
         전부 내가 놓아둔 사진이라 "남의 것" 이 없고, 서버로 오가는 것도
         없어서 아낄 것도 없어요. 예전에는 여기서 걸러 버리는 바람에
         **모든 카드가 사라졌습니다** (콩 신고 2026-08-21).

       ★★ 진짜 방에서도 **내 카드는 반드시 남깁니다.** 구독을 끊으면 내
         그림도 안 오는데, 그 카드의 빨간 불이 다시 켜러 가는 문이거든요.
         손안에 남겨 둔 마지막 그림(_내마지막)으로 그립니다.
       ===================================================================== */
    if (!watchOn() && !window.SOLO) {
      rows = rows.filter(r => r && r.nick === myNick);
      if (!rows.length && _sharing && _내마지막) {
        rows = [{ ..._내마지막, at: now(), age: 0 }];
      }
    }
    const html = rows.map(shareCardHtml).join("");
    const present = !!list.querySelector(".share-card");

    /* 만든 HTML 이 직전과 같고 카드도 그대로 붙어 있으면 손대지 않습니다.
       (다시 그리면 <img> 가 새 요소가 되어 그림이 깜빡입니다) */
    if (html === _lastShareHtml && present === !!html) { tickShare(); return; }

    /* ★★ [2026-09-30 콩 제보 "화공 카드가 간헐적으로 깜빡인다"] ──────────────
       예전엔 여기서 공유 카드를 **전부 떼고 새로** 붙였습니다. 새 사진이
       올 때마다(사람마다 5초에 한 장) 그랬으니, <img> 가 매번 새 요소가
       되어 그림이 잠깐 비었다 차고, 위에 붙은 응원 스티커도 같이 떨어졌다
       도로 붙었어요 — 그게 깜빡임입니다. 프로필 카드가 2026-08-13 에 겪은
       것과 같은 병(사파리 전원 점멸)이에요.
       이제 **같은 사람 카드가 이미 있으면 그 자리에서 사진만 바꿉니다.**
       카드가 새로 태어나는 건 사람이 늘거나 줄 때뿐. 스티커는 카드에
       매달려 있으니 건드릴 일이 없고, 그림은 src 만 바뀌어 부드럽게 넘어가요.
       ★ 사진이 같으면 src 도 안 건드립니다 — 같은 값을 다시 넣어도 브라우저는
         다시 디코딩하거든요. */
    const 남길닉 = new Set(rows.map(r => r.nick));
    list.querySelectorAll(".share-card[data-share-nick]").forEach(el => {
      if (!남길닉.has(el.getAttribute("data-share-nick"))) el.remove();
    });

    /* [고침 2026-08-06] 공유 카드를 그 사람의 프로필 카드 바로 뒤에 끼웁니다.
       예전에는 목록 맨 끝에 몰아 붙여서, 누구 화면인지 눈으로 잇기 어려웠어요.
       접속자 목록에 그 사람이 없으면(방금 나갔다든지) 맨 뒤에 붙입니다. */
    rows.forEach(row => {
      const own = Array.from(list.querySelectorAll(".user-card:not(.share-card)"))
        .find(el => el.getAttribute("data-card-nick") === row.nick);
      /* [고침 2026-08-14] 주인 카드가 없으면 **그리지 않습니다.**
         예전에는 맨 뒤에 붙였는데, 그 사람 접속이 잠깐 끊겨 카드가 사라진
         순간에 공유 그림만 덩그러니 남아 "프로필 카드가 남의 그림으로
         바뀐 것처럼" 보였습니다 (실제 제보 — 놀라게 해서 미안합니다).
         주인이 돌아오면 다음 그림에 다시 붙으니 잃는 것도 없어요. */
      if (!own) return;
      const had = list.querySelector(`.share-card[data-share-nick="${CSS.escape(row.nick)}"]`);
      if (had) {
        /* 제자리 갱신 — 사진·맞춤·시각만 */
        const im = had.querySelector(".share-img");
        if (im) {
          if (im.getAttribute("src") !== row.img) im.setAttribute("src", row.img);
          const fitCls = row.fit === "contain" ? "is-contain" : "is-cover";
          if (!im.classList.contains(fitCls)) { im.classList.remove("is-cover", "is-contain"); im.classList.add(fitCls); }
        }
        had.setAttribute("data-share-at", String(row.at));
        /* 📝 메모도 제자리에서 — 카드를 새로 만들지 않습니다 (그림이 깜빡이지 않게) */
        const m = 메모조각(row);
        let mm = had.querySelector(":scope > .card-memo");
        if (!m.t && !m.k) { if (mm) mm.remove(); }
        else {
          if (!mm) { mm = document.createElement("div"); had.appendChild(mm); }
          const cls = "card-memo" + (m.k ? " has-stk" : "") + " s" + m.s;
          if (mm.className !== cls) mm.className = cls;
          const sig = m.t + "\u0001" + m.k;
          if (mm.dataset.sig !== sig) { mm.innerHTML = 메모속(m); mm.dataset.sig = sig; }
          mm.setAttribute("aria-label", "메모: " + m.t);
        }
        return;
      }
      own.insertAdjacentHTML("afterend", shareCardHtml(row));
    });
    _lastShareHtml = html;

    tickShare();
    syncShareHeights();
    /* 공유 카드도 줄에 서므로 "혼자 내려간 카드" 규칙을 다시 잽니다 */
    window.fixLonelyCard?.();
  }

  /* =====================================================================
     공유 카드 높이 맞추기 (2026-08-10)
     ---------------------------------------------------------------------
     [무엇이 문제였나]
     카드 목록은 그리드인데 `align-items: start` 라, 카드가 줄 높이에
     끌려가지 않고 각자 내용만큼만 차지합니다(프로필 카드끼리 높이가
     들쭉날쭉하지 않게 하려고 일부러 그렇게 뒀어요).

     공유 카드는 `height: 100%` 로 "옆 프로필 카드와 같은 높이"를
     노렸는데, 100% 의 기준은 **그 줄의 높이**입니다. 그래서 같은 줄에
     프로필 카드가 있을 때만 맞고, 줄 끝에서 밀려 **혼자 다음 줄로
     내려가면 그 줄에는 자기밖에 없어서** 제 내용만큼으로 쪼그라들었죠.

     [왜 CSS 로 안 되나]
     grid-auto-rows: 1fr 로 모든 줄 높이를 같게 만들 수는 있지만,
     그러면 align-items: start 인 프로필 카드 아래로 빈 자리가 크게
     남습니다. 지금 배치를 해치지 않으면서 공유 카드만 맞추려면
     프로필 카드의 실제 높이를 재는 수밖에 없습니다.

     [어떻게]
     프로필 카드 중 가장 큰 높이를 재서 공유 카드에 그대로 입힙니다.
     창 크기가 바뀌면 다시 잽니다.
     ===================================================================== */
  let _syncTimer = 0;

  function syncShareHeights() {
    const list = document.getElementById("user-cards");
    if (!list) return;

    /* [되돌림 2026-08-15] 한때 혼자 방만 액자를 사진 비율대로 자라게
       두었습니다. 회색 띠는 없어졌지만 카드 키가 제각각이 되어 줄이
       들쭉날쭉했어요. 액자는 진짜 방과 똑같이 카드 키에 맞추고, 대신
       **잘라 보기 / 전체 보기를 카드마다 고르게** 했습니다
       (진짜 방이 이미 가진 기능인데 혼자 방에서만 안 쓰고 있었어요). */
    const shares = list.querySelectorAll(".share-card");
    if (!shares.length) return;

    /* 먼저 지난번에 입힌 높이를 걷어내고 잽니다 —
       안 그러면 한 번 커진 값이 계속 눌러앉습니다. */
    shares.forEach(el => { el.style.height = ""; });

    /* ★★ [고침 2026-08-15] 재는 자를 맞춥니다.
       getBoundingClientRect 는 **확대된 뒤**의 화면 값이고, style.height 는
       **확대 전**의 요소 값입니다. 95% 로 줄여 놓으면 잰 값이 이미 0.95배라,
       그걸 그대로 입히면 공유 카드만 5% 짧아졌어요 (실제 제보).
       100% 로 돌리면 멀쩡해 보이니 더 찾기 어려운 종류의 어긋남입니다.

       ★★★ [2026-08-22] 여기는 **카드 자(cardZoom)** 입니다. 뿌리 자
         (uiZoom)가 아니에요 — 재는 것도 카드고 입히는 것도 카드거든요.
         배율 방식을 뒤집으면서(카드 마당만 줄임) 둘이 갈라졌습니다.
         옛 방식에서는 둘이 늘 같아서 uiZoom 으로도 맞았습니다.
         여기만 못 갈면 70% 에서 공유 카드가 **1.4배 길어집니다.** */
    const z = (window.cardZoom?.() || window.uiZoom?.() || 1);
    let h = 0;
    /* ★★ [고침 2026-10-07 — 콩 "새 카드 메모를 붙이니 화공 카드가 난리"]
       🆕 메모 카드(.memo-card)는 **재지 않습니다.** 메모 카드는 옆 카드 키만큼
       늘어나는 카드라, 그걸 자로 쓰면 "공유 카드가 큼 → 메모 카드가 따라 큼 →
       그 키를 재서 공유 카드에 입힘" 으로 서로를 키웁니다. 사람 카드만 잽니다. */
    /* ★★ [고침 2026-12-12 — 콩 "화공 카드랑 히어로 카드가 길어졌어, 화공을 끄면 히어로는 돌아와"]
       🎮 my hero 카드(.pet-card)도 .user-card 라서 자에 끼어 있었습니다. 히어로 카드는 같은 줄 옆 카드 키만큼 **늘어나는** 카드(메모 카드와 같은 종류)라
       화면이 세로로 긴 사람의 화공 카드가 제 내용만큼 커지면 → 히어로가 따라 늘어나고 → 그 키를 재서 화공 카드에 입혀 → **서로를 키웠습니다.**
       메모 카드와 똑같이 재지 않습니다. 사람(프로필) 카드만 잽니다. */
    list.querySelectorAll(".user-card:not(.share-card):not(.memo-card):not(.pet-card)").forEach(el => {
      /* ★★★ [고침 2026-09-07 — 콩 "화면공유 카드만 높이가 달라"]
         가로형(정사각) 카드부터는 **카드 한 장 한 장에 zoom(90.25%)** 이
         걸립니다(styles.css 의 카드 칸 규칙). 화면 값(rect)에는 그 축소가
         이미 들어 있는데, 입히는 style.height 는 축소 전 값이라 그대로
         쓰면 공유 카드만 그만큼 어긋나요. 그 카드의 zoom 으로도 나눠
         **요소 자**로 되돌린 뒤 입힙니다 (공유 카드에도 같은 zoom 이
         걸려 있어 화면에서는 다시 같은 크기가 됩니다).
         ※ cardZoom 은 카드 마당 전체 배율, 이건 카드 한 장의 배율 — 둘이
           따로 곱해집니다. */
      const 제배 = parseFloat(getComputedStyle(el).zoom) || 1;
      h = Math.max(h, el.getBoundingClientRect().height / z / 제배);
    });
    if (!h) return;                       // 프로필 카드가 아직 없으면 그대로 둡니다
    shares.forEach(el => { el.style.height = Math.round(h) + "px"; });
  }
  window.syncShareCardHeights = syncShareHeights;

  /* 창 크기가 바뀌면 카드 폭이 달라져 높이도 달라집니다.
     연달아 들어오는 resize 는 한 번으로 묶습니다. */
  window.addEventListener("resize", () => {
    clearTimeout(_syncTimer);
    _syncTimer = setTimeout(syncShareHeights, 120);
  });

  /* 1초마다 끊김만 살핍니다 — 카드를 다시 만들지 않으므로 깜빡이지 않아요.
     20초가 넘으면 흐리게, 30초가 넘으면 카드를 뺍니다.
     ("n초 전" 글자는 뺐습니다 — 화면이 흐려지는 것만으로 충분해서요) */
  /* =====================================================================
     💤 자리비움이 길어지면 공유를 스스로 끕니다 (2026-08-15)
     ---------------------------------------------------------------------
     [왜] 켜 둔 채 자리를 뜨는 일이 잦습니다. 두어 시간씩 이어지기도 해요.
     그동안 내 화면은 계속 나가고, 통신량도 계속 씁니다. 무엇보다
     **자리에 없는 사람의 화면이 계속 보이는 건 본인이 원한 게 아닙니다.**

     [언제] 자리비움(away) 으로 넘어간 뒤 5분. 자동감지가 바꿔 준 것이든
     손으로 고른 것이든 똑같이 셉니다.

     [왜 곧바로가 아니라 5분인가] 상태를 잘못 눌렀다가 되돌리는 일이
     있고, 자동감지도 20분 무입력이라 이미 한참 기다린 뒤예요. 5분이면
     "잘못 눌렀네" 하고 돌아올 틈은 되면서, 두 시간을 흘려보내지도
     않습니다. 자리로 돌아오면 세던 것은 없던 일이 됩니다.

     [끄고 나서] 조용히 끄지 않고 알려 줍니다 — 껐는지 몰라서 "왜
     아무도 내 화면을 안 보지" 하는 일이 없게요.
     ===================================================================== */
  const AWAY_STOP_MS = 5 * 60 * 1000;
  let _awaySince = 0;
  let _stoppedByAway = false;      // 자리비움 때문에 껐다 — 돌아오면 알려주려고
  let _awayWatchTimer = null;

  function _myStatusNow() {
    return document.getElementById("db-status")?.value || "";
  }

  function _watchAway() {
    const away = (_myStatusNow() === "away");

    /* 자리로 돌아왔습니다 — 껐다고 알려주고, 다시 켜기 쉽게 단추를 깜빡입니다.
       ★ 알림을 끌 때가 아니라 **돌아왔을 때** 띄우는 이유: 자리비움 중에
         띄워 봐야 못 봅니다. 토스트는 몇 초 뒤 사라지니까요. */
    if (!away && _stoppedByAway) {
      _stoppedByAway = false;
      try {
        window.showCommandToast?.("💤 자리비움이 길어져 화면 공유를 꺼 두었어요. 🖥️ 를 누르면 다시 켤 수 있어요.");
      } catch (e) {}
      try { offerResume(); } catch (e) {}
    }

    if (!_sharing) { _awaySince = 0; return; }
    if (!away)     { _awaySince = 0; return; }        // 자리에 있어요

    const t = Date.now();
    if (!_awaySince) { _awaySince = t; return; }
    if (t - _awaySince < AWAY_STOP_MS) return;

    _awaySince = 0;
    _stoppedByAway = true;
    stopScreenShare();
    /* ★ 내 손으로 끈 게 아니니 "아까 공유 중이었다" 표시는 남겨 둡니다.
       (stopScreenShare 가 지우므로 여기서 도로 세웁니다) */
    _표시남기기(true);
  }

  /* 공유를 끈 뒤에도 "돌아왔나" 는 지켜봐야 합니다 — tickShare 는 공유
     중일 때만 도니까요. 30초에 한 번이면 충분합니다. */
  function _startAwayWatcher() {
    if (_awayWatchTimer) return;
    _awayWatchTimer = setInterval(_watchAway, 30 * 1000);
  }
  window.addEventListener("load", () => setTimeout(_startAwayWatcher, 5000));

  function tickShare() {
    /* ★ 자리비움 검사는 혼자 방에서도 돕니다 — 아래 SOLO 반환보다 먼저 */
    _watchAway();

    /* 🔻 사람이 불어나면 공유를 스스로 멈춥니다 (2026-09-21 — 콩).
       ★ 여기 둔 까닭: 이 타이머는 **내가 공유 중일 때만** 돕니다. 따로
         타이머를 더 두면 공유를 안 할 때도 1초마다 헛도니까요.
       ★ 혼자 방에서도 돕니다 (아래 SOLO 반환보다 먼저) — 시험해 볼 수 있게. */
    자동끄기살피기();

    /* 🏅 👀 관심이 필요해 — 공유한 시간을 1초씩 업적 쪽에 알립니다.
       ★ 이 타이머는 **내가 공유 중일 때만** 돕니다(startScreenShare 에서
         켜고 stopScreenShare 에서 끕니다). 그래서 남의 화면을 보고만
         있는 시간은 세어지지 않아요. */
    /* ★★ [2026-11-16 콩 "화공을 한 번도 안 켠 멤버의 화공 진척 바가 차요"] ──────────────
       tickShare() 는 **남의 공유 화면을 다시 그릴 때도** 불립니다(renderShareStrip). 그때마다 "내가 1초 공유했다"고
       알려서, 보고만 있던 멤버의 👀 관심이 필요해 시간이 쌓였어요. **내가 실제로 공유 중일 때만** 알립니다. */
    if (_sharing) { try { window.achvShareTick?.(1000); } catch (e) {} }

    /* 🧘 혼자 방의 가짜 화면은 늙지 않습니다 — 보내는 사람이 없으니
       "소식이 끊겼다" 는 판정이 뜻을 잃어요.
       ★ 이걸 빠뜨려서, 걸어 둔 사진이 20초에 흐려지고 30초에 사라졌다가
         다시 나타났습니다. shareRows 쪽만 막고 여기를 놓쳤어요. */
    if (window.SOLO) return;

    const t = now();
    /* [고침 2026-08-22 · 2차] 나이로 흐리게 하지도, 지우지도 않습니다.
       화면이 안 바뀌는 건 흐려질 일이 아니라 그냥 사실이에요.
       껍데기(나갔거나 공유를 끈 사람의 그림)만 치웁니다 — 위 껍데기인가() 참고. */
    document.querySelectorAll(".share-card").forEach(card => {
      const nick = card.getAttribute("data-share-nick");
      if (nick && 껍데기인가(nick)) { card.remove(); _lastShareHtml = null; }
    });
  }

  /* [뺌 2026-08-06] 크게 보기(라이트박스)는 없앴습니다.
     카드를 누르면 화면이 크게 떠서, 뭉갠 그림이라도 부담스럽다는 얘기가
     있었어요. 이제 공유 화면은 카드 안에서만 보입니다. */

  /* ---------------------------------------------------------------
     카드 안 클릭 — 위임으로 한 번만 답니다
     --------------------------------------------------------------- */
  function bindShareClicks() {
    const list = document.getElementById("user-cards");
    if (!list || list.__shareBound) return;
    list.__shareBound = true;

    /* 이제 카드 안에서 할 일은 [off] 하나뿐입니다.
       카드를 눌러도 아무 일도 일어나지 않습니다. */
    list.addEventListener("click", (e) => {
      const off = e.target.closest("[data-share-stop]");
      if (off) { e.stopPropagation(); stopScreenShare(); return; }

      /* 내 카드의 "○○의 화면" — 보여줄 창 바꾸기 */
      const sw = e.target.closest("[data-share-switch]");
      if (sw) { e.stopPropagation(); switchShareWindow(); return; }

      /* 내 카드의 🔴 — 뭉갬 정도 조절 막대 */
      const bl = e.target.closest("[data-blur-open]");
      if (bl) { e.stopPropagation(); openBlurPop(bl); return; }
    });
  }

  /* =====================================================================
     🔴 빨간 불 → 뭉갬 정도 조절 막대 (2026-08-10)
     ---------------------------------------------------------------------
     ★ 내 카드에서만 열립니다.

     뭉개는 일은 **보내는 쪽 컴퓨터에서** 일어납니다. 이미 뭉개진 그림만
     서버로 나가니까요. 그래서 남의 카드에 붙은 불을 눌러도 그 사람의
     화면을 선명하게 만들 수는 없습니다 — 애초에 선명한 그림이 온 적이
     없어요. 이건 기능의 한계가 아니라 **이 기능의 핵심**입니다.

     [손을 뗄 때 한 번만 보냅니다]
     막대를 끄는 동안 매번 보내면 5초에 한 장이라는 약속이 깨집니다.
     끄는 중에는 숫자만 바꾸고, 놓는 순간 한 장을 보내 결과를 보여줍니다.
     ===================================================================== */
  let _blurPop = null;

  function closeBlurPop() {
    if (!_blurPop) return;
    _blurPop.remove();
    _blurPop = null;
    document.removeEventListener("click", _onBlurDoc, true);
    document.removeEventListener("keydown", _onBlurKey, true);
    window.removeEventListener("resize", closeBlurPop);
    window.removeEventListener("scroll", closeBlurPop, true);
  }
  function _onBlurDoc(e) {
    if (_blurPop && !_blurPop.contains(e.target) && !e.target.closest("[data-blur-open]"))
      closeBlurPop();
  }
  function _onBlurKey(e) { if (e.key === "Escape") closeBlurPop(); }

  /* 0(가장 뭉갬) ~ 100(가장 선명) 으로 보여줍니다.
     사람에게 "가로 240픽셀" 은 아무 뜻이 없으니까요. */
  function _wToPct(w) {
    return Math.round((w - SHARE_W_MIN) / (SHARE_W_MAX - SHARE_W_MIN) * 100);
  }

  function openBlurPop(anchor) {
    if (_blurPop) { closeBlurPop(); return; }
    if (!anchor) return;

    const pop = document.createElement("div");
    pop.className = "blur-pop";
    pop.innerHTML = `
      <div class="blur-pop-head">
        <span>화면 뭉갬 정도</span>
        <output id="blur-pct">${_wToPct(_shareW)}%</output>
      </div>
      <input type="range" id="blur-range" aria-label="화면 뭉갬 정도"
             min="${SHARE_W_MIN}" max="${SHARE_W_MAX}" step="${SHARE_W_STEP}"
             value="${_shareW}">
      <div class="blur-pop-ends"><span>뭉개짐</span><span>선명함</span></div>

      <div class="blur-pop-head blur-pop-head2"><span>카드에 맞추기</span></div>
      <div class="fit-pick" role="group" aria-label="카드에 맞추는 방식">
        <button type="button" data-fit="cover"   aria-pressed="${_shareFit !== "contain"}">채우기</button>
        <button type="button" data-fit="contain" aria-pressed="${_shareFit === "contain"}">전체 보기</button>
      </div>
      <p class="blur-pop-note">
        <b>채우기</b> 는 칸을 꽉 채우고 넘치는 쪽을 잘라내요.
        <b>전체 보기</b> 는 잘라내지 않는 대신 위아래에 여백이 생깁니다 —
        타임좌처럼 <b>가로로 길쭉한 창</b>에 쓰세요.
      </p>

      ${window.SOLO ? "" : `
      <div class="blur-pop-head blur-pop-head2"><span>남의 화면</span></div>
      <div class="fit-pick" role="group" aria-label="남의 화면 보기">
        <button type="button" data-watch="1" aria-pressed="${watchOn()}">보기</button>
        <button type="button" data-watch="0" aria-pressed="${!watchOn()}">안 보기</button>
      </div>
      <p class="blur-pop-note">
        <b>안 보기</b> 로 두면 내 화면은 그대로 나가고 <b>남의 것만 안 받습니다.</b>
        집중하고 싶을 때 쓰세요 — 받는 양이 0 이 되니 통신량도 크게 줄어요.
        되돌리려면 <b>설정 › 🖥️ 화면 공유</b> 에서도 켤 수 있어요.
      </p>`}

      <p class="blur-pop-note">
        <b>내 화면에만</b> 적용돼요. 이 기기에 저장되고,
        가장 선명해도 <b>글자는 읽히지 않는 선</b>까지만 올라갑니다.
      </p>`;
    document.body.appendChild(pop);

    const r = anchor.getBoundingClientRect();
    /* 🧘 혼자 방의 확대·축소 — 재는 자를 하나로 맞춥니다 (진짜 방은 늘 1) */
    const _z = (window.uiZoom?.() || 1);
    const VW = innerWidth / _z, VH = innerHeight / _z;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let left = Math.min(r.left / _z, VW - w - 8);
    let top  = r.bottom / _z + 8;
    if (top + h > VH - 8) top = r.top / _z - h - 8;
    pop.style.left = Math.max(8, left) + "px";
    pop.style.top  = Math.max(8, top) + "px";

    const range = pop.querySelector("#blur-range");
    const out   = pop.querySelector("#blur-pct");
    /* 끄는 중 — 숫자만 바꿉니다 (보내지 않음) */
    range.addEventListener("input", () => {
      setShareWidth(range.value, { quiet: true });
      out.textContent = _wToPct(_shareW) + "%";
    });
    /* 맞추는 방식 — 누르면 곧바로 바뀝니다 (막대와 달리 끄는 동작이 없어요) */
    pop.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fit]");
      if (b) {
        setShareFit(b.getAttribute("data-fit"));
        pop.querySelectorAll("[data-fit]").forEach(x =>
          x.setAttribute("aria-pressed", String(x === b)));
        return;
      }
      /* 👀 남의 화면 보기 / 안 보기 */
      const w = e.target.closest("[data-watch]");
      if (w) {
        window.setShareWatch(w.getAttribute("data-watch") === "1");
        pop.querySelectorAll("[data-watch]").forEach(x =>
          x.setAttribute("aria-pressed", String(x === w)));
      }
    });

    /* 손을 뗐을 때 — 그제서야 한 장 보냅니다 */
    const commit = () => pushFrame();
    range.addEventListener("change", commit);
    range.addEventListener("pointerup", commit);

    _blurPop = pop;
    setTimeout(() => {
      document.addEventListener("click", _onBlurDoc, true);
      document.addEventListener("keydown", _onBlurKey, true);
      window.addEventListener("resize", closeBlurPop);
      window.addEventListener("scroll", closeBlurPop, true);
    }, 0);
    range.focus();
  }

  /* ---------------------------------------------------------------
     창구
     --------------------------------------------------------------- */
  window.toggleScreenShare = toggleScreenShare;
  /* 화면에는 버튼이 없지만, 뭉갠 정도를 바꿔보고 싶으면 F12 콘솔에서
     setShareLevel(0|1|2) — 0 약함(320px) · 1 보통(160px) · 2 강함(80px) */
  window.setShareLevel = setShareLevel;
  window.stopScreenShare   = stopScreenShare;
  window.switchShareWindow = switchShareWindow;
  /* 접속자 정보가 바뀔 때 script_realtime.js 가 다시 칠해 줍니다 */
  window.renderShareButton = renderShareButton;
  window.renderShareCards  = renderShareCards;
  window.shareNicks        = () => { try { return shareRows().map(r => r.nick); } catch (e) { return []; } };   // 왼쪽 멤버스가 "공유 중인 사람"을 가릴 때
  /* 입장이 끝난 뒤에 한 번 물어봅니다 (카드·채팅이 먼저 떠야 하니 조금 뒤에) */
  window.addEventListener("load", () => {
    setTimeout(() => { try { offerResume(); } catch (e) {} }, 4000);
  });
  window.listenScreens     = listenScreens;   // 🧘 혼자 방이 직접 켭니다
  window.isScreenSharing   = () => _sharing;
  /* 지금 뭉갬 폭 — 🧘 혼자 방이 같은 값으로 사진을 줄여 보여 줍니다 */
  window.shareWidthNow     = () => _shareW;
  /* ★ 슬라이더 눈금을 **한 곳에서만** 정합니다. 프로필 쪽이 숫자를
     베껴 쓰면 여기를 고칠 때 저쪽이 조용히 어긋나요 (방금 그랬습니다). */
  window.shareWRange       = () => ({ min: SHARE_W_MIN, max: SHARE_W_MAX, step: SHARE_W_STEP });

  /* =====================================================================
     🧘 혼자 방에서 뭉갬을 **진짜로** 걸어 보기 (2026-08-21 — 콩)
     ---------------------------------------------------------------------
     혼자 방은 시험장인데, 정작 뭉갬 정도는 시험할 수 없었습니다.
     올린 사진을 520px 그대로 띄웠거든요 — 진짜 방(256px)보다 두 배
     선명해서, 보고 판단하면 오히려 잘못 판단하게 됩니다.

     그래서 **보여줄 때만** 같은 폭으로 다시 줄입니다.
     ★ 저장된 사진은 건드리지 않습니다. 슬라이더를 아무리 움직여도
       원본은 그대로라 되돌리기가 자유롭고, 서버로 나가는 것도 없어요.
     ★ 진짜 방의 grabMosaic 과 **같은 픽셀 상한·같은 품질 사다리**를
       씁니다 — 여기서 본 것이 곧 저기서 보일 것이어야 하니까요.
     ===================================================================== */
  const _뭉갠캐시 = new Map();          // 열쇠 → 뭉갠 dataURL
  function _뭉갬열쇠(dataUrl, 폭) {
    return dataUrl.length + "|" + dataUrl.slice(-24) + "|" + 폭;
  }
  function _폭조이기(w) {
    return Math.max(SHARE_W_MIN, Math.min(SHARE_W_MAX, Number(w) || _shareW));
  }

  /** 이미 만들어 둔 게 있으면 바로 (없으면 null) */
  window.soloBlurPeek = function (dataUrl, w) {
    if (typeof dataUrl !== "string") return null;
    return _뭉갠캐시.get(_뭉갬열쇠(dataUrl, _폭조이기(w))) || null;
  };

  /** 뭉개서 돌려줍니다 — 기다릴 수 있는 쪽 (슬라이더 미리보기가 씁니다) */
  window.soloBlurShotAsync = function (dataUrl, w) {
    return new Promise((resolve) => {
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return resolve(dataUrl);
      const 폭 = _폭조이기(w);
      const 열쇠 = _뭉갬열쇠(dataUrl, 폭);
      const 있 = _뭉갠캐시.get(열쇠);
      if (있) return resolve(있);

      const im = new Image();
      im.onerror = () => resolve(dataUrl);
      im.onload = () => {
        try {
          /* ★ 진짜 방(grabMosaic)과 **같은 픽셀 상한** 을 씁니다 —
             여기서 본 것이 곧 저기서 보일 것이어야 하니까요. */
          const PIX = SHARE_W_MAX * Math.round(SHARE_W_MAX * 0.6);
          let W = 폭, H = Math.max(1, Math.round(폭 * (im.height / im.width)));
          if (W * H > PIX) { const k = Math.sqrt(PIX / (W * H));
                             W = Math.max(1, Math.round(W * k)); H = Math.max(1, Math.round(H * k)); }
          const cv = document.createElement("canvas");
          cv.width = W; cv.height = H;
          cv.getContext("2d").drawImage(im, 0, 0, W, H);
          /* 그림을 꺼내는 자리는 여기 하나뿐입니다 (진짜 방과 같은 사다리) */
          let out = null;
          for (const q of SHARE_QUALITIES) {
            const u = cv.toDataURL("image/jpeg", q);
            if (!out) out = u;                                   // 못 줄여도 뭔가는 남깁니다
            if (dataUrlBytes(u) <= SHARE_MAX_BYTES) { out = u; break; }
          }
          _뭉갠캐시.set(열쇠, out);
          if (_뭉갠캐시.size > 24) _뭉갠캐시.delete(_뭉갠캐시.keys().next().value);
          resolve(out);
        } catch (e) { resolve(dataUrl); }
      };
      im.src = dataUrl;
    });
  };

  /** 기다릴 수 없는 쪽(화면동기)이 씁니다 — 처음엔 원본, 다 되면 다시 그립니다 */
  window.soloBlurShot = function (dataUrl, w) {
    const 있 = window.soloBlurPeek(dataUrl, w);
    if (있) return 있;
    window.soloBlurShotAsync(dataUrl, w).then(() => {
      window.soloSyncScreens?.();     // 이제 뭉갠 것으로 다시 담습니다
      renderShareCards();
    });
    return dataUrl;                   // 아직은 원본 (한 박자 뒤에 뭉개져서 옵니다)
  };
  window.setShareWidth     = setShareWidth;
  window.setShareFit       = setShareFit;

  /* ---------------------------------------------------------------
     기존 흐름에 끼워 넣기
       · 접속자 카드를 다시 그리면 공유 카드도 다시 붙입니다
       · 나가기(leaveRoom) 때는 공유를 먼저 정리합니다 (닉이 지워지기 전에)
     --------------------------------------------------------------- */
  (function installShareHooks() {
    const _render = window.renderUserCards;
    if (typeof _render === "function" && !_render.__sharePatched) {
      const wrapped = function () {
        const r = _render.apply(this, arguments);
        try { renderShareCards(); } catch (e) { console.warn("[renderShareCards]", e); }
        return r;
      };
      wrapped.__sharePatched = true;
      window.renderUserCards = wrapped;
    }

    const _leave = window.leaveRoom;
    if (typeof _leave === "function" && !_leave.__sharePatched) {
      const wrapped = async function () {
        try { await stopScreenShare(); } catch (e) {}
        return _leave.apply(this, arguments);
      };
      wrapped.__sharePatched = true;
      window.leaveRoom = wrapped;
    }

    loadShareLevel();
    loadShareFit();
    제한듣기();                 // 🚦 문턱 듣기 (db 가 아직이면 켤 때 다시 붙습니다)
    renderShareButton();
    bindShareClicks();
  })();
})();
