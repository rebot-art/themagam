/* TheMagam © 그링링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_admin.js — admin.html 전용 스크립트

   메인 앱 스크립트는 하나도 불러오지 않습니다. 필요한 것만 여기에
   작게 다시 담았어요:
     · Firebase 설정 (script_core.js 와 동일 — ★ 코어와 동기 유지)
     · 닉네임→가짜 이메일 변환 (script_auth.js 와 동일한 방식)
     · 관리자 닉네임·PIN (script_realtime.js 의 것과 동일하게 유지)

   접속 흐름: ① 닉네임+비밀번호 로그인 → ② PIN → 대시보드.
   방장이거나 🛡️ 운영진 명단에 있어야 ①을 지날 수 있습니다.
   PIN 은 진짜 잠금장치가 아닙니다 — 파괴적 동작의 실수 방지용이고,
   진짜 방어는 파이어베이스 보안 규칙이 합니다.

   =====================================================================
   🛡️ 두 층 — 방장 · 운영진 (2026-08-17)
   ---------------------------------------------------------------------
   운영진 4명이 늘면서 권한을 둘로 갈랐습니다.

     · 운영진 — 출석·휴가 보기, 공지 쓰기, 대숲 글 **하나씩** 지우기와
                30일 정리, 품평 명패 고치기, 입장 승인/차단,
                채팅 히스토리 설정, 출입 기록, 성실 멤버 돌리기
     · 방장만 — 멤버 명단에서 지우기, 오늘 글자수 초기화,
                채팅·수다방 통째 삭제, **대숲 전체 비우기**,
                공지/품평/설정 트리 통째 삭제, 운영진 명단 관리

   ★ 가르는 기준은 "되돌릴 수 있는가" 하나입니다. 글 하나 지우기는
     운영진, **판을 비우는 것**은 방장. 보안규칙도 같은 결로 짰습니다 —
     그릇(부모) 층은 방장만, 잎(자식) 층만 운영진에게 열어서, `remove()`
     한 줄로 트리가 통째로 날아가는 길을 막았습니다.

   ★ 이 파일에서 버튼을 감추는 것은 **예의**입니다. 진짜 자물쇠는
     보안규칙이에요 — 파괴적인 노드는 서버가 방장 uid 만 받습니다.
     화면에서 감추기만 하고 규칙을 안 고치면 아무 소용이 없고,
     규칙만 고치고 화면을 안 고치면 눌러도 조용히 실패해서 더 나빠요.
     둘 다 해야 합니다.
   ★ 명단은 서버의 `staff/{uid} = 닉` 한 곳에 있습니다. 닉이 아니라
     **uid** 로 두는 이유 — 닉은 바뀌지만(0813 방장 닉 변경) uid 는
     안 바뀌기 때문입니다. 보안규칙도 uid 로만 사람을 알아봅니다.
   ===================================================================== */
(function () {
  "use strict";

  /* =====================================================================
     🛡️ 관리자 상수 — ★ 여기만 고치면 관리자가 바뀝니다.

     ※ 메인 앱(script_realtime.js) 맨 위에 같은 값이 있습니다.
       두 파일은 반드시 함께 고쳐야 해요 — 동기 필요!
     ===================================================================== */
  const ADMIN_NICK = "링가링🍄";     // ← 방장 닉네임 (2026-08-13 그링링🍄 → 링가링🍄 · script_realtime.js 와 동기)
  const ADMIN_PIN  = "09129823";     // ← 공용 PIN (방장·운영진이 같이 씁니다)
  /* ★ 보안규칙에 하드코딩된 방장 uid 와 같아야 합니다.
     닉이 바뀌어도 uid 는 안 바뀌므로, "누가 방장인가" 의 진짜 기준은 이쪽입니다. */
  const ADMIN_UID  = "ABM1ZJndrqaV3gpYUs03SV9qglr1";

  /* ★ script_core.js 의 firebaseConfig 와 동기 유지 — 코어가 바뀌면 여기도 */
  const firebaseConfig = {
    apiKey: "AIzaSyBrFRdC034hq3kYrY7CncNAMgPBH6-Br-4",
    authDomain: "themagam-ec0e4.firebaseapp.com",
    databaseURL: "https://themagam-ec0e4-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "themagam-ec0e4",
    storageBucket: "themagam-ec0e4.firebasestorage.app",
    messagingSenderId: "166061592687",
    appId: "1:166061592687:web:c8ae9f9a36ded674a3bd9a"
  };
  try {
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(firebaseConfig);
  } catch (e) { console.warn("[admin firebase init]", e); }

  const db = firebase.database();
  const auth = firebase.auth();

  let myNick = "";
  /* 🛡️ 내가 방장인가 — 로그인 뒤에 정해집니다.
     운영진이면 false 이고, 방장 전용 단추가 화면에서 사라집니다. */
  let isOwner = false;
  /* ★ 문지기를 지났는가 (2026-08-17).
     PIN 칸은 `display:none` 일 뿐 처음부터 DOM 에 있습니다. 숨은 것도
     `.click()` 은 멀쩡히 발화해서, 로그인 화면에서 콘솔로 PIN 단추만
     눌러도 대시보드가 열렸습니다 (PIN 은 공개 배포된 js 안에 평문).
     서버 규칙이 막아 주니 자료가 새지는 않았지만, "관리 페이지를
     감춘다" 는 설계가 통째로 무의미해집니다. 그래서 깃발을 하나 둡니다. */
  let passedLogin = false;

  // ------------------------------------------------- 작은 도우미들
  function el(id) { return document.getElementById(id); }
  function msg(id, text, bad) {
    const box = el(id);
    if (!box) return;
    box.textContent = text || "";
    box.classList.toggle("bad", !!bad);
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }
  function dayKey(d) {
    d = d || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  }

  /* 닉네임 → 가짜 이메일 — script_auth.js 의 nickToEmail 과 동일한 방식 */
  function nickToEmail(nick) {
    let hex = "";
    const bytes = new TextEncoder().encode(nick);
    for (const b of bytes) hex += b.toString(16).padStart(2, "0");
    return "n" + hex + "@themagam.local";
  }

  /* =====================================================================
     🔑 비밀번호 초기화 (2026-10-10 — 콩)  — 방장에게만
     ---------------------------------------------------------------------
     이 방은 이메일을 안 써서 "비밀번호 찾기" 메일이 없습니다. 파이어베이스는
     **남의 비밀번호**를 브라우저(이 페이지)에서 못 바꾸게 막아요 — 콘솔이나
     유료 서버(Admin)만 가능합니다. 그래서 **반자동**입니다:
       ① 콘솔 Authentication 에서 그 사람 이메일 삭제   ← 여기서 이메일을 대신 계산
       ② nickOwner/{닉} 삭제                          ← 이 버튼이 함(방장 권한으로 됨)
       ③ 같은 닉으로 다시 입장해 새 비번                ← 그 사람이
     글자수·출석·채팅은 **닉네임**에 붙어 있어 그대로 남습니다 (uid 아님). */
  let _pwresetNick = "";
  function pwresetFind(raw) {
    const nick = String(raw || "").trim();
    if (!nick) { msg("adm-pwreset-msg", "닉네임을 적어 주세요.", true); return; }
    if (/[.$#\[\]/]/.test(nick)) { msg("adm-pwreset-msg", "닉네임에 . $ # [ ] / 는 쓸 수 없어요.", true); return; }
    _pwresetNick = nick;
    const email = nickToEmail(nick);
    const em = el("adm-pwreset-email"); if (em) em.value = email;
    const lk = el("adm-pwreset-link");
    if (lk) lk.href = "https://console.firebase.google.com/project/" + firebaseConfig.projectId + "/authentication/users";
    el("adm-pwreset-steps")?.removeAttribute("hidden");
    msg("adm-pwreset-msg", "");
  }
  async function pwresetCopy() {
    const email = el("adm-pwreset-email")?.value || "";
    try { await navigator.clipboard.writeText(email); msg("adm-pwreset-msg", "이메일을 복사했어요."); }
    catch (e) { msg("adm-pwreset-msg", "복사가 안 됐어요 — 칸을 눌러 직접 복사해 주세요.", true); }
  }
  async function pwresetClear() {
    const nick = _pwresetNick;
    if (!nick) { msg("adm-pwreset-msg", "먼저 [찾기] 로 닉네임을 정해 주세요.", true); return; }
    if (!confirm(`「${nick}」 의 방 안 흔적(nickOwner)을 지울까요?\n\n콘솔 Authentication 에서 이 사람 계정을 **먼저** 지웠는지 확인하세요. 안 지우면 그분이 새 비번으로 못 들어와요.`)) return;
    try {
      await firebase.database().ref("nickOwner/" + nick).remove();
      /* 승인 명단에는 그대로 둡니다 — 같은 닉으로 다시 들어와야 하니까요.
         (allow 가 지워졌으면 다시 승인해야 입장돼서, 없으면 넣어 줍니다) */
      const ok = (await firebase.database().ref("config/allow/" + nick).once("value")).val();
      if (ok !== true) { try { await firebase.database().ref("config/allow/" + nick).set(true); } catch (e) {} }
      msg("adm-pwreset-msg", `✅ ${nick} — 방 안 흔적을 지웠어요. 이제 그분이 같은 닉으로 다시 입장해 새 비번을 정하면 돼요.`);
    } catch (e) {
      msg("adm-pwreset-msg", "지우지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  // ------------------------------------------------- ① 로그인
  async function doLogin() {
    const nick = (el("adm-nick")?.value || "").trim();
    const pw = el("adm-pw")?.value || "";
    if (!nick) { msg("adm-login-msg", "닉네임을 입력해주세요.", true); return; }
    if (pw.length < 6) { msg("adm-login-msg", "비밀번호는 6자 이상이에요.", true); return; }

    /* =====================================================================
       [2026-08-17] 닉네임만 보고 미리 막지 않습니다.
       ---------------------------------------------------------------------
       예전에는 여기서 `nick !== ADMIN_NICK` 이면 곧장 돌려보냈습니다.
       운영진이 넷 늘면서 그럴 수 없게 됐어요 — **누가 운영진인지는
       서버의 staff 명단에 있고, 그건 로그인해야 읽을 수 있습니다.**

       그래서 순서를 바꿉니다: 먼저 제 계정으로 로그인 → 그 다음
       "이 uid 가 방장이거나 운영진인가" 를 서버에 묻습니다.
       ★ 남의 계정으로 들어오는 길이 열리는 것이 아닙니다. 로그인은
         제 닉·제 비밀번호로만 되고, 아니면 파이어베이스가 막아요.
       ★ 통과하지 못하면 **로그인을 도로 끊습니다**(signOut). 어중간하게
         로그인된 채로 두면 콘솔에서 이것저것 찔러볼 수 있으니까요.
       ===================================================================== */

    const btn = el("adm-login-btn");
    btn.disabled = true;
    msg("adm-login-msg", "확인 중…");
    try {
      /* 메인과 같은 탭 단위 로그인 */
      try { await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (e) {}

      /* 도장(nickOwner)이 없는 닉네임은 관리자 페이지에서 새로 만들지 않습니다 */
      const owner = (await db.ref("nickOwner/" + nick).once("value")).val();
      if (owner === null) {
        msg("adm-login-msg", "등록되지 않은 닉네임이에요. 메인 방에서 먼저 입장해 주세요.", true);
        return;
      }
      try {
        await auth.signInWithEmailAndPassword(nickToEmail(nick), pw);
      } catch (e) {
        msg("adm-login-msg", "비밀번호가 달라요.", true);
        return;
      }

      /* 🛡️ 문지기 — 방장이거나 운영진 명단에 있어야 지납니다.
         staff/{내 uid} 는 "제 것만" 읽도록 규칙이 열려 있어서, 남의
         명단은 못 보고 자기 자격만 확인할 수 있습니다. */
      const uid = auth.currentUser?.uid || "";
      isOwner = (uid === ADMIN_UID);
      let allowed = isOwner;
      if (!allowed) {
        try {
          allowed = (await db.ref("staff/" + uid).once("value")).exists();
        } catch (e) { allowed = false; }
      }
      if (!allowed) {
        /* 문구를 뭉뚱그립니다 — "운영진이 아니에요" 라고 말해버리면
           이 페이지가 무엇인지 알려주는 셈이라서요. */
        try { await auth.signOut(); } catch (e) {}
        msg("adm-login-msg", "로그인 정보가 올바르지 않아요.", true);
        return;
      }

      myNick = nick;
      passedLogin = true;
      msg("adm-login-msg", "");
      el("adm-login").style.display = "none";
      el("adm-pin-card").style.display = "";
      /* 이 탭에서 이미 PIN 을 통과했다면 바로 대시보드 */
      if (sessionStorage.getItem("adminPinOk") === "true") openDash();
      else el("adm-pin")?.focus();
    } finally {
      btn.disabled = false;
    }
  }

  // ------------------------------------------------- ② PIN
  function doPin() {
    /* ★ 로그인을 지나지 않았으면 아무 반응이 없습니다 (2026-08-17).
       "먼저 로그인하세요" 라고 말해 주면, 숨은 단추를 찾아 누른 사람에게
       여기가 진짜 문이라고 알려주는 셈이라서요. */
    if (!passedLogin || !auth.currentUser) return;
    const p = el("adm-pin")?.value || "";
    if (p === ADMIN_PIN) {
      try { sessionStorage.setItem("adminPinOk", "true"); } catch (e) {}
      openDash();
    } else {
      msg("adm-pin-msg", "PIN이 달라요.", true);
    }
  }

  function openDash() {
    if (!passedLogin || !auth.currentUser) return;   // ★ 같은 문지기
    el("adm-pin-card").style.display = "none";
    el("adm-dash").style.display = "block";
    paintRole();
    showMyUid();
    loadAttendance(0);
    loadPinnedMessage();
    loadHistoryConfig();
    loadForest();
    loadAllowList();
    loadHello();
    loadVerPause();
    if (isOwner) { loadStaffList(); loadShareLimit(); loadHelpers(); loadBoardNotice(); loadHonor(); loadHonorExclude(); autoHonor(); }
  }

  /* =====================================================================
     🛡️ 방장 전용 자리 감추기 (2026-08-17)
     ---------------------------------------------------------------------
     `data-owner-only` 가 붙은 것은 방장에게만 보입니다.

     ★ 감추기(display:none)이지 잠그기(disabled)가 아닙니다 — 흐릿하게
       남겨 두면 "왜 안 눌리지?" 하고 계속 눌러 보게 돼요. 아예 없는
       편이 조용합니다.
     ★ 다시 말하지만 이건 예의일 뿐입니다. 진짜 자물쇠는 보안규칙.
     ===================================================================== */
  /* 방장 전용 동작 앞에 세우는 문지기.
     화면에서 이미 감췄지만, 단축키·오래된 탭·개발자도구로 함수를 직접
     부르는 길이 남습니다. 서버가 어차피 막지만 — 그때 뜨는 것은
     "permission denied" 라는 영문 에러예요. 여기서 먼저 사람 말로
     알려주는 편이 낫습니다. */
  function ownerOnly(what) {
    if (isOwner) return true;
    alert(`${what}은(는) 방장만 할 수 있어요.`);
    return false;
  }

  function paintRole() {
    document.querySelectorAll("[data-owner-only]").forEach(n => {
      n.style.display = isOwner ? "" : "none";
    });
    const tag = el("adm-role");
    if (tag) {
      tag.textContent = isOwner ? "방장" : "운영진";
      tag.classList.toggle("staff", !isOwner);
    }
    const who = el("adm-who");
    if (who) who.textContent = myNick;
  }

  // ------------------------------------------------- ③-0 내 계정 uid
  /* 보안규칙에 관리자 uid 를 직접 박아 넣을 때 씁니다.
     (닉네임은 바뀔 수 있지만 uid 는 계정이 살아 있는 한 그대로예요) */
  function showMyUid() {
    const box = el("adm-uid");
    if (!box) return;
    box.textContent = auth.currentUser?.uid || "(로그인 정보를 읽지 못했어요)";
  }

  async function copyMyUid() {
    const uid = auth.currentUser?.uid || "";
    if (!uid) { msg("adm-uid-msg", "uid 를 읽지 못했어요.", true); return; }
    try {
      await navigator.clipboard.writeText(uid);
      msg("adm-uid-msg", "✅ 복사했어요. 보안규칙에 붙여 넣으세요.");
    } catch (e) {
      /* https 가 아니거나 권한이 막히면 클립보드가 안 됩니다 — 직접 긁어가도록 */
      msg("adm-uid-msg", "복사하지 못했어요. 위 uid 를 직접 긁어서 복사해 주세요.", true);
    }
  }

  // ------------------------------------------------- ③-1 출석·휴가 현황 (출근부 표)
  /* 데이터 구조 — script_realtime.js / script_timelog.js 와 동일:
       attendance/{YYYY-MM-DD}/{닉} = { firstAt, at, leftAt? }  ← 첫 입장 = firstAt(없으면 at)
       users/{닉}/vacations/{YYYY-MM-DD} = true
       users/{닉}/timeSegs/{YYYY-MM-DD}/{pushId} = { s, a, b }  ← 접속 구간(ms) */
  let _attOffset = 0;

  /* =====================================================================
     "이 사람이 언제부터 있었나" — 처음 나타난 날 (2026-08-11)
     ---------------------------------------------------------------------
     새로 들어온 분의 줄은 앞쪽이 통째로 비어 있습니다. 그런데 빈 칸은
     "안 왔다" 와 "아직 없었다" 를 구분해 주지 못해요. 곰미님이 오늘
     들어왔는데 열흘을 결석한 것처럼 보이는 셈입니다.

     그래서 attendance 를 **한 번** 통째로 훑어 사람마다 처음 나타난
     날을 구해 둡니다. 그 앞은 칸을 하나로 합쳐 "입장 전" 이라고 적어요.

     ★ 왜 한 번만 읽나 — 이 값은 달을 넘겨도 안 바뀝니다. 달을 옮길
       때마다 다시 읽으면 화살표를 누를 때마다 방 전체 출석을 내려받게
       돼요. 관리 화면을 여는 동안 한 번만 읽고 기억해 둡니다.
     ★ 휴가만 찍힌 날도 "있었던" 날로 셉니다. 출석은 안 했어도 그날
       이미 멤버였다는 뜻이니까요.
     ===================================================================== */
  let _firstSeen = null;      // { 닉: "YYYY-MM-DD" }

  /* =====================================================================
     📏 한 달 18일 출석 규칙 — 늦게 들어온 사람은 비율로 (2026-08-11)
     ---------------------------------------------------------------------
     [무엇이 문제였나]
     18일은 **한 달을 통째로 있은 사람**의 기준입니다. 11일에 들어온
     분에게 같은 18일을 요구하면, 남은 21일 중 18일 — 거의 매일 나와야
     해요. 규칙이 아니라 벌이 됩니다.

     [셈법]
       ① 이 달에 멤버였던 날    = 그 달 날수 − 들어오기 전 날수
       ② 휴가 낸 날은 통째로 뺍니다 ("쉬어도 되는 날" 이라는 뜻이니까요)
       ③ 기준 = 반올림( (①−②) ÷ 그 달 날수 × 18 )

     11일 입장 · 휴가 없음 · 31일 달이면 → 21 ÷ 31 × 18 ≈ 12.2 → **12일**
     30일 달에 같은 조건이면 → 20 ÷ 30 × 18 = 12 → **12일**
     달 길이가 달라도 같은 값이 나옵니다.

     [세 가지 상태]
     이번 달은 아직 안 끝났으니 "못 지켰다" 고 할 수 없습니다. 그래서
     **남은 날로 채울 수 있는가**까지 봅니다.
       ✅ 달성  — 이미 기준을 넘음
       🟡 가능  — 아직이지만 남은 날로 채울 수 있음
       🔴 불가  — 남은 날을 다 나와도 못 채움 (지난 달이면 '미달')
     ===================================================================== */
  const RULE_DAYS = 18;       // 한 달 기준 출석일 (달을 통째로 있은 사람)

  /* =====================================================================
     ✔ 유효 출석 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     여태 출석은 **들어온 순간** 찍혔습니다. 얼굴만 비추고 나간 날과
     세 시간 붙어 있은 날이 표에서 똑같이 보였어요.

     그래서 그날 **머문 시간**(attendance/{날}/{닉}.m — 분, 무게 안 침)이
     이 문턱을 넘으면 ✔ 유효 출석으로 진하게, 못 넘으면 연하게 그립니다.

     ★★★ [규칙(18일)은 안 건드립니다 — 콩 2026-09-21]
       18일 셈은 지금처럼 **도장 기준**이에요. 눈으로만 구분합니다.
       바꾸려면 아래 attDays 대신 validDays 를 ruleOf 에 넣으면 되는데,
       그건 규칙을 **세게 만드는** 일이라 미리 공지가 필요합니다.

     ★★ [빨강을 안 씁니다] 2026-08-14 에 '1시간 미만 붉은 표시' 를 잔소리
       같다고 걷어낸 적이 있어요. 그래서 이번엔 **못 넘은 쪽을 나무라지
       않고, 넘은 쪽을 또렷하게** 하는 방향입니다.

     ★ [모르는 날은 손대지 않습니다] 머문 분은 2026-09-21 부터 쌓입니다.
       그 전 날짜에는 m 이 없어요. 없으면 **예전 그대로** 그립니다 —
       모르는 것을 '미달' 로 칠하면 지난 기록이 통째로 억울해집니다.

     ★★ 같은 이름·같은 값이 script_timelog.js · script_mywork.js ·
        weekly.html 에도 있습니다 (checks.js 가 넷이 같은지 지킵니다).
     ===================================================================== */
  const VALID_STAY_MIN = 60;  // 이 분 넘게 머문 날이 ✔ 유효 출석
  /* ⛔ [2026-10-05 콩] 이 분 미만 머문 날은 붉은 사선 — "흔적만 남기고 사라진" 날.
       눌러서 돋보기를 열면 방장은 [출석 취소] 를 할 수 있어요.
       ★ 자동으로 빼지는 않습니다 (운영진과 상의 중) — 눈으로 보고 손으로만.
       ★ 오늘 칸은 아직 진행 중이라 긋지 않아요. */
  const SHORT_STAY_MIN = 15;   // [2026-10-16 콩] 20 → 15분 — 잠깐 들른 사람(휴가 확인 등)의 문턱

  /** 한 사람의 이 달 규칙 셈 */
  function ruleOf({ daysInMonth, beforeN, vacInMonth, attended, daysLeft }) {
    const member = daysInMonth - beforeN;              // 멤버였던 날
    const eff = Math.max(0, member - vacInMonth);      // 휴가를 뺀 날
    const need = Math.round((eff / daysInMonth) * RULE_DAYS);
    if (attended >= need) return { need, state: "ok" };
    if (attended + daysLeft >= need) return { need, state: "maybe" };
    return { need, state: "bad" };
  }

  /* =====================================================================
     🏖️ 휴가 상한도 입장일 비례로 (2026-08-17)
     ---------------------------------------------------------------------
     의무 출석만 비율로 줄고 휴가는 늘 7일이었습니다. 그래서 25일에
     들어온 분은 남은 7일을 전부 휴가로 찍어 의무를 0으로 만들 수
     있었어요 — 늦게 들어올수록 규칙이 헐거워졌습니다.

       상한 = 반올림( 멤버였던 날 ÷ 그 달 날수 × 7 )   (최소 1일)

     ★ 여기서는 휴가를 빼지 않습니다 (자기를 물고 돌아요).
     ★ 최소 1일 — 31일에 들어와도 하루는 쉴 수 있게.
     ★ script_mywork.js 의 vacCapOf 와 **같은 셈법**이어야 합니다.
       고치면 둘 다 고쳐야 해요 (checks 가 어긋남을 잡습니다).
     ===================================================================== */
  const VAC_DAYS = 7;         // ★ script_mywork.js 와 같은 값이어야 합니다

  function vacCapOf({ daysInMonth, beforeN }) {
    const member = daysInMonth - beforeN;
    if (member <= 0) return 0;                         // 아직 멤버가 아니던 달
    return Math.max(1, Math.round((member / daysInMonth) * VAC_DAYS));
  }

  /* =====================================================================
     📌 "이 사람 언제부터 있었나" 를 한 번만 셈해 둡니다 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     [무엇이 무거웠나]
     여태 출석부를 열 때마다 `attendance` 를 **통째로** 읽었습니다. 보관이
     1000일이라, 쉰두 명 × 수백 날이 매번 내려왔어요 — 이 페이지에서 가장
     큰 읽기였고, 2026-09-21 통신량 그래프의 스파이크가 대부분 이것입니다.

     그런데 이 값은 **한 번 정해지면 안 바뀝니다.** 그래서 셈한 결과를
     서버에 적어 두고 다음부터는 그것만 읽습니다.

         config/firstSeen = { map: { 닉: "YYYY-MM-DD" }, at: 시각 }

     ★ config 는 누구나 읽고 **방장만 씁니다** — 규칙을 안 고쳐도 돼요.
     ★ 명단에 새로 생긴 닉만 따로 채웁니다. 그 사람의 첫 출석일은
       `users/{닉}/attend/days` 의 **가장 이른 키 한 줄**이면 충분해요
       (전체를 훑을 이유가 없습니다).
     ★ 값이 이상하면 방장이 [📌 다시 셈] 으로 통째로 다시 만들 수 있습니다.
     ★ 못 읽거나 못 적어도 **표는 그대로 뜹니다** — 이 값은 "입장 전" 빗금을
       그릴지 말지에만 쓰여요.
     ===================================================================== */
  const FIRSTSEEN_PATH = "config/firstSeen";

  /** 통째로 다시 셈합니다 — 처음 한 번, 또는 방장이 [다시 셈] 을 누를 때만 */
  async function 처음온날통째로(nicks) {
    const out = {};
    const snap = await db.ref("attendance").once("value");
    const all = snap.val() || {};
    Object.keys(all).forEach(day => {
      Object.keys(all[day] || {}).forEach(n => {
        const r = all[day][n];
        if (!r || !(r.firstAt || r.at)) return;
        if (!out[n] || day < out[n]) out[n] = day;
      });
    });
    /* 🏖️🌿 휴가·개인사정만 찍힌 날도 "있었던" 날입니다 — 그때 이미
       멤버였다는 뜻이니까요. 통째로 셈할 때 함께 담아 둡니다. */
    await Promise.all((nicks || []).map(async n => {
      for (const 칸 of ["vacations", "leaves"]) {
        try {
          const v = (await db.ref(`users/${n}/${칸}`).once("value")).val() || {};
          Object.keys(v).forEach(d => {
            if (v[d] === true && (!out[n] || d < out[n])) out[n] = d;
          });
        } catch (e) {}
      }
    }));
    return out;
  }

  /** 명단에 새로 생긴 닉만 — 개인 출석맵의 가장 이른 키 한 줄 */
  async function 처음온날한사람(n) {
    try {
      const s = await db.ref(`users/${n}/attend/days`)
        .orderByKey().limitToFirst(1).once("value");
      let d = null;
      s.forEach(c => { d = c.key; });
      return d;
    } catch (e) { return null; }
  }

  async function loadFirstSeen(nicks, 다시) {
    if (_firstSeen && !다시) return _firstSeen;
    let map = null;
    if (!다시) {
      try { map = (await db.ref(FIRSTSEEN_PATH).once("value")).val()?.map || null; }
      catch (e) { map = null; }
    }

    if (!map) {
      /* 처음이거나 [다시 셈] — 이때만 통째로 읽습니다 */
      try { map = await 처음온날통째로(nicks); }
      catch (e) { console.warn("[adm firstSeen]", e); return null; }
      await 처음온날저장(map);
    } else {
      /* 명단에 새로 생긴 사람만 채웁니다 */
      const 빠진 = (nicks || []).filter(n => !map[n]);
      if (빠진.length) {
        const 더 = {};
        await Promise.all(빠진.map(async n => {
          const d = await 처음온날한사람(n);
          if (d) 더[n] = d;
        }));
        if (Object.keys(더).length) {
          map = Object.assign({}, map, 더);
          await 처음온날저장(map);
        }
      }
    }
    _firstSeen = map;
    return map;
  }

  async function 처음온날저장(map) {
    /* 운영진 화면에서는 조용히 넘어갑니다 — 규칙상 방장만 쓸 수 있어요 */
    if (!isOwner) return;
    try { await db.ref(FIRSTSEEN_PATH).set({ map, at: Date.now() }); }
    catch (e) { console.warn("[adm firstSeen 저장]", e); }
  }

  /** 📌 다시 셈 — 명단이 크게 바뀌었거나 값이 이상할 때 방장이 누릅니다 */
  async function rebuildFirstSeen() {
    if (!ownerOnly("입장일 다시 셈")) return;
    if (!confirm("입장일을 통째로 다시 셈할까요?\n\n출석 기록 전체를 한 번 읽습니다 (통신량이 좀 들어요).")) return;
    msg("adm-att-fill-msg", "다시 셈하는 중…");
    try {
      const nicks = Object.keys((await db.ref("nickOwner").once("value")).val() || {});
      _firstSeen = null;
      await loadFirstSeen(nicks, true);
      msg("adm-att-fill-msg", "다시 셈했어요.");
      loadAttendance(_attOffset, { 다시읽기: true });
    } catch (e) {
      msg("adm-att-fill-msg", "다시 셈하지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  function hhmm(ts) {
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  /** 분 → "1시간 20분" (0 이면 "0분") — 유효 출석 말풍선이 씁니다 */
  function 머문글(분) {
    const m = Math.max(0, Math.round(Number(분) || 0));
    if (m < 60) return `${m}분`;
    const h = Math.floor(m / 60), r = m % 60;
    return r ? `${h}시간 ${r}분` : `${h}시간`;
  }

  /* 닉 → { days, cap } — 방장이 휴가를 찍을 때 상한을 견주는 데 씁니다.
     표를 그릴 때마다 새로 채웁니다 (달을 넘기면 상한도 달라지니까요). */
  let _vac셈 = {};
  /* 🌿 [2026-08-30] 개인사정을 찍은 뒤 **뭐라고 말해 줄지**의 재료.
     표를 그릴 때 사람마다 한 줄씩 챙겨 둡니다 — _vac셈 이 휴가 상한을
     빌려 쓰는 것과 같은 수법이에요(서버를 한 번도 더 안 읽습니다). */
  let _순위셈 = {};
  /* ⏳ '옛 날짜 채우기' 재료 — 표를 그릴 때마다 새로 담깁니다 */
  let _채울거리 = null;

  /* =====================================================================
     🗃️ 한 번 읽은 달은 손에 쥐고 있습니다 (2026-09-22 — 콩)
     ---------------------------------------------------------------------
     [무엇이 낭비였나]
     출석부는 **다시 그릴 때마다 서버를 통째로 다시 읽었습니다.** 그런데
     다시 그리는 일이 생각보다 잦아요 —
       · 🌿 개인사정을 찍거나 지울 때마다 (규칙·순위·개근이 달라지니까)
       · ⏳ 옛 날짜를 채운 뒤
       · 🩹 출석을 손으로 넣은 뒤
     콩이 "체크했다 지우기 몇 번" 한 것이 그때마다 **쉰두 명 몫을 새로
     내려받는** 일이었습니다 (2026-09-22 사용량 그래프의 3.8MB 봉우리).

     [고침] 읽은 자료를 달 단위로 쥐고 있다가, 다시 그릴 때는 **그걸 씁니다.**
     서버 요청이 **0** 이에요. 값을 바꾼 쪽(개인사정 토글)은 쥐고 있는 자료의
     그 칸만 손으로 고쳐 주면 화면과 서버가 어긋나지 않습니다.

     ★ 달을 옮기면 그 달 자료가 없으니 그때 읽습니다.
     ★ 서버 쪽이 바뀌는 일(멤버 삭제·출석 복구·옛 날짜 채우기)은
       `{다시읽기:true}` 로 불러 **일부러** 새로 읽습니다.
     ★ [🔄 새로 읽기] 버튼도 뒀어요 — 다른 창에서 뭔가 바뀌었을 때.
     ===================================================================== */
  let _달자료 = null;      // { ymKey, attMonth, wordMonth, nicks, vacByNick, … }
  const _배지현황 = {};   // 🎖️ 달별로 방금 뽑은 배지 {달: {닉:[...]}} — 관리자 화면 '배지 현황' 칸이 씁니다
  const _굳힌달 = new Set();   // 🎖️ 배지를 이미 뽑은 달 (아래 명단굳히기 주석 참고)
  const _펼친달 = new Set();   // 📊 그래프를 펼쳐 둔 달

  /** 달 표시(offset) → "YYYY-MM" — 읽기 전에 달 이름이 필요할 때 */
  function _ymKeyOf(monthOffset) {
    const b = new Date();
    b.setDate(1);
    b.setMonth(b.getMonth() - monthOffset);
    return `${b.getFullYear()}-${String(b.getMonth() + 1).padStart(2, "0")}`;
  }

  /* 🌿 [2026-08-30] 출석부를 **앞으로도** 넘길 수 있게 했습니다.
     ---------------------------------------------------------------
     개인사정은 대개 **미리** 알려집니다 — "다음 달 초에 수술이라
     보름쯤 못 나와요". 그런데 출석부는 지난 달로만 넘어가서, 방장이
     9월이 올 때까지 기다렸다가 찍어야 했어요.
     monthOffset 은 원래 "몇 달 전" 이었습니다. 이제 **음수면 앞달**.
     ★ 앞달은 `앞달한도` 까지만 — 무한정 열면 아무도 안 볼 빈 표를
       계속 그리고, 실수로 2027년에 병가를 찍어 놓고 못 찾습니다. */
  const 앞달한도 = 2;          // 다음 달, 다다음 달까지

  async function loadAttendance(monthOffset, opts) {
    const 다시읽기 = !!(opts && opts.다시읽기);
    /* 📊 그래프·배지에 쓰는 무거운 값(멤버별 timeSegs)을 읽을까.
       한 번 펼쳐 둔 달은 계속 읽습니다 — 이미 보고 있는데 사라지면 이상해요. */
    const 무거운것 = !!(opts && opts.무거운것) || _펼친달.has(_ymKeyOf(monthOffset));
    _attOffset = monthOffset;
    _vac셈 = {};
    _순위셈 = {};
    const body = el("adm-att-body");
    body.innerHTML = "불러오는 중…";

    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() - monthOffset);
    const ymKey = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}`;
    const daysInMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const todayKey = dayKey(new Date());
    el("adm-att-month").textContent = ymKey.replace("-", "년 ") + "월";
    el("adm-att-next").disabled = monthOffset <= -앞달한도;
    /* 앞달은 "아직 오지 않은 달" 이라고 이름 옆에 적어 둡니다 —
       출석이 텅 비어 있는 이유가 고장이 아니라는 뜻이에요 */
    el("adm-att-month").textContent += monthOffset < 0 ? " (앞으로)" : "";

    try {
      /* 🗃️ 쥐고 있는 달이면 서버를 한 번도 안 읽습니다 (위 주석 참고) */
      if (!다시읽기 && _달자료 && _달자료.ymKey === ymKey &&
          (!무거운것 || _달자료.무거운것)) {
        await 그리기(_달자료, { ymKey, daysInMonth, base, todayKey, monthOffset });
        return;
      }

      /* 노드 단위 묶음 읽기 — 달 전체 attendance 1번, 멤버별 vacations·timeSegs(그 달) 각 1번
         ★ [2026-09-21] 입장일(firstSeen)은 여기서 빠졌습니다 — 명단(nicks)을
           알아야 새로 생긴 닉만 채울 수 있어서, 명단이 온 **뒤에** 부릅니다. */
      const [asnap, nickSnap, wsnap, gsnap] = await Promise.all([
        db.ref("attendance").orderByKey()
          .startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value"),
        db.ref("nickOwner").once("value"),
        /* ✍️ 한 달치 글자수 — 아래 그래프가 씁니다. 날짜 범위로 한 번에
           받아 오므로 요청은 하나예요(하루씩 31번 부르면 안 됩니다).
           한 달 50KB 안팎 — 관리자 페이지는 방장만 가끔 열어서 괜찮습니다. */
        db.ref("wordlog").orderByKey()
          .startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value"),
        /* 🌸 인사 빼먹은 날 (2026-10-16) — 명단 전체가 작아서 한 번에 받습니다.
           읽을 권한이 없으면(규칙 미적용) 조용히 비웁니다. */
        db.ref("greetMiss").once("value").catch(() => null)
      ]);
      const greetMiss = gsnap ? (gsnap.val() || {}) : null;
      const attMonth = asnap.val() || {};
      const wordMonth = wsnap.val() || {};
      const nicks = Object.keys(nickSnap.val() || {}).sort((a, b) => a.localeCompare(b, "ko"));
      if (!nicks.length) { body.innerHTML = "아직 기록이 없어요."; return; }

      /* 📌 입장일 — 적어 둔 것을 읽고, 새 닉만 채웁니다 (위 주석 참고) */
      const firstSeen = await loadFirstSeen(nicks);

      const vacByNick = {};
      /* 🌿 개인사정(병가) — 방장만 찍습니다. 휴가와 달리 상한이 없고,
         길게 이어질 수 있어요. users/{닉}/leaves/{날짜} = true */
      const leaveByNick = {};
      const minsByNick = {};  // { 닉: {날짜: 합계분} }
      /* 🕐 시간대 그래프용 — 흉터를 걸러낸 **원본 구간**({a,b} 목록)도
         함께 남깁니다. 분 합계(minsByNick)로는 "몇 시에 있었는지" 를
         알 수 없어서요. 같은 자료를 한 번 더 읽지 않으려는 것뿐,
         서버 요청은 그대로입니다. */
      const segsByNick = {};  // { 닉: {날짜: [{a,b}, …]} }
      /* =====================================================================
         🏖️🌿 휴가·개인사정은 **언제나 읽습니다** (표에 바로 그려지는 값)
         ---------------------------------------------------------------------
         ★★★ [사고 2026-09-22] 그래프를 접으면서 이 줄을 `무거운것` 으로
           감쌌는데, 그 안에 휴가·개인사정 읽기까지 **같이 들어 있었습니다.**
           접힌 채로 열면 찍어 둔 장기 휴가가 표에서 통째로 사라졌어요.
           접으려던 것은 timeSegs 하나뿐이었는데, 묶여 있던 걸 못 봤습니다.
         ★ 그래서 고리를 **둘로 갈랐습니다** — 표에 그려지는 값(휴가·개인사정)은
           늘 읽고, 그래프에만 쓰는 값(timeSegs)만 접습니다.
         ★ [2026-09-21] 둘 다 **그 달만** 읽습니다.
         ===================================================================== */
      await Promise.all(nicks.map(async n => {
        try {
          vacByNick[n] = (await db.ref(`users/${n}/vacations`).orderByKey()
            .startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value")).val() || {};
        } catch (e) { vacByNick[n] = {}; }
        try {
          leaveByNick[n] = (await db.ref(`users/${n}/leaves`).orderByKey()
            .startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value")).val() || {};
        } catch (e) { leaveByNick[n] = {}; }
      }));

      /* 📊 [2026-09-22] 여기부터가 **펼칠 때만** 읽는 값입니다 (그래프·배지).
         멤버마다 그 달 구간(timeSegs)을 하나씩 — 쉰두 번이에요. */
      await Promise.all((무거운것 ? nicks : []).map(async n => {
        try {
          const segs = (await db.ref(`users/${n}/timeSegs`).orderByKey()
            .startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value")).val() || {};
          const per = {};
          const rawPer = {};
          Object.keys(segs).forEach(d => {
            /* 같은 구간이 두 번 적힌 흉터는 한 번만 셉니다 (2026-08-13).
               ★ 끝(b)은 몇 초 어긋난 채 중복됩니다 — 한 번은 나가는 순간의
                 시계로, 한 번은 서버의 끊김 시각으로 닫혀서요. 그래서
                 **같은 상태 + 같은 시작(a)** 을 중복으로 보고 긴 쪽만
                 남깁니다. 정상 기록은 시작이 겹칠 수 없습니다 — 새 구간은
                 늘 앞 구간이 끝난 지점에서 시작하니까요. */
            const best = {};
            Object.values(segs[d] || {}).forEach(sg => {
              if (!sg || !(sg.b > sg.a)) return;
              const k = `${sg.s}|${sg.a}`;
              if (!best[k] || sg.b > best[k].b) best[k] = sg;
            });
            let ms = 0;
            Object.values(best).forEach(sg => { ms += sg.b - sg.a; });
            per[d] = ms / 60000;
            rawPer[d] = Object.values(best).map(sg => ({ a: sg.a, b: sg.b, s: sg.s }));
          });
          minsByNick[n] = per;
          segsByNick[n] = rawPer;
        } catch (e) { minsByNick[n] = {}; segsByNick[n] = {}; }
      }));

      _달자료 = { ymKey, attMonth, wordMonth, nicks, vacByNick, leaveByNick,
                  minsByNick, segsByNick, firstSeen, 무거운것, greetMiss };
      await 그리기(_달자료, { ymKey, daysInMonth, base, todayKey, monthOffset });
    } catch (e) {
      console.warn("[adm attendance]", e);
      body.innerHTML = "불러오지 못했어요.";
    }
  }

  /* 표·그래프·순위를 그립니다 — **서버를 한 번도 안 읽습니다.**
     받아 둔 자료(자)와 그 달 셈(달)만 가지고 그려요. */
  async function 그리기(자, 달) {
    const { attMonth, wordMonth, nicks, vacByNick, leaveByNick,
            minsByNick, segsByNick, firstSeen, 무거운것 } = 자;
    const greetMiss = 자.greetMiss || {};
    const { ymKey, daysInMonth, base, todayKey, monthOffset } = 달;
    const body = el("adm-att-body");
    _vac셈 = {};
    _순위셈 = {};
    try {
      /* 날짜별 출석 인원 수 — 그날 attendance 기록(firstAt/at)이 있는 사람만 셉니다.
         휴가만 표시된 사람은 출근한 게 아니니 세지 않아요.
         명단(nickOwner)에 없는 옛 기록은 표에도 줄이 없으므로 함께 뺍니다. */
      const nickSet = new Set(nicks);
      const cntByDay = {};
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
        const rec = attMonth[dk] || {};
        let c = 0;
        Object.keys(rec).forEach(n => {
          if (!nickSet.has(n)) return;
          const r = rec[n];
          if (r && (r.firstAt || r.at)) c++;
        });
        cntByDay[dk] = c;
      }

      /* 표 만들기 — ① 인원 수 줄 ② 날짜 머리글 줄 ③ 멤버 줄들 */
      /* 이번 달이면 오늘 **다음** 날부터가 아직 남은 날입니다.
         지난 달을 보고 있으면 남은 날은 없어요(0). */
      /* ★★ 앞달을 **"오늘이 0일인 이번 달"** 로 셈합니다 (2026-08-30).
         새 가지를 치지 않고 이 두 값만 바꾸면 아래가 전부 맞습니다:
           · 남은 날 = 1일부터 말일까지 (휴가·개인사정 뺀 전부)
           · 총원 줄의 '앞날' 이 그 달 통째로 비워짐
           · 네 그래프도 같은 값을 받아 앞날을 안 그림
         새 if 를 여기저기 심으면 언젠가 한 군데를 빠뜨립니다. */
      const 앞달 = monthOffset < 0;
      const todayD = 앞달 ? 0 : new Date().getDate();
      const isThisMonth = 앞달 || (monthOffset === 0);

      /* =====================================================================
         [2026-08-15] 머리글을 **두 줄로** 갈랐습니다.
         ---------------------------------------------------------------------
           ① 출석 — 그날 실제로 나온 사람 수
           ② 총원 — 그날 기준 명단에 있던 사람 수 (그날까지 들어온 사람)
         한 줄일 때는 "8명 나왔다" 만 보이고 **모수를 알 수 없었습니다.**
         27명 중 8명과 12명 중 8명은 전혀 다른 이야기인데요.
         요즘 신입이 늘어서, 두 줄을 겹쳐 보면 명단이 자라는 것도 보입니다.
         ===================================================================== */

      /* 그날 기준 총원 — 각자 처음 나타난 날(born)을 세어 누적합니다.
         born 은 아래 멤버 줄에서도 쓰는 값이라 여기서 한 번에 구해 둡니다
         (같은 계산을 두 번 하면 언젠가 어긋나요). */
      const bornOf = {};
      nicks.forEach(n => {
        let b = firstSeen ? firstSeen[n] : null;
        /* 🏖️🌿 이 달에 찍힌 휴가·개인사정으로 앞당깁니다.
           ★ 적어 둔 값(firstSeen)에는 **셈해 둔 시점까지의** 휴가가 이미
             들어 있습니다. 여기서는 그 뒤에 새로 찍힌 이 달 것만 보태요 —
             쉬는 중인 사람을 "입장 전" 으로 그리면 표가 통째로 잿빛이 됩니다. */
        const vs = vacByNick[n] || {};
        Object.keys(vs).forEach(d => {
          if (vs[d] === true && (!b || d < b)) b = d;
        });
        const ls = leaveByNick[n] || {};
        Object.keys(ls).forEach(d => {
          if (ls[d] === true && (!b || d < b)) b = d;
        });
        bornOf[n] = b || null;
      });
      const totalByDay = {};
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
        /* firstSeen 을 못 읽었으면 언제 들어왔는지 알 수 없습니다 —
           그때는 지금 명단 수를 그대로 씁니다(줄이 비면 더 헷갈려요) */
        totalByDay[dk] = firstSeen
          ? nicks.filter(n => bornOf[n] && bornOf[n] <= dk).length
          : nicks.length;
      }

      let cntRow = `<tr><th class="rule-h cnt-h"></th>` +
                   `<th class="name-h cnt-h" title="그날 실제로 나온 사람 수">출석</th>` +
                   `<th class="sum-h cnt-h"></th><th class="sum-h cnt-h"></th>`;
      let totRow = `<tr><th class="rule-h cnt-h tot-h"></th>` +
                   `<th class="name-h cnt-h tot-h" title="그날 기준 명단에 있던 사람 수">총원 <b class="cnt-total">지금 ${nicks.length}명</b></th>` +
                   `<th class="sum-h cnt-h tot-h"></th><th class="sum-h cnt-h tot-h"></th>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
        const dow = new Date(base.getFullYear(), base.getMonth(), d).getDay();
        const we = (dow === 0 || dow === 6) ? " we" : "";
        const c = cntByDay[dk] || 0;
        const t = totalByDay[dk] || 0;
        cntRow += `<th class="cnt${we}${c === 0 ? " zero" : ""}">${c === 0 ? "" : c}</th>`;
        /* 앞날(아직 안 온 날)은 비워 둡니다 — 오늘 총원이 미리 찍혀 있으면
           "그날 이미 27명이었다" 로 읽혀요 */
        const 앞날 = isThisMonth && d > todayD;
        totRow += `<th class="cnt tot${we}${(t === 0 || 앞날) ? " zero" : ""}">${(t === 0 || 앞날) ? "" : t}</th>`;
      }
      cntRow += "</tr>";
      totRow += "</tr>";

      let head = `<tr><th class="rule-h" title="한 달 ${RULE_DAYS}일 규칙 — 늦게 들어온 분은 있었던 날수에 비례해 기준을 낮춥니다">규칙</th>` +
                 `<th class="name-h">이름</th>` +
                 `<th class="sum-h" title="나온 날 · 작은 ✔ 는 ${VALID_STAY_MIN}분 넘게 머문 유효 출석">출석</th>` +
                 `<th class="sum-h" title="쓴 휴가 / 이 달 상한 — 상한은 입장일에 따라 ${VAC_DAYS}일에서 비율로 줄어요">휴가</th>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
        const dow = new Date(base.getFullYear(), base.getMonth(), d).getDay();
        /* 🎑 연휴 날은 머리글에 표시해 둡니다 — 기준이 왜 내려갔는지
           표에서 바로 보여야 "왜 16일이지?" 가 안 생겨요. */
        const 명절 = (window.holidayDays?.(base.getFullYear(), base.getMonth()) || []).includes(dk);
        const cls = "d" + (dow === 0 || dow === 6 ? " we" : "") + (dk === todayKey ? " today" : "")
                  + (명절 ? " holi" : "");
        head += `<th class="${cls}"${명절 ? ` title="${window.holidayName?.(base.getFullYear(), base.getMonth()) || "명절"} 연휴 — 의무 출석일에서 빠집니다"` : ""}>${d}</th>`;
      }
      head += "</tr>";

      const rateRows = [];   // 🏅 출석률 순위 재료 — 아래 멤버 줄에서 채워집니다
      const rows = nicks.map((n, 순번) => {
        const vacs = vacByNick[n] || {};
        const leaves = leaveByNick[n] || {};
        /* ⏳ 옛 날짜의 머문 시간 — 원본 구간에서 바로 셉니다 (2026-09-21 — 콩)
           ---------------------------------------------------------------
           attendance 의 m 은 2026-09-21부터 쌓입니다. 그 전 날짜는 비어 있는데,
           **원본(timeSegs)은 처음부터 다 남아 있어요** — 지우는 손이 아예 없습니다.
           minsByNick 이 바로 그 원본을 날짜별로 더해 둔 값이고, 흉터(중복 구간)까지
           이미 걸러져 있어요. 무게를 안 친 **순수 머문 분**이라 잣대도 같습니다.
           ★ 서버를 한 번도 더 안 읽습니다 — 돋보기·그래프가 쓰던 값 그대로예요. */
        const mins = minsByNick[n] || {};

        /* 이 사람이 처음 나타난 날 — 출석과 휴가 중 이른 쪽.
           (vacations 는 위에서 달을 안 가리고 통째로 읽어 옵니다) */
        /* 위 머리글에서 이미 구해 둔 값을 씁니다 (두 번 세면 언젠가 어긋나요) */
        const born = bornOf[n];

        /* 이 달에서 "아직 없었던" 날이 며칠까지인가.
           ★ 한 번도 나타난 적이 없으면(born 이 없으면) 이 달 전체가
             입장 전입니다 — 명단에는 있는데 아직 한 번도 안 온 분이에요.
           ★ firstSeen 을 못 읽었으면 아예 표시하지 않습니다. */
        let beforeN = 0;
        if (firstSeen) {
          for (let d = 1; d <= daysInMonth; d++) {
            const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
            if (born && dk >= born) break;
            beforeN++;
          }
        }

        let attDays = 0, vacDays = 0, leaveDays = 0, cells = "";
        let validDays = 0;      // ✔ 유효 출석 (머문 시간이 문턱을 넘은 날)
        if (beforeN > 0) {
          /* 칸을 하나로 합칩니다 — 흩어진 빈 칸보다 "여기까지는 없었다" 가
             한눈에 읽힙니다. 좁으면 글자는 생략해요. */
          cells += `<td class="cell before" colspan="${beforeN}">` +
                   (beforeN >= 3 ? "입장 전" : "") + "</td>";
        }
        for (let d = beforeN + 1; d <= daysInMonth; d++) {
          const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
          const rec = attMonth[dk]?.[n];
          const inAt = rec ? (rec.firstAt || rec.at) : null;
          const isVac = vacs[dk] === true;
          /* 🌿 개인사정이 🏖️ 휴가보다 앞섭니다 — 둘 다 찍힌 날은
             더 무거운 쪽으로 읽는 게 맞아요 (휴가는 상한이 있고
             개인사정은 없으니, 겹치면 상한을 안 깎습니다) */
          const isLeave = leaves[dk] === true;
          if (inAt) attDays++;
          if (isLeave) leaveDays++;
          else if (isVac) vacDays++;
          let cls = "cell", txt = "", tip = "";
          if (isLeave) { cls += " leave"; txt = "🌿"; }
          else if (isVac) { cls += " vac"; txt = "🏖️"; }
          else if (inAt) {
            txt = hhmm(inAt);
            /* [뺌 2026-08-14] 1시간 미만 붉은 표시(short) — 잔소리 같다는
               콩 결정으로 걷었습니다. 궁금하면 칸을 눌러 돋보기로 봅니다 */
            /* ✔ 유효 출석 (2026-09-21) — m 이 있는 날만 가릅니다.
               없으면(옛 날짜) 예전 모양 그대로 둡니다. */
            /* m 이 있으면 그것이 먼저 — 그날 본인 브라우저가 적은 값이라
               제일 정확합니다. 없으면 원본 구간으로 메꿉니다.
               ★ 원본조차 없는 날은 **모름**으로 둡니다 (0 으로 적으면
                 "잠깐 들렀다" 로 잘못 읽혀요 — 모르는 것과 안 머문 것은 다릅니다). */
            const stay = rec && rec.m != null ? Number(rec.m) || 0
                       : (mins[dk] != null ? Math.round(Number(mins[dk]) || 0) : null);
            if (stay != null) {
              if (stay >= VALID_STAY_MIN) { cls += " full"; validDays++; }
              else cls += " brief";
              /* ✅ 방장이 [인정] 한 날(rec.ok)은 긋지 않습니다 — 자정 넘겨 일한 날 등 */
              if (stay < SHORT_STAY_MIN && dk !== todayKey && !(rec && rec.ok)) cls += " short20";
              tip = ` title="${hhmm(inAt)} 첫 입장 · ${머문글(stay)} 머묾${
                stay >= VALID_STAY_MIN ? " — ✔ 유효 출석" : ` (유효 출석은 ${VALID_STAY_MIN}분부터)`}${
                stay < SHORT_STAY_MIN && dk !== todayKey ? (rec && rec.ok ? (rec.rc ? " · ✅ 자정 재접속 인정" : " · ✅ 방장 인정") : ` · ⛔ ${SHORT_STAY_MIN}분 미만 — 눌러서 인정·취소`) : ""}"`;
            }
            /* 🌸 인사를 빼먹은 날 (2026-10-16 콩) — 분홍. 1시간도 안 머물렀으면(하늘색 조건) 진한 분홍.
               ★ 휴가·개인사정 칸은 위에서 이미 갈렸으니 여기 오지 않습니다(예외).
               ★ 15분도 안 머문 날은 대상이 아닙니다(A안) — 사선만 남아요.
               ★ 오늘 칸은 이 창이 15분을 채운 뒤에야 기록이 생겨서, 그전에는 분홍이 안 칠해집니다. */
            if (greetMiss[n] && greetMiss[n][dk] && !(stay != null && stay < SHORT_STAY_MIN)) {
              cls += " gpk";
              tip = tip ? tip.replace(/"$/, ' · 🌸 인사를 빼먹은 날"')
                        : ` title="${hhmm(inAt)} 첫 입장 · 🌸 인사를 빼먹은 날"`;
            }
          }
          if (dk === todayKey) cls += " today";
          /* 출석한 칸은 눌러서 그날 구간 내역을 볼 수 있습니다 (돋보기) */
          const dig = inAt ? ` data-dig-nick="${n}" data-dig-day="${dk}"` : "";
          /* ★ [2026-08-28 — 콩] 방장은 **더블 클릭**으로 남의 휴가를 켜고 끕니다.
             ---------------------------------------------------------------
             ★ 출석 여부와 상관없이 **모든 날 칸**에 답니다 — 안 나온 날에
               휴가를 찍어 주는 게 이 기능의 본뜻이라서요. 돋보기(dig)는
               예전대로 출석한 칸에만 답니다.
             ★ 운영진에게는 아예 안 답니다. 보안규칙상 users 쓰기는 방장뿐이라
               눌러 봐야 permission denied 만 봅니다. */
          const lv = isOwner ? ` data-leave-nick="${escapeHtml(n)}" data-leave-day="${dk}"` : "";
          if (isOwner) cls += " leave-able";
          cells += `<td class="${cls}"${tip}${dig}${lv}>${txt}</td>`;
        }
        /* ── 규칙 칸 ──
           ★ 남은 날에서 **앞으로 낼 휴가**는 뺍니다. 휴가는 기준에서도
             빠졌으니, 나올 수 있는 날로 세면 두 번 봐주는 셈이 돼요. */
        /* 🎑 이 사람에게 적용되는 연휴 날 (2026-09-13 — 콩)
           ★ 입장 전(beforeN)은 이미 빠졌으니 그 뒤만,
           ★ 휴가·개인사정으로 이미 찍힌 날은 빼지 않습니다 — 두 번 빼면
             기준이 실제보다 더 내려가요. */
        const 명절집합 = new Set(
          (window.holidayDays?.(base.getFullYear(), base.getMonth()) || [])
            .filter(dk => Number(dk.slice(8)) > beforeN)
            .filter(dk => vacs[dk] !== true && leaves[dk] !== true));
        const 명절수 = 명절집합.size;

        /* ★★★ [고침 2026-09-13 — 콩 "오늘 포함해도 18일 남았는데 못 채움으로 떠"]
           ① **오늘도 셉니다.** 오늘은 아직 안 끝난 날이라 지금 들어오면
              출석이 돼요. 이미 오늘 출석한 사람은 attDays 에 들어 있으니
              그때만 건너뜁니다 (두 번 세지 않게).
           ② **연휴는 빼지 않습니다.** 휴가와 달라요 —
                🏖️ 휴가 : "안 나온다" 고 선언한 날
                🎑 연휴 : 기준은 낮아지지만 **나오면 그대로 출석**인 날
              기준(need)에서 뺀 건 **의무**이고, 여기서 세는 건 **기회**입니다.
              연휴를 기회에서까지 빼니, 채울 수 있는 사람에게 🔴 불가가
              떴습니다 (콩이 곰미·자몽에이드 줄에서 잡아냈어요).
           ★ script_mywork.js 도 같은 셈입니다 — 다르면 두 화면이 다른
             말을 합니다. */
        let daysLeft = 0;
        if (isThisMonth) {
          /* ★ 앞달은 todayD 가 0 입니다 ('오늘이 0일인 이번 달'로 셈해요).
             0일부터 돌면 없는 날짜를 하나 세니 1일부터 시작합니다. */
          for (let d = Math.max(1, todayD); d <= daysInMonth; d++) {
            const dk = `${ymKey}-${String(d).padStart(2, "0")}`;
            if (d === todayD && attMonth[dk]?.[n]) continue;   // 오늘 이미 출석
            if (vacs[dk] !== true && leaves[dk] !== true) daysLeft++;
          }
        }
        /* ★ ruleOf 의 식은 손대지 않습니다 — script_mywork.js 와 **글자까지
           같아야** 하는 약속이 있어서요(다르면 멤버 화면과 관리자 화면이
           다른 기준을 말합니다). 대신 넣는 값에 개인사정을 얹습니다:
           쉰 날은 기준에서 빠진다는 점에서 휴가와 셈이 같아요. */
        const r = ruleOf({ daysInMonth, beforeN, vacInMonth: vacDays + leaveDays + 명절수, attended: attDays, daysLeft });

        /* ★★★ [2026-08-30 — 콩] **할인 전 기준**도 함께 냅니다.
           ---------------------------------------------------------------
           처음엔 "개인사정이 하루라도 있으면 순위에서 뺀다" 였습니다.
           그런데 콩이 짚었어요 — "이미 100%인 사람은 억울하지 않을까?"
           맞습니다. 빼야 할 것은 **쉰 사람**이 아니라 **할인 덕을 본
           사람**이었어요. 이 둘은 다릅니다:

             · 15일 쉬어 기준이 9일로 내려갔고, 9일 나옴  → 할인 덕
             · 15일 쉬었는데 **원래 기준 18일을 다 채움** → 순수하게 잘함

           두 번째 사람을 뺄 이유가 없습니다. 아픈 와중에 원래 몫을
           해낸 사람이니까요. 그래서 개인사정을 **안 뺀** 기준을 한 번
           더 내서, 그걸 넘었으면 순위에 그대로 둡니다.
           ★ ruleOf 를 한 번 더 부를 뿐 — 순수 산수, 서버 요청 0.
           ★ 등수도 **할인 전 기준**으로 매깁니다(rateRows.need 가
             원래 기준). 할인 후로 매기면 15일 쉬고 18일 나온 사람이
             200%로 1등을 독차지해, 안 쉬고 18일 나온 사람이 이길
             방법이 없어져요. */
        const 원래 = leaveDays
          ? ruleOf({ daysInMonth, beforeN, vacInMonth: vacDays + 명절수, attended: attDays, daysLeft })
          : r;
        /* ★★ 문턱은 "지금 못 채웠다" 가 아니라 **"남은 날을 다 나와도
           못 채운다"**(state === "bad") 입니다. 달 중간에 att < need 는
           **모두가** 그렇습니다 — 10일에 18일을 채운 사람은 없어요.
           거기서 자르면 쉰 사람만 달 내내 순위 밖에 있게 되어, 콩이
           짚은 억울함이 달 중간으로 옮겨갈 뿐입니다.
           bad 로 자르면 달 중간엔 남들과 똑같이 % 로 서고, 정말 원래
           몫에 못 닿는 것이 확정된 뒤에야 조용한 줄로 갑니다. */
        const 할인덕 = leaveDays > 0 && 원래.state === "bad";

        /* 🏅 출석률 순위가 씁니다 — 표가 이미 센 값 그대로 (다시 안 셈) */
        rateRows.push({
          n, att: attDays,
          need: 원래.need,                 // ★ 등수는 할인 전 기준으로
          state: 원래.state,
          leave: leaveDays > 0,            // 🌿 이름 옆 표식
          out: 할인덕                      // 순위에서 빠지는가
        });
        const 표 = { ok: "✅", maybe: "🟡", bad: "🔴" };
        const 말 = { ok: "달성", maybe: "남은 날로 채울 수 있어요",
                     bad: isThisMonth ? "남은 날을 다 나와도 모자라요" : "미달" };
        const ruleCell =
          `<td class="rule-c ${r.state}" title="기준 ${r.need}일 · ${말[r.state]}">` +
          `${표[r.state]} ${attDays}/${r.need}</td>`;

        /* ── 🏖️ 휴가 칸 (2026-08-17) ──
           "쓴 날 / 이 달 상한". 상한은 입장일에 따라 줄어듭니다.
           ★ 넘친 사람(상한이 줄기 전에 찍어 둔 날)은 붉게만 보입니다 —
             이미 쓴 휴가를 뒤늦게 뺏지는 않아요. */
        const vacCap = vacCapOf({ daysInMonth, beforeN });
        const vacOver = vacDays > vacCap;
        /* ★ 방장이 휴가를 찍을 때 상한을 넘기는지 물어보려면 이 둘이
           필요합니다. 다시 세지 않고 표가 낸 값을 그대로 빌려 씁니다
           (출석률 순위가 rateRows 를 빌려 쓰는 것과 같은 방식). */
        _vac셈[n] = { days: vacDays, cap: vacCap };
        /* 🌿 찍은 뒤 한 줄 알림이 씁니다 (다시 안 셈) */
        _순위셈[n] = { 쉰날: leaveDays, 기준: r.need, 원래: 원래.need, out: 할인덕 };
        const vacCell =
          `<td class="sum-c vac-c${vacOver ? " over" : ""}" title="${
            vacOver ? `상한 ${vacCap}일을 넘겨 찍힌 휴가예요 (상한이 줄기 전에 찍은 날 — 그대로 둡니다)`
                    : `이 달 상한 ${vacCap}일 · 한 달을 꽉 채우면 ${VAC_DAYS}일`
          }${leaveDays ? ` · 🌿 개인사정 ${leaveDays}일` : ""}">${vacDays}/${vacCap}${
            leaveDays ? `<span class="lv-n">🌿${leaveDays}</span>` : ""
          }</td>`;

        /* 이름 옆 [✕] — 탈퇴 인원 삭제. 늘 있지만 아주 옅게, 마우스를 올리면 진해집니다. */
        /* [2026-08-15] 이름 칸을 **열 명씩 묶어** 바탕색을 번갈아 줍니다.
           표가 가로로 길어서, 오른쪽 끝 날짜를 보다가 왼쪽 이름으로
           눈을 되돌리면 한 줄씩 밀려 읽기 쉬웠어요. 열 줄짜리 띠가
           있으면 "위에서 몇 번째 띠" 로 자리를 잡을 수 있습니다. */
        const 띠 = (Math.floor(순번 / 10) % 2) ? " band-b" : " band-a";

        return `<tr>${ruleCell}<td class="name-c${띠}"><span class="nmw">` +
                 `<span class="nm">${escapeHtml(n)}</span>` +
                 /* ✕ 지우기는 방장에게만 — 운영진 화면에는 아예 없습니다 */
                 (isOwner
                   ? `<button type="button" class="del-x" data-del-nick="${escapeHtml(n)}" title="명단에서 지우기">✕</button>`
                   : "") +
               `</span></td>` +
               `<td class="sum-c${validDays ? " has-vd" : ""}" title="나온 날 ${attDays}일${
                   validDays ? ` · 그중 ✔ 유효 출석 ${validDays}일 (${VALID_STAY_MIN}분 넘게 머문 날)` : ""
                 }">${attDays}${
                   validDays ? `<span class="vd-n">✔${validDays}</span>` : ""
                 }</td>${vacCell}${cells}</tr>`;
      }).join("");

      /* 🏅 개근 명단은 그래프를 접어 둬도 맞춥니다 (2026-10-23 — 콩 "그래프를 열어야만 10월이 떠요")
         ---------------------------------------------------------------
         9월 22일에 배지 계산을 "펼쳤을 때만"으로 옮기면서, 같은 블록 안에 있던 명단 적기까지 같이 접혔어요.
         명단은 표가 이미 낸 ✅ 로 거르기만 하니 **서버를 새로 읽을 일이 없습니다**(rateRows 그대로).
         ★ 배지(null)는 건드리지 않아요 — 이미 굳힌 배지는 그대로 둡니다.
         ★ 이름이 달라졌을 때만 서버에 쓰고, 같은 명단이면 서버를 읽지도 않습니다(_명단본값).
         ★ 기다리지 않고(await 없음) 부릅니다 — 표 그리기를 늦추지 않아요. */
      명단굳히기(ymKey, rateRows, null);

      /* =====================================================================
         📊 그래프·배지는 **펼쳤을 때만** (2026-09-22 — 콩)
         ---------------------------------------------------------------------
         ⏱️·🕐 그래프는 멤버별 timeSegs 가 있어야 하고, 🎖️ 배지는 거기에
         멤버당 두 번을 더 읽습니다. 표만 보는 날에는 그 값을 아예 안 읽어요.
         ★ 📈 흐름·✍️ 글자수는 읽은 값으로 그려 공짜지만, 접힌 칸 안에 같이
           들어 있어 보이지도 않으니 함께 건너뜁니다.
         ★ 펼침/접힘은 아래 wrap 의 hidden 으로 갈립니다 — 그리는 일 자체를
           건너뛰는 것이 핵심이에요(그려 놓고 감추면 아낀 게 없습니다).
         ===================================================================== */
      /* ★★★ [고침 2026-09-23 — 콩 "그래프 열기 눌러도 안 닫혀"]
         예전에는 `무거운것`(= 자료를 받았나) 하나로 펼침을 정했습니다.
         그래서 ⏳ 옛 날짜 채우기처럼 **자료만 필요한** 일이 그래프까지
         펼쳐 버렸고, 한 번 펼치면 접을 길이 없었어요.
         이제 둘을 가릅니다 —
             무거운것      … 자료를 쥐고 있는가 (읽었나)
             _펼친달       … 보여 달라고 했는가 (콩의 뜻)
         보여주는 것은 **둘 다** 참일 때뿐입니다. 자료만 받아 두고 접어 두는
         일이 되니, 다시 펼칠 때 서버를 한 번도 안 읽어요. */
      const 펼침 = !!무거운것 && _펼친달.has(ymKey);
      const 접기칸 = el("adm-charts-wrap");
      const 펼침단추 = el("adm-charts-btn");
      const 접기단추 = el("adm-charts-fold-btn");
      if (접기칸) 접기칸.hidden = !펼침;
      if (펼침단추) 펼침단추.hidden = 펼침;
      if (접기단추) 접기단추.hidden = !펼침;

      if (펼침) {
      /* 📈 한 달 흐름 — 위 머리글이 쓰는 값 그대로 (2026-08-16) */
      그래프그리기({ ymKey, daysInMonth, base, cntByDay, totalByDay, isThisMonth, todayD });

      /* ✍️ 한 달 글자수 흐름 (2026-08-16) */
      글자수그래프({ ymKey, daysInMonth, base, wordMonth, nickSet, isThisMonth, todayD });

      /* ⏱️ 한 달 작업 시간 (2026-08-16) — 표가 이미 읽어 둔 minsByNick 그대로 */
      시간그래프({ ymKey, daysInMonth, base, minsByNick, isThisMonth, todayD });

      /* 🕐 시간대별 접속 (2026-08-18) — 같은 timeSegs 의 원본 구간 재활용 */
      시간대그래프({ ymKey, daysInMonth, base, segsByNick, isThisMonth, todayD });

      /* 🏅 출석률 순위 (2026-08-18) — 표가 보는 그 달 기준. ‹ › 를 따라갑니다 */
      출석률순위(rateRows, 앞달);

      /* 🏅 개근 명단 굳히기 (2026-08-22) — 방 배경판이 읽어 갑니다.
         🎖️ [2026-09-07 — 콩] 닉네임 앞 배지도 같은 자리(honors/{달}/badges)에
         함께 굳힙니다 — 카드가 읽어 갑니다. */
      /* 🎖️ [고침 2026-09-22 — 콩] 배지는 **이 달을 처음 그릴 때 한 번만** 뽑습니다.
         ---------------------------------------------------------------
         배지뽑기는 멤버마다 `pomoSessions` 와 `worklog/{닉}/ep` 를 하나씩
         읽습니다 — 쉰두 명이면 **백네 번**이에요. 그런데 이것이 표를 다시
         그릴 때마다 돌고 있었습니다. 🌿 개인사정을 켰다 껐다 할 때마다
         백네 번씩 읽은 셈이라, 콩이 본 봉우리의 큰 몫이 여기였어요.
         ★ 배지는 **지난 달 기록**으로 매겨져 달 안에서는 안 바뀝니다 —
           한 번 굳히면 그 달은 더 볼 일이 없어요.
         ★ 다시 뽑고 싶으면 [🔄 새로 읽기] 를 누르면 됩니다. */
      if (!_굳힌달.has(ymKey)) {
        _굳힌달.add(ymKey);
        const 뽑힌배지 = await 배지뽑기({ ymKey, nicks, rateRows, minsByNick, segsByNick, wordMonth, firstSeen });
        if (뽑힌배지) _배지현황[ymKey] = 뽑힌배지;
        명단굳히기(ymKey, rateRows, 뽑힌배지, _배지규칙);
      }
      /* 🎖️ [2026-11-21 — 콩 "완결러 받은 멤버가 있는지 확인 가능해?"] 이미 뽑아 둔 값을
         그대로 보여 줍니다 — 서버를 더 읽지 않아요. */
      배지현황그리기(ymKey);

      }  /* /펼침 — 여기까지가 그래프·배지 */

      /* ⏳ [2026-09-21] '옛 날짜 채우기' 가 쓸 재료를 남겨 둡니다.
         표가 이미 읽어 둔 값 그대로예요 — 버튼을 눌러도 **서버를 다시 안 읽습니다**
         (휴가 상한이 _vac셈 을, 순위가 rateRows 를 빌려 쓰는 것과 같은 수법). */
      _채울거리 = { ymKey, attMonth, minsByNick, nicks };

      body.classList.remove("adm-msg");
      /* ✔ 유효 출석 범례 (2026-09-21) — 표만 보고는 진한 칸의 뜻을 모릅니다 */
      const 범례 = `<p class="adm-att-legend">
        <span class="lg full">09:20</span> ${VALID_STAY_MIN}분 넘게 머문 <b>✔ 유효 출석</b>
        · <span class="lg brief">09:20</span> 1시간이 안 되게 머문 날
        · <span class="lg gpk">09:20</span> 🌸 인사를 빼먹은 날 (<span class="lg gpk brief">09:20</span> 1시간도 안 머문 진한 분홍)
        · <span class="lg short">╱</span> 붉은 사선 = ${SHORT_STAY_MIN}분도 안 머문 날 (그 날은 인사 규칙 대상이 아니에요)
        · <span class="lg leave">🌿</span> 개인사정 · <span class="lg vac">🏖️</span> 휴가
        · 어느 쪽도 아닌 칸은 머문 기록이 없는 날이에요.
        <br>${무거운것
          ? "옛 날짜는 <b>원본 구간</b>으로 가려 보여 줍니다."
          : "옛 날짜 중 <b>머문 시간이 안 적힌 날</b>은 지금 안 가려져요 — 그 값은 원본 구간에 있는데 접혀 있거든요."}
        <b>[⏳ 옛 날짜 채우기]</b> 를 그 달에서 <b>한 번</b> 눌러 두면 <b>영영</b> 해결됩니다 —
        접어 둔 채로도 보이고, 주간 기록·멤버 달력에도 보여요.
        <br>한 달 <b>${RULE_DAYS}일</b> 규칙은 예전처럼 <b>나온 날</b>로 셉니다 — 유효 출석은 눈으로만 구분해요.
      </p>`;
      body.innerHTML = `<div class="adm-att-scroll"><table class="adm-att-table">${cntRow}${totRow}${head}${rows}</table></div>`;
      /* ❔ [2026-10-06 — 콩] 범례는 표 아래가 아니라 **설명 모음 상자**로 갑니다
         (admin.html 의 #adm-att-help). 상자가 없으면 예전처럼 표 아래에 붙여요. */
      {
        const 자리 = el("adm-att-help-dyn");
        if (자리) 자리.innerHTML = 범례;
        else body.insertAdjacentHTML("beforeend", 범례);
      }
      bindDig(body);
      빼먹은분그리기(자.greetMiss);
    } catch (e) {
      console.warn("[adm attendance]", e);
      body.innerHTML = "불러오지 못했어요.";
    }
  }

  /* =====================================================================
     📈 한 달 흐름 — 총원 · 출석 꺾은선 (2026-08-16)
     ---------------------------------------------------------------------
     [왜 두 줄인가] 출석 8명이 24명 중 8명인지 12명 중 8명인지는 전혀
     다른 이야기입니다. 모수 없이 출석만 보면 판단이 어긋나요. 두 줄이
     벌어지면 "사람은 느는데 안 나온다" 가 눈에 바로 들어옵니다.

     [값] 새로 계산하지 않습니다 — 머리글 두 줄이 쓰는 cntByDay ·
     totalByDay 를 그대로 받습니다. 서버에 더 묻는 것도 없어요.

     [라이브러리 없이] Chart.js 같은 걸 부르면 관리자 페이지가 그만큼
     무거워집니다. 선 두 개 긋는 그림이라 SVG 로 충분해요.

     ★ 앞날은 그리지 않습니다. 아직 안 온 날에 0 으로 뚝 떨어지는 선이
       그려지면 "망했나?" 로 읽혀요.
     ===================================================================== */
  let _차트값 = null;
  let _글자값 = null;
  let _시간값 = null;
  let _시간대값 = null;
  let _차트타이머 = null;
  window.addEventListener("resize", () => {
    clearTimeout(_차트타이머);
    _차트타이머 = setTimeout(() => {
      /* 칸 너비를 재서 그리므로, 창이 바뀌면 다시 그려야 1:1 이 유지됩니다 */
      if (_차트값) { try { 그래프그리기(_차트값); } catch (e) {} }
      if (_글자값) { try { 글자수그래프(_글자값); } catch (e) {} }
      if (_시간값) { try { 시간그래프(_시간값); } catch (e) {} }
      if (_시간대값) { try { 시간대그래프(_시간대값); } catch (e) {} }
    }, 150);
  });

  function 그래프그리기(d) {
    const box = el("adm-att-chart");
    if (!box) return;

    _차트값 = d;                       // 창 크기가 바뀌면 다시 그리려고

    const { ymKey, daysInMonth, base, cntByDay, totalByDay, isThisMonth, todayD } = d;
    const 끝날 = isThisMonth ? Math.min(todayD, daysInMonth) : daysInMonth;
    if (끝날 < 1) { box.innerHTML = ""; return; }

    /* 자 — 총원이 가장 큰 값이라 그걸 기준으로. 10 단위로 올려 잡습니다 */
    let 최대 = 0;
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      최대 = Math.max(최대, totalByDay[k] || 0, cntByDay[k] || 0);
    }
    최대 = Math.max(10, Math.ceil(최대 / 10) * 10);

    /* ★★ [고침 2026-08-16] "진격의 거인 그래프" 를 고칩니다.
       viewBox 를 660 으로 못 박고 width:100% 로 늘였더니, 1400px 짜리
       카드에서 2.12배로 부풀었습니다 — 높이 424px, 글자 10px 이 21px.
       표보다 그래프가 커졌어요.
       이제 **칸 너비를 재서 그 값을 그대로 viewBox 로** 씁니다.
       1 칸 = 1 픽셀이 되니 높이도 글자도 적은 값 그대로예요. */
    const 칸폭 = Math.max(520, Math.round(box.clientWidth || 900));
    const W = 칸폭, H = 200, L = 30, R = 12, T = 16, B = 28;
    const 폭 = W - L - R, 높 = H - T - B;
    const X = (day) => L + (daysInMonth <= 1 ? 0 : (day - 1) / (daysInMonth - 1) * 폭);
    const Y = (v) => T + 높 - (v / 최대) * 높;

    const 점 = (map) => {
      const out = [];
      for (let i = 1; i <= 끝날; i++) {
        const k = `${ymKey}-${String(i).padStart(2, "0")}`;
        out.push(`${X(i).toFixed(1)},${Y(Number(map[k] || 0)).toFixed(1)}`);
      }
      return out.join(" ");
    };

    /* 주말 띠 — 출석이 뚝 떨어져도 놀라지 않게 */
    let 주말 = "";
    for (let i = 1; i <= daysInMonth; i++) {
      const dow = new Date(base.getFullYear(), base.getMonth(), i).getDay();
      if (dow !== 0 && dow !== 6) continue;
      const x0 = X(i) - 폭 / (daysInMonth - 1) / 2;
      주말 += `<rect x="${Math.max(L, x0).toFixed(1)}" y="${T}" width="${(폭 / (daysInMonth - 1)).toFixed(1)}" height="${높}" fill="#F5F1E7"/>`;
    }

    /* 가로 눈금 — 0 · 절반 · 최대 */
    let 눈금 = "";
    [0, 최대 / 2, 최대].forEach(v => {
      눈금 += `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${W - R}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 ? "#DCCFBC" : "#EFE6D8"}" stroke-width="1"/>`
            + `<text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#A0917E">${v}</text>`;
    });

    /* 날짜 눈금 — 1 · 6 · 11 … 다 적으면 표가 됩니다 */
    let 날짜 = "";
    for (let i = 1; i <= daysInMonth; i += 5) {
      const 오늘인가 = isThisMonth && i === todayD;
      날짜 += `<text x="${X(i).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="10.5"
                     fill="${i <= 끝날 ? (오늘인가 ? "#B3372B" : "#A0917E") : "#C9BCA9"}">${i}</text>`;
    }

    const 끝키 = `${ymKey}-${String(끝날).padStart(2, "0")}`;
    const 끝총 = Number(totalByDay[끝키] || 0), 끝출 = Number(cntByDay[끝키] || 0);

    box.innerHTML = `
      <div class="adm-chart-h">
        <span class="adm-chart-t">한 달 흐름</span>
        <span style="flex:1"></span>
        <span class="adm-chart-lg"><i style="background:#B9A88F"></i>총원</span>
        <span class="adm-chart-lg"><i style="background:#B3372B"></i>출석</span>
      </div>
      <p class="adm-chart-sub">${ymKey.replace("-", "년 ")}월${isThisMonth ? ` · 오늘 ${todayD}일` : ""}</p>
      <svg viewBox="0 0 ${W} ${H}" role="img"
           aria-label="${ymKey} 총원과 출석 꺾은선 그래프">
        ${주말}${눈금}
        <polyline fill="none" stroke="#B9A88F" stroke-width="2" stroke-linejoin="round" points="${점(totalByDay)}"/>
        <polyline fill="none" stroke="#B3372B" stroke-width="2" stroke-linejoin="round" points="${점(cntByDay)}"/>
        ${isThisMonth ? `<line x1="${X(끝날).toFixed(1)}" y1="${T}" x2="${X(끝날).toFixed(1)}" y2="${T + 높}"
                               stroke="#B3372B" stroke-width="1" stroke-dasharray="3 3" opacity=".5"/>` : ""}
        <circle cx="${X(끝날).toFixed(1)}" cy="${Y(끝총).toFixed(1)}" r="3" fill="#B9A88F"/>
        <circle cx="${X(끝날).toFixed(1)}" cy="${Y(끝출).toFixed(1)}" r="3.5" fill="#B3372B"/>
        <text x="${(X(끝날) + 12).toFixed(1)}" y="${(Y(끝총) - 3).toFixed(1)}" font-size="11.5" fill="#8A7B68">${끝총}</text>
        <text x="${(X(끝날) + 12).toFixed(1)}" y="${(Y(끝출) + 4).toFixed(1)}" font-size="11.5" fill="#B3372B" font-weight="700">${끝출}</text>
        ${날짜}
      </svg>
      <p class="adm-chart-note">옅은 세로 띠는 주말${isThisMonth ? " · 점선은 오늘 · 오늘 뒤는 아직 안 그립니다" : ""}</p>`;
  }

  /* =====================================================================
     ✍️ 한 달 글자수 흐름 (2026-08-16)
     ---------------------------------------------------------------------
     [왜 개인별 선을 안 긋는가]
     이 방은 처음부터 "순위표처럼 보이지 않게" 만들어 왔습니다 — 글자수
     피드도 일부러 두 줄로 흩어 놨어요. 관리자 화면에 개인별 선을 그으면
     그걸 공유하는 순간 그 원칙이 무너집니다. 적게 쓴 사람이 위축되면
     참여가 늘기는커녕 줄어요. 그래서 **방 전체**와 **몇 명이 적었나**
     두 가지만 봅니다.

     [왜 한 그래프에 두 선을 안 겹치는가]
     글자수는 만 단위, 사람은 열몇 명입니다. 자가 다른 둘을 같은 그림에
     겹치면 **거짓 비교**가 돼요. 글자수는 꺾은선, 사람 수는 아래 얇은
     막대 띠 — 형태를 갈라 둡니다.

     [값] wordlog/{날짜}/{닉}.total 을 그날치 합으로 봅니다.
     명단(nickOwner)에 없는 옛 기록은 뺍니다 — 표와 같은 규칙이에요.
     ===================================================================== */
  /** 1234567 → "1,234,567" — 큰 숫자는 세 자리마다 끊어야 읽힙니다 */
  const comma = (n) => Number(n || 0).toLocaleString("ko-KR");

  function 글자수그래프(d) {
    const box = el("adm-word-chart");
    if (!box) return;
    _글자값 = d;

    const { ymKey, daysInMonth, base, wordMonth, nickSet, isThisMonth, todayD } = d;
    const 끝날 = isThisMonth ? Math.min(todayD, daysInMonth) : daysInMonth;
    if (끝날 < 1) { box.innerHTML = ""; return; }

    /* 날짜별 합계와 참여 인원 */
    const 합 = {}, 사람 = {};
    const 참여자 = new Set();
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      const 그날 = wordMonth[k] || {};
      let sum = 0, n = 0;
      Object.keys(그날).forEach(닉 => {
        if (!nickSet.has(닉)) return;                  // 명단에 없는 옛 기록
        const t = Number(그날[닉]?.total || 0);
        if (t <= 0) return;                            // 0 자는 참여로 안 셉니다
        sum += t; n++; 참여자.add(닉);
      });
      합[k] = sum; 사람[k] = n;
    }

    const 총합 = Object.values(합).reduce((a, b) => a + b, 0);
    const 적은날 = Object.values(합).filter(v => v > 0).length;
    const 평균 = 적은날 ? Math.round(총합 / 적은날) : 0;

    if (!총합) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">한 달 글자수</span></div>
        <p class="adm-chart-sub">아직 이 달에 올라온 글자수가 없어요.</p>`;
      return;
    }

    const 칸폭 = Math.max(520, Math.round(box.clientWidth || 900));
    const W = 칸폭, H = 168, L = 46, R = 12, T = 18;
    const 선바닥 = 108, 막대바닥 = 146;                 // 위: 꺾은선 / 아래: 막대 띠
    const X = (day) => L + (daysInMonth <= 1 ? 0 : (day - 1) / (daysInMonth - 1) * (W - L - R));

    let 최대 = 0; for (let i = 1; i <= 끝날; i++) 최대 = Math.max(최대, 합[`${ymKey}-${String(i).padStart(2, "0")}`] || 0);
    /* 자는 만 단위로 올려 잡습니다 — 3만 7천이면 4만까지 */
    const 단위 = 최대 > 40000 ? 20000 : 10000;
    최대 = Math.max(단위, Math.ceil(최대 / 단위) * 단위);
    const Y = (v) => T + (선바닥 - T) - (v / 최대) * (선바닥 - T);

    let 최대인 = 1; for (let i = 1; i <= 끝날; i++) 최대인 = Math.max(최대인, 사람[`${ymKey}-${String(i).padStart(2, "0")}`] || 0);

    const 만 = (v) => v >= 10000 ? `${Math.round(v / 10000)}만` : String(v);

    /* 주말 띠 */
    let 주말 = "";
    const 한칸 = (W - L - R) / (daysInMonth - 1);
    for (let i = 1; i <= daysInMonth; i++) {
      const dow = new Date(base.getFullYear(), base.getMonth(), i).getDay();
      if (dow !== 0 && dow !== 6) continue;
      주말 += `<rect x="${Math.max(L, X(i) - 한칸 / 2).toFixed(1)}" y="${T}" width="${한칸.toFixed(1)}" height="${선바닥 - T}" fill="#F5F1E7"/>`;
    }

    let 눈금 = "";
    [0, 최대 / 2, 최대].forEach(v => {
      눈금 += `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${W - R}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 ? "#DCCFBC" : "#EFE6D8"}" stroke-width="1"/>`
            + `<text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#A0917E">${만(v)}</text>`;
    });

    let 선 = [];
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      선.push(`${X(i).toFixed(1)},${Y(합[k] || 0).toFixed(1)}`);
    }

    /* 아래 막대 띠 — 그날 글자수를 기록한 멤버 수 */
    let 막대 = "";
    const 막대높 = 막대바닥 - (선바닥 + 12);
    const 막대폭 = Math.max(3, Math.min(9, 한칸 * 0.55));
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      const n = 사람[k] || 0;
      if (!n) continue;
      const h = Math.max(2, (n / 최대인) * 막대높);
      막대 += `<rect x="${(X(i) - 막대폭 / 2).toFixed(1)}" y="${(막대바닥 - h).toFixed(1)}" width="${막대폭.toFixed(1)}" height="${h.toFixed(1)}" fill="#9FE1CB"/>`;
    }

    const 끝키 = `${ymKey}-${String(끝날).padStart(2, "0")}`;

    box.innerHTML = `
      <div class="adm-chart-h">
        <span class="adm-chart-t">한 달 글자수</span>
        <span style="flex:1"></span>
        <span class="adm-chart-lg"><i style="background:#1D9E75"></i>방 전체</span>
        <span class="adm-chart-lg"><i style="background:#9FE1CB"></i>기록한 멤버</span>
      </div>
      <p class="adm-word-sum">
        이 달 <b>${comma(총합)}자</b> · 하루 평균 <b>${comma(평균)}자</b> ·
        <b class="hot">${참여자.size}명</b>이 참여했어요
      </p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ymKey} 방 전체 글자수와 기록한 멤버 수">
        ${주말}${눈금}
        <polyline fill="none" stroke="#1D9E75" stroke-width="2" stroke-linejoin="round" points="${선.join(" ")}"/>
        <circle cx="${X(끝날).toFixed(1)}" cy="${Y(합[끝키] || 0).toFixed(1)}" r="3.5" fill="#1D9E75"/>
        <text x="${(X(끝날) - 8).toFixed(1)}" y="${(Y(합[끝키] || 0) - 8).toFixed(1)}" text-anchor="end"
              font-size="11.5" fill="#0F6E56" font-weight="700">${comma(합[끝키] || 0)}자</text>
        ${isThisMonth ? `<line x1="${X(끝날).toFixed(1)}" y1="${T}" x2="${X(끝날).toFixed(1)}" y2="${막대바닥}"
                               stroke="#B3372B" stroke-width="1" stroke-dasharray="3 3" opacity=".45"/>` : ""}
        <line x1="${L}" y1="${막대바닥}" x2="${W - R}" y2="${막대바닥}" stroke="#DCCFBC" stroke-width="1"/>
        ${막대}
        <text x="${L}" y="${H - 4}" font-size="10.5" fill="#A0917E">글자수 기록한 멤버</text>
      </svg>`;
  }

  /* =====================================================================
     ⏱️ 한 달 작업 시간 (2026-08-16)
     ---------------------------------------------------------------------
     [값] 새로 읽지 않습니다 — 출석부 표가 셀에 시간을 찍으려고 이미
     사람마다 하루치를 구해 뒀어요(minsByNick). 그걸 더하기만 합니다.
     서버 요청 0.

     [왜 "한 사람당" 을 함께 보나]
     총 시간만 보면 **사람이 늘어서** 늘어난 건지 **다들 더 오래 앉아
     있어서** 늘어난 건지 알 수 없습니다. 총 시간이 오르는데 한 사람당은
     그대로면 사람이 는 것, 둘 다 오르면 방이 달아오른 것이에요.
     인원 자체는 위 출석 그래프가 이미 보여주므로 여기서는 안 그립니다.

     ★ 작업 시간은 "자리에 있었던 시간" 입니다. 오래 앉아 있는 게 곧
       잘한 것은 아니에요. 멤버에게 보여줄 때는 "이만큼 같이 있었어요"
       쪽으로 읽히게 두는 게 이 방의 결에 맞습니다.
     ===================================================================== */
  function 시간그래프(d) {
    const box = el("adm-time-chart");
    if (!box) return;
    _시간값 = d;

    const { ymKey, daysInMonth, base, minsByNick, isThisMonth, todayD } = d;
    const 끝날 = isThisMonth ? Math.min(todayD, daysInMonth) : daysInMonth;
    if (끝날 < 1) { box.innerHTML = ""; return; }

    /* 날짜별 합계(분)와 그날 앉아 있던 사람 수 */
    const 합 = {}, 사람 = {};
    Object.keys(minsByNick).forEach(닉 => {
      const per = minsByNick[닉] || {};
      Object.keys(per).forEach(k => {
        const m = Number(per[k] || 0);
        if (m <= 0) return;
        합[k] = (합[k] || 0) + m;
        사람[k] = (사람[k] || 0) + 1;
      });
    });

    let 총분 = 0;
    for (let i = 1; i <= 끝날; i++) 총분 += 합[`${ymKey}-${String(i).padStart(2, "0")}`] || 0;
    if (!총분) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">한 달 작업 시간</span></div>
        <p class="adm-chart-sub">아직 이 달에 쌓인 작업 시간이 없어요.</p>`;
      return;
    }

    const 있는날 = [];
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      if ((합[k] || 0) > 0) 있는날.push(k);
    }
    const 하루평균 = Math.round(총분 / 있는날.length);
    /* 한 사람당 = 그날 앉아 있던 사람으로 나눈 뒤 평균 — 사람 수가 날마다
       달라서, 총분을 총인원으로 한 번에 나누면 붐빈 날에 끌려갑니다 */
    const 인당들 = 있는날.map(k => (합[k] || 0) / Math.max(1, 사람[k] || 1));
    const 인당 = Math.round(인당들.reduce((a, b) => a + b, 0) / 인당들.length);

    const 시간글 = (분) => {
      const h = Math.floor(분 / 60), m = Math.round(분 % 60);
      if (h && m) return `${comma(h)}시간 ${m}분`;
      if (h) return `${comma(h)}시간`;
      return `${m}분`;
    };

    const 칸폭 = Math.max(520, Math.round(box.clientWidth || 900));
    const W = 칸폭, H = 168, L = 46, R = 12, T = 18;
    const 선바닥 = 108, 막대바닥 = 146;
    const X = (day) => L + (daysInMonth <= 1 ? 0 : (day - 1) / (daysInMonth - 1) * (W - L - R));

    let 최대 = 0;
    for (let i = 1; i <= 끝날; i++) 최대 = Math.max(최대, 합[`${ymKey}-${String(i).padStart(2, "0")}`] || 0);
    최대 = Math.max(60, Math.ceil(최대 / 60 / 20) * 20 * 60);      // 20시간 단위로 올림
    const Y = (v) => T + (선바닥 - T) - (v / 최대) * (선바닥 - T);

    let 최대인당 = 1;
    있는날.forEach((k, i) => { 최대인당 = Math.max(최대인당, 인당들[i]); });

    /* 주말 띠 */
    let 주말 = "";
    const 한칸 = (W - L - R) / (daysInMonth - 1);
    for (let i = 1; i <= daysInMonth; i++) {
      const dow = new Date(base.getFullYear(), base.getMonth(), i).getDay();
      if (dow !== 0 && dow !== 6) continue;
      주말 += `<rect x="${Math.max(L, X(i) - 한칸 / 2).toFixed(1)}" y="${T}" width="${한칸.toFixed(1)}" height="${선바닥 - T}" fill="#F5F1E7"/>`;
    }

    let 눈금 = "";
    [0, 최대 / 2, 최대].forEach(v => {
      눈금 += `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${W - R}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 ? "#DCCFBC" : "#EFE6D8"}" stroke-width="1"/>`
            + `<text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#A0917E">${v ? Math.round(v / 60) + "h" : 0}</text>`;
    });

    const 선 = [];
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      선.push(`${X(i).toFixed(1)},${Y(합[k] || 0).toFixed(1)}`);
    }

    /* 아래 막대 띠 — 그날 앉아 있던 사람 한 명당 평균 */
    let 막대 = "";
    const 막대높 = 막대바닥 - (선바닥 + 12);
    const 막대폭 = Math.max(3, Math.min(9, 한칸 * 0.55));
    for (let i = 1; i <= 끝날; i++) {
      const k = `${ymKey}-${String(i).padStart(2, "0")}`;
      if (!(합[k] > 0)) continue;
      const v = (합[k] || 0) / Math.max(1, 사람[k] || 1);
      const h = Math.max(2, (v / 최대인당) * 막대높);
      막대 += `<rect x="${(X(i) - 막대폭 / 2).toFixed(1)}" y="${(막대바닥 - h).toFixed(1)}" width="${막대폭.toFixed(1)}" height="${h.toFixed(1)}" fill="#FAC775"/>`;
    }

    const 끝키 = `${ymKey}-${String(끝날).padStart(2, "0")}`;

    box.innerHTML = `
      <div class="adm-chart-h">
        <span class="adm-chart-t">한 달 작업 시간</span>
        <span style="flex:1"></span>
        <span class="adm-chart-lg"><i style="background:#BA7517"></i>방 전체</span>
        <span class="adm-chart-lg"><i style="background:#FAC775"></i>한 사람당</span>
      </div>
      <p class="adm-word-sum">
        이 달 <b>${시간글(총분)}</b> · 하루 평균 <b>${시간글(하루평균)}</b> ·
        한 사람당 하루 <b class="warm">${시간글(인당)}</b>
      </p>
      <p class="adm-word-sum" style="opacity:.72; font-size:11.5px;">
        ※ 여기는 <b>자리에 있었던 시간</b> 전부예요 — 상태를 안 가립니다(☕휴식·💤자리비움도 들어감).
        카드의 ⏱ 이나 ✨성실 멤버가 세는 <b>작업 시간</b>(🔥빡집중 100% · ⌨️착석 90% · 💡설렁설렁 80% · 📱딴짓 70%)과는 다른 값이에요.
      </p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ymKey} 방 전체 작업 시간과 한 사람당 평균">
        ${주말}${눈금}
        <polyline fill="none" stroke="#BA7517" stroke-width="2" stroke-linejoin="round" points="${선.join(" ")}"/>
        <circle cx="${X(끝날).toFixed(1)}" cy="${Y(합[끝키] || 0).toFixed(1)}" r="3.5" fill="#BA7517"/>
        <text x="${(X(끝날) - 8).toFixed(1)}" y="${(Y(합[끝키] || 0) - 8).toFixed(1)}" text-anchor="end"
              font-size="11.5" fill="#854F0B" font-weight="700">${Math.round((합[끝키] || 0) / 60)}h</text>
        ${isThisMonth ? `<line x1="${X(끝날).toFixed(1)}" y1="${T}" x2="${X(끝날).toFixed(1)}" y2="${막대바닥}"
                               stroke="#B3372B" stroke-width="1" stroke-dasharray="3 3" opacity=".45"/>` : ""}
        <line x1="${L}" y1="${막대바닥}" x2="${W - R}" y2="${막대바닥}" stroke="#DCCFBC" stroke-width="1"/>
        ${막대}
        <text x="${L}" y="${H - 4}" font-size="10.5" fill="#A0917E">한 사람당 평균</text>
      </svg>`;
  }

  /* =====================================================================
     🕐 시간대별 접속 (2026-08-18) — "보통 몇 시에 몇 명이 있나"
     ---------------------------------------------------------------------
     [무엇을 세나] 이 달의 시간 기록(timeSegs)을 시간대별로 접습니다.
     시간대마다 "그 시간에 구간이 걸쳐 있던 사람 수" 를 날마다 세고,
     날수로 나눈 평균이에요. 아무도 없던 날도 0 으로 셈에 넣습니다 —
     "있던 날만" 평균하면 숫자가 부풀어요.

     [오늘은 뺍니다] 오늘은 아직 안 끝나서, 지금 이후 시간이 전부 0 으로
     들어가 평균을 끌어내립니다. 온전한 날만 셉니다.

     [평일/주말 칩] 작가들 패턴이 주말에 다릅니다. 칩을 누르면 그 요일만
     골라 다시 접어요 — 자료는 손에 든 것 그대로, 서버는 안 갑니다.

     [자정 걸친 체류] timeSegs 는 자정에 날짜별로 갈라져 저장되므로
     (0813 커밋), 여기서 따로 자를 것이 없습니다.
     ===================================================================== */
  let _시간대필터 = "all";   // all | wk | we

  function 시간대그래프(d) {
    const box = el("adm-hour-chart");
    if (!box) return;
    _시간대값 = d;

    const { ymKey, daysInMonth, base, segsByNick, isThisMonth, todayD } = d;
    /* 온전히 지나간 날까지만 — 이번 달이면 어제까지 */
    const 끝날 = isThisMonth ? Math.min(todayD - 1, daysInMonth) : daysInMonth;
    if (끝날 < 1) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">시간대별 접속</span></div>
        <p class="adm-chart-sub">하루가 온전히 지나야 그릴 수 있어요.</p>`;
      return;
    }

    /* 날짜 거르기 — 평일/주말 */
    const 날들 = [];
    for (let i = 1; i <= 끝날; i++) {
      const dow = new Date(base.getFullYear(), base.getMonth(), i).getDay();
      const 주말인가 = (dow === 0 || dow === 6);
      if (_시간대필터 === "wk" && 주말인가) continue;
      if (_시간대필터 === "we" && !주말인가) continue;
      날들.push(`${ymKey}-${String(i).padStart(2, "0")}`);
    }
    if (!날들.length) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">시간대별 접속</span></div>
        <p class="adm-chart-sub">아직 이 달에 그런 요일이 없어요.</p>`;
      bind칩(box);
      return;
    }

    /* 시간대마다 사람 수 세기.
       ★ 한 사람이 같은 시간대에 구간을 여러 개 남겨도(쉬었다 다시 시작)
         **한 명**입니다 — 닉마다 그날 덮은 시간대를 Set 으로 모은 뒤 셉니다. */
    const 합 = new Array(24).fill(0);
    날들.forEach(k => {
      const 날시작 = new Date(k + "T00:00:00").getTime();
      Object.keys(segsByNick).forEach(닉 => {
        const segs = (segsByNick[닉] || {})[k];
        if (!segs || !segs.length) return;
        const 덮음 = new Set();
        segs.forEach(sg => {
          let h0 = Math.floor((sg.a - 날시작) / 3600000);
          let h1 = Math.ceil((sg.b - 날시작) / 3600000) - 1;
          h0 = Math.max(0, h0); h1 = Math.min(23, h1);
          for (let h = h0; h <= h1; h++) 덮음.add(h);
        });
        덮음.forEach(h => { 합[h]++; });
      });
    });
    const 평균 = 합.map(v => v / 날들.length);
    const 최댓값 = Math.max(...평균);

    if (!최댓값) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">시간대별 접속</span></div>
        <p class="adm-chart-sub">아직 이 달에 쌓인 시간 기록이 없어요.</p>`;
      bind칩(box);
      return;
    }

    const 피크 = 평균.indexOf(최댓값);
    /* 한산은 낮 시간(6~23시)에서만 — 새벽은 당연히 0이라 정보가 없어요 */
    let 한산 = 6;
    for (let h = 6; h <= 23; h++) if (평균[h] < 평균[한산]) 한산 = h;

    const 칸폭 = Math.max(520, Math.round(box.clientWidth || 900));
    const W = 칸폭, H = 190, L = 30, R = 8, T = 24, B = 26;
    const 위 = Math.max(1, Math.ceil(최댓값));
    const bw = (W - L - R) / 24;
    const Y = (v) => T + (H - T - B) - (v / 위) * (H - T - B);

    let 눈금 = "";
    const 단위 = 위 <= 4 ? 1 : Math.ceil(위 / 4);
    for (let g = 단위; g <= 위; g += 단위) {
      눈금 += `<line x1="${L}" y1="${Y(g).toFixed(1)}" x2="${W - R}" y2="${Y(g).toFixed(1)}" stroke="#EFE6D8" stroke-width="1"/>`
            + `<text x="${L - 5}" y="${(Y(g) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#A0917E">${g}</text>`;
    }

    const 지금h = new Date().getHours();
    let 막대 = "", 라벨 = "";
    평균.forEach((v, h) => {
      const x = L + h * bw;
      const 높이 = Math.max(v > 0 ? 2 : 0, (v / 위) * (H - T - B));
      const 색 = h === 피크 ? "#B3372B" : "#D9A296";
      const 오늘점선 = (isThisMonth && h === 지금h)
        ? ` stroke="#2B2620" stroke-width="1" stroke-dasharray="3 2"` : "";
      막대 += `<rect x="${(x + 1.5).toFixed(1)}" y="${(H - B - 높이).toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${높이.toFixed(1)}" rx="2.5" fill="${색}"${오늘점선}>`
            + `<title>${h}시 ~ ${h + 1}시 · 평균 ${v.toFixed(1)}명</title></rect>`;
      /* [2026-10-07 — 콩] 막대마다 인원을 숫자로. "명" 은 **최대치에만** 붙입니다 (나머지는 숫자만).
         막대가 좁으면(칸 28px 아래) 숫자끼리 겹쳐서, 그때는 예전처럼 최대치만 적어요. */
      if (h === 피크) 라벨 += `<text x="${(x + bw / 2).toFixed(1)}" y="${(H - B - 높이 - 7).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#B3372B" font-weight="700">${v.toFixed(1)}명</text>`;
      else if (v >= 0.05 && bw >= 28) 라벨 += `<text x="${(x + bw / 2).toFixed(1)}" y="${(H - B - 높이 - 5).toFixed(1)}" text-anchor="middle" font-size="10" fill="#8A6A60">${v.toFixed(1)}</text>`;
      if (h % 3 === 0) 라벨 += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#A0917E">${h}시</text>`;
    });

    const 칩 = (id, 글) =>
      `<button type="button" class="adm-hour-chip${_시간대필터 === id ? " on" : ""}" data-hour-f="${id}">${글}</button>`;

    box.innerHTML = `
      <div class="adm-chart-h">
        <span class="adm-chart-t">시간대별 접속</span>
        <span style="flex:1"></span>
        ${칩("all", "전체")}${칩("wk", "평일만")}${칩("we", "주말만")}
      </div>
      <p class="adm-word-sum">
        피크 <b class="warm">${피크}시 (${평균[피크].toFixed(1)}명)</b> ·
        낮 시간 한산 <b>${한산}시 (${평균[한산].toFixed(1)}명)</b> ·
        ${날들.length}일 평균
      </p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ymKey} 시간대별 평균 접속 인원">
        ${눈금}
        <line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#DCCFBC" stroke-width="1"/>
        ${막대}${라벨}
      </svg>
      <p class="adm-chart-note">막대에 마우스를 올리면 정확한 수가 떠요.
        아무도 없던 날도 0으로 셈에 넣은 평균입니다${isThisMonth ? " (오늘은 아직 안 끝나서 뺐어요)" : ""}.</p>`;
    bind칩(box);
  }

  function bind칩(box) {
    box.querySelectorAll("[data-hour-f]").forEach(b => {
      b.addEventListener("click", () => {
        _시간대필터 = b.getAttribute("data-hour-f");
        if (_시간대값) 시간대그래프(_시간대값);
      });
    });
  }

  /* =====================================================================
     🏅 출석률 순위 (2026-08-18 — 연속 출석에서 바꿈)
     ---------------------------------------------------------------------
     [왜 연속이 아니라 비율인가 — 콩]
     이 방의 규칙은 "한 달 18일 출석"이지 "매일 출석"이 아닙니다.
     연속 출석 순위는 규칙에 없는 것(매일)을 부추겨서 취지와 어긋났어요.
     그리고 기준이 사람마다 다릅니다 — 늦게 들어온 사람은 12일, 휴가 낸
     사람은 그만큼 낮아진 기준. 그래서 **날수가 아니라 비율**로 세웁니다.

       출석률 = 출석한 날 ÷ 자기 기준(need)   — 100% 넘을 수 있어요

     [재료는 공짜] need·출석일은 출석부 표가 이미 다 계산합니다
     (ruleOf — 규칙 칸과 같은 셈). 여기는 받아서 줄만 세워요.
     그래서 달 넘기기 ‹ › 를 따라 **지난 달 순위**도 그대로 나옵니다.

     [기준이 0인 사람] 이 달에 아직 멤버가 아니었거나(입장 전) 휴가로
     기준이 다 깎인 사람 — 등수를 매길 수 없으니 맨 아래 흐리게.
     ===================================================================== */
  /* =====================================================================
     🏅 개근 명단 굳히기 (2026-08-22 — 콩)
     ---------------------------------------------------------------------
     [무엇을 하나]
     방 배경판(오늘 접속 현황 · 지금 방에서) 아래에 "이번 달 의무 출석일을
     채운 분들" 을 느리게 흘려 보여 주기로 했습니다. 그 명단을 여기서
     한 번 적어 둡니다.

     [왜 여기인가 — 안 고른 길들]
     ① 방에 있는 사람마다 각자 계산하기
        전원의 출석·휴가·입장일을 사람 수만큼 읽어야 합니다. 통신량이
        접속자 수에 비례해 늘어요. 무엇보다 ruleOf(의무 출석일 셈)를
        방 쪽에 **한 벌 더 베껴야** 하는데, 두 벌이 되는 순간 언젠가
        어긋납니다. 규칙은 한 곳에만 있어야 해요.
     ② 서버가 매일 계산하기
        서버가 없습니다 (정적 페이지 + RTDB).
     ③ ★ 이 길 — 출석부가 **이미** 낸 답을 그대로 적어 둔다
        위 표가 사람마다 state("ok"/"maybe"/"bad") 를 냈습니다. 그 중
        "ok" 만 모으면 그게 개근 명단이에요. 새로 세는 게 없습니다.
        방 쪽은 이 작은 명단 하나만 읽으면 됩니다.

     [언제 적히나]
     방장이 출석부를 열 때마다. 콩은 하루에도 몇 번씩 새로고침하니
     사실상 실시간입니다.

     [쓸데없는 쓰기를 안 하려고]
     명단이 **달라졌을 때만** 적습니다. 새로고침 백 번 해도 사람이
     안 바뀌었으면 쓰기는 0번이에요.

     [옛 달은 안 건드립니다]
     배경판이 보여 주는 건 이번 달과 지난 달뿐입니다. ‹ 로 옛날을
     들춰 봤다고 그때 명단이 새로 적히지는 않아요.
     ===================================================================== */
  function 달이름(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  function 최근두달() {
    const now = new Date();
    const 지난 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return [달이름(now), 달이름(지난)];
  }

  const _명단본값 = {};   // { "2026-10": 마지막으로 서버와 맞춘 명단 글 } — 같은 명단이면 서버를 안 읽습니다 (2026-10-23)

  async function 명단굳히기(ymKey, rateRows, 배지, 규칙) {
    try {
      /* 옛 달도, 앞달도 지나갑니다 — 최근두달() 은 지난달·이번달 둘뿐이라
         앞달(다음 달)은 여기서 자동으로 걸립니다. 아직 오지 않은 달의
         "개근 명단" 은 말이 안 되니까요. */
      if (!최근두달().includes(ymKey)) return;
      /* 🌿 **할인 덕에** ✅ 가 뜬 사람만 뺍니다 (2026-08-30).
         쉬었더라도 할인 전 기준을 채웠으면 개근이 맞아요 — state 가
         이미 할인 전 기준으로 매겨져 있어서, out 만 걸러내면 됩니다. */
      const 명단 = rateRows.filter(r => r.state === "ok" && r.need > 0 && !r.out)
                          .map(r => r.n)
                          .sort((a, b) => a.localeCompare(b, "ko"));
      /* ★ [2026-10-23 콩] 배지 없이(null) 부르는 "명단만 맞추기"는 지난번과 같은 명단이면 서버를 아예 안 읽습니다. */
      const 명단글 = JSON.stringify(명단);
      if (배지 === null && _명단본값[ymKey] === 명단글) return;
      const 옛 = (await db.ref(`honors/${ymKey}`).once("value")).val() || {};
      const 옛명단 = Array.isArray(옛.list) ? 옛.list : (옛.list ? Object.values(옛.list) : []);
      const 옛배지 = 옛.badges || {};
      /* 배지뽑기가 null 을 주면 "이 달은 안 셌다" 는 뜻입니다 — 그때는
         이미 굳혀 둔 배지를 그대로 둡니다(빈 것으로 덮어쓰면 카드에서
         배지가 사라져요). */
      const 새배지 = (배지 === null) ? 옛배지 : (배지 || {});
      /* 🎚 이 달에 쓴 기준 숫자도 같이 굳힙니다 — 방의 배지 설명 팝업이 "하루 2시간" 같은 구체적인 숫자를 보여 줍니다 */
      const 새규칙 = (배지 === null || !규칙) ? (옛.rules || null) : 규칙;
      if (JSON.stringify(옛명단) === JSON.stringify(명단) &&
          JSON.stringify(옛배지) === JSON.stringify(새배지) &&
          JSON.stringify(옛.rules || null) === JSON.stringify(새규칙)) { _명단본값[ymKey] = 명단글; return; }   // 그대로면 안 씀
      /* 아무도 없으면 노드를 통째로 지웁니다 — 빈 목록을 남겨 두면
         배경판이 "달성자 0명" 칸을 괜히 그립니다.
         ★ 규칙이 list·at 를 요구해서(보안규칙 honors/$ym), 개근이 아무도
           없는 달에는 배지도 못 실립니다 — 달 초라 어차피 배지도 의미가
           없는 때라 그대로 둡니다. */
      if (!명단.length) { await db.ref(`honors/${ymKey}`).remove(); _명단본값[ymKey] = 명단글; return; }
      await db.ref(`honors/${ymKey}`).set({
        list: 명단,
        badges: 새배지,
        ...(새규칙 ? { rules: 새규칙 } : {}),
        at: firebase.database.ServerValue.TIMESTAMP,
        by: (window.myNick || window.ADMIN_NICK || "")
      });
      _명단본값[ymKey] = 명단글;
    } catch (e) { console.warn("[adm honors]", e); }
  }

  /* =====================================================================
     🎖️ 닉네임 앞 배지 (2026-09-07 — 콩 "업적 대신, 관리자 창에서 뽑는
     성실 멤버 같은 기준으로 배지가 하나씩 붙는 시스템")
     ---------------------------------------------------------------------
     그 달 통계로 자동으로 뽑아 honors/{달}/badges/{닉} = ["개근", …] 에
     굳힙니다(위 명단굳히기 와 한 번에). 카드는 **지난 달** 배지를 닉네임
     앞에 답니다(script_realtime.js) — 이번 달은 아직 숫자가 덜 찼으니까요.
     전부 관리자 표가 이미 읽어 둔 값으로 셉니다 — 새로 읽는 건 🍅(사람별
     pomoSessions)와 📚(worklog, 방장만 읽힘)뿐.
       📅 개근    출석률 100% (개근 명단과 같은 기준)
       ⏱ 장인    작업 시간 상위 10 (2026-09-08: 3 → 5, 다른 항목과 같게)
       ✍️ 다작    글자수 상위 10          (콩: "3명은 아쉬워")
       🍅 뽀모왕  뽀모 완주 상위 10
       📚 완결러  그달 Work Log 회차 '마침' 횟수 상위 10 (2026-09-08: 18회 → 15회, 11-21: 5회, 11-28: 횟수 기준을 없애고 상위 10명)
       🦉 올빼미  23~03시 비중이 가장 높은 사람 (달 5시간 이상 앉은 사람 중)
       🌅 아침형  05~09시 비중이 가장 높은 사람 (둘 중 하나만)
       🌱 새싹    그 달에 처음 온 사람이 출석 기준을 채움
     ★ 상위 n 은 값이 0 이면 안 줍니다(아무도 안 한 달에 1등은 없어요).
     ===================================================================== */
  const BADGE_META = {
    "개근":   { e: "📅", t: "개근 — 출석률 100%",          c: "그달 출석률 100% (휴가를 뺀 의무 출석일을 다 채우기)" },
    "이파리": { e: "🌿", t: "이파리 — 2개월 연속 출석 달성", c: "의무 출석일을 두 달 연속 채움 (지난달 + 지지난달)" },
    "장인":   { e: "⏱",  t: "장인 — 작업 시간 달성",     c: "그달 작업 시간이 '의무 출석일 × 하루 기준(기본 2시간)' 이상" },
    "다작":   { e: "✍️", t: "다작 — 글자수 달성",    c: "그달 글자수가 '의무 출석일 × 하루 기준(기본 2000자)' 이상" },
    "뽀모왕": { e: "🍅", t: "뽀모왕 — 뽀모 완주 달성",     c: "그달 뽀모 완주가 '의무 출석일 × 하루 기준(기본 6개)' 이상" },
    "완결러": { e: "📚", t: "완결러 — 회차 마침 달성",      c: "그달 Work Log 회차 '마침'을 1번이라도 함" },
    "인사왕": { e: "🙋‍♂️", t: "인사왕 — 인사한 날 상위",       c: "그달 하루 채팅 7번 이상 보낸 날이 많은 순 상위 20명" },
    "올빼미": { e: "🦉", t: "올빼미 — 밤 23~03시 상위",  c: "밤 23~03시에 쌓은 작업 시간 상위 20명" },
    "아침형": { e: "🌅", t: "아침형 — 아침 05~09시 상위", c: "아침 05~09시에 쌓은 작업 시간 상위 20명" },
    "새싹":   { e: "🌱", t: "새싹 — 첫 달에 출석 기준 달성", c: "들어온 첫 달에 출석 기준을 채우면 (한 번만)" }
  };
  let _배지캐시 = { key: "", 값: null };   // { key: "2026-08|48", 값: {닉:[...]} }

  /* 🎖️ 배지 현황 — 달마다 어떤 배지를 누가 받았는지 한눈에 (2026-11-21)
     카드에만 보이던 것을 관리자 화면에도 보여 줍니다. 값은 배지뽑기가 이미 센 것이라
     서버 요청은 0 입니다. 📚 완결러는 방장 화면에서만 셉니다(worklog 는 방장만 읽힘). */
  function 배지줄그리기(out) {
    const 받은 = {};
    Object.entries(out).forEach(([n, ks]) => (ks || []).forEach(k => { (받은[k] = 받은[k] || []).push(n); }));
    return Object.keys(BADGE_META).map(k => {
      const m = BADGE_META[k];
      const 이름들 = (받은[k] || []).slice().sort((x, y) => x.localeCompare(y, "ko"));
      const 뒤 = 이름들.length
        ? `${이름들.map(escapeHtml).join(" · ")} <span style="opacity:.6">(${이름들.length}명)</span>`
        : `<span style="opacity:.55">아직 없어요</span>`;
      return `<div style="display:flex;gap:10px;padding:5px 0;border-bottom:1px dashed rgba(0,0,0,.08)">
        <span style="flex:0 0 96px;font-weight:800" title="${escapeHtml(m.c)}">${m.e} ${escapeHtml(k)}</span>
        <span style="flex:1;line-height:1.5">${뒤}</span></div>`;
    }).join("");
  }

  function 배지현황그리기(ymKey) {
    const box = el("adm-badge-box");
    if (!box) return;
    const out = _배지현황[ymKey];
    const 제목 = `<div class="adm-chart-h"><span class="adm-chart-t">🎖️ 배지 현황</span></div>`;
    if (!out) {
      box.innerHTML = 제목 + `<p class="adm-chart-sub">배지는 <b>지난달과 이번 달</b>만 계산해요. 이 달은 계산하지 않았어요.</p>`;
      return;
    }
    const 안내 = isOwner ? "" :
      `<p class="adm-chart-sub">📚 완결러·🙋‍♂️ 인사왕은 방장 화면에서만 계산돼요(운영진 화면에서는 비어 보입니다).</p>`;
    /* 🎚 기준 숫자 (방장만 바꿈) — 바꾸면 아래 명단이 바로 다시 셈해져 "몇 명이 받는지" 미리 보입니다 */
    const 규칙 = _배지규칙 || 배지기본;
    const 칸 = [
      ["장인", "하루", "시간"], ["다작", "하루", "자"], ["뽀모왕", "하루", "개"],
      ["완결러", "마침", "회 이상"], ["인사왕", "상위", "명"], ["올빼미", "상위", "명"], ["아침형", "상위", "명"]
    ];
    const 기준판 = isOwner && _배지원값[ymKey] ? `
      <div id="adm-badge-rules" style="margin:6px 0 10px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.04);line-height:2">
        <div style="font-weight:800;margin-bottom:2px">🎚 이 달 기준 <span style="font-weight:400;opacity:.65">(숫자를 바꾸면 아래 명단이 바로 달라져요)</span></div>
        ${칸.map(([k, 앞, 뒤]) => `<span style="display:inline-block;margin-right:12px;white-space:nowrap">${BADGE_META[k].e} ${k} ${앞}
          <input type="number" min="1" step="any" data-br="${k}" value="${규칙[k]}" style="width:64px"> ${뒤}</span>`).join("")}
        <div><button type="button" id="adm-badge-save" class="adm-btn">이 기준으로 확정</button>
        <span id="adm-badge-save-msg" class="adm-chart-sub" style="margin-left:8px">장인·다작·뽀모왕은 <b>의무 출석일 ×</b> 하루 기준이에요</span></div>
      </div>` : "";
    box.innerHTML = 제목 +
      `<p class="adm-chart-sub">${ymKey} 기록 기준 · 본방 카드는 지난달 배지를 닉네임 앞에 달아요</p>` +
      기준판 + `<div id="adm-badge-lines">${배지줄그리기(out)}</div>` + 안내;
    if (!기준판) return;
    const 초안 = () => {
      const r = { ...배지기본 };
      box.querySelectorAll("input[data-br]").forEach(i => { const x = Number(i.value); if (x > 0) r[i.dataset.br] = x; });
      return r;
    };
    box.querySelectorAll("input[data-br]").forEach(i => i.addEventListener("input", () => {
      const lines = el("adm-badge-lines");
      if (lines) lines.innerHTML = 배지줄그리기(배지셈(_배지원값[ymKey], 초안()));
      const m = el("adm-badge-save-msg");
      if (m) m.textContent = "👀 미리보기예요 — 아직 저장 전이에요";
    }));
    el("adm-badge-save")?.addEventListener("click", async () => {
      const m = el("adm-badge-save-msg");
      try {
        const r = 초안();
        await db.ref("config/badgeRules").set(r);
        _배지규칙 = r;
        const 새 = 배지셈(_배지원값[ymKey], r);
        _배지현황[ymKey] = 새;
        _배지캐시 = { key: `${ymKey}|${Object.keys(_배지원값[ymKey].work).length}`, 값: null };
        await 명단굳히기(ymKey, _배지원값[ymKey].rateRows, 새, r);
        if (m) m.textContent = "✅ 저장하고 이 달 배지를 다시 굳혔어요";
      } catch (e) { if (m) m.textContent = "저장하지 못했어요 — 방장 계정인지 확인해 주세요"; }
    });
  }

  /* =====================================================================
     🎖️ 배지 기준 (2026-11-28 개편 — 콩 "순위 느낌 말고 두루두루 활동하는 느낌으로")
     ---------------------------------------------------------------------
     📅개근·🌿이파리·⏱장인·✍️다작·🍅뽀모왕·📚완결러 = **문턱을 넘으면 전원** (상한 없음)
       장인/다작/뽀모왕 = 의무 출석일(r.need) × 하루 기준.  완결러 = 마침 1회 이상.
       🌿 = 이번 달·앞달 둘 다 개근.
     🦉올빼미·🌅아침형 = 그 시간대 작업 시간 상위 N명.   🌱새싹 = 그대로.
     숫자는 config/badgeRules 에 두고(방장만 저장), 관리자 '배지 현황'에서
     미리보기(몇 명 받는지)를 보며 정합니다. 안 정해 두면 아래 기본값.
     ===================================================================== */
  const 배지기본 = { 장인: 2, 다작: 2000, 뽀모왕: 6, 완결러: 1, 올빼미: 20, 아침형: 20, 인사왕: 20 };
  const HI_DAY_MIN = 7;     // 🙋‍♂️ 인사왕 — 하루 채팅 이만큼 이상 보낸 날만 "인사한 날"로 셉니다 (2026-12-06 콩)
  const HI_DAY_CAP = 100;   // 🙋‍♂️ 인사왕·명예 멤버 인사 점수 — 하루 채팅 줄은 100줄까지만 (도배 방지)
  let _배지규칙 = null;
  const _배지원값 = {};   // { 달: 센 값들 } — 미리보기가 서버 없이 다시 셉니다
  async function 배지규칙읽기() {
    if (_배지규칙) return _배지규칙;
    let v = {};
    try { v = (await db.ref("config/badgeRules").once("value")).val() || {}; } catch (e) {}
    _배지규칙 = { ...배지기본 };
    Object.keys(배지기본).forEach(k => { const x = Number(v[k]); if (x > 0) _배지규칙[k] = x; });
    return _배지규칙;
  }
  function 배지셈(원, 규칙) {
    const out = {};
    const 주기 = (n, k) => { (out[n] = out[n] || []).push(k); };
    const 상위 = (값들, n) => Object.entries(값들)
      .filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
    const 개근 = new Set();
    원.rateRows.forEach(r => {
      if (r.state === "ok" && r.need > 0 && !r.out) {
        개근.add(r.n); 주기(r.n, "개근");
        if (원.앞개근 && 원.앞개근.has(r.n)) 주기(r.n, "이파리");
        if (원.firstSeen && String(원.firstSeen[r.n] || "").startsWith(원.ymKey)) 주기(r.n, "새싹");
      }
      if (!(r.need > 0)) return;
      if ((원.work[r.n] || 0) >= 규칙.장인 * 3600000 * r.need) 주기(r.n, "장인");
      if ((원.words[r.n] || 0) >= 규칙.다작 * r.need) 주기(r.n, "다작");
      if ((원.pomo[r.n] || 0) >= 규칙.뽀모왕 * r.need) 주기(r.n, "뽀모왕");
    });
    if (원.완결읽음) Object.entries(원.마침).forEach(([n, c]) => { if (c >= 규칙.완결러 && c > 0) 주기(n, "완결러"); });
    if (원.완결읽음) 상위(원.hi, 규칙.인사왕).forEach(n => 주기(n, "인사왕"));   // 방장 화면에서만 셈
    /* 🦉🌅 한 사람이 둘 다 받지 않습니다 (2026-11-29 콩) — 두 명단 모두에 든 사람은 **순위가 더 높은 쪽만**.
       순위가 같으면 시간을 더 많이 쌓은 쪽, 그것도 같으면 🦉. */
    const 밤전체 = 상위(원.night, 1e9), 아침전체 = 상위(원.morn, 1e9);
    const 밤줄 = 밤전체.slice(0, 규칙.올빼미), 아침줄 = 아침전체.slice(0, 규칙.아침형);
    const 밤몫 = new Set(), 아침몫 = new Set();
    밤줄.forEach((n, i) => {
      const j = 아침줄.indexOf(n);
      if (j < 0 || i < j || (i === j && (원.night[n] || 0) >= (원.morn[n] || 0))) 밤몫.add(n);
    });
    아침줄.forEach((n, j) => {
      const i = 밤줄.indexOf(n);
      if (i < 0 || j < i || (j === i && (원.morn[n] || 0) > (원.night[n] || 0))) 아침몫.add(n);
    });
    /* 빈자리 채우기 (2026-11-29 콩) — 겹쳐서 빠진 만큼, 다음 순위가 올라옵니다.
       이미 어느 쪽이든 받은 사람은 건너뛰고, 두 명단이 한 칸씩 번갈아(다음 순위가 더 높은 쪽 먼저) 채웁니다. */
    let 밤끝 = 밤줄.length, 아침끝 = 아침줄.length;
    const 다음 = (전체, 끝) => { while (끝 < 전체.length && (밤몫.has(전체[끝]) || 아침몫.has(전체[끝]))) 끝++; return 끝; };
    for (;;) {
      const 필요밤 = 밤몫.size < 규칙.올빼미, 필요아침 = 아침몫.size < 규칙.아침형;
      if (필요밤) 밤끝 = 다음(밤전체, 밤끝);
      if (필요아침) 아침끝 = 다음(아침전체, 아침끝);
      const 밤있음 = 필요밤 && 밤끝 < 밤전체.length, 아침있음 = 필요아침 && 아침끝 < 아침전체.length;
      if (!밤있음 && !아침있음) break;
      if (밤있음 && (!아침있음 || 밤끝 < 아침끝 || (밤끝 === 아침끝 && (원.night[밤전체[밤끝]] || 0) >= (원.morn[아침전체[아침끝]] || 0)))) {
        밤몫.add(밤전체[밤끝]); 밤끝++;
      } else { 아침몫.add(아침전체[아침끝]); 아침끝++; }
    }
    밤몫.forEach(n => 주기(n, "올빼미"));
    아침몫.forEach(n => 주기(n, "아침형"));
    const 차례 = Object.keys(BADGE_META);
    Object.keys(out).forEach(n => { out[n] = 차례.filter(k => out[n].includes(k)); });
    return out;
  }

  async function 배지뽑기({ ymKey, nicks, rateRows, minsByNick, segsByNick, wordMonth, firstSeen }) {
    /* ★★★ [다이어트 2026-09-08 — 콩 "어제부터 다운로드가 확 치솟았어"]
       ① **옛 달은 아예 안 셉니다.** 아래에서 사람마다 pomoSessions·worklog 를
          읽는데, 명단굳히기() 는 최근 두 달이 아니면 그 값을 그냥 버립니다.
          출석부에서 ‹ › 로 지난 달을 훑을 때마다 48명 × 두 갈래를 읽고
          버리고 있었어요 — 어제 배지를 만들며 달을 여러 번 넘긴 것이
          그대로 통신량이 됐습니다.
       ② **같은 달을 다시 그릴 때는 방금 센 값을 씁니다.** 표는 휴가를
          찍거나 창을 다시 열 때마다 다시 그려지는데, 그때마다 또 읽을
          이유가 없어요(사람 수가 바뀌면 열쇠가 달라져 다시 셉니다).
       ③ 📚 완결러는 **방장만** 셉니다 — worklog 는 방장·본인만 읽을 수
          있어서, 운영진 화면에서는 48번의 거절된 요청만 오갔습니다. */
    if (!최근두달().includes(ymKey)) return null;
    const 열쇠 = `${ymKey}|${nicks.length}`;
    if (_배지캐시.key === 열쇠 && _배지캐시.값) return _배지캐시.값;
    const 규칙 = await 배지규칙읽기();
    const work = {}, night = {}, morn = {}, words = {}, pomo = {}, 마침 = {}, hi = {};
    try {
      /* ⏱ 장인 · 🦉🌅 — 구간을 15분씩 잘라 시각을 봅니다(자정을 걸쳐도 됨) */
      nicks.forEach(n => {
        let w = 0, nt = 0, mo = 0;
        Object.entries(segsByNick[n] || {}).forEach(([dk, list]) => list.forEach(sg => {
          const ms = sg.b - sg.a;
          w += 작업ms(sg.s, ms, dk);     // 상태별 무게는 방의 공용 셈(작업ms) 그대로 — 날짜별 규칙
          for (let t = sg.a; t < sg.b; t += 900000) {
            const h = new Date(t).getHours();
            const step = Math.min(900000, sg.b - t);
            if (h >= 23 || h < 3) nt += step;
            if (h >= 5 && h < 9) mo += step;
          }
        }));
        work[n] = w; night[n] = nt; morn[n] = mo;
      });
      /* ✍️ 다작 — wordlog/{날}/{닉}.total */
      Object.values(wordMonth || {}).forEach(day => Object.entries(day || {}).forEach(([n, r]) => {
        if (!nicks.includes(n)) return;
        words[n] = (words[n] || 0) + Math.max(0, Number(r?.total || 0));
      }));
      /* 🍅 뽀모왕 — users/{닉}/pomoSessions/{날}.count
         ★ 하루 상한 12개(12×25분=5시간, 작업시간 상한과 같은 잣대) — 타이머만 밤새 돌리는 경우 방지 */
      const POMO_DAY_CAP = 12;
      await Promise.all(nicks.map(async n => {
        try {
          const v = (await db.ref(`users/${n}/pomoSessions`).once("value")).val() || {};
          let c = 0;
          Object.entries(v).forEach(([d, o]) => { if (d.startsWith(ymKey)) c += Math.min(POMO_DAY_CAP, Math.max(0, Number(o?.count || 0))); });
          pomo[n] = c;
        } catch (e) { pomo[n] = 0; }
      }));
      /* 🙋‍♂️ 인사왕 — users/{닉}/useLog/{날}.c (채팅 보낸 줄).
         ★ [2026-12-06 콩] 기준 변경: 하루 7줄(HI_DAY_MIN) 이상 보낸 **날의 수**가 많은 순으로 상위 N명.
           (예전: 하루 100줄까지 친 한 달 합계 순위.) 동점이면 줄 수 합계(하루 100줄까지)가 많은 쪽이 앞 —
           날수는 정수, 줄 합계는 소수점 아래로 넣어 한 숫자로 비교합니다. */
      if (isOwner) await Promise.all(nicks.map(async n => {   // useLog 는 본인·방장만 읽힘
        try {
          const v = (await db.ref(`users/${n}/useLog`).orderByKey().startAt(`${ymKey}-01`).endAt(`${ymKey}-31`).once("value")).val() || {};
          let 날수 = 0, 줄합 = 0;
          Object.values(v).forEach(o => {
            const 줄 = Math.max(0, Number(o && o.c || 0));
            if (줄 >= HI_DAY_MIN) 날수++;
            줄합 += Math.min(HI_DAY_CAP, 줄);
          });
          hi[n] = 날수 > 0 ? 날수 + Math.min(줄합, 99999) / 1e6 : 0;
        } catch (e) { hi[n] = 0; }
      }));
      /* 📚 완결러 — worklog/{닉}/ep 에서 done && doneDay 가 그 달.
         ★ 방장만 읽을 수 있는 자리라, 운영진 화면에서는 아예 묻지 않습니다(마침 이 비어 있음). */
      if (isOwner) {
        await Promise.all(nicks.map(async n => {
          try {
            /* ★ [2026-11-29 콩 "한 명밖에 안 잡혀"] ✓ '마친 것 치우기'를 누르면 회차가 ep → box 로 **이사**합니다(같은 줄 그대로).
               ep 만 읽으면 치워 둔 마침이 전부 빠졌어요 — 둘 다 읽어 id 로 합칩니다. */
            const [e1, e2] = await Promise.all([
              db.ref(`worklog/${n}/ep`).once("value"),
              db.ref(`worklog/${n}/box`).once("value")
            ]);
            const v = { ...(e2.val() || {}), ...(e1.val() || {}) };
            마침[n] = Object.values(v).filter(x => x && x.done && String(x.doneDay || "").startsWith(ymKey)).length;
          } catch (e) {}
        }));
      }
    } catch (e) { console.warn("[adm badges]", e); }
    /* 🌿 이파리 — 앞달 개근 명단(honors/{앞달}/list)이 재료. 이미 굳어 있는 값 한 줄만 읽습니다. */
    let 앞개근 = null;
    try {
      const [yy, mm] = ymKey.split("-").map(Number);
      const pd = new Date(yy, mm - 2, 1);
      const 앞 = `${pd.getFullYear()}-${String(pd.getMonth() + 1).padStart(2, "0")}`;
      const v = (await db.ref(`honors/${앞}/list`).once("value")).val();
      if (v) 앞개근 = new Set(Array.isArray(v) ? v : Object.values(v));
    } catch (e) {}
    const 원 = { ymKey, rateRows, firstSeen, work, night, morn, words, pomo, 마침, hi, 앞개근, 완결읽음: !!isOwner };
    _배지원값[ymKey] = 원;
    const out = 배지셈(원, 규칙);
    /* 순서를 고정해 둡니다 — 카드에 늘 같은 차례로 */
    _배지캐시 = { key: 열쇠, 값: out };
    return out;
  }

  function 출석률순위(rateRows, 앞달) {
    const box = el("adm-streak");
    if (!box) return;

    /* 앞달은 아직 아무도 안 나온 달입니다 — 전원 0% 🔴 로 줄을 세우면
       읽는 사람이 놀랍니다. 기준만 알려 주고 순위는 접습니다.
       ★ 기준(need)은 이미 개인사정만큼 깎여 있어서, 미리 찍어 둔
         병가가 다음 달 기준을 어떻게 바꾸는지 여기서 확인됩니다. */
    if (앞달) {
      const 쉬는이 = rateRows.filter(r => r.leave)   // 앞달은 아직 아무도 안 나와서 out 이 무의미
                            .map(r => r.n).sort((a, b) => a.localeCompare(b, "ko"));
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">🏅 출석률</span></div>
        <p class="adm-chart-sub">아직 오지 않은 달이에요 — 순위는 그 달이 시작되면 나타납니다.</p>` +
        (쉬는이.length
          ? `<p class="adm-chart-note rest">🌿 미리 적어 둔 개인사정 — ${
              쉬는이.map(escapeHtml).join(" · ")}</p>`
          : "");
      return;
    }

    /* 🌿 개인사정으로 하루라도 쉰 사람은 순위에서 뺍니다 (2026-08-30 — 콩).
       기준(need)이 이미 그만큼 내려가 있어서, 사흘 나오고 100% 로 1등을
       하게 됩니다. 아픈 사람을 1등 자리에 올리는 건 격려가 아니에요.
       대신 아래에 한 줄로 조용히 적습니다 — 없는 사람 취급도 아니게. */
    const 쉬는이 = rateRows.filter(r => r.out)
                          .map(r => r.n).sort((a, b) => a.localeCompare(b, "ko"));
    const 쉬는줄 = 쉬는이.length
      ? `<p class="adm-chart-note rest">🌿 사정으로 쉬는 중 — ${
          쉬는이.map(escapeHtml).join(" · ")} <span class="q">(기준이 내려가 있어 순위에서 빼 두었어요)</span></p>`
      : "";

    const rows = rateRows.filter(r => !r.out).map(r => ({
      ...r,
      rate: r.need > 0 ? r.att / r.need : null
    }));
    /* 비율 내림차순 → 같으면 출석일 많은 쪽 → 가나다. 기준 0은 맨 아래 */
    rows.sort((a, b) =>
      ((b.rate !== null) - (a.rate !== null)) ||
      (b.rate - a.rate) || (b.att - a.att) || a.n.localeCompare(b.n, "ko"));

    if (!rows.length || rows[0].rate === null) {
      box.innerHTML = `<div class="adm-chart-h"><span class="adm-chart-t">🏅 출석률</span></div>
        <p class="adm-chart-sub">아직 이 달에 셀 것이 없어요.</p>${쉬는줄}`;
      return;
    }

    const 메달 = ["🥇", "🥈", "🥉"];
    const 상태표 = { ok: `<span class="td ok">✅ 달성</span>`,
                     maybe: `<span class="td wait">🟡 가능</span>`,
                     bad: `<span class="td bad">🔴 위험</span>` };
    const 줄 = (r, i) => {
      const 있음 = r.rate !== null;
      const pct = 있음 ? Math.round(r.rate * 100) : 0;
      const rk = (i < 3 && 있음 && r.rate > 0)
        ? `<span class="rk m">${메달[i]}</span>` : `<span class="rk">${i + 1}</span>`;
      /* 막대는 100% 에서 꽉 참 — 넘긴 만큼은 숫자로 읽습니다.
         (막대까지 늘리면 1등 막대에 맞춰 다른 모두가 쪼그라들어요) */
      const w = 있음 ? Math.min(100, Math.max(pct > 0 ? 6 : 0, pct)) : 3;
      return `<div class="adm-streak-row${있음 ? "" : " dead"}">
        ${rk}<span class="nm">${escapeHtml(r.n)}${
          r.leave ? `<span class="lv-n" title="🌿 개인사정이 있는데도 할인 전 기준을 채웠어요">🌿</span>` : ""}</span>
        <span class="bw"><i style="width:${w}%"></i></span>
        <span class="ct">${있음 ? `${pct}<small>%</small>` : "—"}</span>
        <span class="ct sub">${있음 ? `${r.att}/${r.need}<small>일</small>` : ""}</span>
        ${있음 ? 상태표[r.state] || "" : `<span class="td">기준 없음</span>`}
      </div>`;
    };

    /* 세 칸 (2026-08-18, 두 칸 → 세 칸 — 두 칸일 땐 막대가 길어서
       붉은 줄이 화면을 꽉 채웠습니다 ㅋㅋ. 칸이 좁아지면 막대도 짧아져요).
       n등분은 늘 같은 수법 — 올림으로 나눠 앞칸부터 채웁니다. */
    const 칸수 = 3;
    const 몫 = Math.ceil(rows.length / 칸수);
    const 칸들 = [];
    for (let c = 0; c < 칸수; c++) 칸들.push(rows.slice(c * 몫, (c + 1) * 몫));
    box.innerHTML = `
      <div class="adm-chart-h">
        <span class="adm-chart-t">🏅 출석률</span>
        <span style="flex:1"></span>
        <span class="adm-chart-lg">출석 ÷ 자기 기준 — 기준은 입장일·휴가에 따라 달라요</span>
      </div>
      <div class="adm-streak-cols">
        ${칸들.map((칸, c) =>
          `<div>${칸.map((r, i) => 줄(r, i + c * 몫)).join("")}</div>`).join("")}
      </div>
      <p class="adm-chart-note">막대는 100%에서 꽉 차요 — 기준을 넘긴 분은 숫자로 보세요.
        ✅ 달성 · 🟡 남은 날로 채울 수 있음 · 🔴 남은 날을 다 나와도 모자람.</p>${쉬는줄}`;
  }

  /* ---------------------------------------------- ③-1b 탈퇴 인원 삭제
     출근부 이름 칸의 [✕] 로 부릅니다. 두 번 확인(확인창 + 닉네임 직접 입력)을
     거쳐야 지워집니다. 되돌릴 수 없어요.

     지우는 곳
       users/{닉}                 프로필·투두·목표·timeSegs·timeCur·vacations·
                                  chattyParticipation·idleDetect … 전부
       status/{닉}                접속 상태
       nickOwner/{닉}             닉 도장 — 이걸 지워야 그 닉을 다시 쓸 수 있어요
       attendance/{모든 날짜}/{닉} 출근 기록
       wordlog/{모든 날짜}/{닉}    글자수 기록

     남기는 곳
       messages / messages2 — 지난 발언은 지우지 않습니다.
         한 사람의 말만 빼면 대화 맥락이 끊겨 읽을 수 없게 되니까요.
       wordfeed — push 키라 닉 필드로 하나하나 걸러야 하는데, 그날치만 남고
         금방 사라지는 구조라 굳이 손대지 않습니다.
     ------------------------------------------------------------------- */
  /** 입장일("YYYY-MM-DD")에서 7일 앞 날짜 키. 날짜 모양이 아니면 null(= 통째로 읽기) */
  function 읽기시작일(d) {
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    const t = new Date(d + "T00:00:00Z");
    if (isNaN(t)) return null;
    t.setUTCDate(t.getUTCDate() - 7);
    return t.toISOString().slice(0, 10);
  }

  /** 날짜 키로 된 노드를 시작일부터만 읽습니다. 시작일이 없으면 통째로. */
  function 날짜범위읽기(path, 시작일) {
    const ref = db.ref(path);
    return (시작일 ? ref.orderByKey().startAt(시작일) : ref).once("value");
  }

  async function removeMember(nick) {
    if (!nick) return;
    if (!ownerOnly("멤버를 명단에서 지우는 것")) return;
    if (!confirm(
      `${nick}님을 명단에서 지울까요? 출석·휴가·작업시간·글자수 기록이 모두 삭제되고 되돌릴 수 없어요.\n` +
      `채팅에 남은 지난 말은 그대로 남아요.`
    )) return;

    /* 두 번째 확인 — 오타·실수로 엉뚱한 사람을 지우지 않도록 닉을 직접 적게 합니다 */
    const typed = prompt(`정말 지우려면 아래 닉네임을 똑같이 입력해 주세요.\n\n${nick}`);
    if (typed === null) return;                       // 취소
    if (typed.trim() !== nick) {
      msg("adm-att-msg", "입력한 닉네임이 달라서 지우지 않았어요.", true);
      return;
    }

    msg("adm-att-msg", "지우는 중…");
    try {
      /* nickOwner 를 지우기 전에 uid 를 먼저 읽어 둡니다 —
         지운 뒤에는 이 닉이 누구였는지 알 방법이 없어져요. */
      const uid = (await db.ref("nickOwner/" + nick).once("value")).val();
      void uid;

      /* attendance·wordlog 은 날짜별로 흩어져 있어 읽어서 해당 닉만 골라
         multi-path update 로 한 번에 지웁니다. (날짜마다 remove 하면 요청이 너무 많아요)
         ★ [2026-11-09 콩] 통째로 읽으면 기록이 쌓일수록 무거워져요. 그 닉의
           **입장일(firstSeen) 이후만** 읽습니다 — 입장 전 기록은 있을 수 없으니까요.
           (입장일에서 7일 앞을 여유로 둡니다. 입장일을 모르면 예전처럼 통째로 읽어요.) */
      let 시작일 = null;
      try {
        const fs0 = (await db.ref(`${FIRSTSEEN_PATH}/map/${nick}`).once("value")).val();
        시작일 = 읽기시작일(fs0 || (_firstSeen && _firstSeen[nick]));
      } catch (e) { 시작일 = null; }
      const [attSnap, wlSnap] = await Promise.all([
        날짜범위읽기("attendance", 시작일),
        날짜범위읽기("wordlog", 시작일)
      ]);

      const attUpd = {};
      Object.entries(attSnap.val() || {}).forEach(([day, byNick]) => {
        if (byNick && Object.prototype.hasOwnProperty.call(byNick, nick)) attUpd[`${day}/${nick}`] = null;
      });
      if (Object.keys(attUpd).length) await db.ref("attendance").update(attUpd);
      /* 📌 적어 둔 입장일에서도 지웁니다 (2026-09-21) — 안 지우면 같은 닉으로
         다시 들어왔을 때 **옛 입장일**이 따라붙어 "입장 전" 이 잘못 그려져요. */
      try { await db.ref(`${FIRSTSEEN_PATH}/map/${nick}`).remove(); } catch (e) {}
      if (_firstSeen) delete _firstSeen[nick];

      const wlUpd = {};
      Object.entries(wlSnap.val() || {}).forEach(([day, byNick]) => {
        if (byNick && Object.prototype.hasOwnProperty.call(byNick, nick)) wlUpd[`${day}/${nick}`] = null;
      });
      if (Object.keys(wlUpd).length) await db.ref("wordlog").update(wlUpd);

      /* ★★★ [넓힘 2026-08-22 — 콩] 이 함수가 만들어진 뒤에 **새 자리들이
         생겼습니다.** 업적·회차 기록·작품 이름·할 일 집계예요. 여기에
         안 더해 두면 사람은 지워졌는데 자취만 서버에 떠돕니다 —
         nickOwner 가 사라져서 **누구 것인지도 알 수 없는 채로.**
         ※ 📮 쪽지(notes·notesOut)는 보안규칙이 주인에게만 열려 있어
           방장도 못 지웁니다. 규칙을 손대야 하는 일이라 남겨 둡니다.
         ★ 자리를 새로 만들 때는 여기도 함께 보세요. */
      const 새자리 = ["achv", "worklog", "workname"];
      for (const p of 새자리) {
        try { await db.ref(`${p}/${nick}`).remove(); } catch (e) { console.warn("[adm remove]", p, e); }
      }
      /* todostat 은 날짜별이라 attendance·wordlog 과 같은 방식으로 */
      try {
        const tsSnap = await 날짜범위읽기("todostat", 시작일);
        const tsUpd = {};
        Object.entries(tsSnap.val() || {}).forEach(([day, byNick]) => {
          if (byNick && Object.prototype.hasOwnProperty.call(byNick, nick)) tsUpd[`${day}/${nick}`] = null;
        });
        if (Object.keys(tsUpd).length) await db.ref("todostat").update(tsUpd);
      } catch (e) { console.warn("[adm remove todostat]", e); }

      await db.ref("users/" + nick).remove();
      await db.ref("status/" + nick).remove();
      await db.ref("nickOwner/" + nick).remove();     // 맨 마지막 — 도장 반납

      await loadAttendance(_attOffset, { 다시읽기: true });
      msg("adm-att-msg", `🗑️ ${nick}님을 지웠어요.`);
    } catch (e) {
      console.warn("[adm removeMember]", e);
      msg("adm-att-msg", "지우지 못했어요 — 보안규칙에 관리자 예외가 들어갔는지 확인해 주세요.", true);
    }
  }

  /* =====================================================================
     🔐 입장 승인 · 🚫 내보내기 (2026-08-11)
     ---------------------------------------------------------------------
     [왜 만들었나]
     모르는 닉네임이 작업방에 들어와 수다방까지 들어왔는데 아무 대꾸가
     없었습니다. 멤버들이 무서워했어요.

     예전에는 **주소만 알면 아무 닉네임이나 새로 만들어** 들어올 수
     있었습니다. 멤버를 늘리기 쉬우라고 그렇게 뒀던 건데, 방이 알려질수록
     그게 구멍이 됩니다.

     [두 칸으로 나눴습니다]
       config/allow/{닉네임} = true   승인 명단 — 여기 있어야 **새로** 만들 수 있음
       config/ban/{닉네임}   = true   내보낸 사람 — 있으면 아무것도 못 함

     [2026-08-17] config 통째는 방장만이고, **allow · ban 두 칸만** 운영진에게
     열려 있습니다. config 를 통으로 열면 운영진이 `config` 를 remove() 해서
     승인 명단과 차단 명단을 한 번에 날릴 수 있었어요 (allow 는 [전부] 로
     되살릴 수 있지만 ban 은 그대로 사라집니다).

     ★ 막는 일은 화면이 아니라 **보안규칙(서버)** 이 합니다. 개발자도구로
       무엇을 하든 안 뚫려요. 여기 화면은 그 명단을 손보는 곳일 뿐입니다.

     [내보내기가 지우기와 다른 점]
     지우기(✕)는 기록까지 없애고 되돌릴 수 없습니다. 내보내기는 **문만
     잠급니다** — 기록은 그대로 두고, 마음이 바뀌면 풀 수 있어요.
     낯선 사람에게 쓸 때는 이쪽이 맞습니다.
     ===================================================================== */
  /* =====================================================================
     🛡️ 운영진 명단 (2026-08-17) — staff/{uid} = 닉네임
     ---------------------------------------------------------------------
     [왜 uid 로 두나]
     닉은 바뀝니다 (0813 에 방장 닉이 그링링🍄 → 링가링🍄 로 바뀌었죠).
     uid 는 계정이 살아 있는 한 그대로고, **보안규칙이 사람을 알아보는
     유일한 이름**이 uid 입니다. 그래서 열쇠는 uid, 값은 사람이 알아보기
     위한 닉네임입니다.

     [그런데 방장은 uid 를 모릅니다]
     콘솔을 열어 찾아오라고 하면 아무도 안 씁니다. 그래서 **닉네임을
     적으면 nickOwner/{닉} 에서 uid 를 대신 찾아** 넣습니다. 명단에
     이름과 uid 앞자리를 같이 보여줘서 나중에 알아볼 수 있게 해요.

     [닉을 바꾼 사람이 있으면]
     명단의 닉 표기는 그때 적힌 이름 그대로 남습니다 (uid 는 그대로라
     권한은 멀쩡해요). 헷갈리면 지웠다 다시 넣으면 됩니다.

     ★ staff 쓰기는 보안규칙에서 **방장 uid 만** 받습니다. 운영진이
       콘솔로 자기 동료를 늘리는 길은 없어요.
     ===================================================================== */
  /* =====================================================================
     👋 입장 인사 (2026-08-20) — config/hello = { text, at }
     ---------------------------------------------------------------------
     걸어 두면 들어오는 사람에게 가운데 큰 카드로 뜹니다. 비우면 안 떠요.
     ★ at 을 함께 적는 이유 — 멤버 쪽이 "하루 한 번" 을 셀 때 이 값으로
       **문구가 바뀌었는지**를 압니다. 바뀌면 그날 다시 한 번 보여줘요.
       그래서 내용이 같아도 [인사 걸기] 를 누르면 다시 돕니다.
     ===================================================================== */
  /* =====================================================================
     ⏳ 옛 날짜의 ✔ 유효 출석 퍼뜨리기 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
     [왜 필요한가]
     머문 시간(attendance 의 m)은 2026-09-21부터 쌓입니다. 그 전 날짜는
     비어 있어요. 그런데 **원본(users/{닉}/timeSegs)은 처음부터 다 남아
     있습니다** — 지우는 손이 아예 없거든요.

     이 표는 그 원본으로 옛 날짜까지 **이미** 가려서 보여 줍니다(위 mins).
     문제는 다른 두 화면이에요:
       · 주간 기록 📅 출석 탭 — 모두가 봅니다. 남의 timeSegs 는 못 읽어요.
       · 나의 작업 달력 — users/{닉}/attend/mins 만 읽습니다.
     둘 다 **원본에 손이 닿지 않는 자리**라, 여기서 셈해 둔 값을 그들이
     읽는 자리에 적어 주는 수밖에 없습니다.

     [안전하게 —]
     ★ **이미 m 이 있는 날은 건드리지 않습니다.** 그날 본인 브라우저가
       적은 값이 언제나 진실이에요.
     ★ **원본이 없는 날은 건너뜁니다.** 0 으로 적으면 "잠깐 들렀다" 로
       잘못 읽혀요 — 모르는 것과 안 머문 것은 다릅니다.
     ★ **출석 도장이 있는 날만** 적습니다. 도장이 없는 날에 m 만 적으면
       보안규칙 검사(at 이 있어야 함)에 걸려 **묶음 전체가 실패**합니다.
     ★ 보고 있는 **그 달만** 합니다. 한 번에 전 기간을 쓰면 되돌리기가
       어렵고, 어차피 달을 넘기며 한 번씩 누르면 됩니다.
     ★ 서버를 **한 번도 다시 안 읽습니다** — 표가 쓰던 값 그대로입니다.
     ===================================================================== */
  async function fillOldStayMins() {
    if (!ownerOnly("옛 날짜 채우기")) return;
    let 거리 = _채울거리;
    /* 📊 [2026-09-22] 채울 재료(원본 구간)는 그래프를 접으면 안 읽습니다.
       접힌 채로 눌러도 되게, 여기서 **한 번 불러온 뒤** 채웁니다.
       ★ [고침 2026-09-23] 예전엔 여기서 _펼친달 에 넣어 버려, 채우기만
         눌렀는데 그래프가 벌컥 펼쳐졌습니다. 이제 `무거운것` 으로 자료만
         부르고 펼치지는 않아요 — 펼칠지 말지는 콩이 단추로 정합니다.
         받아 둔 값은 쥐고 있으니, 이어서 [📊 그래프 보기] 를 눌러도 공짜예요. */
    if (!거리 || !거리.minsByNick || !Object.keys(거리.minsByNick).length) {
      msg("adm-att-fill-msg", "원본 기록을 불러오는 중…");
      await loadAttendance(_attOffset, { 무거운것: true, 다시읽기: true });
      거리 = _채울거리;
    }
    if (!거리) { msg("adm-att-fill-msg", "표를 먼저 불러와 주세요.", true); return; }

    const { ymKey, attMonth, minsByNick, nicks } = 거리;
    const 묶음 = {};          // attendance 한 번에
    const 사람별 = {};        // users/{닉}/attend/mins 사람마다 한 번씩
    let 칸 = 0;

    nicks.forEach(n => {
      const mins = minsByNick[n] || {};
      Object.keys(mins).forEach(dk => {
        if (!dk.startsWith(ymKey)) return;
        const rec = attMonth[dk]?.[n];
        if (!rec || !(rec.firstAt || rec.at)) return;   // 도장이 없는 날은 안 적습니다
        if (rec.m != null) return;                      // 이미 있으면 그대로 둡니다
        const 분 = Math.round(Number(mins[dk]) || 0);
        if (!(분 > 0)) return;                          // 원본이 없거나 0 이면 모름으로 둡니다
        묶음[`${dk}/${n}/m`] = 분;
        (사람별[n] || (사람별[n] = {}))[dk] = 분;
        칸++;
      });
    });

    if (!칸) {
      msg("adm-att-fill-msg", "이 달은 채울 것이 없어요 — 이미 다 있거나, 원본 기록이 없는 날들이에요.");
      return;
    }
    if (!confirm(`${ymKey.replace("-", "년 ")}월 — ${칸}칸을 채울까요?\n\n` +
                 "이미 적혀 있는 날은 건드리지 않아요. 주간 기록과 멤버의 '나의 작업' 달력에도 ✔ 가 보이게 됩니다.")) return;

    msg("adm-att-fill-msg", "채우는 중…");
    try {
      await db.ref("attendance").update(묶음);
      /* 개인 달력이 읽는 자리에도 같은 값을 — 사람마다 한 번씩입니다.
         한 사람이 실패해도 나머지는 갑니다 (달력은 곁다리예요). */
      let 실패 = 0;
      await Promise.all(Object.keys(사람별).map(async n => {
        try { await db.ref(`users/${n}/attend/mins`).update(사람별[n]); }
        catch (e) { 실패++; }
      }));
      msg("adm-att-fill-msg",
          `${칸}칸을 채웠어요.` + (실패 ? ` (달력 쪽 ${실패}명은 실패 — 다시 눌러도 돼요)` : "") +
          " 멤버들은 새로고침하면 보여요.");
      loadAttendance(_attOffset, { 다시읽기: true });   // m 이 바뀌었으니 새로 읽습니다
    } catch (e) {
      msg("adm-att-fill-msg", "채우지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  /* =====================================================================
     🖥️ 화면 공유 제한 (2026-09-21 — 콩)
     ---------------------------------------------------------------------
         config/share = { on, max, maxShare }

     [보안규칙을 안 고쳐도 됩니다]
     config 는 이미 `.read: true` · 쓰기는 방장뿐입니다. 하위 칸을 하나
     더 두는 것이라 콘솔에 붙여넣을 것이 없어요.

     [왜 모두가 읽어야 하나]
     막는 판단은 **각자의 브라우저**가 합니다 (script_share.js). 서버가
     막아 주는 것이 아니라 "지금 몇 명이지?" 를 각자 세어 보는 약속이라,
     그 문턱 숫자는 모두가 읽을 수 있어야 해요.

     ★ 값을 안 적어 두면 멤버 쪽이 코드 기본값(14명 · 5명)을 씁니다.
       그래도 [저장] 을 한 번 눌러 두는 편이 낫습니다 — 나중에 이 칸을
       열었을 때 "무엇이 걸려 있나" 가 서버에 또렷이 남아 있으니까요.
     ★ 방장이 예외라는 말은 이 화면 어디에도 안 적습니다 (콩 2026-09-21).
     ★ [고침 2026-09-21 — 콩] max 는 **켤 때만이 아니라 공유 중에도** 봅니다.
       "이미 켠 사람은 안 끊는다" 로 두면 한산할 때 미리 켜 두는 것이 이득이
       되어, 막으려던 바로 그 시간대가 제일 무거워집니다. maxShare 는
       그대로 켤 때만 봅니다 (다섯이 켜 둔 것은 정상이니까).
     ===================================================================== */
  const SHARE_LIMIT_BASE = { on: true, max: 14, maxShare: 5 };
  /* ★★ script_share.js 에도 **같은 이름·같은 값**으로 있습니다 —
     checks.js 가 둘이 같은지 지킵니다 (다르면 관리자 화면이 말하는 기본값과
     실제로 걸리는 문턱이 어긋나요). */

  function 공유제한그리기(v) {
    const on = el("adm-share-on"), mx = el("adm-share-max"), cp = el("adm-share-cap");
    if (!on || !mx || !cp) return;
    on.checked = (v.on !== false);
    mx.value   = Number(v.max)      > 0 ? Number(v.max)      : SHARE_LIMIT_BASE.max;
    cp.value   = Number(v.maxShare) > 0 ? Number(v.maxShare) : SHARE_LIMIT_BASE.maxShare;
  }

  async function loadShareLimit() {
    if (!el("adm-share-on")) return;
    try {
      const v = (await db.ref("config/share").once("value")).val() || {};
      공유제한그리기(v);
      if (!Object.keys(v).length) {
        msg("adm-share-msg", "아직 정해 둔 값이 없어요 — 지금은 기본값(14명 · 5명)으로 돌아갑니다.");
      }
    } catch (e) { 공유제한그리기({}); }
  }

  async function saveShareLimit() {
    if (!ownerOnly("화면 공유 제한 설정")) return;
    const on = !!el("adm-share-on")?.checked;
    const max = Math.round(Number(el("adm-share-max")?.value));
    const cap = Math.round(Number(el("adm-share-cap")?.value));
    /* 사람이 손으로 적는 칸이라 여기서 한 번 걸러 줍니다 — 0 이나 빈칸이
       들어가면 멤버 쪽이 "0명 이상이면 막기" 로 읽어 아무도 못 켜게 돼요. */
    if (!(max >= 2 && max <= 99))  { msg("adm-share-msg", "접속 인원은 2 ~ 99 사이로 적어 주세요.", true); return; }
    if (!(cap >= 1 && cap <= 30))  { msg("adm-share-msg", "동시 공유는 1 ~ 30 사이로 적어 주세요.", true); return; }
    try {
      await db.ref("config/share").set({ on, max, maxShare: cap, at: Date.now() });
      msg("adm-share-msg", on
        ? `저장했어요 — 접속 ${max}명 이상이면 못 켜고(공유 중이면 1분 뒤 꺼져요), 동시 공유는 ${cap}명까지예요. 지금 방에 있는 분들에게 바로 반영됩니다.`
        : "저장했어요 — 제한을 꺼 두었습니다. 누구나 언제든 켤 수 있어요.");
    } catch (e) {
      msg("adm-share-msg", "저장하지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  function resetShareLimit() {
    공유제한그리기(SHARE_LIMIT_BASE);
    msg("adm-share-msg", "기본값을 넣어 두었어요 — [저장] 을 눌러야 적용돼요.");
  }

  /* 🔄 전원 새로고침 — config/forceReload = {at} (script_reload.js 가 듣습니다) */
  async function sendForceReload() {
    if (!window.confirm("지금 접속 중인 모두의 화면이 바로 새로고침돼요.\n단톡에 미리 공지하셨나요?")) return;
    try {
      await db.ref("config/forceReload").set({ at: Date.now() });
      msg("adm-force-msg", "보냈어요! 접속 중인 분들 화면이 곧 새로고침돼요 🔄");
    } catch (e) {
      msg("adm-force-msg", "보내지 못했어요. 방장 계정이 맞는지 확인해 주세요. " + (e.code || e.message || ""), true);
    }
  }

  /* ⏸ 새 버전 자동 새로고침 멈춤/재개 — config/verPause = { on, at, until } (script_reload.js 가 듣습니다) */
  const VERPAUSE_MAX = 6 * 3600 * 1000;
  function verPauseDraw(v) {
    const on = !!(v && v.on && Number(v.until) > Date.now());
    const b = el("adm-verpause-toggle"); if (!b) return;
    b.textContent = on ? "▶ 새 버전 자동 새로고침 다시 켜기" : "⏸ 새 버전 자동 새로고침 멈추기";
    const t = on ? new Date(Number(v.until)) : null;
    msg("adm-verpause-msg", on ? `멈춘 상태예요 — ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}에 저절로 풀려요.` : "켜져 있어요 (새 버전이 나오면 1시간 뒤 자동 새로고침).");
  }
  async function loadVerPause() {
    try { verPauseDraw((await db.ref("config/verPause").once("value")).val()); } catch (e) {}
  }
  async function toggleVerPause() {
    try {
      const cur = (await db.ref("config/verPause").once("value")).val();
      const on = !!(cur && cur.on && Number(cur.until) > Date.now());
      const next = on ? { on: false, at: Date.now(), until: 0 } : { on: true, at: Date.now(), until: Date.now() + VERPAUSE_MAX };
      await db.ref("config/verPause").set(next);
      verPauseDraw(next);
    } catch (e) {
      msg("adm-verpause-msg", "바꾸지 못했어요. 방장 계정이 맞는지 확인해 주세요. " + (e.code || e.message || ""), true);
    }
  }

  async function loadHello() {
    const ta = el("adm-hello");
    if (!ta) return;
    try {
      const v = (await db.ref("config/hello").once("value")).val();
      ta.value = String(v?.text || "");
    } catch (e) {}
  }

  /* ⏱ 출석 인정 시간 (2026-11-18) — config/attendMin (방장만 씀, 모두 읽음) */
  async function loadAttMin() {
    const i = el("adm-attmin"); if (!i) return;
    try { const v = (await db.ref("config/attendMin").once("value")).val(); if (v) i.value = String(v); } catch (e) {}
  }
  async function saveAttMin() {
    const raw = String(el("adm-attmin")?.value || "").trim();
    const n = raw === "" ? 30 : Number(raw);
    if (!(n >= 1 && n <= 600)) { msg("adm-attmin-msg", "1~600 사이의 분으로 적어 주세요.", true); return; }
    try {
      await db.ref("config/attendMin").set(Math.round(n));
      msg("adm-attmin-msg", `⏱ ${Math.round(n)}분으로 저장했어요. 새로 들어오는 창부터 적용됩니다.`);
    } catch (e) { msg("adm-attmin-msg", "저장하지 못했어요. " + (e.code || e.message || ""), true); }
  }

  async function saveHello() {
    const t = String(el("adm-hello")?.value || "").trim().slice(0, 200);
    if (!t) { msg("adm-hello-msg", "문구를 적어 주세요. (내리려면 [내리기])", true); return; }
    try {
      await db.ref("config/hello").set({ text: t, at: Date.now() });
      msg("adm-hello-msg", "👋 걸었어요. 들어오는 분들에게 오늘 한 번씩 보입니다.");
    } catch (e) {
      msg("adm-hello-msg", "걸지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function clearHello() {
    if (!confirm("입장 인사를 내릴까요? 아무에게도 안 뜨게 됩니다.")) return;
    try {
      await db.ref("config/hello").remove();
      const ta = el("adm-hello"); if (ta) ta.value = "";
      msg("adm-hello-msg", "내렸어요.");
    } catch (e) {
      msg("adm-hello-msg", "내리지 못했어요.", true);
    }
  }

  /* 📌 배경판 공지 (2026-10-07 — 콩) — config/boardNotice = { text, style, at }
     방 쪽은 script_realtime.js 의 공지듣기() 가 듣고 있다가 그 자리에서 고칩니다. */
  const BNOTICE_MAX = 100;   // 60자까지 한 줄 · 넘으면 방에서 두 줄 (2026-11-05 콩 · 50→60자 2026-12-10)
  /** 📌 nn/100자 — 적는 대로 셉니다 (2026-10-07 콩) */
  function 공지글자수() {
    const n = el("adm-bnotice-n");
    if (n) n.textContent = String((el("adm-bnotice")?.value || "").length);
  }
  async function loadBoardNotice() {
    try {
      const v = (await db.ref("config/boardNotice").once("value")).val() || {};
      const t = el("adm-bnotice"); if (t) t.value = String(v.text || "");
      const 모양 = ["A", "B", "C"].includes(v.style) ? v.style : "A";
      const r = document.querySelector(`input[name="adm-bnotice-style"][value="${모양}"]`);
      if (r) r.checked = true;
      공지글자수();
      msg("adm-bnotice-msg", v.text ? "지금 걸려 있는 공지예요." : "");
    } catch (e) {}
  }
  async function saveBoardNotice() {
    if (!ownerOnly("배경판 공지")) return;
    /* [2026-11-23 콩] 엔터로 나눈 줄은 그대로 둡니다(최대 3줄). 줄 안쪽의 겹친 띄어쓰기만 하나로, 빈 줄은 뺍니다. */
    const t = String(el("adm-bnotice")?.value || "").replace(/\r\n?/g, "\n").split("\n")
      .map(x => x.replace(/[ \t\u00a0]+/g, " ").trim()).filter(Boolean).slice(0, 3).join("\n").slice(0, BNOTICE_MAX);
    if (!t) { msg("adm-bnotice-msg", "공지를 적어 주세요. (내리려면 [내리기])", true); return; }
    const style = document.querySelector('input[name="adm-bnotice-style"]:checked')?.value || "A";
    try {
      await db.ref("config/boardNotice").set({ text: t, style, at: Date.now() });
      msg("adm-bnotice-msg", "📌 걸었어요 — 지금 방에 있는 분들에게 바로 보여요.");
    } catch (e) {
      msg("adm-bnotice-msg", "걸지 못했어요. " + (e.code || e.message || ""), true);
    }
  }
  async function clearBoardNotice() {
    if (!ownerOnly("배경판 공지")) return;
    try {
      await db.ref("config/boardNotice").remove();
      const t = el("adm-bnotice"); if (t) t.value = "";
      공지글자수();
      msg("adm-bnotice-msg", "내렸어요.");
    } catch (e) {
      msg("adm-bnotice-msg", "내리지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function loadStaffList() {
    const box = el("adm-staff-list");
    if (!box) return;
    try {
      const v = (await db.ref("staff").once("value")).val() || {};
      const uids = Object.keys(v);
      const 수 = el("adm-staff-count");
      if (수) 수.textContent = uids.length ? `총 ${uids.length}명` : "";

      box.innerHTML = uids.length
        ? uids.map(u => `
            <div class="adm-row">
              <span class="n">${escapeHtml(v[u] || "(이름 없음)")}</span>
              <span class="s" title="${escapeHtml(u)}">${escapeHtml(u.slice(0, 8))}…</span>
              <button class="adm-btn ghost" data-staff-del="${escapeHtml(u)}">내리기</button>
            </div>`).join("")
        : "아직 운영진이 없어요. 아래에 닉네임을 적어 올려 주세요. (방장은 명단에 없어도 늘 들어옵니다)";

      /* 🏷️ 스티커 명단(config/vice)이 어긋나 있으면 여기서 맞춥니다.
         두 곳에 적히는 이상 언젠가는 어긋납니다 — 콘솔로 한쪽만 손댔거나,
         스티커를 적는 중에 연결이 끊겼거나. 대시보드를 열 때마다 조용히
         맞춰 두면 "권한은 있는데 스티커가 없다" 는 일이 안 생겨요.
         ★ 다른 곳이 있을 때만 씁니다 (같으면 아무 요청도 안 보냅니다). */
      const 있어야할 = new Set(uids.map(u => v[u]).filter(Boolean));
      const 지금 = (await db.ref("config/vice").once("value")).val() || {};
      const 고칠것 = {};
      있어야할.forEach(n => { if (지금[n] !== true) 고칠것[n] = true; });
      Object.keys(지금).forEach(n => { if (!있어야할.has(n)) 고칠것[n] = null; });
      if (Object.keys(고칠것).length) await db.ref("config/vice").update(고칠것);
    } catch (e) {
      box.textContent = "불러오지 못했어요.";
    }
  }

  async function addStaff(nickRaw) {
    if (!ownerOnly("운영진 명단 관리")) return;
    const nick = String(nickRaw || "").trim();
    if (!nick) { msg("adm-staff-msg", "닉네임을 적어 주세요.", true); return; }
    if (nick === ADMIN_NICK) {
      msg("adm-staff-msg", "방장은 명단에 없어도 늘 들어와요.", true); return;
    }
    try {
      /* 닉 → uid. 도장이 없으면 아직 방에 들어온 적 없는 사람입니다. */
      const uid = (await db.ref("nickOwner/" + nick).once("value")).val();
      if (!uid) {
        msg("adm-staff-msg", `${nick} — 아직 방에 들어온 적이 없는 닉네임이에요. 메인 방에서 한 번 입장한 뒤에 올려 주세요.`, true);
        return;
      }
      await db.ref("staff/" + uid).set(nick);
      /* 🏷️ 카드에 붙는 부방장 스티커 명단도 함께 (config/vice/{닉}).
         staff 는 uid 열쇠라 일반 멤버가 못 읽습니다 — 카드는 모두가
         보는 것이라 누구나 읽을 수 있는 config 에 이름을 하나 더 적어요. */
      await db.ref("config/vice/" + nick).set(true);
      const inp = el("adm-staff-nick"); if (inp) inp.value = "";
      await loadStaffList();
      msg("adm-staff-msg", `🛡️ ${nick} — 이제 관리 페이지에 들어올 수 있고, 카드에 🏷️ 부방장 스티커가 붙어요. (본인은 다시 로그인해야 반영돼요)`);
    } catch (e) {
      msg("adm-staff-msg", "저장하지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function delStaff(uid) {
    if (!ownerOnly("운영진 명단 관리")) return;
    const name = el("adm-staff-list")?.querySelector(`[data-staff-del="${CSS.escape(uid)}"]`)
                   ?.closest(".adm-row")?.querySelector(".n")?.textContent || uid;
    if (!confirm(`${name} 님을 운영진에서 내릴까요?\n관리 페이지에 못 들어오게 됩니다. (방 이용은 그대로예요)`)) return;
    try {
      await db.ref("staff/" + uid).remove();
      /* 스티커도 같이 뗍니다 — 권한만 내리고 이름표를 남겨 두면
         멤버들은 아직 부방장인 줄 압니다. */
      if (name) await db.ref("config/vice/" + name).remove();
      await loadStaffList();
      msg("adm-staff-msg", `${name} — 운영진에서 내렸어요. (🏷️ 스티커도 뗐어요)`);
    } catch (e) {
      msg("adm-staff-msg", "지우지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function loadAllowList() {
    const box = el("adm-allow-list");
    if (!box) return;
    try {
      const v = (await db.ref("config/allow").once("value")).val() || {};
      const nicks = Object.keys(v).filter(n => v[n] === true).sort();

      /* [2026-08-15] 단추 오른쪽에 승인된 사람 수.
         명단이 길어지면 스크롤 안에 갇혀서 몇 명인지 알 수가 없었어요. */
      const 수 = el("adm-allow-count");
      if (수) 수.textContent = nicks.length ? `총 ${nicks.length}명` : "";

      box.innerHTML = nicks.length
        ? nicks.map(n => `
            <div class="adm-row">
              <span class="n">${escapeHtml(n)}</span>
              <button class="adm-btn ghost" data-allow-del="${escapeHtml(n)}">승인 취소</button>
            </div>`).join("")
        : "아직 승인한 닉네임이 없어요. 아래 [지금 쓰는 닉네임 전부 승인] 을 먼저 눌러 주세요.";
    } catch (e) {
      box.textContent = "불러오지 못했어요.";
    }
  }

  async function addAllow(nickRaw) {
    const nick = String(nickRaw || "").trim();
    if (!nick) { msg("adm-allow-msg", "닉네임을 적어 주세요.", true); return; }
    if (/[.#$/\[\]]/.test(nick)) {
      msg("adm-allow-msg", "닉네임에 . $ # [ ] / 는 쓸 수 없어요.", true); return;
    }
    try {
      await db.ref("config/allow/" + nick).set(true);
      const inp = el("adm-allow-nick"); if (inp) inp.value = "";
      await loadAllowList();
      msg("adm-allow-msg", `✅ ${nick} — 이제 들어올 수 있어요.`);
    } catch (e) {
      msg("adm-allow-msg", "저장하지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function delAllow(nick) {
    if (!nick) return;
    if (!confirm(`${nick} 님의 승인을 취소할까요?\n\n이미 쓰고 있는 분이면 **지금 쓰는 데는 지장이 없습니다** — ` +
                 `닉네임을 처음 만들 때만 보는 명단이라서요.\n완전히 막으려면 [내보내기] 를 쓰세요.`)) return;
    try {
      await db.ref("config/allow/" + nick).remove();
      await loadAllowList();
      msg("adm-allow-msg", `${nick} — 승인을 취소했어요.`);
    } catch (e) {
      msg("adm-allow-msg", "지우지 못했어요.", true);
    }
  }

  /* 지금 쓰이고 있는 닉네임을 통째로 승인 명단에 넣습니다.
     ★ 보안규칙을 올리기 **전에** 눌러야 합니다. 순서가 바뀌면 명단에
       없는 분이 새 기기에서 들어올 때 막힐 수 있어요. */
  async function seedAllow() {
    if (!confirm("지금 쓰이고 있는 닉네임을 전부 승인 명단에 넣을까요?\n(이미 있는 것은 그대로 둡니다)")) return;
    msg("adm-allow-msg", "넣는 중…");
    try {
      const owners = (await db.ref("nickOwner").once("value")).val() || {};
      const upd = {};
      Object.keys(owners).forEach(n => { upd[n] = true; });
      if (!Object.keys(upd).length) { msg("adm-allow-msg", "쓰이고 있는 닉네임이 없어요.", true); return; }
      await db.ref("config/allow").update(upd);
      await loadAllowList();
      msg("adm-allow-msg", `✅ ${Object.keys(upd).length}개 닉네임을 승인했어요.`);
    } catch (e) {
      msg("adm-allow-msg", "넣지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  /* [철거 2026-10-06 — 콩] 🚫 내보내기(loadBanList · addBan · delBan) — 관리자 화면의
     칸을 걷으면서 함께 뺐습니다. ★ 막는 장치는 그대로예요 — config/ban 을 읽는
     script_auth.js · script_realtime.js · 보안규칙은 안 건드렸습니다. 예전에 내보낸
     닉을 풀려면 파이어베이스 콘솔에서 config/ban/{닉} 을 지우세요. */

  // ------------------------------------------------- ③-2 공지
  // [철거 2026-08-14] 머리말 한줄 공지(config/notice) — 자리에 시계가
  // 앉으면서 함께 뺐습니다. 공지는 📢 공지판으로.

  // ------------------------------------------------- ③-2.5 채팅 핀 메시지
  /* script_chat.js 의 setPinnedMessage / removePinnedMessage 와 같은 노드 */
  async function loadPinnedMessage() {
    try {
      const v = (await db.ref("chatMeta/pinned").once("value")).val();
      const input = el("adm-pin-msg-input");
      if (input) input.value = v?.text || "";
    } catch (e) {}
  }
  async function savePinnedMessage() {
    const text = (el("adm-pin-msg-input")?.value || "").trim();
    try {
      if (text) await db.ref("chatMeta/pinned").set({ text, by: myNick, at: Date.now() });
      else await db.ref("chatMeta/pinned").remove();
      msg("adm-pin-msg-msg", text ? "📌 핀을 고정했어요." : "✅ 핀을 내렸어요.");
    } catch (e) {
      msg("adm-pin-msg-msg", "저장하지 못했어요. 연결을 확인해 주세요.", true);
    }
  }
  async function clearPinnedMessage() {
    if (!confirm("핀 메시지를 내릴까요?")) return;
    const input = el("adm-pin-msg-input");
    if (input) input.value = "";
    await savePinnedMessage();
  }

  // ------------------------------------------------- ③-3 채팅
  async function loadHistoryConfig() {
    try {
      const conf = (await db.ref("chatMeta/showHistory").once("value")).val() || {};
      const mode = conf.mode || (conf.enabled === false ? "off" : "on");
      const r = document.querySelector(`input[name="adm-hist"][value="${mode}"]`);
      if (r) r.checked = true;
      el("adm-hist-count").value = Math.max(10, Math.min(300, parseInt(conf.count ?? 100, 10) || 100));
    } catch (e) {}
  }
  /* script_realtime.js 의 applyHistoryConfig 와 같은 데이터 형태 */
  async function applyHistory() {
    const sel = document.querySelector('input[name="adm-hist"]:checked');
    const mode = sel ? sel.value : "on";
    const n = parseInt(el("adm-hist-count")?.value, 10);
    if (!Number.isFinite(n) || n < 10 || n > 300) {
      msg("adm-chat-msg", "표시 개수는 10~300 사이 숫자로 입력해 주세요.", true);
      return;
    }
    if (!confirm(`히스토리 설정을 적용할까요?\n모드: ${mode} · 표시 개수: ${n}개`)) return;
    try {
      await db.ref("chatMeta/showHistory").set({ mode, count: n, updatedBy: myNick || "admin", at: Date.now() });
      msg("adm-chat-msg", "✅ 히스토리 설정을 적용했어요.");
    } catch (e) {
      msg("adm-chat-msg", "적용하지 못했어요.", true);
    }
  }
  /* script_realtime.js 의 clearAllChat 과 같은 순서 */
  async function clearChat() {
    if (!ownerOnly("채팅 통째 삭제")) return;
    if (!confirm("정말 채팅을 모두 삭제할까요? (되돌릴 수 없어요!)")) return;
    try {
      const now = Date.now();
      await db.ref("chatMeta/clearedAt").set(now);
      await db.ref("messages").remove();
      await db.ref("messages").push({ type: "system", msg: "🧹 관리자가 채팅을 전체 삭제했습니다.", time: now });
      msg("adm-chat-msg", "🧹 채팅을 모두 삭제했어요.");
    } catch (e) {
      msg("adm-chat-msg", "삭제하지 못했어요.", true);
    }
  }
  /* [2026-08-30 — 콩] ☕ 수다방을 접으면서 clearChatty() 도 함께 걷었습니다.
     messages2 노드는 접기 전에 이 단추로 비웠고, 보안규칙에서도 뺐어요. */

  // ------------------------------------------------- ③-3.6 🕘 출입 기록
  /* 하루치 입·퇴장을 일어난 순서대로 펼쳐 봅니다.

     [두 곳에서 끌어옵니다 — 정확도가 다릅니다]
       ① attendlog/{날짜}/{pushId} = { n:닉, t:시각, k:"in"|"out" }
          2026-08-07 부터 쌓이는 정밀 기록. 하루에 여러 번 들락거려도
          전부 남고, 창을 그냥 닫아도 서버가 대신 퇴장을 적어 줍니다.
       ② attendance/{날짜}/{닉} = { firstAt, at, leftAt? }
          예전부터 있던 하루 한 줄짜리 기록. 첫 입장과, [나가기] 를
          눌렀을 때의 퇴장만 있습니다.

     ①이 있는 날은 ①만 씁니다. 없는 날(=기능을 넣기 전 날짜)에만 ②로
     대신 그리고, 그 줄은 옅게(is-rough) 칠해 "이건 대략치"라고 알립니다.
     둘을 섞으면 같은 입장이 두 번 나와서 오히려 헷갈립니다. */
  let _logOffset = 0;   // 0 = 오늘, 1 = 어제 …

  function logDayKey(offset) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    return dayKey(d);
  }

  /* =====================================================================
     🔍 출석 칸 돋보기 (2026-08-12)
     ---------------------------------------------------------------------
     "밤 10시에 와서 12시 넘어 나갔는데 1시간 미만이래요" — 이 물음에
     추측 말고 **증거**로 답하려는 창구입니다. 칸을 누르면 그날의 실제
     구간(timeSegs)을 시간표로 보여줍니다.

     ★ 구간 사이 5분 넘게 빈 자리는 **끊김 줄**로 함께 보여줍니다.
       출석 도장·접속자 창은 느슨해서(30분 유예) 접속해 있는 듯 보여도,
       시간은 연결이 살아 있던 구간만 쌓입니다. 크롬이 탭을 재우면
       (메모리 절약 모드) 그 순간부터 비어요 — 접속유지 가이드가 막는
       것이 바로 이것입니다.
     ===================================================================== */
  const SEG_LABEL = { ready: "⌨️ 착석", writing: "🔥 빡집중", focus: "📱 딴짓", multi: "💡 설렁설렁",
                      rest: "☕ 휴식", away: "💤 자리비움" };

  /* ★★ [2026-08-28] 한 칸에 손가락 둘 — 단일 클릭은 돋보기, 더블은 휴가.
     ---------------------------------------------------------------------
     ★ 그냥 두 리스너를 나란히 달면 **더블 클릭 때 돋보기가 먼저 뜹니다**
       (더블은 click 을 두 번 흘리니까요). 그래서 돋보기를 DBL_MS 만큼
       미뤄 두고, 그 사이 dblclick 이 오면 취소합니다.
     ★ 방(나의 작업)의 출석 달력이 쓰는 것과 **같은 손가락**입니다
       (script_mywork.js 의 onClick/onDblClick) — 방장이 두 곳에서 다른
       손놀림을 외울 이유가 없어서요. */
  const DBL_MS = 280;
  let _digTimer = null;

  function bindDig(host) {
    if (host.dataset.digBound === "true") return;
    host.dataset.digBound = "true";
    host.addEventListener("click", (e) => {
      const td = e.target.closest("[data-dig-nick]");
      if (!td) return;
      const nick = td.dataset.digNick, day = td.dataset.digDay;
      clearTimeout(_digTimer);
      _digTimer = setTimeout(() => { openDig(nick, day); }, DBL_MS);
    });
    host.addEventListener("dblclick", async (e) => {
      const td = e.target.closest("[data-leave-nick]");
      if (!td) return;
      clearTimeout(_digTimer);              // 돋보기가 뜨려던 것을 거둡니다
      await toggleLeaveAdmin(td.dataset.leaveNick, td.dataset.leaveDay);
    });
  }

  /* =====================================================================
     🌿 방장이 남의 **개인사정(병가)** 을 켜고 끄기
        (2026-08-28 🏖️ 휴가로 시작 → 2026-08-30 개인사정으로 바꿈 — 콩)
     ---------------------------------------------------------------------
     [왜 바꿨나] 휴가(🏖️)는 **본인이** 🗂️ 나의 작업 달력에서 찍는 것이고,
     한 달 상한이 있습니다. 방장이 대신 찍어 줄 일은 사실 드물었어요.
     정작 필요한 건 다른 것이었습니다 — 아파서, 상을 당해서, 사정이 생겨서
     **길게 쉬는** 경우. 이건 휴가 상한 7일 안에 절대 안 들어갑니다.

     그래서 방장의 더블 클릭은 이제 🌿 개인사정을 찍습니다.
       🏖️ 휴가     본인이 찍음 · 상한 있음 · users/{닉}/vacations
       🌿 개인사정  방장이 찍음 · 상한 없음 · users/{닉}/leaves

     [출석률은 어떻게 되나 — 콩 결정, 2026-08-30]
       ① 기준(need)을 깎습니다. 쉰 날은 나올 수 없었던 날이니까요.
          휴가와 같은 자리에 얹어 넣습니다(ruleOf 식은 안 건드립니다 —
          script_mywork.js 와 글자까지 같아야 하는 약속).
       ② 🏅 출석률 **순위에서 뺍니다**. 하루라도 개인사정이 있으면요.
          기준이 3일까지 내려간 사람이 3일 나와 100%로 1등을 하면,
          그건 격려가 아니라 조롱에 가깝습니다. 대신 순위 아래에
          "🌿 사정으로 쉬는 중" 한 줄로 조용히 적습니다.
       ③ 개근 명단(honors)에서도 뺍니다 — 같은 이유예요.

     ★★ 상한 확인창은 없습니다. 개인사정에는 상한이 없어서요.
     ★ 운영진은 못 합니다 — users 쓰기는 방장 전용(보안규칙).
       그래서 ownerOnly 로 막고, 칸에 data-leave-* 자체를 안 답니다.
     ★ 하루가 바뀌면 기준·남은 날·입장일·순위·명단이 줄줄이 달라집니다.
       그래서 화면을 손으로 고치지 않고 표를 통째로 다시 그립니다.
     ===================================================================== */
  async function toggleLeaveAdmin(nick, dk) {
    if (!ownerOnly("남의 개인사정을 고치는 것")) return;
    try {
      const ref = db.ref(`users/${nick}/leaves/${dk}`);
      /* 화면 값이 아니라 **서버 값**을 보고 켤지 끌지 정합니다 —
         표를 그린 뒤에 다른 창에서 바뀌었을 수 있어요. */
      const 지금 = (await ref.once("value")).val() === true;

      /* 고치기 **전** 값을 손에 쥐고 갑니다 — 다시 그리고 나면 사라져요.
         이게 있어야 `기준 18→9일` 처럼 **달라진 것**을 말할 수 있습니다. */
      const 전 = _순위셈[nick] || null;

      if (!지금) await ref.set(true);
      else await ref.remove();

      /* 🗃️ 쥐고 있는 자료의 그 칸만 고칩니다 — 이러면 다시 그려도 서버를
         한 번도 안 읽어요. 안 고치면 화면이 옛 값으로 되돌아갑니다. */
      if (_달자료 && _달자료.leaveByNick) {
        const m = _달자료.leaveByNick[nick] || (_달자료.leaveByNick[nick] = {});
        if (지금) delete m[dk]; else m[dk] = true;
      }
      await loadAttendance(_attOffset);
      msg("adm-att-msg", 개인사정한줄({ nick, dk, 뺀건가: 지금, 전, 후: _순위셈[nick] || null }));
    } catch (e) {
      console.warn("[adm toggleLeaveAdmin]", e);
      msg("adm-att-msg", "개인사정을 못 고쳤어요 — 방장 계정인지, 보안규칙에 users/{닉}/leaves 가 있는지 확인해 주세요.", true);
    }
  }

  /* =====================================================================
     🌿 찍은 뒤 한 줄 (2026-08-30 — 콩이 형식을 잡아 줌)
     ---------------------------------------------------------------------
     [왜 고쳤나] 원래는 **아무 때나 똑같이** "이 달 출석률 순위에서는
     빠집니다" 라고 했습니다. 그런데 그건:
       · 할인 전 기준을 채운 사람에게는 **거짓말**이고 (안 빠집니다)
       · 앞달에 찍었을 때도 **거짓말**입니다 (순위 자체가 아직 없어요)
     콩이 잡아 준 형식 — 슬래시로 칸을 나눠서 눈이 안 헤매게:

       🌿 시엘 · 09-12 / 6일 간 개인사정 / 기준 18→17일 / 순위 유지

     네 칸의 뜻: ① 누구를 언제  ② 이 달 통틀어 며칠  ③ 몫이 얼마나
     가벼워졌나  ④ 그래서 순위는. ★ 방장이 정말 궁금한 것은 방금 찍은
     하루가 아니라 "이 사람 이번 달 얼마나 쉬는 거지" 와 "몫이 얼마나
     내려갔지" 라서, 둘을 가운데에 뒀습니다.
     ★ 재료는 전부 표가 이미 센 값(_순위셈) — 서버를 한 번도 더 안 읽어요.
     ===================================================================== */
  function 개인사정한줄({ nick, dk, 뺀건가, 전, 후 }) {
    const 날 = String(dk).slice(5);                 // 2026-09-12 → 09-12
    const 칸 = [`${뺀건가 ? "↩️" : "🌿"} ${nick} · ${날}${뺀건가 ? " 뺌" : ""}`];

    /* ② 이 달 통틀어 며칠 — 0일이면 "없음" 으로 끝냅니다 */
    const 쉰날 = 후 ? 후.쉰날 : 0;
    칸.push(쉰날 > 0 ? `${쉰날}일 간 개인사정` : "개인사정 없음");

    /* ③ 기준 — 안 달라졌으면 화살표 없이 하나만 */
    if (후) {
      칸.push(전 && 전.기준 !== 후.기준
        ? `기준 ${전.기준}→${후.기준}일`
        : `기준 ${후.기준}일`);
    }

    /* ④ 순위 — 개인사정이 하나도 없으면 할 말이 없습니다 */
    if (쉰날 > 0) {
      if (_attOffset < 0) {
        /* 앞달: 순위가 안 보이는 게 고장이 아니라 아직 안 온 달이라서 */
        const b = new Date(); b.setDate(1); b.setMonth(b.getMonth() - _attOffset);
        칸.push(`순위는 ${b.getMonth() + 1}월에`);
      } else if (후) {
        칸.push(후.out ? "순위 제외" : "순위 유지");
      }
    }
    return 칸.join(" / ");
  }

  async function openDig(nick, dk) {
    document.getElementById("adm-dig")?.remove();
    const wrap = document.createElement("div");
    wrap.id = "adm-dig";
    wrap.innerHTML = `<div class="adm-dig-card"><div class="adm-msg">불러오는 중…</div></div>`;
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);

    let segs = [];
    try {
      const v = (await db.ref(`users/${nick}/timeSegs/${dk}`).once("value")).val() || {};
      segs = Object.values(v).filter(s => s && s.b > s.a);
      /* 같은 구간이 두 번 적힌 흉터 — 같은 상태·같은 시작이면 중복.
         끝은 몇 초 어긋나 있으니 긴 쪽만 남깁니다 (합계와 같은 규칙) */
      const best = {};
      segs.forEach(s => {
        const k = `${s.s}|${s.a}`;
        if (!best[k] || s.b > best[k].b) best[k] = s;
      });
      segs = Object.values(best).sort((x, y) => x.a - y.a);
    } catch (e) {}

    let 인정됨 = false, 재접속인정 = false;
    try { 인정됨 = (await db.ref(`attendance/${dk}/${nick}/ok`).once("value")).val() === true; } catch (e) {}
    try { 재접속인정 = 인정됨 && (await db.ref(`attendance/${dk}/${nick}/rc`).once("value")).val() === true; } catch (e) {}
    let 빼먹음 = false;
    try { 빼먹음 = !!(await db.ref(`greetMiss/${nick}/${dk}`).once("value")).val(); } catch (e) {}
    const GAP_MS = 5 * 60 * 1000;
    let total = 0, rows = "", prevEnd = 0;
    segs.forEach(s => {
      /* 앞 구간과의 빈 자리 — 여기가 "시간이 사라진" 자리입니다 */
      if (prevEnd && s.a - prevEnd >= GAP_MS) {
        rows += `<div class="adm-dig-gap">⚠ ${hhmm(prevEnd)} ~ ${hhmm(s.a)}
                 <b>${stayText(s.a - prevEnd)} 끊김</b> — 탭이 잠들었거나 컴퓨터가 꺼져 있던 시간</div>`;
      }
      total += s.b - s.a;
      rows += `<div class="adm-dig-row"><span>${SEG_LABEL[s.s] || s.s}</span>
               <span>${hhmm(s.a)} ~ ${hhmm(s.b)}</span><b>${stayText(s.b - s.a) || "1분 미만"}</b></div>`;
      prevEnd = s.b;
    });

    wrap.querySelector(".adm-dig-card").innerHTML = `
      <div class="adm-dig-head"><b>${nick}</b> · ${dk}
        <button type="button" class="adm-dig-x" onclick="this.closest('#adm-dig').remove()">✕</button></div>
      ${rows || `<div class="adm-msg">이 날 기록된 구간이 없어요 — 출석 도장만 찍히고
                 연결이 바로 끊긴 경우예요.</div>`}
      <div class="adm-dig-sum">쌓인 시간 <b>${stayText(total) || "0분"}</b>
        <span style="font-weight:400; opacity:.7;">— 상태를 안 가린 자리 지킨 시간이에요</span></div>
      ${(isOwner && dk !== dayKey(new Date()) && total < SHORT_STAY_MIN * 60000) ? (인정됨 ? `
      <div class="adm-dig-cancel ok">
        ${재접속인정 ? "✅ 자정을 넘겨 다시 접속해서 자동으로 인정된 날이에요." : "✅ 방장이 인정한 날이에요."}
        <button type="button" class="adm-dig-ok-btn" data-ok="0">인정 풀기</button>
      </div>` : `
      <div class="adm-dig-cancel">
        ⛔ ${SHORT_STAY_MIN}분도 안 머문 날이에요.
        <button type="button" class="adm-dig-ok-btn" data-ok="1">인정</button>
        <button type="button" class="adm-dig-cancel-btn">출석 취소</button>
      </div>`) : ""}
      ${(isOwner && 빼먹음) ? `
      <div class="adm-dig-cancel">
        🌸 인사를 빼먹은 날이에요.
        <button type="button" class="adm-dig-gm-btn">빼먹음 취소</button>
      </div>` : ""}
      <div class="adm-dig-hint">출석 도장·접속자 창은 느슨하지만(30분 유예), 시간은
        <b>연결이 살아 있던 구간</b>만 쌓여요. 끊김이 자주 보이면 그분 브라우저나
        회선 쪽을 의심해 보세요 (접속 유지는 입장하면 저절로 켜져요).</div>`;
    /* ✅ 인정 (2026-10-05 콩) — 11:52 에 들어와 자정 넘겨 새벽까지 쓴 날처럼,
         그날 몫은 짧아도 실제로 일한 경우. attendance/{날}/{닉}.ok = true 만 얹어요
         (update — set 하면 firstAt·m 이 날아갑니다). 사선이 사라집니다. */
    wrap.querySelector(".adm-dig-ok-btn")?.addEventListener("click", async (e) => {
      const 켬 = e.currentTarget.dataset.ok === "1";
      try {
        await db.ref(`attendance/${dk}/${nick}`).update({ ok: 켬 ? true : null });
        wrap.remove();
        await loadAttendance(_attOffset, { 다시읽기: true });
      } catch (err) {
        alert("바꾸지 못했어요. " + (err.code || err.message || ""));
      }
    });
    /* 🌸 빼먹음 취소 (2026-10-16) — 방장만. greetMiss/{닉}/{날} 한 줄만 지웁니다(핑크·횟수가 함께 사라져요). */
    wrap.querySelector(".adm-dig-gm-btn")?.addEventListener("click", async () => {
      if (!confirm(`${nick} 님의 ${dk} "인사 빼먹음"을 취소할까요?\n핑크 칸과 횟수에서 빠집니다.`)) return;
      try {
        await db.ref(`greetMiss/${nick}/${dk}`).remove();
        wrap.remove();
        await loadAttendance(_attOffset, { 다시읽기: true });
      } catch (e) {
        alert("취소하지 못했어요. " + (e.code || e.message || ""));
      }
    });
    /* ⛔ 출석 취소 (2026-10-05 콩) — 방장만. 도장·개인 달력 사본·머문 분을 함께 지웁니다.
       ★ 휴가·개인사정 표시는 건드리지 않아요 (다른 자리). */
    wrap.querySelector(".adm-dig-cancel-btn")?.addEventListener("click", async () => {
      if (!confirm(`${nick} 님의 ${dk} 출석을 취소할까요?\n출석부에서 빠지고, 되돌리려면 손으로 다시 넣어야 해요.`)) return;
      try {
        await db.ref(`attendance/${dk}/${nick}`).remove();
        try { await db.ref(`users/${nick}/attend/days/${dk}`).remove(); } catch (e) {}
        try { await db.ref(`users/${nick}/attend/mins/${dk}`).remove(); } catch (e) {}
        wrap.remove();
        await loadAttendance(_attOffset, { 다시읽기: true });
      } catch (e) {
        alert("취소하지 못했어요. " + (e.code || e.message || ""));
      }
    });
  }

  /* =====================================================================
     🌸 인사 빼먹은 분들 (2026-10-16 콩) — 출석부 바로 아래 관리 박스
     ---------------------------------------------------------------------
     · 빼먹은 분만 올립니다(1회 이상). 인사 잘하는 분은 명단에 안 올라요.
     · 횟수는 10회까지만 표시하고, 10회에 닿으면 "운영진 확인!" 을 붙입니다.
       (내보내기는 운영진이 직접 — 시스템은 세기만 합니다)
     · 기간: 지금 기간이 기본 — 11/1 이후면 11/1 부터, 그 전이면 시행일(10/16)부터.
       [전체 보기] 로 유예 기간 것까지 봅니다.
     ★ 두 날짜는 script_greet.js 의 START_DAY·COUNT_FROM 과 **같아야** 합니다.
     ===================================================================== */
  const GREET_START = "2026-10-16";
  const GREET_COUNT_FROM = "2026-11-01";
  const GREET_CAP = 10;
  let _gmAll = false;
  let _gm자료 = null;
  function 빼먹은분그리기(gm) {
    _gm자료 = gm;
    const box = el("adm-greet-box");
    if (!box) return;
    if (!gm || typeof gm !== "object") { box.innerHTML = ""; return; }
    const 오늘 = dayKey(new Date());
    /* [2026-12-01 콩 "아직 11월 거가 보여"] 인사 규칙은 **한 달에 10회**라, 기간은 이번 달 1일부터 — 달이 바뀌면 저절로 새로 셉니다.
       (시행 전 달은 옛 기준 그대로. 지난 달 것은 [전체 보기] 로 봅니다.) */
    const 이번달1일 = `${오늘.slice(0, 7)}-01`;
    const 기간시작 = 오늘 >= GREET_COUNT_FROM ? 이번달1일 : GREET_START;
    const from = _gmAll ? "0000-00-00" : 기간시작;
    const 글 = (d) => { const [, m, dd] = d.split("-"); return `${+m}/${+dd}`; };
    const rows = Object.keys(gm).map(n => {
      const days = Object.keys(gm[n] || {}).filter(d => d >= from).sort();
      return { n, c: days.length, last: days[days.length - 1] };
    }).filter(r => r.c >= 1)
      .sort((a, b) => b.c - a.c || a.n.localeCompare(b.n, "ko"));
    const 기간글 = _gmAll ? "전체" : `${Number(기간시작.slice(5, 7))}월 (${글(기간시작)} 부터)`;
    box.innerHTML = `
      <div class="adm-greet">
        <div class="adm-greet-h"><b>🌸 인사 빼먹은 분들</b>
          <span class="adm-greet-sub">${기간글} · 1회 이상만 · ${GREET_CAP}회가 상한</span>
          <button type="button" class="adm-btn ghost" id="adm-greet-toggle">${_gmAll ? "지금 기간만" : "전체 보기"}</button>
        </div>
        ${rows.length ? `<table class="adm-greet-table">
          <tr><th>작가</th><th>횟수</th><th>마지막</th></tr>
          ${rows.map(r => `<tr class="${r.c >= GREET_CAP ? "max" : ""}">
            <td class="nm">${r.n}</td>
            <td class="ct">${Math.min(GREET_CAP, r.c)}회${r.c >= GREET_CAP ? " · 운영진 확인!" : ""}</td>
            <td>${글(r.last)}</td></tr>`).join("")}
        </table>` : `<div class="adm-msg">이 기간에는 인사를 빼먹은 분이 없어요 🌸</div>`}
      </div>`;
    box.querySelector("#adm-greet-toggle")?.addEventListener("click", () => {
      _gmAll = !_gmAll;
      빼먹은분그리기(_gm자료);
    });
  }

  function stayText(ms) {
    const m = Math.round(ms / 60000);
    if (m < 1) return "";
    if (m < 60) return `${m}분`;
    const h = Math.floor(m / 60);
    return `${h}시간${m % 60 ? " " + (m % 60) + "분" : ""}`;
  }

  /* 사건 목록 → 화면. 머문 시간은 같은 사람의 in 과 그 뒤 첫 out 을 짝지어 냅니다. */
  function logRowsHtml(events, rough) {
    if (!events.length) {
      return `<div class="adm-msg">이 날은 기록이 없어요.</div>`;
    }
    events.sort((a, b) => a.t - b.t);

    /* 짝짓기 — 같은 닉의 in 을 담아 뒀다가 out 이 오면 꺼내 씁니다 */
    const open = {};
    events.forEach(e => {
      if (e.k === "in") { (open[e.n] = open[e.n] || []).push(e); return; }
      const q = open[e.n];
      if (q && q.length) {
        const start = q.shift();
        e.stay = e.t - start.t;
      }
    });

    const rows = events.map(e => {
      const isIn = e.k === "in";
      return `<div class="adm-log-row${rough ? " is-rough" : ""}">
        <span class="adm-log-t">${hhmm(e.t)}</span>
        <span class="adm-log-k ${isIn ? "in" : "out"}">${isIn ? "→" : "←"}</span>
        <span class="adm-log-n">${escapeHtml(e.n)}</span>
        <span class="adm-log-stay">${isIn ? "" : (e.stay ? stayText(e.stay) + " 머묾" : "")}</span>
      </div>`;
    }).join("");

    const people = new Set(events.map(e => e.n));
    const ins = events.filter(e => e.k === "in").length;
    const outs = events.length - ins;
    return `<div class="adm-log-sum">${people.size}명 · 입장 ${ins}회 · 퇴장 ${outs}회</div>` + rows;
  }

  async function loadAttendLog(offset) {
    _logOffset = Math.max(0, offset);
    const day = logDayKey(_logOffset);
    const body = el("adm-log-body");
    const note = el("adm-log-note");
    const label = el("adm-log-day");
    if (label) label.textContent = day + (_logOffset === 0 ? " (오늘)" : "");
    const nextBtn = el("adm-log-next");
    if (nextBtn) nextBtn.disabled = (_logOffset === 0);
    if (body) body.innerHTML = `<div class="adm-msg">불러오는 중…</div>`;

    try {
      const snap = await db.ref(`attendlog/${day}`).once("value");
      const raw = snap.val() || {};
      const events = Object.values(raw)
        .filter(v => v && v.n && v.t && (v.k === "in" || v.k === "out"))
        .map(v => ({ n: String(v.n), t: Number(v.t), k: v.k }));

      if (events.length) {
        if (body) body.innerHTML = logRowsHtml(events, false);
        if (note) note.textContent =
          "입장 기록이에요 — 3시간 안에 다시 들어온 것은 안 적힙니다 (2026-08-14부터). "
          + "언제까지 있었는지는 출석부의 칸을 눌러(돋보기) 봅니다.";
        return;
      }

      /* 정밀 기록이 없는 날 — 옛 출석 기록으로 대략만 그립니다 */
      const aSnap = await db.ref(`attendance/${day}`).once("value");
      const att = aSnap.val() || {};
      const rough = [];
      Object.entries(att).forEach(([nick, v]) => {
        const inAt = Number(v?.firstAt || v?.at || 0);
        if (inAt) rough.push({ n: nick, t: inAt, k: "in" });
        const outAt = Number(v?.leftAt || 0);
        if (outAt) rough.push({ n: nick, t: outAt, k: "out" });
      });

      if (body) body.innerHTML = logRowsHtml(rough, true);
      if (note) note.textContent = rough.length
        ? "옛 기록이라 대략치예요 — 하루의 첫 입장과, [나가기] 를 누른 퇴장만 있습니다."
        : "";
    } catch (e) {
      console.warn("[adm attendlog]", e);
      if (body) body.innerHTML =
        `<div class="adm-msg">불러오지 못했어요. Firebase 콘솔에 새 보안규칙(attendlog)을 게시했는지 확인해 주세요.</div>`;
      if (note) note.textContent = "";
    }
  }

  function openAttendLog() {
    el("adm-log-modal")?.removeAttribute("hidden");
    loadAttendLog(0);
  }
  function closeAttendLog() {
    el("adm-log-modal")?.setAttribute("hidden", "");
  }

  // ------------------------------------------------- ③-3.8 👥 접속자 명단 미리보기
  /* 지금 접속자 카드를 **새 배치**로 그려 봅니다.

     [무엇이 달라지나]
       지금  : 프사가 위, 상태표가 그 옆, 이름·목표·시간이 아래 한 덩어리
       새 것 : 왼쪽에 프사 + 상태표, 오른쪽에 닉네임 박스(이름·목표·시간)

     [작업방에는 영향이 없습니다]
     styles.css 와 새 배치용 CSS 를 모두 **그림자 뿌리 안**에 넣습니다.
     스타일이 그 안에만 머물러서, 관리자 화면도 작업방도 그대로예요.
     마음에 안 들면 이 함수와 카드를 지우면 끝입니다. */
  const CARD_PREVIEW_CSS = `
    :host { all: initial; }
    .wrap{
      display: grid;
      /* [넓힘 2026-08-09] 오른쪽 닉네임 박스가 **지금 작업방의 닉네임
         박스와 같은 폭**(약 216px)이 되도록 카드를 늘렸습니다.
         96(프사) + 10(사이) + 216(닉네임 박스) + 16(카드 안쪽 여백) ≈ 338 */
      grid-template-columns: repeat(auto-fill, minmax(338px, 1fr));
      gap: 14px;
      padding: 4px 2px 2px;
      font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
    }
    /* ── 새 배치 ── 왼쪽 프사+상태, 오른쪽 닉네임 박스 */
    .user-card.side-lay{ display: flex; flex-direction: column; }
    .user-card.side-lay .card-body{
      display: grid;
      grid-template-columns: 96px minmax(216px, 1fr);
      gap: 10px;
      align-items: start;
    }
    .user-card.side-lay .card-avatar-wrap{ width: 100%; max-width: none; }
    .user-card.side-lay .card-state-row{ justify-content: center; margin-top: 6px; }
    .user-card.side-lay .card-state-ghost{ display: none; }
    /* 오른쪽 — 닉네임 박스가 아래로 내려가지 않고 프사 옆에 섭니다 */
    .user-card.side-lay .card-foot{
      margin: 0;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-height: 100%;
    }
    .user-card.side-lay .card-name{ justify-content: flex-start; }
    .user-card.side-lay .card-goal .goal-line{ text-align: left; }
    .user-card.side-lay .card-meta{ margin-top: auto; }
    .empty{ padding: 20px 4px; color: #6B5F52; font-size: 13.5px; }
  `;

  const ST_LABEL = { idle:"☕휴식☕", ready:"⌨️착석⌨️", writing:"🔥빡집중🔥", focus:"📱딴짓📱",
                     multi:"💡설렁설렁💡", rest:"☕휴식☕", away:"💤자리비움💤" };
  const ST_CLASS = { ready:"ready", writing:"writing", focus:"focus", multi:"multi", rest:"rest", away:"away" };

  /* 닉네임으로 눈사람 배경색을 만듭니다 (작업방 script_profile.js 와 같은 방식) */
  function snowBg(nick) {
    let h = 0;
    for (const ch of String(nick)) h = (h * 31 + ch.codePointAt(0)) % 360;
    return `hsl(${h} 52% 72%)`;
  }

  function fmtWork(ms) {
    const m = Math.round(Math.max(0, Number(ms) || 0) / 60000);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  }

  /* [철거 2026-08-14] 접속자 명단 미리보기(previewCardHtml·openMemberPreview·
     closeMemberPreview) — 그 카드 자리를 ✨ 성실 멤버가 물려받으며 걷었습니다. */

  // ------------------------------------------------- ③-3.8 ⏱ 작업 시간 무게
  /* =====================================================================
     ⏱ 작업 시간 무게 — ★★★ script_timelog.js 의 WORK_WEIGHT 와 **같아야** 합니다
     ---------------------------------------------------------------------
     관리자 페이지(admin.html)는 script_timelog.js 를 싣지 않습니다. 그래서
     어쩔 수 없이 표를 한 벌 더 둡니다 — ADMIN_NICK·ADMIN_PIN 이 두 파일에
     들어 있는 것과 같은 사정이에요.

     ★ 대신 checks.js 가 **두 표를 직접 견줘서** 다르면 실패합니다.
       한쪽만 고치면 방에서 본 숫자와 관리자 돋보기가 조용히 어긋나요.
     ===================================================================== */
  /* 🆕 [2026-12-06 콩] 상태표 개편 — script_timelog.js 의 STATUS_RULE_FROM·두 표와 **같아야** 합니다(체크가 견줍니다).
     STATUS_RULE_FROM 이전 날짜는 옛 무게로 셉니다 — 지난 기록이 줄어들지 않게요. */
  const STATUS_RULE_FROM = "2026-12-07";
  const WORK_WEIGHT_OLD = { ready: 0.9, writing: 1, focus: 1, multi: 1, repair: 0.3 };   /* ready(착석)는 새로 생긴 상태라 옛 날짜에 섞여도 90% — 12/07 전에 올려 써도 적립됩니다 */
  const WORK_WEIGHT = { ready: 0.9, writing: 1, focus: 0.7, multi: 0.8, repair: 0.3 };
  function 작업ms(status, ms, day) {
    const t = (day && String(day) < STATUS_RULE_FROM) ? WORK_WEIGHT_OLD : WORK_WEIGHT;
    const w = t[status] || 0;
    return w ? Math.round((Number(ms) || 0) * w) : 0;
  }

  /* [철거 2026-10-06 — 콩] ✨ 성실 멤버(runDiligent) · 📊 사용 현황(runUsage) —
     칸과 함께 걷었습니다. 위 WORK_WEIGHT·작업ms 는 출석부 돋보기가 계속 씁니다. */

  // ------------------------------------------------- ③-3.9 📋 출석 관리
  /* =====================================================================
     📋 출석 관리 (2026-10-06 — 콩)
     ---------------------------------------------------------------------
     "일주일 이상 출석 안 한 멤버 보기. 휴가 및 장기 휴가 표시 시 제외."

     [어떻게 세나]
       ① 멤버마다 **마지막 출석일 한 줄** (users/{닉}/attend/days 의 맨 끝 키)
       ② 그 다음 날부터 **어제까지**가 빈 날 — 오늘은 아직 안 끝났으니 안 셉니다
       ③ 빈 날이 7일이 안 되면 거기서 끝 (더 안 읽어요)
       ④ 7일 이상이면 그 구간의 🏖️ 휴가(vacations)·🌿 개인사정(leaves)을 읽어
          **찍힌 날은 건너뜁니다.** 빼고도 7일 이상이면 명단에 올려요.
     ★ "장기 휴가" = 🌿 개인사정입니다 (콩 확정). 새 표시는 안 만들었어요.
     ★ 휴가가 끝났는데도 계속 안 오는 분은 다시 잡힙니다 — 그래서 "휴가 중이면
       통째로 제외" 가 아니라 "휴가 날만 건너뛰기" 예요.
     ★ 보기만 합니다. 서버에 적는 것은 하나도 없어요.
     ★ 출석이 한 번도 없는 닉은 입장일(firstSeen)부터 세고, 그것도 없으면
       "출석 기록 없음" 으로 따로 적습니다.
     ===================================================================== */
  const ABSENT_DAYS = 7;

  /** "YYYY-MM-DD" 에 n일을 더한 날 */
  function 날더하기(dk, n) {
    const p = String(dk).split("-").map(Number);
    return dayKey(new Date(p[0], p[1] - 1, p[2] + n));
  }
  /** a 부터 b 까지(둘 다 포함)의 날짜 키 목록. a > b 면 빈 목록 */
  function 날사이(a, b) {
    const out = [];
    for (let d = a; d <= b && out.length < 2000; d = 날더하기(d, 1)) out.push(d);
    return out;
  }
  function 짧은날(dk) {
    const p = String(dk).split("-");
    return `${Number(p[1])}/${Number(p[2])}`;
  }
  /** 빈 날 목록에서 쉬는 날(휴가·개인사정)을 뺀 "안 나온 날" 수 — 셈은 여기 한 곳 */
  function 안나온날셈(빈날, vac, leave) {
    let 쉰 = 0;
    빈날.forEach(d => { if ((vac && vac[d] === true) || (leave && leave[d] === true)) 쉰++; });
    return { 안나온: 빈날.length - 쉰, 쉰 };
  }

  async function runAbsent() {
    const box = el("adm-absent");
    if (!box) return;
    box.innerHTML = `<div class="adm-msg">찾는 중…</div>`;
    msg("adm-absent-msg", "");
    try {
      const nicks = Object.keys((await db.ref("nickOwner").once("value")).val() || {})
        .sort((a, b) => a.localeCompare(b, "ko"));
      /* 예전에 내보낸 닉은 명단에서 뺍니다 (못 읽어도 그냥 갑니다) */
      let ban = {};
      try { ban = (await db.ref("config/ban").once("value")).val() || {}; } catch (e) {}
      const firstSeen = (await loadFirstSeen(nicks)) || {};
      const 오늘 = dayKey(new Date());
      const 어제 = 날더하기(오늘, -1);

      const 안온 = [], 쉬는중 = [], 기록없음 = [];
      await Promise.all(nicks.filter(n => !ban[n]).map(async n => {
        let last = null;
        try {
          const s = await db.ref(`users/${n}/attend/days`)
            .orderByKey().limitToLast(1).once("value");
          s.forEach(c => { last = c.key; });
        } catch (e) {}
        const 시작 = last ? 날더하기(last, 1) : (firstSeen[n] || null);
        if (!시작) { 기록없음.push(n); return; }
        const 빈날 = 날사이(시작, 어제);
        if (빈날.length < ABSENT_DAYS) return;          // ③ 여기서 끝 — 더 안 읽습니다

        const 읽기 = async 칸 => {
          try {
            return (await db.ref(`users/${n}/${칸}`).orderByKey()
              .startAt(시작).endAt(어제).once("value")).val() || {};
          } catch (e) { return {}; }
        };
        const [vac, leave] = await Promise.all([읽기("vacations"), 읽기("leaves")]);
        const 셈 = 안나온날셈(빈날, vac, leave);
        if (셈.안나온 >= ABSENT_DAYS) 안온.push({ n, last, 안나온: 셈.안나온, 쉰: 셈.쉰 });
        else if (셈.쉰 > 0) 쉬는중.push(n);
      }));

      안온.sort((a, b) => b.안나온 - a.안나온 || a.n.localeCompare(b.n, "ko"));
      쉬는중.sort((a, b) => a.localeCompare(b, "ko"));
      기록없음.sort((a, b) => a.localeCompare(b, "ko"));

      box.innerHTML = (안온.length
        ? `<div class="adm-absent-list">` + 안온.map(r => `
          <div class="adm-row">
            <span class="n">${escapeHtml(r.n)}</span>
            <span class="s">${r.last ? `마지막 출석 ${짧은날(r.last)}` : "출석한 적 없음"} · 안 나온 날 <b>${r.안나온}일</b>${
              r.쉰 ? ` (쉰 날 ${r.쉰}일 뺌)` : ""}</span>
          </div>`).join("") + `</div>`
        : `<div class="adm-msg">일주일 이상 안 나온 멤버가 없어요 🎉</div>`)
        + (쉬는중.length
          ? `<div class="adm-vac-dates" style="margin-top:8px;">🏖️🌿 휴가·개인사정이라 뺀 분 — ${
              쉬는중.map(escapeHtml).join(" · ")}</div>`
          : "")
        + (기록없음.length
          ? `<div class="adm-vac-dates">❔ 출석 기록이 아예 없는 분 — ${
              기록없음.map(escapeHtml).join(" · ")}</div>`
          : "");
      msg("adm-absent-msg", `${nicks.length}명을 살펴 ${안온.length}명을 찾았어요 (${짧은날(어제)}까지 기준).`);
    } catch (e) {
      console.warn("[adm absent]", e);
      box.innerHTML = `<div class="adm-msg">찾지 못했어요. 연결을 확인해 주세요.</div>`;
    }
  }

  // ------------------------------------------------- ③-3.93 🏅 명예 멤버 뽑기
  /* =====================================================================
     🏅 명예 멤버 뽑기 (2026-10-27 — 콩)
     ---------------------------------------------------------------------
     분기마다 최대 7명. 기간은 **시작 달 ~ 끝 달**을 직접 고릅니다
     (첫 판은 8·9·10월이라 분기와 어긋나서요 — 기본값은 이번 달까지 석 달).
       · 출석률  = 나온 날 ÷ (입장일~어제 중 🏖️🌿 쉰 날을 뺀 날)
       · 작업시간 = timeSegs 를 WORK_WEIGHT(작업ms)로 센 합계 — ★ 단, 하루 5시간(HONOR_DAY_CAP)까지만 (2026-11-20 콩)
       · 글자수  = wordlog 합계
       · 활동    = users/{닉}/useLog (script_uselog.js — 하트·채팅·화공·메뉴 종류) 를 하루마다
                   HONOR_ACT 상한으로 잘라 더한 값 (2026-11-20 콩 — 기록은 그날부터 쌓여요)
       · 자격    = 출석률 60% 이상(HONOR_MIN_RATE) + 점수 0 초과 → 점수 순 최대 7명 (2026-11-20 콩)
       · 분기마다 자동으로도 뽑습니다 — 아래 autoHonor (2027-01-01 부터)
       · 점수    = 출석률 30% + 작업시간 30% + 글자수 15% + 활동 15% + 인사 10% (2026-11-28 콩: 인사 = 채팅 줄, 하루 100줄까지)
                   (작업시간·글자수·활동은 후보 중 1등을 100% 로 놓고 견줍니다)
                   ★ 그 기간에 활동 기록이 아무도 없으면(기록 시작 전 기간) 활동을 빼고
                     나머지 셋의 비율(40:30:15)로 100% 를 채웁니다.
     ★ 방장·부방장·내보낸 닉은 후보에서 뺍니다 (이미 방장 딱지가 있으니까요).
     ★ 🚫 제외 명단(ownerPrivate/honorExclude, 방장만 읽음)에 적힌 닉도 뺍니다 — 손으로도 자동으로도 (2026-12-06 콩).
     ★ [뽑기 시작] 을 눌렀을 때만 읽습니다 — 멤버마다 3번(휴가·개인사정·구간) 읽어요.
     ★ 저장 = config/honorary = { from, to, list:{닉:true}, at } (방 카드가 list 만 읽음)
       기록 남기기 = config/honoraryHist/{from}_{to}
     ★ config 는 누구나 읽고 방장만 써서 보안규칙은 안 고칩니다.
     ===================================================================== */
  const HONOR_MAX = 7;
  /* [2026-11-20 콩] 하루 작업 시간은 **5시간까지만** 점수로 쳐요. 5시간을 넘긴 날은 모두 같은 점수.
     (자동감지를 끄고 라이트만 켜 두거나, 출석률을 채우려고 밤새 컴을 안 끄는 경우를 막으려는 것 —
      그 이상 작업은 사실상 어렵기도 하고요.) 하루마다 따로 자르니, 이틀에 걸쳐 나눠 한 시간은 그대로 다 쳐줍니다. */
  const HONOR_DAY_CAP = 5 * 3600000;
  /* [2026-11-20 콩] 방 활동 — 하루마다 네 가지를 각자 상한까지만 치고, 네 가지를 평균 냅니다.
     (연타·도배로 점수를 올리지 못하게. 기록 자체는 그대로 남으니 상한은 언제든 바꿀 수 있어요.)
       h 하트·응원 보낸 수 / c 채팅 보낸 줄 / s 화면 공유한 분 / m 그날 써 본 메뉴 종류 */
  const HONOR_ACT = { h: 5, s: 120, m: 6 };   // [2026-11-28 콩] 채팅은 활동에서 빼서 '인사' 점수로 따로 (HI_DAY_CAP)
  const HONOR_W = { 출석: 0.30, 작업: 0.30, 글자: 0.15, 활동: 0.15, 인사: 0.10 };   // [2026-11-28 콩] 출석 40→30, 인사 10 신설
  /* [2026-11-20 콩] 최소 출석률 — 이 아래는 점수가 높아도 뽑지 않아요 (사람 눈 없이 자동으로 뽑아도 안심되게) */
  const HONOR_MIN_RATE = 0.6;
  let _honorRows = [];
  function 달목록(n) {
    const out = [], b = new Date(); b.setDate(1);
    for (let i = 0; i < n; i++) {
      out.push(`${b.getFullYear()}-${String(b.getMonth() + 1).padStart(2, "0")}`);
      b.setMonth(b.getMonth() - 1);
    }
    return out;
  }
  function 분(ms) { const m = Math.round(ms / 60000); return `${Math.floor(m / 60)}시간 ${String(m % 60).padStart(2, "0")}분`; }
  function paintHonorSelects() {
    const f = el("adm-honor-from"), t = el("adm-honor-to");
    if (!f || !t || f.options.length) return;
    const ms = 달목록(14);
    const opt = ms.map(m => `<option value="${m}">${m.replace("-", "년 ")}월</option>`).join("");
    f.innerHTML = opt; t.innerHTML = opt;
    t.value = ms[0]; f.value = ms[2];
  }
  async function loadHonor() {
    paintHonorSelects();
    const box = el("adm-honor-now");
    if (!box) return;
    try {
      const v = (await db.ref("config/honorary").once("value")).val();
      const names = Object.keys((v && v.list) || {});
      box.innerHTML = names.length
        ? `지금 명예 멤버 (${escapeHtml(String(v.from || ""))} ~ ${escapeHtml(String(v.to || ""))}): <b>${names.map(escapeHtml).join(" · ")}</b>`
        : `지금 명예 멤버가 없어요.`;
    } catch (e) { box.textContent = ""; }
  }
  /* 뽑을 자격 — 출석률 {HONOR_MIN_RATE} 이상 + 점수가 0 보다 큰 분, 점수 순으로 HONOR_MAX 명 */
  function 자격자(후보) {
    return (후보 || []).filter(r => r.rate >= HONOR_MIN_RATE && r.score > 0).slice(0, HONOR_MAX);
  }

  /* 읽어서 점수를 매깁니다 — 손으로 뽑을 때(runHonor)와 분기 자동(autoHonor)이 **같은 계산**을 씁니다 */
  async function computeHonor(from, to) {
      /* 🚫 제외 명단 (방장 전용 자리) — 못 읽으면 일부러 에러를 내서 자동 뽑기가 멈추게 합니다 (제외한 사람이 뽑히면 안 되니까) */
      const [exsnap, nsnap, bsnap, vsnap, asnap, wsnap] = await Promise.all([
        db.ref("ownerPrivate/honorExclude").once("value"),
        db.ref("nickOwner").once("value"),
        db.ref("config/ban").once("value").catch(() => null),
        db.ref("config/vice").once("value").catch(() => null),
        db.ref("attendance").orderByKey().startAt(`${from}-01`).endAt(`${to}-31`).once("value"),
        db.ref("wordlog").orderByKey().startAt(`${from}-01`).endAt(`${to}-31`).once("value")
      ]);
      const ban = (bsnap && bsnap.val()) || {}, vice = (vsnap && vsnap.val()) || {};
      const exclude = exsnap.val() || {};
      const att = asnap.val() || {}, wl = wsnap.val() || {};
      const nicks = Object.keys(nsnap.val() || {})
        .filter(n => n !== ADMIN_NICK && vice[n] !== true && !ban[n] && !exclude[n])
        .sort((a, b) => a.localeCompare(b, "ko"));
      const firstSeen = (await loadFirstSeen(nicks)) || {};
      const 첫날 = `${from}-01`;
      const 어제 = 날더하기(dayKey(new Date()), -1);
      const 끝날 = `${to}-31` < 어제 ? `${to}-31` : 어제;

      const rows = [];
      await Promise.all(nicks.map(async n => {
        const 읽기 = async 칸 => {
          try { return (await db.ref(`users/${n}/${칸}`).orderByKey().startAt(첫날).endAt(`${to}-31`).once("value")).val() || {}; }
          catch (e) { return {}; }
        };
        const [vac, leave, segs, useLog] = await Promise.all([읽기("vacations"), 읽기("leaves"), 읽기("timeSegs"), 읽기("useLog")]);
        /* 나온 날 */
        const 나온 = new Set();
        Object.keys(att).forEach(dk => { const r = att[dk] && att[dk][n]; if (r && (r.firstAt || r.at)) 나온.add(dk); });
        /* 기준 날 = 입장일(없으면 기간 첫날) ~ 어제 */
        const fs = firstSeen[n] && firstSeen[n] > 첫날 ? firstSeen[n] : 첫날;
        const 날들 = fs <= 끝날 ? 날사이(fs, 끝날) : [];
        let 쉰 = 0;
        날들.forEach(dk => { if ((vac[dk] || leave[dk]) && !나온.has(dk)) 쉰++; });
        const 기준 = Math.max(0, 날들.length - 쉰);
        const 나옴 = 날들.filter(dk => 나온.has(dk)).length;
        const rate = 기준 > 0 ? Math.min(1, 나옴 / 기준) : 0;
        /* 작업 시간 — 같은 상태·같은 시작은 한 번만 (출석부와 같은 규칙) */
        let work = 0, 꽉찬날 = 0;
        Object.keys(segs).forEach(d => {
          const best = {};
          Object.values(segs[d] || {}).forEach(sg => {
            if (!sg || !(sg.b > sg.a)) return;
            const k = `${sg.s}|${sg.a}`;
            if (!best[k] || sg.b > best[k].b) best[k] = sg;
          });
          let 하루 = 0;
          Object.values(best).forEach(sg => { 하루 += 작업ms(sg.s, sg.b - sg.a, d); });
          if (하루 >= HONOR_DAY_CAP) 꽉찬날++;                 // 5시간 이상 한 날 (방장이 눈여겨볼 수 있게 표에 적어요)
          work += Math.min(하루, HONOR_DAY_CAP);               // ★ 하루 5시간까지만 점수로
        });
        /* 글자수 */
        let words = 0;
        Object.values(wl).forEach(day => { words += Math.max(0, Number(day && day[n] && day[n].total || 0)); });
        /* 방 활동 — 날마다 네 가지를 상한까지만 쳐서 평균, 그걸 기간 동안 더합니다 */
        let act = 0, 인사 = 0;
        const 합 = { h: 0, c: 0, s: 0 }, 메뉴들 = {};
        Object.keys(useLog || {}).forEach(d => {
          const x = useLog[d] || {};
          const h = Math.max(0, Number(x.h || 0)), c = Math.max(0, Number(x.c || 0)), sm = Math.max(0, Number(x.s || 0));
          const mk = Object.keys(x.m || {});
          합.h += h; 합.c += c; 합.s += sm; mk.forEach(k => { 메뉴들[k] = true; });
          act += (Math.min(h, HONOR_ACT.h) / HONOR_ACT.h
                + Math.min(sm, HONOR_ACT.s) / HONOR_ACT.s + Math.min(mk.length, HONOR_ACT.m) / HONOR_ACT.m) / 3;
          인사 += Math.min(c, HI_DAY_CAP);
        });
        rows.push({ n, rate, 나옴, 기준, work, 꽉찬날, words, act, 인사, 합, 메뉴종: Object.keys(메뉴들).length });
      }));

      const mw = Math.max(1, ...rows.map(r => r.work)), mc = Math.max(1, ...rows.map(r => r.words));
      const ma = Math.max(0, ...rows.map(r => r.act));
      const mh = Math.max(0, ...rows.map(r => r.인사));
      const 활동있음 = ma > 0 || mh > 0;                          // 기록이 하나라도 있어야 활동·인사를 점수에 넣습니다
      const W = (() => {
        const 쓰 = { 출석: 1, 작업: 1, 글자: 1, 활동: ma > 0 ? 1 : 0, 인사: mh > 0 ? 1 : 0 };
        const t = Object.keys(쓰).reduce((a, k) => a + HONOR_W[k] * 쓰[k], 0);
        const w = {}; Object.keys(쓰).forEach(k => { w[k] = HONOR_W[k] * 쓰[k] / t; });
        return w;
      })();
      rows.forEach(r => {
        r.활동률 = ma > 0 ? r.act / ma : 0;
        r.인사률 = mh > 0 ? r.인사 / mh : 0;
        r.score = r.rate * W.출석 + (r.work / mw) * W.작업 + (r.words / mc) * W.글자 + r.활동률 * W.활동 + r.인사률 * W.인사;
      });
      const 후보 = rows.filter(r => r.나옴 > 0)
        .sort((a, b) => b.score - a.score || a.n.localeCompare(b.n, "ko"));
      return { 후보, W, 활동있음 };
  }

  /* 후보 표를 그립니다 (체크 = 체크할 닉 Set) */
  function paintHonor(res, 체크) {
      const { 후보, W, 활동있음 } = res;
      const box = el("adm-honor-list");
      box.innerHTML = 후보.length ? `
        <div class="adm-absent-list" style="max-height:360px;">` + 후보.map((r, i) => `
          <label class="adm-row" style="cursor:pointer;">
            <input type="checkbox" data-honor-nick="${escapeHtml(r.n)}"${체크.has(r.n) ? " checked" : ""}>
            <span class="n">${i + 1}. ${escapeHtml(r.n)}</span>
            <span class="s">출석 <b>${Math.round(r.rate * 100)}%</b> (${r.나옴}/${r.기준}일)${r.rate < HONOR_MIN_RATE ? ` <small style="color:#B5533C">(${Math.round(HONOR_MIN_RATE * 100)}% 미만 — 뽑기에서 제외)</small>` : ""} · 작업 <b>${분(r.work)}</b>${r.꽉찬날 ? ` <small style="opacity:.6">(5시간 상한 ${r.꽉찬날}일)</small>` : ""} · 글자 <b>${r.words.toLocaleString()}</b> · 활동 <b>${ma > 0 ? Math.round(r.활동률 * 100) + "%" : "—"}</b>${ma > 0 ? ` <small style="opacity:.6">(하트 ${r.합.h} · 화공 ${r.합.s}분 · 메뉴 ${r.메뉴종}종)</small>` : ""} · 인사 <b>${mh > 0 ? Math.round(r.인사률 * 100) + "%" : "—"}</b>${mh > 0 ? ` <small style="opacity:.6">(채팅 ${r.합.c}줄)</small>` : ""} · 점수 ${(r.score * 100).toFixed(1)}</span>
          </label>`).join("") + `</div>` : `<div class="adm-msg">후보가 없어요.</div>`;
      const 비율 = 활동있음
        ? `출석 ${Math.round(W.출석 * 100)} · 작업 ${Math.round(W.작업 * 100)} · 글자 ${Math.round(W.글자 * 100)} · 활동 ${Math.round(W.활동 * 100)} · 인사 ${Math.round(W.인사 * 100)}`
        : `이 기간엔 활동 기록이 아직 없어서 활동은 뺐어요 → 출석 ${Math.round(W.출석 * 100)} · 작업 ${Math.round(W.작업 * 100)} · 글자 ${Math.round(W.글자 * 100)}`;
      msg("adm-honor-msg", `${후보.length}명을 견줬어요 (${비율}) · 출석 ${Math.round(HONOR_MIN_RATE * 100)}% 이상인 분 중 1~${HONOR_MAX}등에 체크해 뒀어요. 바꿔도 됩니다 (최대 ${HONOR_MAX}명).`);
  }

  async function runHonor() {
    const from = el("adm-honor-from").value, to = el("adm-honor-to").value;
    const box = el("adm-honor-list");
    if (!from || !to || from > to) { msg("adm-honor-msg", "시작 달이 끝 달보다 뒤예요. 다시 골라 주세요.", true); return; }
    msg("adm-honor-msg", "");
    box.innerHTML = `<div class="adm-msg">읽는 중… 조금 걸려요 ⏳</div>`;
    try {
      const res = await computeHonor(from, to);
      _honorRows = res.후보;
      paintHonor(res, new Set(자격자(res.후보).map(r => r.n)));
    } catch (e) {
      console.warn("[adm honor]", e);
      box.innerHTML = `<div class="adm-msg">읽지 못했어요. 연결을 확인해 주세요.</div>`;
    }
  }

  /* =====================================================================
     🗓 명예 멤버 분기 자동 뽑기 (2026-11-20 — 콩)
     ---------------------------------------------------------------------
     분기가 끝나면 **방장이 관리자 페이지를 처음 여는 순간** 직전 분기를 자동으로 뽑아 저장합니다.
       1/1 → 10~12월 · 4/1 → 1~3월 · 7/1 → 4~6월 · 10/1 → 7~9월
       · 새 명단이 지금 명단을 갈아 끼웁니다(분기마다 갱신). 지난 명단은 config/honoraryHist 에 남아요.
       · 자격 = 그 분기 출석률 60% 이상 + 점수 0 초과, 점수 순 최대 7명 (손으로 뽑을 때도 같은 기본 체크)
       · 2027-01-01 전에는 아무것도 안 합니다 — 지금(8~10월 판) 명예 멤버는 그때까지 그대로예요.
       · 같은 분기는 딱 한 번 — 이미 기록이 있거나, 콩이 직접 저장해 둔 분기면 건너뜁니다.
       · 두 창이 동시에 열려도 한 번만 (config/honoraryAuto/{분기} 자리 맡기).
       · 후보가 한 명도 없으면 명단은 그대로 두고, 그 분기는 다시 시도하지 않습니다.
       · 저장 뒤에도 이 상자에서 고치거나 비울 수 있어요.
     ★ 방장만 저장할 수 있어서(config 규칙) 방장 계정으로 열었을 때만 돕니다.
     ===================================================================== */
  const HONOR_AUTO_FROM = "2027-01-01";
  function 지난분기(now) {
    now = now || new Date();
    const q = Math.floor(now.getMonth() / 3) * 3;                 // 이번 분기 첫 달 (0~11)
    const ym = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { from: ym(new Date(now.getFullYear(), q - 3, 1)), to: ym(new Date(now.getFullYear(), q - 1, 1)) };
  }
  async function autoHonor() {
    let 맡김 = null;
    try {
      if (!isOwner || !window.db) return;
      if (dayKey(new Date()) < HONOR_AUTO_FROM) return;
      const { from, to } = 지난분기();
      const key = `${from}_${to}`;
      const [h, cur] = await Promise.all([
        db.ref(`config/honoraryHist/${key}`).once("value"),
        db.ref("config/honorary").once("value")
      ]);
      const c = cur.val() || {};
      if (h.exists() || (c.from === from && c.to === to)) return;            // 이미 뽑았거나 콩이 직접 저장한 분기
      맡김 = db.ref(`config/honoraryAuto/${key}`);
      const claim = await 맡김.transaction(v => (v ? undefined : { at: Date.now() }));
      if (!claim.committed) return;                                           // 다른 창이 하는 중
      paintHonorSelects();
      el("adm-honor-from").value = from; el("adm-honor-to").value = to;
      msg("adm-honor-msg", `🗓 ${from} ~ ${to} 명예 멤버를 자동으로 뽑는 중… 조금 걸려요 ⏳`);
      const res = await computeHonor(from, to);
      _honorRows = res.후보;
      const 뽑힘 = 자격자(res.후보);
      paintHonor(res, new Set(뽑힘.map(r => r.n)));
      if (!뽑힘.length) {
        await 맡김.update({ empty: true });
        msg("adm-honor-msg", `🗓 ${from} ~ ${to} — 자격이 되는 분이 없어서 지금 명단은 그대로 뒀어요.`);
        return;
      }
      const list = {}; 뽑힘.forEach(r => { list[r.n] = true; });
      const data = { from, to, list, at: firebase.database.ServerValue.TIMESTAMP, auto: true };
      await db.ref("config/honorary").set(data);
      await db.ref(`config/honoraryHist/${key}`).set(data);
      맡김 = null;                                                             // 끝났으니 자리 맡기는 그대로 둡니다
      msg("adm-honor-msg", `✅ 🗓 ${from} ~ ${to} 명예 멤버를 자동으로 뽑아 저장했어요 — ${뽑힘.length}명. 바꾸고 싶으면 체크를 고쳐 [저장]을 눌러 주세요.`);
      loadHonor();
      try { alert(`🏅 ${from} ~ ${to} 명예 멤버를 자동으로 뽑았어요!\n${뽑힘.map(r => r.n).join(" · ")}\n\n(관리자 페이지 🏅 명예 멤버 뽑기 칸에서 고치거나 비울 수 있어요)`); } catch (e) {}
    } catch (e) {
      console.warn("[adm honor auto]", e);
      try { if (맡김) await 맡김.remove(); } catch (e2) {}                     // 실패하면 자리를 비워 다음에 다시
    }
  }

  /* 🚫 명예 멤버 제외 명단 (2026-12-06 콩) — 방장만 읽고 씁니다: ownerPrivate/honorExclude/{닉}: true
     ★ config 가 아니라 ownerPrivate 에 둔 까닭: config 는 누구나 읽을 수 있어서 부방장·멤버가 개발자도구로 볼 수 있어요.
       ownerPrivate 는 보안규칙이 방장 uid 에게만 읽기·쓰기를 열어 둡니다. */
  async function loadHonorExclude() {
    const box = el("adm-honor-ex-list");
    if (!box || !isOwner) return;
    try {
      const v = (await db.ref("ownerPrivate/honorExclude").once("value")).val() || {};
      const names = Object.keys(v).sort((a, b) => a.localeCompare(b, "ko"));
      box.innerHTML = names.length
        ? names.map(n => `<span class="adm-chip">${escapeHtml(n)} <button class="adm-btn" data-honor-ex-del="${escapeHtml(n)}" title="제외 풀기">✕</button></span>`).join(" ")
        : `<span style="opacity:.6">제외한 분이 없어요.</span>`;
    } catch (e) { box.textContent = "제외 명단을 읽지 못했어요."; }
  }
  async function addHonorExclude() {
    if (!ownerOnly("명예 멤버 제외")) return;
    const inp = el("adm-honor-ex-nick"), n = (inp && inp.value || "").trim();
    if (!n) { msg("adm-honor-ex-msg", "닉네임을 적어 주세요.", true); return; }
    if (/[.#$\[\]\/]/.test(n)) { msg("adm-honor-ex-msg", "닉네임에 쓸 수 없는 글자가 있어요.", true); return; }
    try {
      await db.ref(`ownerPrivate/honorExclude/${n}`).set(true);
      inp.value = "";
      msg("adm-honor-ex-msg", `✅ ${n} 님을 제외했어요. 다음 뽑기부터 후보에서 빠져요.`);
      loadHonorExclude();
    } catch (e) { msg("adm-honor-ex-msg", "저장하지 못했어요. 보안규칙에 ownerPrivate 를 붙여 넣었는지 확인해 주세요.", true); }
  }
  async function delHonorExclude(n) {
    if (!ownerOnly("명예 멤버 제외 풀기")) return;
    try {
      await db.ref(`ownerPrivate/honorExclude/${n}`).remove();
      msg("adm-honor-ex-msg", `${n} 님의 제외를 풀었어요.`);
      loadHonorExclude();
    } catch (e) { msg("adm-honor-ex-msg", "풀지 못했어요.", true); }
  }

  async function saveHonor() {
    if (!ownerOnly("명예 멤버 저장")) return;
    const picks = [...document.querySelectorAll("#adm-honor-list [data-honor-nick]:checked")]
      .map(c => c.getAttribute("data-honor-nick"));
    if (!_honorRows.length) { msg("adm-honor-msg", "먼저 [뽑기 시작]을 눌러 주세요.", true); return; }
    if (picks.length > HONOR_MAX) { msg("adm-honor-msg", `최대 ${HONOR_MAX}명까지예요. 체크를 줄여 주세요.`, true); return; }
    const from = el("adm-honor-from").value, to = el("adm-honor-to").value;
    const list = {}; picks.forEach(n => { list[n] = true; });
    const data = { from, to, list, at: firebase.database.ServerValue.TIMESTAMP };
    try {
      await db.ref("config/honorary").set(data);
      await db.ref(`config/honoraryHist/${from}_${to}`).set(data);
      msg("adm-honor-msg", `✅ 저장했어요 — ${picks.length}명. 방 카드에 곧 도장이 붙어요.`);
      loadHonor();
    } catch (e) { msg("adm-honor-msg", "저장하지 못했어요. 방장 계정인지 확인해 주세요.", true); }
  }
  async function clearHonor() {
    if (!ownerOnly("명예 멤버 비우기")) return;
    try {
      await db.ref("config/honorary").remove();
      msg("adm-honor-msg", "지금 명예 멤버를 비웠어요 (지난 기록은 남아요).");
      loadHonor();
    } catch (e) { msg("adm-honor-msg", "비우지 못했어요.", true); }
  }

  // ------------------------------------------------- ③-3.95 🤝 지원군
  /* =====================================================================
     🤝 지원군 (2026-10-07 — 콩) — 방에 사람이 적을 때 빈자리를 채우는 가상 멤버
     ---------------------------------------------------------------------
     방 쪽 셈(몇 명일 때 몇 장)은 script_realtime.js 의 지원군수() 에 있습니다.
     여기는 **넷의 생김새**만 고칩니다: 이름 · 목표 · 카드 배경 · 프사.
         config/helpers = { on, list: [{ name, goal, bg, photo } × 6], at }
     ★ 처음 값(HELPER_DEFAULT)은 script_realtime.js 의 것과 **같아야** 합니다 —
       checks.js 가 두 표를 견줍니다.
     ★ 프사는 160px 정사각으로 줄여 글자(data:)로 넣습니다. 창고(Storage)를 안 쓰는
       까닭: 넷뿐이고, 방 쪽에서 닉마다 창고 주소를 따로 풀 길이 없어서예요.
     ===================================================================== */
  const HELPER_DEFAULT = [
    { name: "밤샘러", goal: "오늘도 끝까지",   bg: "#FFF6E4" },
    { name: "마감러", goal: "마감은 지킨다",   bg: "#F3F0FF" },
    { name: "새벽반", goal: "조용히 한 장 더", bg: "#EEF7F1" },
    { name: "올빼미", goal: "밤이 내 시간",    bg: "#FDF0EE" },
    { name: "별밤지기", goal: "한 줄이라도 더",   bg: "#EEF3FB" },
    { name: "커피수혈", goal: "카페인으로 달린다", bg: "#FBF1E6" }
  ];
  const HELPER_PHOTO_PX = 160;
  let _helperPhotos = ["", "", "", "", "", ""];
  let _helperPick = -1;                    // 지금 사진을 고르는 줄

  function 지원군사진칸(i) {
    const p = _helperPhotos[i];
    return `<button type="button" class="adm-helper-ph" data-helper-photo="${i}" title="프사 고르기"
              style="${p ? `background-image:url('${p}')` : ""}">${p ? "" : "📷"}${
              p ? `<span class="adm-helper-x" data-helper-nophoto="${i}" title="사진 빼기">✕</span>` : ""}</button>`;
  }
  function 지원군줄그리기(list) {
    const box = el("adm-helper-rows");
    if (!box) return;
    box.classList.remove("adm-msg");
    box.innerHTML = HELPER_DEFAULT.map((d, i) => {
      const c = (list && list[i]) || {};
      const bg = /^#[0-9a-fA-F]{6}$/.test(String(c.bg || "")) ? c.bg : d.bg;
      return `<div class="adm-helper-row" data-helper-row="${i}">
        ${지원군사진칸(i)}
        <input type="text" data-helper-name maxlength="8" value="${escapeHtml(c.name || d.name)}" placeholder="${escapeHtml(d.name)}" autocomplete="off">
        <input type="text" data-helper-goal maxlength="20" value="${escapeHtml(c.goal == null ? d.goal : c.goal)}" placeholder="목표 한 줄" autocomplete="off">
        <input type="color" data-helper-bg value="${bg}" title="카드 배경색">
      </div>`;
    }).join("");
  }
  function 지원군읽어오기() {
    /* 화면에 적힌 값 그대로 — 사진을 바꿔 줄을 다시 그릴 때 적던 글이 안 날아가게 */
    return HELPER_DEFAULT.map((d, i) => {
      const r = document.querySelector(`[data-helper-row="${i}"]`);
      const 글 = (sel, max, 기본) => {
        const v = String(r?.querySelector(sel)?.value || "").replace(/\s+/g, " ").trim().slice(0, max);
        return v || 기본;
      };
      return {
        name: 글("[data-helper-name]", 8, d.name),
        goal: 글("[data-helper-goal]", 20, ""),
        bg: r?.querySelector("[data-helper-bg]")?.value || d.bg,
        photo: _helperPhotos[i] || ""
      };
    });
  }
  async function loadHelpers() {
    try {
      const v = (await db.ref("config/helpers").once("value")).val() || {};
      const list = Array.isArray(v.list) ? v.list : Object.values(v.list || {});
      _helperPhotos = HELPER_DEFAULT.map((d, i) => String((list[i] && list[i].photo) || ""));
      const on = el("adm-helper-on"); if (on) on.checked = v.on === true;
      지원군줄그리기(list);
    } catch (e) {
      const box = el("adm-helper-rows"); if (box) box.textContent = "불러오지 못했어요.";
    }
  }
  /** 고른 사진을 160px 정사각으로 — 가운데를 잘라 냅니다 */
  function 지원군사진줄이기(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const 변 = Math.min(img.naturalWidth, img.naturalHeight);
          const cv = document.createElement("canvas");
          cv.width = cv.height = HELPER_PHOTO_PX;
          cv.getContext("2d").drawImage(img,
            (img.naturalWidth - 변) / 2, (img.naturalHeight - 변) / 2, 변, 변,
            0, 0, HELPER_PHOTO_PX, HELPER_PHOTO_PX);
          ok(cv.toDataURL("image/jpeg", 0.82));
        } catch (e) { no(e); }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error("사진을 못 읽었어요")); };
      img.src = url;
    });
  }
  async function saveHelpers() {
    if (!ownerOnly("지원군 설정")) return;
    msg("adm-helper-msg", "저장하는 중…");
    try {
      const list = 지원군읽어오기();
      const 이름들 = list.map(x => x.name);
      if (new Set(이름들).size !== 이름들.length) { msg("adm-helper-msg", "이름이 겹쳐요 — 여섯이 서로 달라야 해요.", true); return; }
      const on = !!el("adm-helper-on")?.checked;
      await db.ref("config/helpers").set({ on, list, at: Date.now() });
      msg("adm-helper-msg", on ? "✅ 저장했어요 — 방에 일곱 명이 안 되면 지원군이 떠요."
                               : "✅ 저장했어요 — 지금은 꺼 둔 상태라 아무에게도 안 떠요.");
    } catch (e) {
      msg("adm-helper-msg", "저장하지 못했어요. " + (e.code || e.message || ""), true);
    }
  }


  // ------------------------------------------------- ③-4 글자수
  /* script_realtime.js 의 clearAllWordcount 와 같은 노드를 지웁니다 */
  async function clearWordcount() {
    if (!ownerOnly("오늘 글자수 초기화")) return;
    if (!confirm("오늘의 글자수 기록을 초기화할까요?\n모두의 오늘 기록·말풍선이 지워집니다. (되돌릴 수 없어요!)")) return;
    const day = dayKey(new Date());
    try {
      await db.ref(`wordfeed/${day}`).remove();
      await db.ref(`wordlog/${day}`).remove();
      msg("adm-wc-msg", "🧹 오늘 글자수 기록을 초기화했어요.");
    } catch (e) {
      msg("adm-wc-msg", "초기화하지 못했어요 — 보안규칙을 확인해 주세요.", true);
    }
  }

  /* ------------------------------------------------- ③-4b ✍ 글자수 수정 (2026-11-09 — 콩)
     "잘못 적은 글자수를 나중에 고치고 싶다" — 초기화는 오늘 것을 통째로 지우는 칼이라
     어제 이전 날짜의 한 사람 숫자는 못 고쳤습니다. 이건 그 한 칸만 고칩니다.
     [값] wordlog/{날짜}/{닉}.total 하나만 바꿔요. base·at 은 그대로 둡니다 —
          (base 는 그날 "글자수 diff" 기준이라 지난 날에는 쓰이지 않고,
           at 은 그 기록이 처음 올라온 시각이라 바꾸면 업적 시각이 틀어집니다)
     ★ 흐름(wordfeed)의 말풍선 줄은 건드리지 않습니다 — 그날의 "올라온 기록" 이고 합계에는 안 쓰여요.
     ★ 방장만. 저장 전에 "12,000 → 1,200" 으로 한 번 더 묻습니다. */
  const WCE_MAX = 2000000;
  let _wceRows = {};                                   // 불러온 그날 {닉: {total,…}}

  function wceDay() {
    const v = (el("adm-wce-day")?.value || "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
  }
  function wceLock(on) {
    ["adm-wce-nick", "adm-wce-new", "adm-wce-save"].forEach(id => { const n = el(id); if (n) n.disabled = on; });
  }
  function wceShowNow() {
    const n = el("adm-wce-nick")?.value || "";
    const r = _wceRows[n];
    const box = el("adm-wce-now");
    if (!box) return;
    box.classList.remove("bad");
    box.textContent = r ? `지금 ${n}님 ${Number(r.total || 0).toLocaleString()}자로 적혀 있어요.` : "";
    const inp = el("adm-wce-new");
    if (inp) inp.value = r ? String(Number(r.total || 0)) : "";
  }
  async function wceLoad() {
    if (!ownerOnly("글자수 수정")) return;
    const day = wceDay();
    if (!day) { msg("adm-wce-msg", "날짜를 먼저 골라 주세요.", true); return; }
    msg("adm-wce-msg", "불러오는 중…");
    wceLock(true);
    try {
      _wceRows = (await db.ref(`wordlog/${day}`).once("value")).val() || {};
      const nicks = Object.keys(_wceRows).sort((a, b) => a.localeCompare(b, "ko"));
      const sel = el("adm-wce-nick");
      if (!nicks.length) {
        if (sel) sel.innerHTML = `<option value="">그날 글자수 기록이 없어요</option>`;
        el("adm-wce-now").textContent = "";
        msg("adm-wce-msg", `${짧은날(day)}에는 적힌 글자수가 없어요.`);
        return;
      }
      sel.innerHTML = nicks.map(n =>
        `<option value="${escapeHtml(n)}">${escapeHtml(n)} · ${Number(_wceRows[n].total || 0).toLocaleString()}자</option>`).join("");
      wceLock(false);
      wceShowNow();
      msg("adm-wce-msg", `${짧은날(day)} 기록 ${nicks.length}명을 불러왔어요.`);
    } catch (e) {
      msg("adm-wce-msg", "불러오지 못했어요. " + (e.code || e.message || ""), true);
    }
  }
  async function wceSave() {
    if (!ownerOnly("글자수 수정")) return;
    const day = wceDay();
    const nick = el("adm-wce-nick")?.value || "";
    const raw = String(el("adm-wce-new")?.value ?? "").trim();
    if (!day || !nick || !_wceRows[nick]) { msg("adm-wce-msg", "날짜를 고르고 [불러오기]부터 눌러 주세요.", true); return; }
    if (!/^\d+$/.test(raw)) { msg("adm-wce-msg", "바꿀 글자수는 0 이상의 숫자로 적어 주세요.", true); return; }
    const next = Number(raw);
    if (next > WCE_MAX) { msg("adm-wce-msg", `${WCE_MAX.toLocaleString()}자를 넘는 숫자는 못 넣어요. 자릿수를 확인해 주세요.`, true); return; }
    const before = Number(_wceRows[nick].total || 0);
    if (next === before) { msg("adm-wce-msg", "지금 숫자와 같아서 바꿀 게 없어요."); return; }
    if (!confirm(`${nick}님 ${짧은날(day)} 글자수를\n${before.toLocaleString()}자 → ${next.toLocaleString()}자 로 고칠까요?`)) return;
    try {
      await db.ref(`wordlog/${day}/${nick}/total`).set(next);
      _wceRows[nick].total = next;
      const opt = Array.from(el("adm-wce-nick").options).find(o => o.value === nick);
      if (opt) opt.textContent = `${nick} · ${next.toLocaleString()}자`;
      wceShowNow();
      msg("adm-wce-msg", `✅ ${nick}님 ${짧은날(day)} 글자수를 ${before.toLocaleString()}자 → ${next.toLocaleString()}자로 고쳤어요.`);
    } catch (e) {
      msg("adm-wce-msg", "고치지 못했어요 — 보안규칙을 확인해 주세요. " + (e.code || ""), true);
    }
  }

  // ------------------------------------------------- ③-5 🎋 대숲 (익명 게시판)
  /* 데이터 구조 — script_forest.js 와 동일:
       forest/{자동키} = { text, color, x, y, rot, at, hearts }

     ★ 글쓴이 정보가 **아예 없습니다.** 관리자도 누가 썼는지 알 수
       없어요. 그것이 이 기능의 목적이라 여기서도 굳이 캐지 않습니다.
       내용 앞부분과 붙인 시각만 보고 지웁니다. */
  const FOREST_KEEP_MS = 30 * 24 * 60 * 60 * 1000;   // 30일

  function forestWhen(at) {
    const t = Number(at) || 0;
    if (!t) return "?";
    const d = new Date(t);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  async function loadForest() {
    const box = el("adm-forest-list");
    const cnt = el("adm-forest-count");
    if (box) box.textContent = "불러오는 중…";
    try {
      const raw = (await db.ref("forest").once("value")).val() || {};
      const rows = Object.keys(raw)
        .map(id => ({ id, ...(raw[id] || {}) }))
        .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));

      if (cnt) cnt.textContent = `쪽지 ${rows.length}장`;
      if (!box) return;
      if (!rows.length) { box.textContent = "아직 붙은 쪽지가 없어요."; return; }

      box.innerHTML = rows.map(r => {
        const head = String(r.text == null ? "" : r.text).replace(/\s+/g, " ").slice(0, 40);
        return `<div class="adm-forest-row">
                  <span class="t" title="${escapeHtml(String(r.text || ""))}">${escapeHtml(head)}</span>
                  <span class="w">${escapeHtml(forestWhen(r.at))} · ♥${Number(r.hearts) || 0}</span>
                  <button class="adm-btn ghost" data-forest-del="${escapeHtml(r.id)}">삭제</button>
                </div>`;
      }).join("");
    } catch (e) {
      console.warn("[adm forest]", e);
      if (cnt) cnt.textContent = "—";
      if (box) box.textContent = "불러오지 못했어요 — 보안규칙(forest)을 확인해 주세요.";
    }
  }

  async function removeForestNote(id) {
    if (!confirm("이 쪽지를 지울까요? (되돌릴 수 없어요!)")) return;
    try {
      await db.ref("forest/" + id).remove();
      msg("adm-forest-msg", "🗑 쪽지 하나를 지웠어요.");
      await loadForest();
    } catch (e) {
      msg("adm-forest-msg", "지우지 못했어요 — 보안규칙을 확인해 주세요.", true);
    }
  }

  /* 30일이 지난 쪽지 정리 — 메인 앱도 팝업을 열 때마다 같은 일을 하지만,
     아무도 대숲을 열지 않으면 청소가 안 됩니다. 그래서 여기에도 둡니다. */
  async function sweepForest() {
    try {
      const raw = (await db.ref("forest").once("value")).val() || {};
      const cut = Date.now() - FOREST_KEEP_MS;
      const dead = Object.keys(raw).filter(id => {
        const at = Number((raw[id] || {}).at) || 0;
        return at && at < cut;
      });
      if (!dead.length) { msg("adm-forest-msg", "시든 쪽지가 없어요. (30일 지난 것 0장)"); return; }
      for (const id of dead) await db.ref("forest/" + id).remove();
      msg("adm-forest-msg", `🍂 30일 지난 쪽지 ${dead.length}장을 정리했어요.`);
      await loadForest();
    } catch (e) {
      msg("adm-forest-msg", "정리하지 못했어요 — 보안규칙을 확인해 주세요.", true);
    }
  }

  /* 전체 비우기 — 되돌릴 수 없어서 confirm 을 두 번 받습니다 */
  async function clearForest() {
    /* [2026-08-17] 이것도 되돌릴 수 없는 일입니다 — 개별 삭제·30일 정리는
       운영진도 하지만, 판을 통째로 비우는 것은 방장만. */
    if (!ownerOnly("대숲 전체 비우기")) return;
    if (!confirm("정말 대숲의 쪽지를 모두 지울까요? (되돌릴 수 없어요!)")) return;
    if (!confirm("한 번 더 확인할게요.\n대숲이 완전히 비워집니다. 계속할까요?")) return;
    try {
      await db.ref("forest").remove();
      msg("adm-forest-msg", "🧹 대숲을 모두 비웠어요.");
      await loadForest();
    } catch (e) {
      msg("adm-forest-msg", "비우지 못했어요 — 보안규칙의 관리자 조건을 확인해 주세요.", true);
    }
  }

  // ------------------------------------------------- 배선
  document.addEventListener("DOMContentLoaded", () => {
    el("adm-login-btn")?.addEventListener("click", doLogin);
    el("adm-pw")?.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) doLogin(); });
    el("adm-pin-btn")?.addEventListener("click", doPin);
    el("adm-pin")?.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) doPin(); });
    /* 📊 그래프 펼치기 — 이때 무거운 값(멤버별 timeSegs)을 처음 읽습니다 */
    el("adm-charts-btn")?.addEventListener("click", () => {
      const btn = el("adm-charts-btn");
      if (btn) { btn.disabled = true; btn.textContent = "불러오는 중…"; }
      _펼친달.add(_ymKeyOf(_attOffset));
      loadAttendance(_attOffset, { 무거운것: true }).finally(() => {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '📊 그래프 보기 <span class="adm-charts-why">— 펼칠 때 불러와요</span>';
        }
      });
    });
    /* 📊 그래프 접기 (2026-09-23) — 받아 둔 값은 쥔 채로 감추기만 합니다.
       그래서 서버 요청 0 이고, 다시 펼쳐도 0 이에요. */
    el("adm-charts-fold-btn")?.addEventListener("click", () => {
      _펼친달.delete(_ymKeyOf(_attOffset));
      loadAttendance(_attOffset);
    });
    el("adm-att-reload")?.addEventListener("click", () => {
      _굳힌달.clear(); _배지규칙 = null;                       // 🎖️ 배지도 다시 뽑습니다
      for (const k in _명단본값) delete _명단본값[k];   // 🏅 명단도 서버와 다시 맞춥니다
      loadAttendance(_attOffset, { 다시읽기: true });
    });
    el("adm-att-prev")?.addEventListener("click", () => loadAttendance(_attOffset + 1));
    el("adm-att-next")?.addEventListener("click", () => loadAttendance(Math.max(-앞달한도, _attOffset - 1)));
    /* 출근부는 매번 다시 그려지므로 개별 [✕] 대신 표가 담긴 상자에 위임합니다 */
    el("adm-att-body")?.addEventListener("click", e => {
      const btn = e.target.closest("[data-del-nick]");
      if (btn) removeMember(btn.getAttribute("data-del-nick"));
    });
    el("adm-pin-msg-save")?.addEventListener("click", savePinnedMessage);
    el("adm-pin-msg-clear")?.addEventListener("click", clearPinnedMessage);
    el("adm-uid-copy")?.addEventListener("click", copyMyUid);
    el("adm-hist-apply")?.addEventListener("click", applyHistory);
    el("adm-chat-clear")?.addEventListener("click", clearChat);
    el("adm-wc-clear")?.addEventListener("click", clearWordcount);
    el("adm-wce-load")?.addEventListener("click", wceLoad);
    el("adm-wce-nick")?.addEventListener("change", wceShowNow);
    el("adm-wce-save")?.addEventListener("click", wceSave);
    /* 날짜 칸은 어제로 시작 — 고칠 일은 대개 어제 것이라서요 */
    { const d = el("adm-wce-day"); if (d && !d.value) d.value = 날더하기(dayKey(new Date()), -1); }
    el("adm-log-open")?.addEventListener("click", openAttendLog);
    el("adm-absent-run")?.addEventListener("click", runAbsent);
    el("adm-honor-run")?.addEventListener("click", runHonor);
    el("adm-honor-save")?.addEventListener("click", saveHonor);
    el("adm-honor-clear")?.addEventListener("click", clearHonor);
    el("adm-honor-ex-add")?.addEventListener("click", addHonorExclude);
    el("adm-honor-ex-list")?.addEventListener("click", e => {
      const b = e.target.closest("[data-honor-ex-del]"); if (b) delHonorExclude(b.getAttribute("data-honor-ex-del"));
    });
    el("adm-honor-list")?.addEventListener("change", e => {     // 최대 7명 — 여덟째를 누르면 되돌립니다
      const c = e.target;
      if (c && c.matches && c.matches("[data-honor-nick]") &&
          document.querySelectorAll("#adm-honor-list [data-honor-nick]:checked").length > HONOR_MAX) {
        c.checked = false; msg("adm-honor-msg", `최대 ${HONOR_MAX}명까지예요. 다른 분 체크를 먼저 풀어 주세요.`, true);
      }
    });

    /* 🤝 지원군 — 줄은 다시 그려지므로 상자에 위임합니다 */
    el("adm-helper-save")?.addEventListener("click", saveHelpers);
    el("adm-helper-reset")?.addEventListener("click", () => {
      _helperPhotos = ["", "", "", "", "", ""];
      지원군줄그리기(null);
      msg("adm-helper-msg", "처음 값으로 돌렸어요 — [저장] 을 눌러야 방에 반영돼요.");
    });
    el("adm-helper-rows")?.addEventListener("click", e => {
      const x = e.target.closest("[data-helper-nophoto]");
      if (x) {
        e.stopPropagation();
        const 적던것 = 지원군읽어오기();
        _helperPhotos[Number(x.getAttribute("data-helper-nophoto"))] = "";
        지원군줄그리기(적던것);
        return;
      }
      const b = e.target.closest("[data-helper-photo]");
      if (b) { _helperPick = Number(b.getAttribute("data-helper-photo")); el("adm-helper-file")?.click(); }
    });
    el("adm-helper-file")?.addEventListener("change", async e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f || _helperPick < 0) return;
      try {
        const 적던것 = 지원군읽어오기();
        _helperPhotos[_helperPick] = await 지원군사진줄이기(f);
        지원군줄그리기(적던것);
        msg("adm-helper-msg", "사진을 넣었어요 — [저장] 을 눌러야 방에 반영돼요.");
      } catch (err) {
        msg("adm-helper-msg", "사진을 못 읽었어요. 다른 사진으로 해 보세요.", true);
      }
    });

    /* ❔ 출석부 설명 모음 (2026-10-06 — 콩) — 필요할 때만 펴 봅니다 */
    el("adm-att-help-btn")?.addEventListener("click", () => {
      const 상자 = el("adm-att-help"), 단추 = el("adm-att-help-btn");
      if (!상자) return;
      상자.hidden = !상자.hidden;
      단추.setAttribute("aria-expanded", String(!상자.hidden));
    });

    /* ☰ 출석부 메뉴 (2026-10-06 — 콩) — 가끔 쓰는 단추는 평소엔 숨깁니다 */
    el("adm-att-menu-btn")?.addEventListener("click", () => {
      const 메뉴 = el("adm-att-menu"), 단추 = el("adm-att-menu-btn");
      if (!메뉴) return;
      메뉴.hidden = !메뉴.hidden;
      단추.setAttribute("aria-expanded", String(!메뉴.hidden));
    });

    /* =====================================================================
       🗂️ 칸 접기 (2026-10-06 — 콩)
       "필요한 거만 그때그때 펴서 볼 수 있도록. 기본은 접혀 있는 거고."
       출석부 아래 칸(.adm-grid 안의 .adm-card)마다 제목 줄에 단추를 답니다.
       ★ 칸을 새로 만들어도 여기는 안 고쳐도 됩니다 — 격자 안에 있으면 저절로 붙어요.
       ★ 감추기만 합니다. 접힌 칸도 속은 그대로 살아 있어서, 펴면 바로 보입니다.
       ★ 접힘 여부는 기억하지 않습니다 — 열 때마다 전부 접힌 채로 시작해요.
       ===================================================================== */
    document.querySelectorAll(".adm-grid .adm-card").forEach(칸 => {
      const 제목 = 칸.querySelector(":scope > h2");
      if (!제목) return;
      const 단추 = document.createElement("button");
      단추.type = "button";
      단추.className = "adm-fold-btn";
      제목.appendChild(단추);
      const 칠하기 = () => {
        const 접힘 = 칸.classList.contains("folded");
        단추.setAttribute("aria-label", 접힘 ? "펴기" : "접기");   // 모양(꺾쇠)은 CSS 가 그립니다
        단추.title = 접힘 ? "펴기" : "접기";
        단추.setAttribute("aria-expanded", String(!접힘));
      };
      칸.classList.add("folded");
      칠하기();
      제목.addEventListener("click", () => { 칸.classList.toggle("folded"); 칠하기(); });
    });
    el("adm-log-close")?.addEventListener("click", closeAttendLog);
    el("adm-log-prev")?.addEventListener("click", () => loadAttendLog(_logOffset + 1));
    el("adm-log-next")?.addEventListener("click", () => loadAttendLog(_logOffset - 1));
    /* 바깥을 누르거나 ESC 로도 닫힙니다 */
    el("adm-log-modal")?.addEventListener("click", e => {
      if (e.target === el("adm-log-modal")) closeAttendLog();
    });
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      if (!el("adm-log-modal")?.hasAttribute("hidden")) closeAttendLog();
    });
    /* 🔐 입장 승인 · 🚫 내보내기 */
    /* 👋 입장 인사 */
    el("adm-hello-save")?.addEventListener("click", saveHello);
    el("adm-attmin-save")?.addEventListener("click", saveAttMin);
    loadAttMin();
    el("adm-force-send")?.addEventListener("click", sendForceReload);
    el("adm-verpause-toggle")?.addEventListener("click", toggleVerPause);
    el("adm-hello-clear")?.addEventListener("click", clearHello);
    el("adm-bnotice-save")?.addEventListener("click", saveBoardNotice);
    el("adm-bnotice-clear")?.addEventListener("click", clearBoardNotice);
    el("adm-bnotice")?.addEventListener("input", 공지글자수);
    el("adm-bnotice")?.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing) saveBoardNotice();
    });

    /* ⏳ 옛 날짜 채우기 · 📌 입장일 다시 셈 (방장에게만 보이는 칸) */
    el("adm-att-fill")?.addEventListener("click", fillOldStayMins);
    el("adm-att-rebuild")?.addEventListener("click", rebuildFirstSeen);

    /* 🖥️ 화면 공유 제한 (방장에게만 보이는 칸) */
    el("adm-share-save")?.addEventListener("click", saveShareLimit);
    el("adm-share-reset")?.addEventListener("click", resetShareLimit);

    /* 🛡️ 운영진 명단 (방장에게만 보이는 칸) */
    el("adm-staff-add")?.addEventListener("click", () => addStaff(el("adm-staff-nick")?.value));
    el("adm-staff-nick")?.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing) addStaff(el("adm-staff-nick")?.value);
    });
    el("adm-staff-list")?.addEventListener("click", e => {
      const b = e.target.closest("[data-staff-del]");
      if (b) delStaff(b.getAttribute("data-staff-del"));
    });

    /* 🔑 비밀번호 초기화 */
    el("adm-pwreset-find")?.addEventListener("click", () => pwresetFind(el("adm-pwreset-nick")?.value));
    el("adm-pwreset-nick")?.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing) pwresetFind(el("adm-pwreset-nick")?.value);
    });
    el("adm-pwreset-copy")?.addEventListener("click", pwresetCopy);
    el("adm-pwreset-clear")?.addEventListener("click", pwresetClear);

    el("adm-allow-add")?.addEventListener("click", () => addAllow(el("adm-allow-nick")?.value));
    el("adm-allow-nick")?.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing) addAllow(el("adm-allow-nick")?.value);
    });
    el("adm-allow-seed")?.addEventListener("click", seedAllow);
    el("adm-allow-list")?.addEventListener("click", e => {
      const b = e.target.closest("[data-allow-del]");
      if (b) delAllow(b.getAttribute("data-allow-del"));
    });


  /* =====================================================================
     🩹 출석 복구 (2026-08-22 — 콩)
     ---------------------------------------------------------------------
     2026-08-22 새벽 사고(_pulse 선언이 사라져 접속자 화면을 다시 그리는
     길이 죽었던 건) 때 들어온 분들의 출석이 안 남았습니다.

     ★★★ **복원이 아니라 재구성입니다.** 원본 백업이 있는 게 아니라,
       그날 살아남은 다른 자취로 되짚는 것이에요. 그래서 **무엇을 근거로
       찾았는지 다 보여주고**, 방장이 확인한 것만 넣습니다.
       자동으로 우르르 넣으면 **없는 출석이 생깁니다** — 출석은 이 방에서
       규칙(한 달 18일)의 근거라, 없는 걸 만들면 규칙이 무너져요.

     [무엇으로 되짚나 — 센 것부터]
       ⏱️ 작업 시간  users/{닉}/timeSegs/{날}/{키} = {s,a,b}
                     그날 가장 이른 a 가 곧 첫 입장 시각입니다. 가장 좋아요.
       🚪 출입 기록  attendlog/{날} 의 {n,t,k:"in"} — **서버 시각**이라 정확.
       ✍️ 글자수     wordlog/{날}/{닉} — 시각은 없지만 "그날 있었다" 는 증거.

     ★ 셋 다 없는 분은 못 찾습니다. 들어와서 상태도 안 잡고 글도 안 쓰고
       말도 안 했으면 남는 게 없어요. 그분은 손으로 넣어야 합니다.
     ===================================================================== */

  const 하루MS = 86400000;
  const 날짜글 = (d) => {
    const t = new Date(d);
    return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;
  };
  const 시각글 = (ms) => {
    const t = new Date(Number(ms) || 0);
    return `${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`;
  };

  let _복구감 = [];   // { 날, 닉, 시각, 근거[] }

  /** 하루치를 훑어 "자취는 있는데 출석부엔 없는" 사람을 찾습니다 */
  async function 하루훑기(날, 명단) {
    const [attSnap, logSnap, wordSnap] = await Promise.all([
      db.ref(`attendance/${날}`).once("value"),
      db.ref(`attendlog/${날}`).once("value").catch(() => null),
      db.ref(`wordlog/${날}`).once("value").catch(() => null),
    ]);
    const 있는사람 = attSnap.val() || {};
    const 찾음 = new Map();   // 닉 → { 시각, 근거[] }

    const 담기 = (닉, 시각, 근거) => {
      if (!닉 || 있는사람[닉]) return;            // 이미 출석부에 있음
      const 옛 = 찾음.get(닉);
      /* 여러 근거가 나오면 **가장 이른 시각**을 씁니다 — 첫 입장이니까요.
         시각이 없는 근거(글자수)는 시각을 안 덮어씁니다. */
      if (!옛) 찾음.set(닉, { 시각: 시각 || 0, 근거: [근거] });
      else {
        if (시각 && (!옛.시각 || 시각 < 옛.시각)) 옛.시각 = 시각;
        if (!옛.근거.includes(근거)) 옛.근거.push(근거);
      }
    };

    /* 🚪 출입 기록 — 서버 시각이라 가장 믿을 만합니다 */
    const 로그 = logSnap && logSnap.val ? (logSnap.val() || {}) : {};
    Object.values(로그).forEach(r => {
      if (r && r.n && r.k === "in") 담기(r.n, Number(r.t) || 0, "🚪 출입");
    });
    /* ✍️ 글자수 — 시각은 없지만 "그날 있었다" 는 증거 */
    const 글 = wordSnap && wordSnap.val ? (wordSnap.val() || {}) : {};
    Object.keys(글).forEach(닉 => 담기(닉, 0, "✍️ 글자수"));

    /* ⏱️ 작업 시간 — 사람마다 따로 읽습니다 (users 루트는 읽기 권한이 없어요).
       ★ 이미 찾은 사람도 읽습니다 — 시각이 **더 이르고 더 정확**하거든요. */
    for (const 닉 of 명단) {
      if (있는사람[닉]) continue;
      try {
        const seg = await db.ref(`users/${닉}/timeSegs/${날}`).once("value");
        const v = seg.val();
        if (!v) continue;
        let 첫 = 0;
        Object.values(v).forEach(x => {
          const a = Number(x && x.a) || 0;
          if (a && (!첫 || a < 첫)) 첫 = a;
        });
        if (첫) 담기(닉, 첫, "⏱️ 작업 시간");
      } catch (e) { /* 못 읽으면 건너뜁니다 */ }
    }

    return [...찾음.entries()].map(([닉, x]) => ({ 날, 닉, 시각: x.시각, 근거: x.근거 }));
  }

  async function findMissingAttendance(며칠) {
    const box = el("adm-fix-list");
    if (!box) return;
    const 고른날 = el("adm-fix-date") && el("adm-fix-date").value;
    if (!고른날) { msg("adm-fix-msg", "날짜를 먼저 골라 주세요.", true); return; }
    box.textContent = "훑는 중…";
    msg("adm-fix-msg", "");
    try {
      const owner = (await db.ref("nickOwner").once("value")).val() || {};
      const 명단 = Object.keys(owner);
      const 끝 = new Date(고른날 + "T12:00:00").getTime();
      const 날들 = [];
      for (let i = 며칠 - 1; i >= 0; i--) 날들.push(날짜글(끝 - i * 하루MS));

      _복구감 = [];
      for (const 날 of 날들) {
        box.textContent = `훑는 중… ${날}`;
        const r = await 하루훑기(날, 명단);
        _복구감 = _복구감.concat(r);
      }
      _복구감.sort((a, b) => (a.날 < b.날 ? -1 : a.날 > b.날 ? 1 : (a.닉 < b.닉 ? -1 : 1)));

      const 기간 = 며칠 > 1
        ? `<b>${escapeHtml(날들[0])}</b> ~ <b>${escapeHtml(날들[날들.length-1])}</b>`
        : `<b>${escapeHtml(날들[0])}</b>`;
      if (!_복구감.length) {
        box.innerHTML = `${기간} — 빠진 출석이 없어요. 👏`;
        return;
      }
      box.innerHTML = `
        <div style="margin-bottom:8px">${기간} — 자취는 있는데 출석부에 없는 분 <b>${_복구감.length}</b>건</div>
        <div class="adm-scroll" style="max-height:240px">
          ${_복구감.map((x, i) => `
            <div class="adm-row">
              <label style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer">
                <input type="checkbox" class="adm-fix-pick" data-i="${i}" checked>
                <span class="n">${escapeHtml(x.닉)}</span>
              </label>
              <span class="s">${escapeHtml(x.날)} ${x.시각 ? 시각글(x.시각) : "시각 모름"}</span>
              <span class="s">${x.근거.map(escapeHtml).join(" ")}</span>
            </div>`).join("")}
        </div>
        <div class="adm-inline" style="margin-top:10px">
          <button class="adm-btn" id="adm-fix-go">고른 것만 출석부에 넣기</button>
        </div>
        <p class="adm-sub" style="margin-top:6px">
          ★ <b>시각 모름</b>은 글자수만 남은 분이에요 — 그날 <b>정오</b>로 넣습니다.
          정확한 시각을 아시면 넣은 뒤 손으로 고쳐 주세요.
        </p>`;
      const go = el("adm-fix-go");
      if (go) go.addEventListener("click", applyAttendanceFix);
    } catch (e) {
      box.textContent = "훑지 못했어요. " + (e.code || e.message || "");
    }
  }

  /* =====================================================================
     ✍️ 손으로 넣기 (2026-08-22)
     ---------------------------------------------------------------------
     되짚기로 못 찾는 분이 있습니다 — 들어와서 상태도 안 잡고 글도 안 쓰고
     말도 안 했으면 서버에 남는 게 없어요. 본인이 말해 주면 넣어야 하는데,
     **넣을 곳을 안 만들어 놓고 "손으로 넣어 주세요" 라고만 적어 뒀습니다.**
     안내는 있는데 길이 없으면 그 안내는 없느니만 못하죠.

     ★ 되짚기와 같은 규칙을 지킵니다 —
       · 이미 있는 기록은 **안 덮습니다** (진짜가 우선)
       · 넣은 줄에는 fixed 표를 남깁니다 (나중에 가릴 수 있게)
       · 방장만 할 수 있습니다
     ===================================================================== */
  async function addAttendanceByHand() {
    if (!ownerOnly("출석을 손으로 넣는 것")) return;
    const nick = (el("adm-hand-nick")?.value || "").trim();
    const 날   = el("adm-hand-date")?.value || "";
    const 시각 = el("adm-hand-time")?.value || "12:00";
    if (!nick || !날) { msg("adm-fix-msg", "닉네임과 날짜를 적어 주세요.", true); return; }
    if (/[.#$/\[\]]/.test(nick)) {
      msg("adm-fix-msg", "닉네임에 . $ # [ ] / 는 쓸 수 없어요.", true); return;
    }
    try {
      /* ★ 명단에 있는 닉인지 봅니다 — 오타로 없는 사람을 만들면
         출석부에 유령 줄이 생기고, 그 줄은 아무도 못 지웁니다. */
      const owner = (await db.ref("nickOwner/" + nick).once("value")).val();
      if (!owner) {
        msg("adm-fix-msg", `"${nick}" 은 명단에 없는 닉네임이에요. 오타가 아닌지 봐주세요.`, true);
        return;
      }
      const 있나 = await db.ref(`attendance/${날}/${nick}`).once("value");
      if (있나.exists()) {
        msg("adm-fix-msg", `${nick} 님은 ${날} 에 이미 기록이 있어요 — 덮지 않았습니다.`, true);
        return;
      }
      const t = new Date(`${날}T${시각}:00`).getTime();
      if (!Number.isFinite(t)) { msg("adm-fix-msg", "시각을 읽지 못했어요.", true); return; }
      await db.ref(`attendance/${날}/${nick}`).set({ firstAt: t, at: t, fixed: true });
      await loadAttendance(_attOffset, { 다시읽기: true });
      const inp = el("adm-hand-nick"); if (inp) inp.value = "";
      msg("adm-fix-msg", `✅ ${nick} — ${날} ${시각} 로 넣었어요.`);
    } catch (e) {
      msg("adm-fix-msg", "넣지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  async function applyAttendanceFix() {
    const 고른것 = [...document.querySelectorAll(".adm-fix-pick:checked")]
      .map(c => _복구감[Number(c.getAttribute("data-i"))]).filter(Boolean);
    if (!고른것.length) { msg("adm-fix-msg", "고른 것이 없어요.", true); return; }
    if (!confirm(`${고른것.length}건을 출석부에 넣을까요?\n\n` +
                 `남은 자취로 되짚은 것이라 정확한 복원이 아닙니다.\n` +
                 `근거를 한 번 더 확인해 주세요.`)) return;

    const 단추 = el("adm-fix-go");
    if (단추) { 단추.disabled = true; 단추.textContent = "넣는 중…"; }
    try {
      /* ★ 이미 있는 줄은 덮지 않습니다 — 훑을 때 걸렀지만, 그 사이에
         본인이 들어와 적혔을 수도 있어요. 되짚은 값이 진짜를 밀어내면 안 됩니다. */
      const 뭉치 = {};
      for (const x of 고른것) {
        const 있나 = await db.ref(`attendance/${x.날}/${x.닉}`).once("value");
        if (있나.exists()) continue;
        /* 시각을 모르면 그날 정오 — 새벽·자정으로 넣으면 하루가 어긋나 보입니다 */
        const t = x.시각 || new Date(x.날 + "T12:00:00").getTime();
        뭉치[`${x.날}/${x.닉}`] = { firstAt: t, at: t, fixed: true };
      }
      const 수 = Object.keys(뭉치).length;
      if (수) await db.ref("attendance").update(뭉치);
      await loadAttendance(_attOffset, { 다시읽기: true });
      msg("adm-fix-msg", `✅ ${수}건을 넣었어요.` + (수 < 고른것.length
        ? ` (${고른것.length - 수}건은 그새 본인 기록이 생겨 건드리지 않았어요)` : ""));
      const box = el("adm-fix-list");
      if (box) box.textContent = "다시 훑으려면 날짜를 고르고 눌러 주세요.";
    } catch (e) {
      if (단추) { 단추.disabled = false; 단추.textContent = "고른 것만 출석부에 넣기"; }
      msg("adm-fix-msg", "넣지 못했어요. " + (e.code || e.message || ""), true);
    }
  }

  /* [철거 2026-10-06 — 콩] 🧹 떠도는 자취 줍기(지울자리 · loadPurgeList · showPurgeDetail ·
     purgeMember) — 칸과 함께 걷었습니다. 멤버를 지우는 길은 출근부 [✕](removeMember)
     하나로 남습니다 — 그쪽이 새 자리까지 함께 지웁니다. */


    /* 🩹 출석 복구 */
    {
      const 날 = el("adm-fix-date");
      if (날 && !날.value) 날.value = 날짜글(Date.now());
    }
    {
      const 날2 = el("adm-hand-date");
      if (날2 && !날2.value) 날2.value = 날짜글(Date.now());
    }
    el("adm-hand-add")?.addEventListener("click", addAttendanceByHand);
    el("adm-fix-day")?.addEventListener("click", () => findMissingAttendance(1));
    el("adm-fix-week")?.addEventListener("click", () => findMissingAttendance(7));


    el("adm-forest-reload")?.addEventListener("click", loadForest);
    el("adm-forest-sweep")?.addEventListener("click", sweepForest);
    el("adm-forest-clear")?.addEventListener("click", clearForest);
    /* 목록은 다시 그려지므로 개별 [삭제] 대신 목록에 위임합니다 */
    el("adm-forest-list")?.addEventListener("click", e => {
      const btn = e.target.closest("[data-forest-del]");
      if (btn) removeForestNote(btn.getAttribute("data-forest-del"));
    });
  });
})();
