/* TheMagam © 링가링 · 무단 복제·재배포 금지 */
/* =====================================================================
   script_pet.js — 🎮 my hero · 방치형 캐릭터 키우기 (2026-12-07 — 콩 요청, 혼자 방 먼저)
   ---------------------------------------------------------------------
   [무엇인가]
   게임 캐릭터를 키우는 방치형 육성. 따로 눌러서 밥을 주는 게 아니라, **글 쓴 만큼 저절로 크는** 캐릭터예요.
   아래 알약 줄 🍅 Pomodoro 와 🗂️ 나의 작업 사이의 [🎮 my hero] 알약을 누르면 **내 카드 오른쪽에 캐릭터 카드**가 켜지고, 다시 누르면 꺼집니다.

   [콩이 정한 것]
     · 먹이(=코인) = 작업 시간 · 글자수 · 뽀모도로 완료 · 출석(접속)  (네 가지 모두)
     · 각자 키웁니다 (남의 캐릭터를 구경하는 건 없음)
     · 레벨이 오를 때마다 채팅 창에 알립니다 — 모습이 바뀌는 레벨(STAGE_AT)은 **캐릭터 그림이 있는 큰 알림**, 나머지는 **작은 한 줄** (2026-12-07 콩)
     · 방치하면 배고프다(HP 감소) → 쓰러진다 → 모험을 떠난다(도망)
     · 그림 = 픽셀 아트 (코드로 그립니다 — LINES 표). ★ 새(鳥) 모양은 쓰지 않습니다 (콩이 무서워함)
     · 시작할 때 11라인 중 하나가 랜덤: 왕족(왕자·공주 랜덤) · 용사 · 마법사 · 기사 · 사제 · 백성 · 해적 · 닌자 · 탐험가 · 요정 · 마녀
     · 승급 레벨 = 1 / 3 / 6 / 10 / 15 / 25 (STAGE_AT)
     · 먹이에 🖥 화면 공유 시간도 포함 (30분에 1점, 하루 2시간=4점까지 — 동시 8명 제한이라 공평하게 조금만) — 콩 2026-12-07
     · 카드를 누르면 점수 기준 설명서가 뜹니다 (manual)
     · 공개: 혼자 방은 늘, 본방은 2026-12-08 부터 (콩이 my hero 만 먼저 열었어요 — window.HERO_MAIN_OPEN, script_dock.js). 원래는 12/18 0시(한국시간)였습니다 (isOpen)

   [어떻게 크나 — 새로 기록하는 것은 없습니다]
   이미 쌓이는 기록을 **읽어서** 점수로 바꿉니다. (하루 점수 = 아래 FOOD)
       작업  worktime/{날}/{닉}           분 → 6분에 1점, 하루 5시간(300분)까지
       글자  wordlog/{날}/{닉}/total      200자에 1점, 하루 6000자까지
       뽀모  users/{닉}/pomoSessions/{날}.count   1개 3점, 하루 12개까지
       출석  attendance/{날}/{닉}         있으면 5점
       공유  users/{닉}/shareMin/{날}     분 → 30분에 1점, 하루 2시간(120분)까지  (화면 공유 중 이 파일이 쌓음)
   ★ 상한이 있어서 밤새 켜 두거나 도배해도 점수가 무한히 오르지 않습니다.
   ★ 하루가 **끝난 뒤**에 접어서 xp 에 더하고, 오늘 것은 화면에서만 실시간으로 얹어 보여줍니다.

   [저장]
   users/{닉}/pet = { ln, born, xp, sync, fed, ann, best, runs, gone, at }
     ln   = 라인(prince/princess/hero/mage/knight/priest/folk/pirate/ninja/explorer/fairy/witch) — 시작할 때 한 번 정해짐
     xp   = 어제까지 접은 점수 · sync = 마지막으로 접은 날 · fed = 마지막으로 점수를 얻은 날
     ann  = 승급 알림을 낸 가장 높은 레벨 · gone = 모험을 떠났는지
   ★ 보안규칙: users/$nick 은 **본인만** 읽고 씁니다 → 규칙을 고치지 않습니다.
   ★ 읽는 양: 하루 치 4곳. 접속하고 몇 초 뒤 한 번, 이후 10분마다.
   ===================================================================== */
(function () {
  "use strict";

  /* 🎄 공개 시각 — 혼자 방(?solo=1)은 늘 열려 있고, 본방은 크리스마스 에디션·신년 리뉴얼과 같은 12/18 0시(한국시간)에 열립니다.
     (script_sidetabs.js 의 window.renewalOpen — 작품 추천·데드라인과 같은 스위치.) 그 전에는 본방에서 아무것도 안 그리고 서버도 안 읽습니다. */
  const OPEN_AT = Date.parse("2026-12-18T00:00:00+09:00");
  const isOpen = () => window.SOLO === true || window.HERO_MAIN_OPEN === true || (typeof window.renewalOpen === "function" ? window.renewalOpen() : Date.now() >= OPEN_AT);

  /* ---------- 조절 칸 (숫자만 바꾸면 됩니다) ---------- */
  const FOOD = {
    workMinPerPt: 6,  workDayCapMin: 300,    // 작업
    charPerPt: 200,   charDayCap: 6000,      // 글자
    pomoPt: 3,        pomoDayCap: 12,        // 뽀모
    attendPt: 5,                             // 출석
    shareMinPerPt: 30, shareDayCapMin: 120   // 화면 공유 — 동시에 8명만 켤 수 있어 공평하게 아주 조금만 (콩 2026-12-07)
  };
  const COUPON_AT = Math.floor(FOOD.workDayCapMin / FOOD.workMinPerPt) + Math.floor(FOOD.charDayCap / FOOD.charPerPt) + FOOD.pomoDayCap * FOOD.pomoPt + Math.floor(FOOD.shareDayCapMin / FOOD.shareMinPerPt) + FOOD.attendPt;   // 하루 최대 코인 (125)
  const HUNGRY_AT = 2;   // 마지막으로 먹은 지 N일 → 배고픔
  const SICK_AT   = 4;   //                      → 쓰러짐
  const RUN_AT    = 7;   // 점수 없는 날이 이어져 마지막 먹은 날로부터 N일 → 모험을 떠남
  const LOOKBACK  = 45;  // 오래 비웠어도 최대 이만큼만 거슬러 읽음
  const XP_UNIT   = 15;  // Lv.1~XP_FLAT_FROM : 레벨 L 에 닿는 누적 xp = XP_UNIT × (L-1)²  (2026-12-07 콩: 30 → 15 로 절반 — 만렙까지 너무 길어서)
  const XP_FLAT_FROM = 6;   // 2026-12-09 콩: 후반 텀 줄이기 — 이 레벨부터는 한 레벨에 XP_FLAT 점씩 일정 (하루 125점 꽉 채우면 Lv.25 까지 약 4주)
  const XP_FLAT   = 165;    //   (Lv.6→7 에 드는 점수와 같은 값이라 곡선이 매끄럽고, Lv.1~6 은 예전과 똑같아 이미 키운 영웅의 레벨이 내려가지 않습니다)
  const STAGE_AT  = [1, 3, 6, 10, 15, 25];   // 승급(모습이 바뀌는) 레벨
  const HP_BY_GAP = [10, 10, 6, 4, 2, 1, 1]; // 며칠 굶었나 → HP (칸 수 10)
  /* 🎟 코인 쿠폰 (2026-12-10 콩) — 하루 코인을 **상한(125)까지 다 채우면** 그날 쿠폰 1장이 바로 나옵니다 (하루 1장).
     +10 / +15 / +20 / +25 — 큰 쿠폰일수록 드물게. 같은 날은 새로고침·다른 기기에서도 **같은 결과**(닉+날짜로 정해짐).
     ★ 쿠폰은 코인을 그냥 주는 게 아니라 **그날 코인 한도를 +N 늘려 주는 이용권**입니다 (콩 확정): 한도가 찬 항목을 넘겨 더 일한 만큼
       (작업 6분·글자 200자·뽀모 1개 3코인·공유 30분 = 1코인)이 '쿠폰 보너스'로 N 까지 쌓입니다. 쿠폰을 받기 전에 넘긴 분량은 세지 않습니다(받는 순간 도장 cpo). 혼자 방(?solo=1)에서 먼저 — 본방은 window.HERO_COUPON_MAIN = true 로 엽니다. */
  const COUPON_TABLE = [[10, 40], [15, 30], [20, 20], [25, 10]];   // [쿠폰 코인, 확률 %] — 합 100
  const couponOn = () => window.SOLO === true || window.HERO_COUPON_MAIN === true;
  /* 💘 하트 코인 (2026-12-10 콩) — 프로필 카드에 하트를 쏠 때마다 코인 +1. 하루 코인 한도(125)와는 **완전히 별개**라 한도·쿠폰 문턱에 안 들어가고 그냥 더해집니다.
     하트는 한 사람에게 하루 한 번만 쏠 수 있어서(서버가 막음) 중복으로 셀 수 없고, 하루 최대치는 '내가 쏠 수 있는 사람 수'입니다.
     혼자 방(?solo=1)에서 먼저 — 본방은 window.HERO_HEART_MAIN = true 로 엽니다. */
  const heartCoinOn = () => window.SOLO === true || window.HERO_HEART_MAIN === true;
  window.heroHeartCoinOn = heartCoinOn;
  /* 🍀 행운 코인 (2026-12-11 콩) — 하트를 쏠 때 그날 **처음 3번**(하트 3개째까지)은 티켓이 한 장씩 나옵니다. 가려진 9칸 중 하나를 골라 긁으면 코인이 나와요(꽝 30%).
     결과는 '닉+날짜+티켓번호'로 **미리 정해져** 있어서 새로고침·다른 기기에서 다시 뽑아도 같아요(칸을 고르는 건 손맛). 하트 코인처럼 하루 한도(125)·쿠폰 문턱 밖에서 그냥 더해집니다.
     하트 코인이 켜져 있어야 하고(티켓이 하트에서 나오니까), 혼자 방(?solo=1)에서 먼저 — 본방은 window.HERO_LUCK_MAIN = true 로 엽니다. */
  const LUCK_TABLE = [[15, 5], [10, 3], [7, 5], [5, 8], [3, 14], [2, 17], [1, 18], [0, 30]];   // [코인, 확률 %] — 합 100 (평균 약 2.7코인)
  const LUCK_MAX = 3;   // 하루 티켓 수
  const luckOn = () => (window.SOLO === true || window.HERO_LUCK_MAIN === true) && heartCoinOn();
  window.heroLuckOn = luckOn;
  const luckOf = (n, day, i) => {
    let h = 2166136261; const s = `${n}|${day}|luck|${i}`;
    for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619) >>> 0; }
    let r = h % 100;
    for (const [v, p] of LUCK_TABLE) { if (r < p) return v; r -= p; }
    return 0;
  };
  const couponOf = (n, day) => {
    let h = 2166136261; const s = `${n}|${day}|cpn`;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    let r = h % 100;
    for (const [v, p] of COUPON_TABLE) { if (r < p) return v; r -= p; }
    return COUPON_TABLE[0][0];
  };
  /* 채팅에 알리는 레벨 */
  const MILESTONES = [3, 6, 10, 15, 20, 25, 30, 40, 50, 75, 100];

  /* ---------- 🎨 픽셀 캐릭터 (16×16, 코드로 그림) ----------
     LINES[라인].st[단계] = 옷·소품 설명표. build() 가 칸을 채우고 테두리를 둘러 <svg> 로 냅니다.
     새 모양 금지(콩이 무서워함) — 사람·식물형 캐릭터만. */
  const OL = "#3B2F2F", GOLD = "#EFB93A", GEM = "#E24B4A", BR = "#8A5A2B", Y = "#FFF3A0";
  const LINES = {
    prince: { icon: "👑", names: ["시종", "어린 왕자", "왕자", "황태자", "왕", "대왕"], st: [
      { top: "#C9B27C", trim: "#8A7A4A", pants: "#6B5A3A", hair: "#8A5A2B" },
      { top: "#4A78C8", trim: GOLD, pants: "#3C4A78", hair: "#E0A030", hat: "circ" },
      { top: "#4A78C8", trim: GOLD, pants: "#3C4A78", hair: "#E0A030", hat: "circ", cape: "#C8423A" },
      { top: "#2E4F9E", trim: GOLD, pants: "#26356E", hair: "#E0A030", hat: "crownS", cape: "#C8423A", item: "scepter" },
      { top: "#B02A37", trim: GOLD, collar: "#FFFFFF", pants: "#7A1F2B", hair: "#E0A030", hat: "crownL", cape: "#6A1B9A", item: "scepter" },
      { top: GOLD, trim: "#B02A37", collar: "#FFFFFF", pants: "#C8943A", hair: "#E0A030", hat: "crownL", cape: "#B02A37", item: "scepter", sp: [[1, 3, Y], [14, 7, Y], [2, 8, Y]] }] },
    princess: { icon: "👑", names: ["시종", "어린 공주", "공주", "왕세녀", "여왕", "대여왕"], st: [
      { top: "#C9B27C", trim: "#8A7A4A", robe: 1, hair: "#D9893A", long: 1 },
      { top: "#F4A6C0", trim: GOLD, robe: 1, hair: "#E6A24A", long: 1, hat: "circ" },
      { top: "#E96A9A", trim: GOLD, robe: 1, hair: "#E6A24A", long: 1, hat: "circ", cape: "#F4C0D1" },
      { top: "#8E5BD0", trim: GOLD, robe: 1, hair: "#E6A24A", long: 1, hat: "crownS", cape: "#F4A6C0", item: "scepter" },
      { top: "#C2185B", trim: GOLD, collar: "#FFFFFF", robe: 1, hair: "#E6A24A", long: 1, hat: "crownL", cape: "#6A1B9A", item: "scepter" },
      { top: GOLD, trim: "#C2185B", collar: "#FFFFFF", robe: 1, hair: "#E6A24A", long: 1, hat: "crownL", cape: "#B02A37", item: "scepter", sp: [[1, 3, Y], [14, 7, Y], [2, 8, Y]] }] },
    hero: { icon: "⚔️", names: ["견습 용사", "수련생", "모험가", "용사", "영웅", "전설의 용사"], st: [
      { top: "#8FBF6A", trim: "#6B4A2A", pants: "#6B5A3A", item: "stick" },
      { top: "#4A9E5C", trim: "#6B4A2A", pants: "#4A4A6A", hat: "band", hc: "#E24B4A", item: "shortsword" },
      { top: "#3D8F6A", trim: "#6B4A2A", pants: "#4A4A6A", scarf: "#E24B4A", hat: "band", hc: "#E24B4A", item: "sword" },
      { top: "#6A8FC8", trim: GOLD, pants: "#3C4A78", armor: 1, pad: "#9AB5E0", emb: GOLD, hat: "band", hc: GOLD, item: "sword", shield: ["#3A6FD8", GOLD] },
      { top: "#9AA7B8", trim: GOLD, pants: "#4A5568", armor: 1, pad: "#C8D2E0", emb: "#3A6FD8", cape: "#3A6FD8", hat: "band", hc: "#3A6FD8", item: "sword", shield: ["#3A6FD8", GOLD] },
      { top: GOLD, trim: Y, pants: "#C8943A", armor: 1, pad: Y, emb: GEM, cape: "#2E4FD8", hat: "band", hc: Y, item: "sword", bl: Y, shield: [GEM, GOLD], sp: [[14, 1, Y], [14, 4, Y], [15, 7, Y], [1, 5, Y]] }] },
    mage: { icon: "🔮", names: ["견습 마법사", "수련 마법사", "마법사", "현자", "대마법사", "전설의 마법사"], st: [
      { top: "#9A8AD8", trim: "#6A4FB8", pants: "#5A4A8A", hair: "#6A4A2A", item: "wand" },
      { top: "#7B63C8", trim: "#B5A5F0", robe: 1, hair: "#6A4A2A", hat: "pointy", hc: "#7B63C8", ha: "#B5A5F0", item: "wand" },
      { top: "#6A4FB8", trim: GOLD, robe: 1, hair: "#6A4A2A", hat: "pointy", hc: "#6A4FB8", ha: GOLD, item: "staff", orb: "#7EE0F0" },
      { top: "#4A3A9A", trim: GOLD, robe: 1, hair: "#C0C0D8", hat: "pointy", hc: "#4A3A9A", ha: GOLD, item: "staff", orb: "#F4C0D1" },
      { top: "#2E2A7A", trim: GOLD, robe: 1, hair: "#EFEFF5", beard: "#EFEFF5", hat: "pointy", hc: "#2E2A7A", ha: GOLD, item: "staff", orb: "#F4C0D1", stars: 1 },
      { top: "#1E1A5A", trim: GOLD, robe: 1, hair: "#EFEFF5", beard: "#EFEFF5", cape: "#7B3FD8", hat: "pointy", hc: "#1E1A5A", ha: GOLD, item: "staff", orb: Y, stars: 1, sp: [[14, 0, Y], [15, 3, Y], [2, 4, Y], [1, 9, Y]] }] },
    knight: { icon: "🛡️", names: ["견습 기사", "수련 기사", "기사", "근위기사", "은빛 기사", "황금 기사"], st: [
      { top: "#B4B2A9", trim: "#7A6A4A", pants: "#6B5A3A", hat: "helm", hc: "#B4B2A9", item: "stick" },
      { top: "#B4B2A9", trim: "#7A6A4A", pants: "#5A5A66", armor: 1, pad: "#D0D0CA", emb: "#7A6A4A", hat: "helm", hc: "#B4B2A9", item: "shortsword", shield: ["#8A5A2B", "#B4B2A9"] },
      { top: "#B4B2A9", trim: "#5A5A66", pants: "#5A5A66", armor: 1, pad: "#D0D0CA", emb: "#378ADD", hat: "helm", hc: "#B4B2A9", plume: GEM, item: "sword", shield: ["#378ADD", "#F1EFE8"] },
      { top: "#C8CCD4", trim: GOLD, pants: "#5A5A66", armor: 1, pad: "#E8D080", emb: GOLD, cape: "#B02A37", hat: "helm", hc: "#C8CCD4", plume: "#B02A37", item: "sword", shield: ["#B02A37", GOLD] },
      { top: "#E4E8EE", trim: "#378ADD", pants: "#7A8494", armor: 1, pad: "#FFFFFF", emb: "#378ADD", cape: "#378ADD", hat: "helm", hc: "#E4E8EE", plume: "#378ADD", item: "sword", bl: "#F0F6FF", shield: ["#378ADD", "#FFFFFF"] },
      { top: GOLD, trim: Y, pants: "#C8943A", armor: 1, pad: Y, emb: GEM, cape: "#B02A37", hat: "helm", hc: GOLD, plume: GEM, item: "sword", bl: Y, shield: [GEM, GOLD], sp: [[14, 1, Y], [14, 4, Y], [1, 5, Y]] }] },
    priest: { icon: "✨", names: ["견습 사제", "수련 사제", "사제", "주교", "대주교", "성자"], st: [
      { top: "#F1EFE8", trim: "#D9C7A0", robe: 1, hair: "#6A4A2A" },
      { top: "#F1EFE8", trim: "#D9C7A0", robe: 1, hat: "hood", hc: "#E8E4D8", item: "wand", orb: Y },
      { top: "#FFFFFF", trim: GOLD, robe: 1, hair: "#6A4A2A", hat: "band", hc: GOLD, item: "staff", orb: Y },
      { top: "#FFFFFF", trim: GOLD, robe: 1, hair: "#6A4A2A", hat: "mitre", hc: "#FFFFFF", ha: GOLD, item: "staff", orb: Y },
      { top: "#FFF3D6", trim: GOLD, robe: 1, hair: "#6A4A2A", cape: "#E8B93A", hat: "mitre", hc: GOLD, ha: "#FFFFFF", item: "staff", orb: "#FFD080" },
      { top: "#FFFFFF", trim: "#B5D4F4", robe: 1, hair: "#C8B890", cape: "#B5D4F4", hat: "halo", item: "staff", orb: "#FFFFFF", sp: [[14, 0, Y], [15, 4, Y], [2, 3, Y], [1, 8, Y]] }] },
    folk: { icon: "🌾", names: ["마을 사람", "농부", "상인", "장인", "촌장", "마을의 영웅"], st: [
      { top: "#D9C7A0", trim: "#8A6A3B", pants: "#8A6A3B", hair: "#3A2A1A" },
      { top: "#6A9AC8", trim: "#8A6A3B", pants: "#8A6A3B", hair: "#3A2A1A", hat: "straw", hc: "#E6C675", item: "hoe" },
      { top: "#C8423A", trim: "#8A5A2B", pants: "#5A4A3A", hair: "#3A2A1A", hat: "cap", hc: "#378ADD", item: "bag" },
      { top: "#D9C7A0", trim: "#8A5A2B", apron: "#8A5A2B", pants: "#5A4A3A", hair: "#3A2A1A", hat: "band", hc: "#C8423A", item: "hammer" },
      { top: "#8A5A2B", trim: "#D9C7A0", robe: 1, hair: "#EFEFF5", beard: "#EFEFF5", item: "staff" },
      { top: "#5AAE7A", trim: GOLD, pants: "#3A6A4A", hair: "#3A2A1A", cape: "#C8423A", hat: "wheat", item: "goldhoe", sp: [[1, 6, "#F4A6C0"], [14, 9, "#F4A6C0"], [2, 13, Y]] }] },
    /* ===== 🆕 2026-12-07 새 5라인 (콩) — 해적 · 닌자 · 탐험가 · 요정 · 마녀 ===== */
    pirate: { icon: "⚓", names: ["견습 선원", "수습 해적", "해적", "일등 항해사", "해적 선장", "전설의 해적왕"], st: [
      { top: "#D9C7A0", trim: "#8A6A3B", pants: "#6B5A3A", hair: "#3A2A1A", item: "stick" },
      { top: "#EFEBDD", trim: "#378ADD", pants: "#3C4A78", hair: "#3A2A1A", hat: "band", hc: "#C8423A", item: "shortsword" },
      { top: "#C8423A", trim: "#3B2F2F", pants: "#3C4A78", hair: "#3A2A1A", hat: "tricorn", hc: "#3B3B46", ha: "#FFFFFF", patch: 1, item: "cutlass" },
      { top: "#2E4F9E", trim: GOLD, pants: "#26356E", hair: "#3A2A1A", armor: 1, pad: GOLD, emb: GOLD, scarf: "#C8423A", hat: "tricorn", hc: "#2B2B36", ha: GOLD, patch: 1, item: "cutlass" },
      { top: "#7A1F2B", trim: GOLD, collar: "#FFFFFF", pants: "#2B2B36", hair: "#3A2A1A", beard: "#3A2A1A", armor: 1, pad: GOLD, emb: GOLD, cape: "#2B2B36", hat: "tricorn", hc: "#2B2B36", ha: GOLD, patch: 1, item: "cutlass", bl: "#F0F6FF" },
      { top: "#1E1E2E", trim: GOLD, collar: "#FFFFFF", pants: "#14141E", hair: "#3A2A1A", beard: "#C8CCD4", armor: 1, pad: GOLD, emb: GEM, cape: "#7A1F2B", hat: "tricorn", hc: "#1E1E2E", ha: Y, patch: 1, item: "cutlass", bl: Y, sp: [[14, 1, Y], [15, 5, Y], [1, 3, Y], [1, 8, Y]] }] },
    ninja: { icon: "🗡️", names: ["견습 닌자", "하급 닌자", "닌자", "상급 닌자", "닌자 두령", "전설의 그림자"], st: [
      { top: "#9AA0A8", trim: "#5A5A66", pants: "#5A5A66", hair: "#3A2A1A", hat: "band", hc: "#FFFFFF", item: "stick" },
      { top: "#3A3F55", trim: "#5A5F78", pants: "#2B2F40", hat: "ninja", hc: "#2B2F40", ha: "#C8423A", item: "kunai" },
      { top: "#23262F", trim: "#C8423A", pants: "#1A1C24", hat: "ninja", hc: "#23262F", ha: "#C8423A", scarf: "#C8423A", item: "kunai", shuri: 1 },
      { top: "#23262F", trim: "#8E5BD0", pants: "#1A1C24", hat: "ninja", hc: "#1A1C24", ha: "#8E5BD0", scarf: "#8E5BD0", item: "katana", shuri: 1 },
      { top: "#1A1C24", trim: "#8E5BD0", pants: "#14151C", hat: "ninja", hc: "#14151C", ha: "#8E5BD0", scarf: "#8E5BD0", cape: "#3A2A6A", item: "katana", bl: "#E8F0FF", shuri: 1 },
      { top: "#14151C", trim: GOLD, pants: "#0E0F14", hat: "ninja", hc: "#0E0F14", ha: GOLD, scarf: GOLD, cape: "#5A2A8A", item: "katana", bl: "#FFFFFF", shuri: 1, sp: [[14, 1, "#D9C8FF"], [15, 5, "#D9C8FF"], [1, 3, "#D9C8FF"], [1, 8, "#D9C8FF"]] }] },
    explorer: { icon: "🧭", names: ["견습 탐험가", "수련 탐험가", "탐험가", "베테랑 탐험가", "대탐험가", "전설의 탐험가"], st: [
      { top: "#C9B27C", trim: "#8A7A4A", pants: "#6B5A3A", hair: "#8A5A2B", item: "stick" },
      { top: "#C8A860", trim: "#6B4A2A", pants: "#6B5A3A", hair: "#8A5A2B", hat: "fedora", hc: "#B8935A", ha: "#6B4A2A", pack: "#8A5A2B", item: "stick" },
      { top: "#8FA85A", trim: "#6B4A2A", pants: "#6B5A3A", hair: "#8A5A2B", hat: "fedora", hc: "#B8935A", ha: "#C8423A", pack: "#8A5A2B", item: "torch" },
      { top: "#7A9A4A", trim: "#6B4A2A", pants: "#4A4A6A", hair: "#8A5A2B", hat: "fedora", hc: "#A07A40", ha: "#6B4A2A", gog: 1, scarf: "#C8423A", pack: "#5A4A3A", item: "pickaxe" },
      { top: "#6B8A4A", trim: GOLD, pants: "#4A4A6A", hair: "#8A5A2B", armor: 1, pad: "#C8A860", emb: GOLD, hat: "fedora", hc: "#8A6A3A", ha: GOLD, gog: 1, cape: "#8A5A2B", pack: "#5A4A3A", item: "torch", flame: "#FFB84A" },
      { top: "#C8943A", trim: Y, pants: "#6B5A3A", hair: "#8A5A2B", armor: 1, pad: Y, emb: GEM, hat: "fedora", hc: "#8A5A2B", ha: GOLD, gog: 1, cape: "#C8423A", pack: "#5A4A3A", item: "torch", flame: "#7EE0F0", sp: [[14, 8, Y], [1, 4, Y], [14, 12, Y], [2, 1, Y]] }] },
    fairy: { icon: "🌸", names: ["새싹 요정", "꽃잎 요정", "숲의 요정", "빛의 요정", "요정 여왕", "전설의 요정"], st: [
      { top: "#8FD9A0", trim: "#5AAE7A", robe: 1, hair: "#9AD86A", wings: "#CFEFD8", wsz: 0 },
      { top: "#F4A6C0", trim: "#FFFFFF", robe: 1, hair: "#F7C873", hat: "flora", hc: "#F4A6C0", ha: "#FFE680", wings: "#E8D4F8", wsz: 1, item: "wand", orb: "#F4A6C0" },
      { top: "#5AAE7A", trim: "#F4C0D1", robe: 1, hair: "#8A5A2B", hat: "flora", hc: "#F4A6C0", ha: "#FFE680", wings: "#CFEFF8", wsz: 1, item: "starwand", orb: Y },
      { top: "#9AC8F0", trim: "#FFFFFF", robe: 1, hair: "#F2E6A0", hat: "flora", hc: "#7EE0F0", ha: "#FFFFFF", wings: "#BFE4FF", wsz: 2, item: "starwand", orb: "#FFFFFF" },
      { top: "#C58BE8", trim: GOLD, robe: 1, hair: "#F4C0D1", hat: "circ", wings: "#E8C8F8", wsz: 2, item: "starwand", orb: Y },
      { top: "#FFF3D6", trim: GOLD, robe: 1, hair: "#FFE9A8", hat: "crownL", wings: "#FFFFFF", wsz: 2, item: "starwand", orb: "#FFE680", sp: [[14, 0, Y], [15, 3, Y], [1, 2, Y], [0, 9, Y], [15, 11, Y]] }] },
    witch: { icon: "🌙", names: ["견습 마녀", "수습 마녀", "마녀", "숲의 마녀", "대마녀", "전설의 마녀"], st: [
      { top: "#5A4A7A", trim: "#8A7AB8", robe: 1, hair: "#2A1F3A", long: 1, item: "stick" },
      { top: "#5A3A8A", trim: "#B58AE8", robe: 1, hair: "#2A1F3A", long: 1, hat: "witch", hc: "#3A2A5A", ha: "#B58AE8", item: "wand", orb: "#E8A0F0" },
      { top: "#3A2A6A", trim: "#E8A0F0", robe: 1, hair: "#2A1F3A", long: 1, hat: "witch", hc: "#2E2252", ha: "#E8A0F0", item: "broom" },
      { top: "#2E2252", trim: "#7EE0A0", robe: 1, hair: "#2A1F3A", long: 1, hat: "witch", hc: "#241A44", ha: "#7EE0A0", cape: "#4A2A6A", item: "potion", orb: "#7EE0A0" },
      { top: "#1E1A3A", trim: GOLD, robe: 1, hair: "#C0C0D8", long: 1, hat: "witch", hc: "#1E1A3A", ha: GOLD, cape: "#5A2A8A", item: "broom", stars: 1 },
      { top: "#14102E", trim: GOLD, robe: 1, hair: "#EFEFF5", long: 1, hat: "witch", hc: "#14102E", ha: Y, cape: "#7B3FD8", item: "broom", stars: 1, sp: [[14, 0, Y], [15, 4, Y], [1, 2, Y], [1, 8, Y]] }] }
  };
  /* 시작할 때 뽑는 11라인 (왕족은 왕자/공주를 다시 랜덤) — 해적·닌자·탐험가·요정·마녀는 2026-12-07 추가 */
  const PICKS = ["royal", "hero", "mage", "knight", "priest", "folk", "pirate", "ninja", "explorer", "fairy", "witch"];
  const randomLine = (doneKeys) => {
    /* doneKeys = 만렙을 찍어 도감에 완성으로 올린 라인들 — 그건 빼고 뽑습니다 (다 찍었으면 전부 중에서 다시) */
    let pool = PICKS.filter(x => !(doneKeys && doneKeys[x]));
    if (!pool.length) pool = PICKS;
    const k = pool[Math.floor(Math.random() * pool.length)];
    return k === "royal" ? (Math.random() < 0.5 ? "prince" : "princess") : k;
  };
  const lineOf = (ln) => LINES[ln] || LINES.hero;

  function mkGrid() { const g = []; for (let y = 0; y < 16; y++) g.push(new Array(16).fill(null)); return g; }
  function finish(g, sp) {
    const o = mkGrid();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      if (g[y][x]) o[y][x] = g[y][x];
      else {
        const n = (y > 0 && g[y - 1][x]) || (y < 15 && g[y + 1][x]) || (x > 0 && g[y][x - 1]) || (x < 15 && g[y][x + 1]);
        if (n) o[y][x] = OL;
      }
    }
    (sp || []).forEach(p => { if (p[0] >= 0 && p[0] < 16 && p[1] >= 0 && p[1] < 16) o[p[1]][p[0]] = p[2]; });
    return o;
  }
  function toSvg(g, label) {
    let s = "";
    for (let y = 0; y < 16; y++) {
      let x = 0;
      while (x < 16) {
        const c = g[y][x];
        if (!c) { x++; continue; }
        let x2 = x; while (x2 < 16 && g[y][x2] === c) x2++;
        s += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${c}"/>`;
        x = x2;
      }
    }
    return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" role="img" aria-label="${esc(label || "캐릭터")}">${s}</svg>`;
  }
  function build(o) {
    const g = mkGrid(), sp = (o.sp || []).slice();
    const P = (x, y, c) => { if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y][x] = c; };
    const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
    const skin = o.skin || "#F5CBA7", hair = o.hair || "#5A3A1A", top = o.top || "#888", trim = o.trim || "#555", eye = "#2C2C2A";
    if (o.cape) { R(4, 9, 8, 6, o.cape); R(3, 11, 10, 3, o.cape); }
    if (o.wings) {   // 🧚 요정 날개 (나비·잎사귀 모양 — 새 모양 아님)
      const w = o.wings, wz = o.wsz == null ? 1 : o.wsz;
      if (wz === 0) { R(2, 7, 2, 3, w); R(12, 7, 2, 3, w); }
      else { R(1, 5, 3, 3, w); R(12, 5, 3, 3, w); R(2, 8, 2, 3, w); R(12, 8, 2, 3, w); P(2, 6, "#FFFFFF"); P(13, 6, "#FFFFFF"); }
      if (wz >= 2) { R(1, 4, 2, 1, w); R(13, 4, 2, 1, w); R(3, 11, 1, 2, w); R(12, 11, 1, 2, w); }
    }
    if (o.pack) R(2, 9, 3, 4, o.pack);
    if (o.long) { R(4, 5, 1, 4, hair); R(11, 5, 1, 4, hair); }
    if (o.robe) { R(4, 13, 8, 2, top); R(5, 14, 6, 1, trim); }
    else { R(6, 13, 2, 1, o.pants || "#444"); R(8, 13, 2, 1, o.pants || "#444"); R(5, 14, 3, 1, o.boots || BR); R(8, 14, 3, 1, o.boots || BR); }
    R(5, 9, 6, 4, top); R(4, 9, 1, 2, top); R(11, 9, 1, 2, top); P(4, 11, skin); P(11, 11, skin);
    R(5, 12, 6, 1, trim);
    if (o.collar) R(5, 9, 6, 1, o.collar);
    if (o.scarf) { R(5, 9, 6, 1, o.scarf); P(10, 10, o.scarf); }
    if (o.armor) { P(4, 9, o.pad); P(11, 9, o.pad); P(7, 10, o.emb); P(8, 10, o.emb); }
    if (o.apron) R(6, 10, 4, 3, o.apron);
    R(5, 3, 6, 6, skin); R(5, 3, 6, 2, hair); P(5, 5, hair); P(10, 5, hair);
    if (o.ko) { [[5, 5], [7, 5], [6, 6], [5, 7], [7, 7], [8, 5], [10, 5], [9, 6], [8, 7], [10, 7]].forEach(p => P(p[0], p[1], eye)); }
    else { P(6, 6, eye); P(9, 6, eye); P(6, 7, "#F0A08A"); P(9, 7, "#F0A08A"); }
    P(7, 8, "#B5705A"); P(8, 8, "#B5705A");
    if (o.patch) { R(9, 5, 2, 2, "#1E1E24"); P(8, 4, "#1E1E24"); }
    if (o.gog) { R(5, 4, 6, 1, "#6B4A2A"); P(6, 4, "#7EE0F0"); P(9, 4, "#7EE0F0"); }
    if (o.beard) { R(6, 8, 4, 1, o.beard); R(7, 9, 2, 1, o.beard); }
    if (o.stars) { P(6, 10, "#FFE680"); P(9, 11, "#FFE680"); P(8, 13, "#FFE680"); }
    const h = o.hat, c1 = o.hc, c2 = o.ha;
    if (h === "circ") { R(5, 2, 6, 1, GOLD); P(7, 2, GEM); P(8, 2, GEM); }
    if (h === "crownS") { R(5, 2, 6, 1, GOLD); P(5, 1, GOLD); P(7, 1, GOLD); P(8, 1, GOLD); P(10, 1, GOLD); P(7, 2, GEM); P(8, 2, GEM); }
    if (h === "crownL") { R(5, 2, 6, 1, GOLD); P(5, 1, GOLD); P(7, 1, GOLD); P(8, 1, GOLD); P(10, 1, GOLD); P(6, 2, GEM); P(9, 2, GEM); P(7, 2, "#378ADD"); P(8, 2, "#378ADD"); }
    if (h === "pointy") { R(4, 3, 8, 1, c1); R(5, 2, 6, 1, c1); R(7, 1, 2, 1, c1); P(7, 2, c2); P(8, 2, c2); }
    if (h === "helm") { R(5, 2, 6, 1, c1); R(4, 3, 8, 1, c1); R(4, 4, 1, 3, c1); R(11, 4, 1, 3, c1); if (o.plume) { P(7, 1, o.plume); P(8, 1, o.plume); } }
    if (h === "straw") { R(5, 2, 6, 1, c1); R(3, 3, 10, 1, c1); P(5, 2, "#C8943A"); P(10, 2, "#C8943A"); }
    if (h === "cap") { R(5, 2, 6, 2, c1); P(11, 3, c1); P(12, 3, c1); }
    if (h === "hood") { R(4, 2, 8, 2, c1); R(4, 4, 1, 4, c1); R(11, 4, 1, 4, c1); }
    if (h === "mitre") { R(7, 1, 2, 1, c1); R(6, 2, 4, 1, c1); R(5, 3, 6, 1, c1); P(7, 2, c2); P(8, 2, c2); P(7, 3, c2); P(8, 3, c2); }
    if (h === "band") { R(5, 4, 6, 1, c1); P(11, 4, c1); P(12, 5, c1); }
    if (h === "tricorn") { R(3, 3, 10, 1, c1); R(5, 2, 6, 1, c1); P(3, 2, c1); P(12, 2, c1); if (c2) { P(7, 2, c2); P(8, 2, c2); } }
    if (h === "ninja") { R(4, 2, 8, 2, c1); R(4, 4, 1, 5, c1); R(11, 4, 1, 5, c1); R(5, 7, 6, 2, c1); if (c2) { R(5, 4, 6, 1, c2); P(11, 4, c2); P(12, 5, c2); } }
    if (h === "fedora") { R(6, 1, 4, 1, c1); R(5, 2, 6, 1, c2 || c1); R(3, 3, 10, 1, c1); }
    if (h === "flora") { R(5, 2, 6, 1, "#5AAE7A"); P(5, 1, c1); P(7, 1, c2); P(8, 1, c2); P(10, 1, c1); }
    if (h === "witch") { R(3, 3, 10, 1, c1); R(5, 2, 6, 1, c1); R(6, 1, 4, 1, c1); R(7, 0, 2, 1, c1); P(9, 0, c1); if (c2) R(5, 2, 6, 1, c2); }
    if (h === "wheat") { [[5, 2], [6, 1], [7, 2], [8, 2], [9, 1], [10, 2]].forEach(p => P(p[0], p[1], GOLD)); }
    if (h === "halo") { [[5, 2], [6, 1], [7, 1], [8, 1], [9, 1], [10, 2]].forEach(p => sp.push([p[0], p[1], "#FFE680"])); }
    const it = o.item, bl = o.bl || "#D8DCE4";
    if (it === "stick") R(12, 7, 1, 6, BR);
    if (it === "cutlass") { R(12, 4, 1, 6, bl); P(13, 3, bl); P(13, 4, bl); R(11, 10, 3, 1, GOLD); R(12, 11, 1, 2, BR); }
    if (it === "katana") { R(12, 2, 1, 9, bl); R(11, 11, 3, 1, "#2B2B2B"); R(12, 12, 1, 2, "#7A1F2B"); }
    if (it === "kunai") { R(12, 8, 1, 3, bl); R(11, 11, 3, 1, "#2B2B2B"); P(12, 12, "#C8423A"); }
    if (it === "torch") { R(12, 7, 1, 6, BR); R(11, 4, 3, 3, o.flame || "#FF9B2E"); P(12, 3, "#FFD65C"); P(12, 5, "#FFD65C"); }
    if (it === "pickaxe") { R(12, 5, 1, 8, BR); R(10, 4, 5, 1, "#9A9A96"); P(10, 5, "#9A9A96"); P(14, 5, "#9A9A96"); }
    if (it === "starwand") { const st = o.orb || Y; R(12, 7, 1, 6, "#C8A0E8"); P(12, 3, st); P(11, 4, st); P(12, 4, st); P(13, 4, st); P(12, 5, st); }
    if (it === "broom") { R(12, 3, 1, 9, BR); R(11, 11, 3, 3, "#C9A15A"); R(11, 11, 3, 1, "#8A5A2B"); }
    if (it === "potion") { R(11, 9, 3, 3, o.orb || "#7EE0A0"); P(12, 8, "#D9D9D9"); P(12, 7, BR); }
    if (o.shuri) { P(2, 10, "#C8CCD4"); P(1, 11, "#C8CCD4"); P(3, 11, "#C8CCD4"); P(2, 12, "#C8CCD4"); P(2, 11, "#6B6B76"); }
    if (it === "sword") { R(12, 3, 1, 7, bl); P(12, 2, "#F1F3F7"); R(11, 10, 3, 1, GOLD); R(12, 11, 1, 2, BR); }
    if (it === "shortsword") { R(12, 6, 1, 4, bl); R(11, 10, 3, 1, GOLD); R(12, 11, 1, 2, BR); }
    if (it === "staff") { R(12, 3, 1, 11, BR); if (o.orb) R(12, 1, 2, 2, o.orb); else P(12, 2, BR); }
    if (it === "wand") { R(12, 8, 1, 5, BR); P(12, 7, o.orb || "#7EE0F0"); }
    if (it === "scepter") { R(12, 4, 1, 9, GOLD); R(12, 2, 2, 2, GEM); }
    if (it === "hoe") { R(12, 4, 1, 9, BR); P(13, 4, "#B4B2A9"); P(13, 5, "#B4B2A9"); }
    if (it === "goldhoe") { R(12, 4, 1, 9, GOLD); P(13, 4, Y); P(13, 5, Y); }
    if (it === "hammer") { R(12, 7, 1, 6, BR); R(11, 5, 3, 2, "#9A9A96"); }
    if (it === "bag") { R(2, 10, 3, 3, "#C9A15A"); R(2, 10, 3, 1, BR); }
    if (o.shield) { R(1, 9, 3, 4, o.shield[0]); P(2, 10, o.shield[1]); P(2, 11, o.shield[1]); }
    if (o.sweat) { sp.push([11, 4, "#85B7EB"]); sp.push([11, 5, "#85B7EB"]); }
    let out = finish(g, sp);
    if (o.sil) out = out.map(r => r.map(c => c ? "#9A9A96" : null));
    return toSvg(out, o.label);
  }
  /* 방치 모습 — 모험을 떠난 자리 (땅에 꽂힌 검만 남음) */
  function goneSvg() {
    const g = mkGrid();
    const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[y + j][x + i] = c; };
    R(2, 14, 12, 1, "#97C459"); R(4, 13, 8, 1, "#B7D989");
    R(7, 4, 2, 1, GOLD); R(7, 5, 2, 2, BR); R(5, 7, 6, 1, GOLD); R(7, 8, 2, 5, "#D8DCE4");
    return toSvg(finish(g, [[3, 12, "#85B7EB"], [12, 12, "#85B7EB"]]), "모험을 떠난 자리");
  }
  /* 라인·단계·상태 → 그림.  mood: ok / hungry / sick / gone / none */
  function heroSvg(ln, idx, mood) {
    try {
      if (mood === "gone") return goneSvg();
      const L = lineOf(ln), i = Math.max(0, Math.min(5, idx | 0));
      const o = Object.assign({}, L.st[i]);
      o.label = L.names[i];
      if (mood === "hungry") { o.skin = "#E8D8C0"; o.sweat = 1; }
      if (mood === "sick") { o.skin = "#D8D8D0"; o.ko = 1; o.sp = (o.sp || []).concat([[4, 1, Y], [11, 1, Y], [8, 0, Y]]); }
      if (mood === "none") { o.sil = 1; o.label = "아직 정해지지 않은 모험가"; }
      return build(o);
    } catch (e) { return ""; }
  }
  window.heroSvg = heroSvg;

  const el = (id) => document.getElementById(id);
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  const nick = () => { try { return (typeof myNick === "string" && myNick) ? myNick : (window.myNick || ""); } catch (e) { return ""; } };
  const dk = (d) => { d = d || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const dayNum = (k) => { const [y, m, d] = String(k).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const addDays = (k, n) => { const [y, m, d] = k.split("-").map(Number); return dk(new Date(y, m - 1, d + n)); };
  const diff = (a, b) => dayNum(a) - dayNum(b);

  const XP_BASE = XP_UNIT * (XP_FLAT_FROM - 1) * (XP_FLAT_FROM - 1);   // Lv.XP_FLAT_FROM 에 닿는 점수 (375)
  const levelOf = (xp) => { xp = Math.max(0, xp); return xp < XP_BASE ? Math.floor(Math.sqrt(xp / XP_UNIT)) + 1 : XP_FLAT_FROM + Math.floor((xp - XP_BASE) / XP_FLAT); };
  const needFor = (L) => L <= XP_FLAT_FROM ? XP_UNIT * (L - 1) * (L - 1) : XP_BASE + (L - XP_FLAT_FROM) * XP_FLAT;
  const stageIdx = (lvl) => { let k = 0; STAGE_AT.forEach((a, i) => { if (lvl >= a) k = i; }); return k; };
  const stageOf = (lvl, ln) => { const i = stageIdx(lvl); return { i, name: lineOf(ln).names[i] }; };

  /* ---------- 하루 점수 읽기 ---------- */
  async function foodOf(day, n) {
    const rd = async (p) => { try { return (await db.ref(p).once("value")).val(); } catch (e) { return null; } };
    const [wt, wl, ps, at, sm, ht, lg] = await Promise.all([
      rd(`worktime/${day}/${n}`), rd(`wordlog/${day}/${n}/total`),
      rd(`users/${n}/pomoSessions/${day}/count`), rd(`attendance/${day}/${n}`), rd(`users/${n}/shareMin/${day}`),
      heartCoinOn() ? rd(`users/${n}/heartTo/${day}`) : Promise.resolve(null),
      luckOn() ? rd(`users/${n}/luck/${day}`) : Promise.resolve(null)
    ]);
    /* ★ worktime 은 구간이 '닫힐 때'만 서버에 올라갑니다(상태를 바꾸거나 나갈 때). 지금 진행 중인 구간은
         아직 없어서, 오늘·내 것은 작업 시간 모듈(myTodayWorkMs, 1분마다 갱신)의 값과 비교해 큰 쪽을 씁니다. */
    let wmin = Number(wt) || 0;
    if (day === dk() && n === nick()) {
      try { const live = Math.floor((Number(window.myTodayWorkMs?.()) || 0) / 60000); if (live > wmin) wmin = live; } catch (e) {}
    }
    const w = Math.floor(Math.min(FOOD.workDayCapMin, Math.max(0, wmin)) / FOOD.workMinPerPt);
    const c = Math.floor(Math.min(FOOD.charDayCap, Math.max(0, Number(wl) || 0)) / FOOD.charPerPt);
    const p = Math.min(FOOD.pomoDayCap, Math.max(0, Number(ps) || 0)) * FOOD.pomoPt;
    const a = at ? FOOD.attendPt : 0;
    const s = Math.floor(Math.min(FOOD.shareDayCapMin, Math.max(0, Number(sm) || 0)) / FOOD.shareMinPerPt);
    const base = w + c + p + a + s;
    const k = (couponOn() && base >= COUPON_AT) ? couponOf(n, day) : 0;   // 하루 상한을 다 채웠으면 쿠폰 1장
    /* 쿠폰 = 한도 +k : 한도를 넘겨 일한 '넘침 코인(o)' 중 쿠폰을 받은 뒤에 쌓인 만큼이 k 까지 보너스로 인정됩니다 */
    const o = Math.max(0, Math.floor(Math.max(0, wmin) / FOOD.workMinPerPt) - w) + Math.max(0, Math.floor(Math.max(0, Number(wl) || 0) / FOOD.charPerPt) - c)
      + Math.max(0, Math.max(0, Number(ps) || 0) * FOOD.pomoPt - p) + Math.max(0, Math.floor(Math.max(0, Number(sm) || 0) / FOOD.shareMinPerPt) - s);
    let bonus = 0;
    if (k > 0) {
      const cs = _st, sn = (cs && cs.cpn === day && typeof cs.cpo === "number") ? cs.cpo : (day === dk() ? o : 0);   // 도장(cpo)이 없는 오늘(아직 안 받음·옛 방식으로 받음)은 보너스 0 — 지금부터 새로 쌓음 (콩: 옛 +20 은 사라져도 됨)
      bonus = Math.min(k, Math.max(0, o - sn));
    }
    const h = (ht && typeof ht === "object") ? Object.keys(ht).length : 0;   // 💘 오늘 하트를 쏜 사람 수 = 하트 코인 (한도 밖)
    /* 🍀 행운 코인 — 티켓은 하트 수(최대 3장). 쓴 티켓만, 그 번호의 '미리 정해진' 결과를 더합니다 (서버에 적힌 숫자는 안 믿어요) */
    const lt = luckOn() ? Math.min(LUCK_MAX, h) : 0;
    let lk = 0, lu = 0;
    if (lg && typeof lg === "object") Object.keys(lg).forEach(i => { const x = +i; if (x >= 0 && x < lt && lg[i]) { lk += luckOf(n, day, x); lu++; } });
    return { w, c, p, a, s, k, o, bonus, h, lt, lu, lk, b: base, pts: base + bonus + h + lk };
  }

  /* ---------- 상태 ---------- */
  let _st = null;      // users/{닉}/pet 사본
  let _today = null;   // 오늘 점수 { w, c, p, a, pts }
  let _busy = false;
  let _loaded = false;

  function view() {
    const today = dk();
    const todayPts = _today ? _today.pts : 0;
    const st = _st;
    if (!st) return { none: true };
    const xp = (st.xp || 0) + (st.gone ? 0 : Math.max(0, todayPts - ((st.z && st.z.d === today) ? (st.z.p || 0) : 0)));
    const lvl = levelOf(xp);
    const fed = (!st.gone && todayPts > 0) ? today : (st.fed || st.born || today);
    const gap = Math.max(0, diff(today, fed));
    const mood = st.gone ? "gone" : gap >= SICK_AT ? "sick" : gap >= HUNGRY_AT ? "hungry" : "ok";
    return { st, xp, lvl, gap, mood, fed, stage: stageOf(lvl, st.ln), nextAt: needFor(lvl + 1), curAt: needFor(lvl), todayPts };
  }

  /* ---------- 접기·알림 ---------- */
  async function sync() {
    const n = nick();
    if (!isOpen()) return;
    if (!n || !window.db || _busy) return;
    _busy = true;
    try {
      const ref = db.ref(`users/${n}/pet`);
      const st = (await ref.once("value")).val();
      _st = st || null;
      _loaded = true;
      if (!st) { _today = null; return; }
      const today = dk();
      let changed = false;
      if (!st.ln) { st.ln = randomLine(); changed = true; }   // 옛 알(이모지 시절)은 라인을 새로 뽑아 이어갑니다
      if (!st.gone) {
        /* 끝난 날들을 접는다 */
        const from = addDays(today, -LOOKBACK);
        let d = addDays(st.sync || addDays(today, -1), 1);
        if (d < from) d = from;
        for (; d < today; d = addDays(d, 1)) {
          const f = await foodOf(d, n);
          if (f.pts > 0) { st.xp = (st.xp || 0) + Math.max(0, f.pts - ((st.z && st.z.d === d) ? (st.z.p || 0) : 0)); st.fed = d; }
          else if (diff(d, st.fed || st.born || d) >= RUN_AT) { st.gone = true; st.runs = (st.runs || 0) + 1; changed = true; st.sync = d; break; }
          st.sync = d; changed = true;
        }
      }
      _today = st.gone ? null : await foodOf(today, n);
      if (!st.gone && _today.pts > 0 && st.fed !== today) { st.fed = today; changed = true; }
      /* 🎟 오늘 쿠폰이 나왔는데 아직 안 알렸으면 — 한 번만 (여러 기기가 동시에 봐도 한 곳만 알림) */
      if (!st.gone && _today.k > 0 && st.cpn !== today) { _st = st; st.cpo = _today.o; await claimCoupon(n, today, _today.k, _today.o); st.cpn = today; changed = true; }
      else if (!st.gone && _today.k > 0 && st.cpn === today && typeof st.cpo !== "number") { st.cpo = _today.o; changed = true; }   // 옛 방식으로 받은 오늘 쿠폰 — 지금까지 넘긴 분량을 도장 찍고 새로 시작
      /* 승급 알림 */
      _st = st;
      const v = view();
      if (!st.gone && markDex(st, v.lvl)) changed = true;
      if (!st.gone) {
        if (v.lvl > (st.best || 1)) { st.best = v.lvl; changed = true; }
        /* 2026-12-07 콩: 매 렙업마다 알림 — 모습이 바뀌는 레벨(STAGE_AT)은 큰 알림, 나머지는 작은 한 줄.
           여러 레벨을 한꺼번에 올랐으면(오래 비웠다 돌아온 날 등) 가장 높은 레벨 하나만 알립니다. */
        const was = st.ann || 1;
        if (v.lvl > was) {
          st.ann = v.lvl; changed = true;
          announce(n, v.lvl, st.ln, stageIdx(v.lvl) > stageIdx(was));
        }
      }
      if (changed) { st.at = Date.now(); await ref.set(st); }
      _st = st;
    } catch (e) {
      console.warn("[hero] sync", e);
    } finally {
      _busy = false;
      paint();
    }
  }

  /* 카드가 켜져 있는 동안 오늘 코인을 가볍게 다시 읽어 화면에 반영 (창을 껐다 켜지 않아도 됩니다) */
  let _tickBusy = false;
  async function liveTick() {
    if (!isOpen() || !_st || _st.gone || _busy || _tickBusy || document.hidden) return;
    /* 카드를 꺼 둔 사람도, 오늘 코인이 쿠폰 문턱(상한) 가까이 왔고 쿠폰을 아직 못 받았으면 1분마다 살짝 확인합니다 (그 사람만) */
    const nearCpn = couponOn() && _today && (_today.b != null ? _today.b : _today.pts) >= COUPON_AT - 20 && _st.cpn !== dk();
    if (!isOn() && !nearCpn) return;
    const n = nick(); if (!n || !window.db) return;
    _tickBusy = true;
    try {
      const before = _today ? _today.pts : 0, lv0 = view().lvl;
      _today = await foodOf(dk(), n);
      if (_today.k > 0 && _st.cpn !== dk()) { const d0 = dk(); _st.cpn = d0; _st.cpo = _today.o; claimCoupon(n, d0, _today.k, _today.o); }
      else if (_today.k > 0 && _st.cpn === dk() && typeof _st.cpo !== "number") { _st.cpo = _today.o; try { db.ref(`users/${n}/pet/cpo`).set(_today.o); } catch (e) {} }
      if (_today.pts !== before) {
        if (view().lvl !== lv0) { _tickBusy = false; await sync(); return; }   // 레벨이 바뀌면 승급 알림까지 정식으로
        paint();
      }
    } catch (e) { console.warn("[hero] tick", e); }
    finally { _tickBusy = false; }
  }
  window.addEventListener("focus", () => { setTimeout(liveTick, 300); });

  /* 🎟 쿠폰 받기 — 한 곳만 성공하도록 서버에 '오늘 받음' 도장을 먼저 찍고(트랜잭션), 성공한 곳만 채팅·타임라인에 알립니다 */
  async function claimCoupon(n, day, v, o) {
    try {
      const r = await db.ref(`users/${n}/pet/cpn`).transaction(cur => cur === day ? undefined : day);
      if (!r || !r.committed) return false;
      try { await db.ref(`users/${n}/pet/cpo`).set(Math.max(0, o || 0)); } catch (e) {}   // 받는 순간까지 넘긴 분량 — 이후 넘친 만큼만 보너스
      const lvl = view().lvl, ln = (_st && _st.ln) || "hero", s = stageOf(lvl, ln), L = lineOf(ln);
      window.db.ref("messages").push({ type: "pet", user: n, pet: L.icon, ln, stg: s.i, lvl, cpn: v, msg: `${n}님이 하루 코인 ${COUPON_AT}을 모아 🎟 코인 쿠폰 +${v}을 받았어요! 오늘 코인 한도가 ${v} 늘었어요.`, time: Date.now() });
      try { window.Activity?.add("coupon", `코인 쿠폰 +${v}`, { key: `cpn-${day}` }); } catch (e) {}
      return true;
    } catch (e) { console.warn("[hero] coupon", e); return false; }
  }


  /* =====================================================================
     🍀 행운 코인 팝업 (2026-12-11 콩) — 하트를 쏘면 티켓이 있을 때 뜹니다. 9칸 중 하나를 고르면 긁히면서 결과가 나와요.
       users/{닉}/luck/{날짜}/{티켓번호0~2} = { c: 고른 칸, p: 나온 코인 } — 트랜잭션으로 한 번만 (다른 기기·새로고침에서도 한 장은 한 번)
       · 코인은 위 foodOf 가 '번호별 미리 정해진 값'으로 더합니다. 나온 칸 말고 나머지 8칸은 구경용 랜덤 숫자예요.
       · 타임라인(꽝 제외)·채팅(최고 15코인만 작은 한 줄)에 알립니다.
     ===================================================================== */
  const LUCK_CELLS = 9;
  const luckRest = () => { const t = _today || {}; return Math.max(0, (t.lt || 0) - (t.lu || 0)); };
  async function luckOpen(auto) {
    if (!luckOn() || !isOpen() || !_st || _st.gone) return;
    const n = nick(); if (!n || !window.db) return;
    if (document.querySelector(".luck-veil")) return;
    const day = dk();
    let ht = null, lg = null;
    try { [ht, lg] = await Promise.all([db.ref(`users/${n}/heartTo/${day}`).once("value").then(s => s.val()), db.ref(`users/${n}/luck/${day}`).once("value").then(s => s.val())]); } catch (e) { return; }
    const tickets = Math.min(LUCK_MAX, (ht && typeof ht === "object") ? Object.keys(ht).length : 0);
    const usedMap = (lg && typeof lg === "object") ? lg : {};
    let idx = -1; for (let i = 0; i < tickets; i++) { if (!usedMap[i]) { idx = i; break; } }
    if (idx < 0) { if (!auto) { try { window.heartToast?.(tickets ? "오늘 행운 코인 티켓을 다 썼어요 🍀" : "하트를 쏘면 행운 코인 티켓이 생겨요 🍀"); } catch (e) {} } return; }
    const left = tickets - Object.keys(usedMap).filter(i => +i < tickets).length;   // 이 티켓 포함
    const veil = document.createElement("div");
    veil.className = "hello-veil luck-veil";
    const cells = Array.from({ length: LUCK_CELLS }, (_, c) => `<button type="button" class="luck-cell" data-c="${c}" aria-label="${c + 1}번 칸"><span class="luck-q">?</span></button>`).join("");
    veil.innerHTML = `<div class="hello-card luck-card" role="dialog" aria-modal="true" aria-label="행운 코인">
        <p class="npop-h">🍀 행운 코인</p>
        <p class="pet-man-sub luck-sub">가려진 칸 중 <b>하나</b>를 골라 긁어 보세요!<br>티켓 ${left}장 남음 · 하루 최대 ${LUCK_MAX}장</p>
        <div class="luck-grid">${cells}</div>
        <div class="luck-res" aria-live="polite"></div>
        <div class="npop-btns luck-btns"><button type="button" class="hello-ok luck-close">나중에</button></div>
      </div>`;
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add("on"));
    let done = false, busy = false;
    const close = () => { document.removeEventListener("keydown", onKey, true); veil.remove(); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    veil.addEventListener("click", async (e) => {
      if (e.target === veil && !busy) { close(); return; }
      if (e.target.closest(".luck-close")) { close(); return; }
      if (e.target.closest(".luck-next")) { close(); setTimeout(() => luckOpen(false), 150); return; }
      const cell = e.target.closest(".luck-cell");
      if (!cell || done || busy) return;
      busy = true;
      const c = +cell.dataset.c, p = luckOf(n, day, idx);
      let ok = false;
      try { const r = await db.ref(`users/${n}/luck/${day}/${idx}`).transaction(cur => cur ? undefined : { c, p }); ok = !!(r && r.committed); } catch (er) { ok = false; }
      if (!ok) { veil.querySelector(".luck-res").textContent = "이 티켓은 이미 썼어요 (다른 창에서 긁었을 수 있어요)."; busy = false; done = true; veil.querySelector(".luck-close").textContent = "닫기"; return; }
      done = true;
      /* 긁기 — 고른 칸 먼저, 나머지는 살짝 뒤에 (구경용 랜덤 숫자) */
      const cellsEls = Array.from(veil.querySelectorAll(".luck-cell"));
      cellsEls.forEach(b => { b.disabled = true; });
      const show = (b, v, mine) => { b.classList.add("open", mine ? "mine" : "other", v > 0 ? "win" : "lose"); b.innerHTML = v > 0 ? `<b>${v}</b><small>코인</small>` : `<span class="luck-x">꽝</span>`; };
      show(cell, p, true);
      const pool = LUCK_TABLE.map(x => x[0]);
      setTimeout(() => { cellsEls.forEach(b => { if (b !== cell) show(b, pool[Math.floor(Math.random() * pool.length)], false); }); }, 650);
      const res = veil.querySelector(".luck-res");
      res.className = "luck-res " + (p > 0 ? "win" : "lose");
      res.textContent = p >= 15 ? "🎉 대박! 행운 코인 +15!" : p > 0 ? `🍀 행운 코인 +${p}!` : "아쉬워요… 꽝! 다음엔 꼭 🍀";
      const rest = left - 1;
      const btns = veil.querySelector(".luck-btns");
      btns.innerHTML = rest > 0 ? `<button type="button" class="hello-ok luck-next">다음 티켓 (${rest}장 남음)</button><button type="button" class="luck-close luck-sub-btn">닫기</button>` : `<button type="button" class="hello-ok luck-close">닫기</button>`;
      veil.querySelector(".luck-sub").innerHTML = rest > 0 ? `티켓 ${rest}장 남음 · 하루 최대 ${LUCK_MAX}장` : `오늘 티켓을 다 썼어요 · 내일 또 만나요!`;
      /* 알림 — 타임라인은 꽝 빼고, 채팅은 최고 당첨(15)만 작은 한 줄로 조용히 */
      if (p > 0) { try { window.Activity?.add("luck", `행운 코인 +${p}`, { key: `luck-${day}-${idx}` }); } catch (er) {} }
      if (p >= LUCK_TABLE[0][0]) {
        try {
          const lvl = view().lvl, ln = (_st && _st.ln) || "hero", s = stageOf(lvl, ln), L = lineOf(ln);
          window.db.ref("messages").push({ type: "pet", user: n, pet: L.icon, ln, stg: s.i, lvl, small: 1, msg: `${n}님이 🍀 행운 코인 최고 당첨 +${p}코인!`, time: Date.now() });
        } catch (er) {}
      }
      try { _today = await foodOf(day, n); paint(); } catch (er) {}
      busy = false;
    });
  }
  window.heroLuckOpen = () => luckOpen(false);
  window.heroLuckAfterHeart = () => { setTimeout(() => { luckOpen(true); }, 700); };

  function announce(n, lvl, ln, big) {
    try {
      const s = stageOf(lvl, ln), L = lineOf(ln);
      const m = {
        type: "pet", user: n, pet: L.icon, ln, stg: s.i, lvl,
        msg: big ? `${n}님의 캐릭터가 Lv.${lvl} 「${s.name}」로 승급했어요!` : `${n}님의 영웅이 Lv.${lvl}이 되었어요 ⬆️`,
        time: Date.now()
      };
      if (!big) m.small = 1;
      window.db.ref("messages").push(m);
    } catch (e) { console.warn("[hero] announce", e); }
  }


  /* =====================================================================
     📖 도감 (콩 2026-12-07) — 「나의 작업」 🎮 my hero 탭
       users/{닉}/pet/dex/{라인키} = { b: 그 라인에서 찍은 최고 레벨, ln: 그 라인의 모습(왕자/공주) }
       · 만난 라인은 그림이 보이고, 못 만난 라인은 검은 실루엣(???)
       · Lv.25(마지막 변신)를 찍은 라인은 "완성" — 새 영웅 맞이하기를 누르면 도감에 영구 보관, 새 영웅은 안 찍은 라인에서 랜덤
       · 새 라인이 늘어나면 PICKS·LINES 에 넣기만 하면 도감 칸과 뽑기에 저절로 반영됩니다
     ★ 이미 읽어 오는 내 영웅 정보(users/{닉}/pet) 안에 얹는 것이라 서버 읽기는 늘지 않습니다.
     ===================================================================== */
  const MAXLV = STAGE_AT[STAGE_AT.length - 1];
  const doneOf = (st) => { const o = {}; Object.keys((st && st.dex) || {}).forEach(k => { if (((st.dex[k] || {}).b || 0) >= MAXLV) o[k] = true; }); return o; };
  function markDex(st, lvl) {
    const k = sceneOf(st.ln);
    st.dex = st.dex || {};
    const cur = st.dex[k] || {};
    if ((cur.b || 0) >= lvl && cur.ln === st.ln) return false;
    st.dex[k] = Object.assign({}, cur, { b: Math.max(cur.b || 0, lvl), ln: st.ln });   // x(저장해 둔 진행)는 그대로 둔다
    return true;
  }
  /* 새 영웅 후보 — 지금 영웅(만렙이면 완성으로 치고)을 뺀, 아직 완성 못 한 라인들. 비면 "모든 영웅 완성" (새 라인이 늘면 자동으로 다시 열립니다) */
  const doneNow = (st, lvl) => { const o = doneOf(st); if (lvl >= MAXLV) o[sceneOf(st.ln)] = true; return o; };
  const nextPool = (st, lvl) => { const o = doneNow(st, lvl); return PICKS.filter(k => !o[k]); };
  const ALLDONE_HTML = `<div class="pet-msg pet-alldone">🏆 모든 영웅 완성!<small>새 영웅은 준비 중이에요</small></div>`;
  let _nextArmed = 0;
  async function nextHero() {
    const n = nick(); if (!isOpen() || !n || !window.db || !_st || _st.gone) return;
    const v = view(); if (v.lvl < MAXLV || !nextPool(_st, v.lvl).length) return;
    if (Date.now() - _nextArmed > 5000) {   // 한 번 눌러서는 확인만 (실수로 눌러도 안 넘어가게)
      _nextArmed = Date.now();
      document.querySelectorAll("[data-pet='next']").forEach(b => { b.textContent = "정말요? 한 번 더 누르면 새 영웅이 와요!"; });
      return;
    }
    _nextArmed = 0;
    const st = Object.assign({}, _st);
    markDex(st, v.lvl);
    const today = dk();
    const next = { ln: randomLine(doneNow(st, v.lvl)), born: today, xp: 0, sync: addDays(today, -1), fed: today, ann: 1, best: Math.max(st.best || 1, v.lvl), runs: st.runs || 0, rounds: (st.rounds || 0) + 1, gone: false, dex: st.dex, z: { d: today, p: _today ? _today.pts : 0 }, ...cpnOf(_st), at: Date.now() };   // z: 오늘 이미 번 점수는 옛 영웅 몫 (전직과 같은 규칙)
    try { await db.ref(`users/${n}/pet`).set(next); _st = next; _today = null; } catch (e) { console.warn("[hero] next", e); }
    await sync();
  }

  /* ---------- 🔄 전직 (콩 2026-12-09) ----------
     키우다가 다른 모습이 궁금해지면 **새 직업(랜덤)으로 Lv.1부터 다시 시작**합니다. ([새 영웅 부르기] 와 같은 방식, 만렙이 아니어도 언제든)
     · 바꾸기 전 영웅의 최고 레벨은 도감에 남깁니다 (markDex)
     · 오늘 이미 번 코인은 옛 영웅 몫 — 새 영웅은 0점에서 시작 (st.z = { d: 오늘, p: 그 시점 오늘 점수 } 를 빼고 셉니다)
     · 만렙(Lv.25)이면 이 버튼 대신 [새 영웅 부르기]
     · 한 번 눌러서는 확인만 (실수 방지), 서버 쓰기는 이때 한 번뿐 */
  const jobPool = (st) => {
    /* 못 만난 직업 먼저 (도감 두근거림 + 저장해 둔 영웅을 덮어쓰지 않게) → 없으면 완성 못 한 직업 → 그래도 없으면 지금 직업만 빼고 */
    const cur = sceneOf(st.ln), done = doneOf(st), met = st.dex || {};
    let p = PICKS.filter(k => k !== cur && !met[k]);
    if (!p.length) p = PICKS.filter(k => k !== cur && !done[k]);
    if (!p.length) p = PICKS.filter(k => k !== cur);
    return p;
  };
  /* 떠나는 영웅을 도감에 **진행 그대로(xp)** 저장 — 나중에 도감에서 골라 이어서 키울 수 있게 */
  const stash = (st, v) => {
    const k = sceneOf(st.ln);
    st.dex = Object.assign({}, st.dex);
    st.dex[k] = Object.assign({}, st.dex[k], { b: Math.max((st.dex[k] || {}).b || 0, v.lvl), ln: st.ln, x: v.xp });
  };
  const cpnOf = (st) => (st && st.cpn) ? (typeof st.cpo === "number" ? { cpn: st.cpn, cpo: st.cpo } : { cpn: st.cpn }) : {};   // 오늘 쿠폰 받은 도장은 영웅을 바꿔도 이어간다 (undefined 는 서버가 거부하므로 있을 때만)
  const savedXp = (c) => (c && c.x != null) ? c.x : needFor((c && c.b) || 1);   // 옛 기록(x 없음)은 '최고 레벨에 닿은 점수'로
  /* 도감에서 고른 영웅으로 바꾸기 / 영웅 하나만 리셋 — 둘 다 한 번 더 눌러야 실행(5초) */
  let _arm = { k: "", t: 0 };
  const armedIs = (k) => _arm.k === k && Date.now() - _arm.t < 5000;
  const arm = (k) => { _arm = { k, t: Date.now() }; paint(); setTimeout(() => { if (_arm.k === k && !armedIs(k)) { _arm = { k: "", t: 0 }; paint(); } }, 5200); };
  async function pickHero(k) {
    const n = nick();
    if (!isOpen() || !n || !window.db) { jobNote("아직 연결 중이에요. 잠시 뒤에 다시 눌러 주세요"); return; }
    if (!_st || _st.gone) { jobNote("지금은 바꿀 수 있는 영웅이 없어요"); return; }
    const v = view(), curK = sceneOf(_st.ln), c = (_st.dex || {})[k];
    if (k === curK || !c || (c.b || 0) >= MAXLV) return;
    if (!armedIs("pick:" + k)) { arm("pick:" + k); return; }
    _arm = { k: "", t: 0 };
    const old = Object.assign({}, _st);
    stash(old, v);                                           // 지금 영웅은 진행 그대로 저장
    const x = savedXp(c), today = dk();
    const st = { ln: c.ln || (k === "royal" ? "princess" : k), born: today, xp: x, sync: addDays(today, -1), fed: today, ann: levelOf(x), best: Math.max(old.best || 1, v.lvl), runs: old.runs || 0, rounds: old.rounds || 0, jobs: (old.jobs || 0) + 1, gone: false, dex: old.dex, z: { d: today, p: _today ? _today.pts : 0 }, ...cpnOf(_st), at: Date.now() };
    try { await db.ref(`users/${n}/pet`).set(st); _st = st; paint(); }
    catch (e) { console.warn("[hero] pick", e); jobNote("저장이 안 됐어요. 잠시 뒤에 다시 눌러 주세요"); return; }
    await sync();
  }
  async function resetHero(k) {
    const n = nick();
    if (!isOpen() || !n || !window.db) { jobNote("아직 연결 중이에요. 잠시 뒤에 다시 눌러 주세요"); return; }
    if (!_st || _st.gone) { jobNote("지금은 리셋할 영웅이 없어요"); return; }
    const v = view(), curK = sceneOf(_st.ln), c = (_st.dex || {})[k] || (k === curK ? { b: v.lvl, ln: _st.ln } : null);
    if (!c || (k === curK ? v.lvl : (c.b || 0)) >= MAXLV) return;      // 완성(Lv.25)한 영웅은 도감의 훈장이라 리셋 못 함
    if (!armedIs("reset:" + k)) { arm("reset:" + k); return; }
    _arm = { k: "", t: 0 };
    const dex = Object.assign({}, _st.dex); dex[k] = { b: 1, ln: c.ln || _st.ln };
    try {
      if (k !== curK) { await db.ref(`users/${n}/pet/dex/${k}`).set(dex[k]); _st = Object.assign({}, _st, { dex }); paint(); return; }   // 저장해 둔 영웅 하나만
      const today = dk();
      const st = { ln: _st.ln, born: today, xp: 0, sync: addDays(today, -1), fed: today, ann: 1, best: _st.best || 1, runs: _st.runs || 0, rounds: _st.rounds || 0, jobs: _st.jobs || 0, gone: false, dex, z: { d: today, p: _today ? _today.pts : 0 }, ...cpnOf(_st), at: Date.now() };
      await db.ref(`users/${n}/pet`).set(st); _st = st; paint();
    } catch (e) { console.warn("[hero] reset", e); jobNote("저장이 안 됐어요. 잠시 뒤에 다시 눌러 주세요"); return; }
    await sync();
  }
  /* ★ '한 번 더 누르세요' 상태는 버튼 글자를 직접 바꾸지 않고 **다시 그릴 때마다 dexHtml 이 읽어서** 그립니다
       (판이 중간에 다시 그려져도 확인 문구가 사라지지 않게). 바꾼 직후에도 판을 바로 다시 그립니다 (sync 가 바쁠 때 건너뛰어도 화면은 갱신). */
  let _jobArmed = 0, _jobMsg = "";
  const jobArmedNow = () => _jobArmed > 0 && Date.now() - _jobArmed < 5000;
  const jobNote = (m) => { _jobMsg = m; paint(); setTimeout(() => { if (_jobMsg === m) { _jobMsg = ""; paint(); } }, 4500); };
  async function changeJob() {
    const n = nick();
    if (!isOpen() || !n || !window.db) { jobNote("아직 연결 중이에요. 잠시 뒤에 다시 눌러 주세요"); return; }
    if (!_st || _st.gone) { jobNote("지금은 전직할 수 있는 영웅이 없어요"); return; }
    const v = view(); if (v.lvl >= MAXLV) { jobNote("Lv." + MAXLV + "에서는 [새 영웅 부르기]를 써 주세요"); return; }
    if (!jobArmedNow()) {
      _jobArmed = Date.now(); _jobMsg = "";
      paint();
      setTimeout(() => { if (_jobArmed && !jobArmedNow()) { _jobArmed = 0; paint(); } }, 5200);
      return;
    }
    _jobArmed = 0;
    const old = Object.assign({}, _st);
    stash(old, v);                                     // 지금 영웅은 진행(xp)까지 도감에 저장 — 나중에 골라 이어서 키울 수 있다
    const pool = jobPool(old), k = pool[Math.floor(Math.random() * pool.length)];
    const ln = k === "royal" ? (Math.random() < 0.5 ? "prince" : "princess") : k;
    const today = dk();
    const st = { ln, born: today, xp: 0, sync: addDays(today, -1), fed: today, ann: 1, best: Math.max(old.best || 1, v.lvl), runs: old.runs || 0, rounds: (old.rounds || 0) + 1, jobs: (old.jobs || 0) + 1, gone: false, dex: old.dex, z: { d: today, p: _today ? _today.pts : 0 }, ...cpnOf(_st), at: Date.now() };
    try { await db.ref(`users/${n}/pet`).set(st); _st = st; paint(); }
    catch (e) { console.warn("[hero] job", e); jobNote("저장이 안 됐어요. 잠시 뒤에 다시 눌러 주세요"); return; }
    await sync();
  }

  function dexHtml() {
    if (!isOpen()) return "";
    if (!_loaded) return `<div class="dex-box"><p class="dex-note">불러오는 중…</p></div>`;
    const st = _st || {};
    const dex = Object.assign({}, st.dex || {});
    const v = (_st && !st.gone) ? view() : null;
    if (v) { const k = sceneOf(st.ln); const c = dex[k] || {}; if ((c.b || 0) < v.lvl) dex[k] = { b: v.lvl, ln: st.ln }; else if (!c.ln) dex[k] = { b: c.b, ln: st.ln }; }
    const names = { royal: "왕족", hero: "용사", mage: "마법사", knight: "기사", priest: "사제", folk: "백성", pirate: "해적", ninja: "닌자", explorer: "탐험가", fairy: "요정", witch: "마녀" };
    const metN = PICKS.filter(k => dex[k]).length, doneN = PICKS.filter(k => (dex[k] || {}).b >= MAXLV).length;
    /* ① 지금 키우는 영웅 — 6단계 변신 */
    let cur = "";
    if (!_st) cur = `<p class="dex-note">아직 영웅이 없어요. 카드에서 🎮 모험 시작을 눌러 보세요!</p>`;
    else if (st.gone) cur = `<p class="dex-note">영웅이 모험을 떠났어요… 카드에서 새 모험을 시작해 보세요 🥲</p>`;
    else {
      const stages = STAGE_AT.map((at, i) => {
        const on = v.lvl >= at, now = v.stage.i === i;
        return `<div class="dex-st${on ? "" : " dex-sil"}${now ? " dex-now" : ""}"><div class="dex-sp">${heroSvg(st.ln, i, "ok")}</div><b>${on ? esc(lineOf(st.ln).names[i]) : "???"}</b><small>Lv.${at}${i === 0 ? "~" : i === STAGE_AT.length - 1 ? "" : "+"}</small></div>`;
      }).join("");
      const span = Math.max(1, v.nextAt - v.curAt), pct = Math.max(0, Math.min(100, Math.round((v.xp - v.curAt) / span * 100)));
      cur = `<div class="dex-cur"><div class="dex-cur-h">지금 키우는 영웅 <b>Lv.${v.lvl} ${esc(v.stage.name)}</b>${st.rounds ? ` · ${st.rounds + 1}번째 영웅` : ""}</div>
        <div class="dex-stages">${stages}</div>
        <div class="pet-row"><span>EXP</span><div class="pet-bar" title="다음 레벨까지 ${v.xp - v.curAt} / ${span}"><i style="width:${pct}%"></i></div></div>
        ${v.lvl >= MAXLV ? (nextPool(st, v.lvl).length ? `<button type="button" class="pet-btn" data-pet="next">🎉 새 영웅 부르기</button>` : ALLDONE_HTML) : ""}</div>`;
    }
    const luckBtn = (luckOn() && luckRest() > 0) ? `<div class="dex-job"><button type="button" class="dex-job-btn on" data-pet="luck">🍀 행운 코인 ${luckRest()}장 긁기</button></div>` : "";
    const job = (v && v.lvl < MAXLV) ? `<div class="dex-job"><button type="button" class="dex-job-btn${jobArmedNow() ? " on" : ""}" data-pet="job">${jobArmedNow() ? "정말요? Lv.1부터 새로 시작해요! 한 번 더 누르세요" : "🔄 전직하기"}</button><small>${esc(_jobMsg) || "랜덤 새 직업으로 Lv.1부터 다시 시작해요 · 지금 영웅의 최고 레벨은 도감에 남아요"}</small></div>` : "";
    /* ② 도감 */
    const tiles = PICKS.map(k => {
      const c = dex[k];
      if (!c) return `<div class="dex-tile dex-sil"><div class="dex-sp">${heroSvg(k === "royal" ? "princess" : k, STAGE_AT.length - 1, "ok")}</div><b>???</b><small>아직 못 만났어요</small></div>`;
      const done = (c.b || 0) >= MAXLV, isCur = !!v && k === sceneOf(st.ln);
      const lvS = isCur ? v.lvl : levelOf(savedXp(c));
      const face = `<div class="dex-sp">${heroSvg(c.ln || k, done ? stageIdx(c.b) : stageIdx(lvS), "ok")}</div><b>${names[k]}${done ? " ✨" : ""}</b>`;
      if (done) return `<div class="dex-tile dex-done">${face}<small>완성 · Lv.${c.b}</small></div>`;
      const rs = `<button type="button" class="dex-rs${armedIs("reset:" + k) ? " on" : ""}" data-pet="reset" data-k="${k}">${armedIs("reset:" + k) ? "정말요? 한 번 더" : "↺ 리셋"}</button>`;
      if (isCur) return `<div class="dex-tile dex-curt">${face}<small>키우는 중 · Lv.${lvS}</small>${rs}</div>`;
      return `<div class="dex-tile"><button type="button" class="dex-pick" data-pet="pick" data-k="${k}">${face}<small>${armedIs("pick:" + k) ? "정말요? 한 번 더 누르면 바뀌어요" : "저장됨 · Lv." + lvS + " · 눌러서 바꾸기"}</small></button>${rs}</div>`;
    }).join("");
    return `<div class="dex-box"><h4 class="dex-h">🎮 my hero 도감 <small>${metN}/${PICKS.length} 만남 · ${doneN} 완성</small></h4>${cur}<div class="dex-grid">${tiles}</div>
      <p class="dex-note">도감의 영웅을 누르면 그 영웅으로 바꿔요 (지금 영웅은 진행 그대로 저장돼요). <b>↺ 리셋</b>은 그 영웅 하나만 Lv.1로 되돌려요. 완성한 영웅은 훈장이라 리셋할 수 없어요.</p>
      <p class="dex-note">Lv.${MAXLV}을 찍으면 도감에 완성으로 남고, 새 영웅은 아직 완성 못 한 라인에서 랜덤으로 와요. 모두 완성하면 새 라인이 생길 때까지 기다려요.</p>${luckBtn}${job}</div>`;
  }
  window.petDexHtml = dexHtml;

  async function giveEgg() {
    const n = nick();
    if (!isOpen() || !n || !window.db) return;
    const today = dk(), old = _st || {};
    const st = { ln: randomLine(doneOf(old)), born: today, xp: 0, sync: addDays(today, -1), fed: today, ann: 1, best: old.best || 1, runs: old.runs || 0, gone: false, ...cpnOf(old), at: Date.now() };
    if (old.dex) st.dex = old.dex;
    if (old.rounds) st.rounds = old.rounds;
    try { await db.ref(`users/${n}/pet`).set(st); _st = st; } catch (e) { console.warn("[hero] start", e); }
    await sync();
  }

  /* ---------- 그리기 — 🃏 내 카드 오른쪽에 붙는 캐릭터 카드 ----------
     [콩 2026-12-07] 바텀 판(팝업)이 아니라 **프로필 카드처럼** 내 카드 바로 오른쪽에 띄웁니다
     (크기도 기존 프로필 카드와 같게 — .user-card 그대로).
     켜 두고 작업해도 다른 창을 가리지 않아요. 메모 카드(script_cardmemo.js)와 같은 방식 —
     script_realtime.js 가 카드를 그릴 때 내 카드 뒤에 window.petCardHtml 이 준 카드를 한 장 더 끼웁니다.
     ★ 알약 [🎮 my hero] 는 판을 여는 게 아니라 이 카드를 **켜고 끄는** 단추입니다 (기기에 기억). */
  const OPEN_KEY = "petCardOpen";
  const isOn = () => { try { return window.AppStore?.getItem(OPEN_KEY) === "1"; } catch (e) { return false; } };
  const redraw = () => { try { window.rerenderUserCards?.(); } catch (e) {} };


  /* =====================================================================
     🖼 배경 (콩 2026-12-07) — 라인마다 사는 곳이 있고, 레벨이 오를수록 풍성해집니다
       Lv.1 아무것도 없음 → Lv.2 바탕색 → Lv.3 땅 → Lv.6 소품 ① → Lv.10 소품 ② → Lv.15 소품 ③ → Lv.25 반짝임
     기본 카드는 카드 전체가 배경이고, 글자가 있는 칸(.pet-info)은 닉네임 상자처럼 판을 깔아 읽기 쉽게 합니다.
     꾸밈없이 보기는 캐릭터 칸(.pet-face)에만 보입니다. 서버 읽기·쓰기는 전혀 없습니다 (그림만).
     ★ 소품은 크기가 --u (한 칸 px) 로 정해져서 카드가 얼마나 늘어나도 모양이 안 깨집니다.
     ★ 새 모양은 하나도 넣지 않습니다 (구름·해·달·성·횃불·창문 등 평범한 풍경만).
     ===================================================================== */
  const BG_TIERS = [[25, 6], [15, 5], [10, 4], [6, 3], [3, 2], [2, 1]];
  const bgTier = (lvl) => { for (const [L, t] of BG_TIERS) if (lvl >= L) return t; return 0; };
  const sprite = (rows, pal, pos, cls) => {
    const w = rows[0].length, h = rows.length; let r = "";
    rows.forEach((row, y) => {
      let x = 0;
      while (x < w) {
        const c = row[x];
        if (c === "." || !pal[c]) { x++; continue; }
        let e = x; while (e < w && row[e] === c) e++;
        r += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${pal[c]}"/>`;
        x = e;
      }
    });
    return `<svg class="pb-sp ${cls || ""}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="width:calc(var(--u)*${w});height:calc(var(--u)*${h});${pos}" aria-hidden="true">${r}</svg>`;
  };
  const SC = {
    royal: {
      A: sprite(["..yrr...", "..y.....", "pp.pp.pp", "pppppppp", "pdpppdpp", "pppppppp", "pwwpppwp", "pppppppp", "pdpppdpp", "pppppppp", "pppppppp", "pppppppp"], { y: "#EDB84C", r: "#E2506A", p: "#DDAAC2", d: "#C48FAA", w: "#8E5D78" }, "left:0;bottom:var(--gh)"),
      B: sprite(["...rry..", ".....y..", "pp.pp.pp", "pppppppp", "pdpppdpp", "pppppppp", "pwpppwwp", "pppppppp", "pdpppdpp", "pppppppp", "pppppppp", "pppppppp"], { y: "#EDB84C", r: "#E2506A", p: "#DDAAC2", d: "#C48FAA", w: "#8E5D78" }, "right:0;bottom:var(--gh)"),
      C: sprite([".y.y.", "yyyyy", "yyyyy", ".yyy.", "..y.."], { y: "#F2B84B" }, "top:9px;left:50%;margin-left:calc(var(--u)*-2.5)")
    },
    hero: {
      A: sprite(["...wwww.....", ".wwwwwwwww..", "wwwwwwwwwwww", ".ssssssssss."], { w: "#FFFFFF", s: "#DCEBF5" }, "top:9px;left:7px"),
      B: sprite(["..ooo..", ".oYYYo.", "oYYYYYo", "oYYYYYo", "oYYYYYo", ".oYYYo.", "..ooo.."], { Y: "#FFE27A", o: "#FFC845" }, "top:8px;right:8px"),
      C: sprite(["..ggg..", ".ggGgg.", "ggggggg", "gGgggGg", ".ggggg.", "...t...", "...t...", "...t..."], { g: "#3F9A3F", G: "#2F7F34", t: "#7A4A28" }, "left:8px;bottom:var(--gh)")
    },
    mage: {
      A: sprite(["..YYY..", ".YY....", "YY.....", "YY.....", "YY.....", ".YY....", "..YYY.."], { Y: "#FFF2A8" }, "top:9px;right:10px"),
      B: sprite(["y.....w....y.....", "...w......", "..........", ".....y...w", "..w.......", "........y."].map(r => r.padEnd(17, ".")), { y: "#FFF2A8", w: "#FFFFFF" }, "top:7px;left:6px"),
      C: sprite(["...pp...", "..pppp..", "..pppp..", ".pppppp.", ".pyppyp.", ".pppppp.", ".pppppp.", ".pppppp.", ".pyppyp.", ".pppppp.", ".pppppp.", ".pppppp."], { p: "#46427E", y: "#FFD65C" }, "right:5px;bottom:var(--gh)")
    },
    knight: {
      A: sprite(["..y..", ".yoy.", ".ooo.", "ggggg", "..g..", "..g..", "..g.."], { y: "#FFD65C", o: "#FF9B2E", g: "#5E5E68" }, "top:30%;left:9px"),
      B: sprite(["yyyyyy", "cccccc", "ccyycc", "ccyycc", "cccccc", "cccccc", ".cccc.", "..cc.."], { y: "#EDB84C", c: "#C0394B" }, "top:0;right:11px"),
      C: sprite(["ggggggg", "gggrggg", "grrrrrg", "gggrggg", "gggrggg", ".gggrg.", "..ggg..", "...g..."], { g: "#B8BCC8", r: "#C0394B" }, "left:9px;bottom:var(--gh)")
    },
    priest: {
      A: sprite(["..fff..", ".fbpbf.", "fbbpbbf", "fbbpbbf", "fyyfyyf", "fyyfyyf", "fyyfyyf", "fffffff"], { f: "#B9A06A", b: "#7FB5E8", p: "#F28BA8", y: "#FFD65C" }, "top:7px;left:8px"),
      B: sprite([".y.", ".o.", "www", "www", "www", "ggg"], { y: "#FFE27A", o: "#FF9B2E", w: "#FFFFFF", g: "#B9A06A" }, "right:12px;bottom:var(--gh)"),
      C: sprite(["..y..", ".yyy.", "yyyyy", ".yyy.", "..y.."], { y: "#FFE27A" }, "top:12px;right:12px")
    },
    folk: {
      A: sprite(["..ooo..", ".oYYYo.", "oYYYYYo", "oYYYYYo", "oYYYYYo", ".oYYYo.", "..ooo.."], { Y: "#FFE27A", o: "#FFC845" }, "top:8px;right:8px"),
      B: sprite(["...rrrr...", "..rrrrrr..", ".rrrrrrrr.", "rrrrrrrrrr", ".ssssssss.", ".swwsssdd.", ".swwsssdd.", ".ssssssss."], { r: "#B5593A", s: "#E7D2A6", w: "#8FC4E3", d: "#7A4A28" }, "left:3px;bottom:var(--gh)"),
      C: sprite([".y..y..y.", "yyy.yyyyy", ".y..y..y.", ".s..s..s.", ".s..s..s.", ".s..s..s."], { y: "#F2C94C", s: "#C99A2E" }, "right:6px;bottom:var(--gh)")
    },
    /* ===== 🆕 새 5라인 배경 (2026-12-07) ===== */
    pirate: {
      A: sprite(["...bw...", "...bww..", "...bwww.", "...bwwww", "...b....", "hhhhhhhh", ".hhhhhh."], { b: "#7A4A28", w: "#FFFFFF", h: "#8A5A2B" }, "top:11px;left:7px"),
      B: sprite([".gg..gg.", "gggggggg", ".gg..gg.", "...tt...", "...t....", "...tt...", "...t....", "...t...."], { g: "#3F9A3F", t: "#7A4A28" }, "right:6px;bottom:var(--gh)"),
      C: sprite([".bbbbbb.", "bbbbbbbb", "yyyyyyyy", "bbbyybbb", "bbbbbbbb"], { b: "#8A5A2B", y: "#F2C94C" }, "left:9px;bottom:var(--gh)")
    },
    ninja: {
      A: sprite(["..yyy..", ".yyyyy.", "yyyyyyy", "yyyyyyy", "yyyyyyy", ".yyyyy.", "..yyy.."], { y: "#F5F0C8" }, "top:9px;right:10px"),
      B: sprite(["..l...l.", ".l.l.l.l", "..s...s.", "..S...S.", "..s...s.", "..s...s.", "..S...S.", "..s...s.", "..s...s.", "..S...S."], { l: "#5FAE5F", s: "#3F8F5A", S: "#2F6F45" }, "left:6px;bottom:var(--gh)"),
      C: sprite([".gggg.", "gggggg", "..yy..", ".gyyg.", "..yy..", "..gg..", ".gggg."], { g: "#8A8A96", y: "#FFD65C" }, "right:7px;bottom:var(--gh)")
    },
    explorer: {
      A: sprite(["..ooo..", ".oYYYo.", "oYYYYYo", "oYYYYYo", "oYYYYYo", ".oYYYo.", "..ooo.."], { Y: "#FFE27A", o: "#FFB02E" }, "top:8px;right:8px"),
      B: sprite(["....pd....", "...pppd...", "..ppppdd..", ".pppppddd.", "pppppppddd"], { p: "#E8C872", d: "#B8923E" }, "left:5px;bottom:var(--gh)"),
      C: sprite(["..gg..", "g.gg..", "g.gg.g", "gggg.g", ".gggg.", "..gg..", "..gg..", "..gg.."], { g: "#4F9A4F" }, "right:8px;bottom:var(--gh)")
    },
    fairy: {
      A: sprite([".rrrrr.", "rrwrrwr", "rrrrrrr", "..sss..", "..sss..", "..sss.."], { r: "#E2506A", w: "#FFFFFF", s: "#F1E4C8" }, "left:7px;bottom:var(--gh)"),
      B: sprite(["..p.....c..", ".ppp...ccc.", "..p..y...c.", "..g.yyy.g..", "..g..y..g..", "..g..g..g.."], { p: "#F28BA8", c: "#7EC8F0", y: "#FFE680", g: "#4F9A4F" }, "right:6px;bottom:var(--gh)"),
      C: sprite(["..rrrrrrrr..", ".roooooooor.", "royyyyyyyyor", "royg....gyor", "roy......yor", "ro........or", "r..........r"], { r: "#F28BA8", o: "#FFB86B", y: "#FFE680", g: "#9AD88A" }, "top:9px;right:6px")
    },
    witch: {
      A: sprite(["..g..g..", ".g..g...", "kkkkkkkk", "kggggggk", ".kkkkkk.", ".kkkkkk.", "..k..k.."], { k: "#3A3A46", g: "#7EE05A" }, "left:7px;bottom:var(--gh)"),
      B: sprite(["...s...", ".ooooo.", "ooooooo", "oyooyoo", "ooooooo", ".ooyoo.", "..ooo.."], { o: "#F28A2E", y: "#FFD65C", s: "#4F8A3A" }, "right:8px;bottom:var(--gh)"),
      C: sprite(["..yyy..", ".yyyyy.", "yyyyyyy", "yyyyyyy", "yyyyyyy", ".yyyyy.", "..yyy.."], { y: "#FFD6E8" }, "top:10px;right:9px")
    }
  };
  const SC_STYLE = {   // 바탕색·땅 (CSS 변수로 넘겨 styles.css 가 칠합니다)
    royal: ["#F6DDE8", "#C0394B", "#EDB84C"], hero: ["#9CD6F7", "#5FA845", "#8CCB62"],
    mage: ["#2B2A5C", "#3A3768", "#5A4FA8"], knight: ["#8D8D9B", "#5C5C68", "#4A4A55"],
    priest: ["#FFF1D2", "#E6D2A2", "#D2BC88"], folk: ["#C4E6F3", "#E9C35A", "#D9AE3E"],
    pirate: ["#A8DCF0", "#E9D49A", "#C8B070"], ninja: ["#1E2236", "#2E3350", "#4A5280"],
    explorer: ["#CFEAF5", "#D9B86A", "#E8CE86"], fairy: ["#E8D8F8", "#9AD88A", "#C8F0A8"],
    witch: ["#5A3A6E", "#2E2A3A", "#7B5A9A"]
  };
  const sceneOf = (ln) => (ln === "prince" || ln === "princess") ? "royal" : (SC[ln] ? ln : "hero");
  function bgHtml(ln, lvl) {
    const tier = bgTier(lvl);
    if (tier < 1) return "";
    const k = sceneOf(ln), c = SC_STYLE[k], sc = SC[k];
    let h = `<div class="pet-bg pb-${k}" style="--pb-sky:${c[0]};--pb-gr:${c[1]};--pb-gr2:${c[2]}" aria-hidden="true">`;
    if (tier >= 2) h += `<i class="pb-ground"></i>`;
    if (tier >= 3) h += sc.A;
    if (tier >= 4) h += sc.B;
    if (tier >= 5) h += sc.C;
    if (tier >= 6) h += `<i class="pb-tw" style="left:22%;top:16%"></i><i class="pb-tw" style="left:72%;top:30%;animation-delay:.9s"></i><i class="pb-tw" style="left:46%;top:8%;animation-delay:1.6s"></i>`;
    return h + `</div>`;
  }

  function inner(lite) {
    const v = view();
    if (!_loaded) return `<div class="pet-msg">불러오는 중…</div>`;
    if (v.none) {
      return `<div class="pet-face">${heroSvg("hero", 0, "none")}</div>
        <div class="pet-msg">나의 영웅을 만나볼까요?<small>글 쓰면 저절로 자라요 🌱</small></div>
        <button type="button" class="pet-btn" data-pet="egg">🎮 모험 시작</button>`;
    }
    if (v.mood === "gone") {
      return `<div class="pet-face">${heroSvg(v.st.ln, 0, "gone")}</div>
        <div class="pet-msg">모험을 떠났어요… 🥲<small>최고 Lv.${v.st.best || v.lvl} · ${v.st.runs || 1}번째 여행</small></div>
        <button type="button" class="pet-btn" data-pet="egg">🎮 새 모험 시작</button>`;
    }
    const span = Math.max(1, v.nextAt - v.curAt), pct = Math.max(0, Math.min(100, Math.round((v.xp - v.curAt) / span * 100)));
    const hp = v.mood === "ok" ? 10 : HP_BY_GAP[Math.min(v.gap, HP_BY_GAP.length - 1)];
    const t = _today || { w: 0, c: 0, p: 0, a: 0, s: 0, pts: 0 };
    const say = {
      ok: v.todayPts > 0 ? "오늘도 모험 중! ⚔️" : "오늘 글 쓰면 코인이 쌓여요 🪙",
      hungry: `배고파요… HP가 줄고 있어요 (${v.gap}일째)`,
      sick: `쓰러졌어요… (${v.gap}일째)`
    }[v.mood];
    const left = Math.max(0, RUN_AT - v.gap);
    const face = `<div class="pet-face" aria-label="${esc(v.stage.name)}">${heroSvg(v.st.ln, v.stage.i, v.mood)}</div>`;
    const info = `<div class="pet-name">Lv.${v.lvl} <b>${esc(v.stage.name)}</b></div>
      <div class="pet-row"><span>HP</span><div class="pet-bar hp" title="HP ${hp} / 10"><i style="width:${hp * 10}%"></i></div></div>
      <div class="pet-row"><span>EXP</span><div class="pet-bar" title="다음 레벨까지 ${v.xp - v.curAt} / ${span}"><i style="width:${pct}%"></i></div></div>
      ${(v.lvl >= MAXLV && v.mood === "ok") ? "" : `<div class="pet-msg">${say}${v.mood !== "ok" && left > 0 ? `<small>${left}일 안에 글 쓰면 괜찮아요</small>` : ""}</div>`}
      <div class="pet-food" title="작업 ${t.w} · 글자 ${t.c} · 뽀모 ${t.p} · 출석 ${t.a} · 공유 ${t.s || 0}${t.h ? " · 하트 " + t.h : ""}${t.lk ? " · 행운 " + t.lk : ""}${t.k ? " · 쿠폰 한도 +" + t.k + " · 보너스 " + (t.bonus || 0) + "/" + t.k : ""}">오늘 코인 🪙 <b>+${t.pts}</b>${t.k ? ` <small class="pet-cpn-mini">🎟 ${t.bonus || 0}/${t.k}${(t.bonus || 0) >= t.k ? " ✓" : ""}</small>` : ""}</div>`;
    const nextBtn = v.lvl >= MAXLV ? (nextPool(v.st, v.lvl).length ? `<button type="button" class="pet-btn" data-pet="next">🎉 새 영웅 부르기</button>` : ALLDONE_HTML) : "";
    return lite ? bgHtml(v.st.ln, v.lvl) + face + info + nextBtn : face + `<div class="pet-info">${info}${nextBtn}</div>`;   // 기본 카드: 글자 칸에 판을 깔아 배경 위에서도 잘 읽히게
  }

  /* script_realtime.js 가 내 카드 뒤에 끼워 넣을 카드 — 내 것이고 켜져 있을 때만 */
  window.petCardHtml = (u, lite) => {
    if (!isOpen() || !isOn() || !u || u !== nick()) return "";
    return cardHtml(u, lite);
  };
  function cardHtml(u, lite) {
    const v = view(), mood = v.none ? "none" : v.mood;
    const bg = (!lite && !v.none && mood !== "gone") ? bgHtml(v.st.ln, v.lvl) : "";
    return lite
      ? `<div class="user-card lite-card pet-card pet-${mood}" data-pet-of="${esc(u)}"><div class="pet-lite"><div class="pet-in">${inner(true)}</div></div></div>`
      : `<div class="user-card pet-card pet-${mood}${bg ? " pet-hasbg" : ""}" data-pet-of="${esc(u)}">${bg}<div class="pet-in">${inner(false)}</div></div>`;
  }


  /* =====================================================================
     🪪 프로필 카드에 my hero 보이기 (콩 2026-12-07) — 각자 고르는 선택
       · 프로필 편집 「프사 사진」 아래 [🎮 my hero 보이기] 를 켠 사람만, 카드 프사 자리에 영웅이 나옵니다.
       · 남에게 보이는 값은 users/{닉}/profile/hero = { ln, stg, lvl, fed, gone } 딱 이것뿐 (이미 모두가 듣고 있는 프로필 안이라
         새로 읽는 곳도, 보안 규칙 변경도 없습니다). 바뀔 때만 씁니다 (변신·레벨업·밥 먹은 날).
       · 굶는 상태는 fed(마지막으로 먹은 날)를 **보는 사람이 날짜로 셈**합니다 → 주인이 접속 안 해도 정확하고, 쓰기도 늘지 않습니다.
       · 통통 튀는 것은 화면(CSS)에서만 움직입니다 — 데이터와 상관없음.
     ★ 껐다 켜면 hero 를 지우거나 다시 올립니다. 12/18 전 본방에서는 isOpen 이 닫혀 있어 아무것도 안 나옵니다.
     ===================================================================== */
  const MOOD_TXT = { ok: "", hungry: " · 배고파 보여요", sick: " · 쓰러졌어요", gone: " · 모험을 떠났어요" };
  window.heroAvatarHtml = (h) => {
    if (!isOpen() || !h || !h.ln) return "";
    const lvl = Math.max(1, Math.floor(Number(h.lvl) || 1));
    const gap = h.gone ? 99 : Math.max(0, diff(dk(), h.fed || dk()));
    const mood = h.gone ? "gone" : gap >= SICK_AT ? "sick" : gap >= HUNGRY_AT ? "hungry" : "ok";
    const stg = Math.min(STAGE_AT.length - 1, Math.max(0, Math.floor(Number(h.stg) || 0)));
    const nm = lineOf(h.ln).names[stg];
    return `<div class="card-avatar has-hero pet-${mood}" title="${esc(`Lv.${lvl} ${nm}${MOOD_TXT[mood]}`)}"><div class="hv-scene">${h.gone ? "" : bgHtml(h.ln, lvl)}</div><div class="hv-sp">${heroSvg(h.ln, mood === "gone" ? 0 : stg, mood)}</div>${h.gone ? "" : `<span class="hv-lv">Lv.${lvl}</span>`}</div>`;
  };
  window.heroOpen = () => isOpen();

  let _pubBusy = false;
  async function publishHero() {
    if (!isOpen() || _pubBusy || !_loaded || !_st) return;
    const n = nick(); if (!n || !window.db) return;
    const my = window._myProfile; if (!my || !my.heroShow) return;
    const v = view(); if (v.none) return;
    const pub = { ln: _st.ln, stg: v.stage.i, lvl: v.lvl, fed: v.fed || "", gone: _st.gone ? 1 : 0 };
    const old = my.hero || {};
    if (["ln", "stg", "lvl", "fed", "gone"].every(k => old[k] === pub[k])) return;
    _pubBusy = true;
    try {
      await db.ref(`users/${n}/profile/hero`).set(pub);
      window._myProfile = Object.assign({}, window._myProfile || {}, { hero: pub });
    } catch (e) { console.warn("[hero] publish", e); }
    finally { _pubBusy = false; }
  }
  window.setHeroShow = async (on) => {
    const n = nick(); if (!isOpen() || !n || !window.db) return;
    try {
      await db.ref(`users/${n}/profile`).update({ heroShow: !!on, hero: null });
      const my = Object.assign({}, window._myProfile || {}, { heroShow: !!on });
      delete my.hero; window._myProfile = my;
      if (on) { if (!_loaded) await sync(); await publishHero(); }
    } catch (e) { console.warn("[hero] show", e); }
  };

  function paint() {
    if (isOn()) redraw();
    publishHero();
    try { const pn = el("mywork-panel-hero"); if (pn && pn.classList.contains("is-on")) pn.innerHTML = dexHtml(); } catch (e) {}
  }

  window.togglePetCard = () => {
    if (!isOpen()) return;
    const on = !isOn();
    try { window.AppStore?.setItem(OPEN_KEY, on ? "1" : "0"); } catch (e) {}
    syncPill();
    if (on) { redraw(); sync(); } else redraw();
  };
  function syncPill() {
    try { if (isOpen()) document.documentElement.classList.add("hero-open"); } catch (e) {}   // 나의 작업 🎮 탭도 같은 스위치로 열립니다
    const b = el("dock-pill-pet");
    if (b) { b.classList.toggle("on", isOn()); b.setAttribute("aria-pressed", isOn() ? "true" : "false"); }
  }

  /* ---------- 🖥 화면 공유 시간 → 먹이 (콩 2026-12-07) ----------
     화면 공유를 켜 둔 시간을 users/{닉}/shareMin/{날} (분) 에 쌓습니다.
     script_share.js 는 손대지 않고, 그쪽이 알리는 share-state 신호만 듣습니다.
     5분마다 한 번 + 끌 때 한 번만 저장합니다 (통신량 아낌). 하루 1440분까지만 담고, 점수는 FOOD.shareDayCapMin 까지만 셉니다. */
  let _shSince = 0, _shPend = 0, _shTimer = 0;
  async function shFlush() {
    const n = nick();
    if (!n || !window.db || _shPend <= 0) return;
    const add = _shPend; _shPend = 0;
    try {
      await db.ref(`users/${n}/shareMin/${dk()}`).transaction(v => Math.min(1440, (Number(v) || 0) + add));
    } catch (e) { _shPend += add; console.warn("[hero] share flush", e); }
  }
  function shTick() {
    if (!_shSince) return;
    const m = Math.floor((Date.now() - _shSince) / 60000);
    if (m > 0) { _shSince += m * 60000; _shPend += m; }
    if (_shPend >= 5) shFlush();
  }
  function shOn(on) {
    if (!isOpen()) return;
    if (on) {
      if (_shSince) return;
      _shSince = Date.now();
      _shTimer = setInterval(shTick, 60000);
    } else if (_shSince) {
      shTick(); clearInterval(_shTimer); _shTimer = 0; _shSince = 0;
      shFlush();
    }
  }
  window.addEventListener("share-state", (e) => shOn(!!(e.detail && e.detail.on)));

  /* ---------- 📖 설명서 — 카드를 누르면 (콩 2026-12-07) ----------
     숫자는 위 조절 칸(FOOD · STAGE_AT · …)에서 그대로 읽어 씁니다 → 숫자를 바꾸면 설명서도 저절로 맞아요. */
  function manual() {
    document.querySelector(".pet-man-veil")?.remove();
    const st = _st, L = st ? lineOf(st.ln) : null;
    const wk = Math.floor(FOOD.workDayCapMin / FOOD.workMinPerPt), ch = Math.floor(FOOD.charDayCap / FOOD.charPerPt),
          pm = FOOD.pomoDayCap * FOOD.pomoPt, sh = Math.floor(FOOD.shareDayCapMin / FOOD.shareMinPerPt),
          maxDay = wk + ch + pm + sh + FOOD.attendPt;
    const lv = STAGE_AT.map((a, i) => `<tr><td>Lv.${a}</td><td>${needFor(a).toLocaleString("ko-KR")}점</td><td>${L ? esc(L.names[i]) : "라인마다 달라요"}</td></tr>`).join("");
    const veil = document.createElement("div");
    veil.className = "hello-veil pet-man-veil";
    veil.innerHTML = `
      <div class="hello-card pet-man" role="dialog" aria-modal="true" aria-label="my hero 설명서">
        <p class="npop-h">🎮 my hero 설명서</p>
        <p class="pet-man-sub">글을 쓰면 저절로 크는 나만의 캐릭터예요.<br>따로 밥을 줄 필요는 없어요!</p>
        <p class="pet-man-h">🪙 코인(점수)은 이렇게 쌓여요 — 하루 기준</p>
        <table class="pet-man-t">
          <tr><td>⏱ 작업 시간</td><td>${FOOD.workMinPerPt}분마다 1점</td><td>최대 ${wk}점<br>(${FOOD.workDayCapMin / 60}시간)</td></tr>
          <tr><td>✍ 글자 수</td><td>${FOOD.charPerPt}자마다 1점</td><td>최대 ${ch}점<br>(${FOOD.charDayCap.toLocaleString("ko-KR")}자)</td></tr>
          <tr><td>🍅 뽀모도로</td><td>1개 끝낼 때마다 ${FOOD.pomoPt}점</td><td>최대 ${pm}점<br>(${FOOD.pomoDayCap}개)</td></tr>
          <tr><td>🖥 화면 공유</td><td>켜 둔 ${FOOD.shareMinPerPt}분마다 1점</td><td>최대 ${sh}점<br>(${FOOD.shareDayCapMin / 60}시간)</td></tr>
          <tr><td>📅 출석</td><td>접속한 날 ${FOOD.attendPt}점</td><td>하루 1번</td></tr>
        </table>
        <p>하루에 최대 <b>${maxDay}점</b>까지 받아요. 상한이 있어서 밤새 켜 두거나 도배해도 무한히 오르지 않아요. 오늘 번 점수는 바로 카드에 보이고, 하루가 끝나면 확정돼요.</p>
        <p class="pet-man-h">🎟 코인 쿠폰</p>
        <p>하루 코인 <b>${maxDay}점을 다 채우면</b> 그날 <b>쿠폰 1장</b>이 나와요! 하루에 한 장이에요.<br>${COUPON_TABLE.map(([v, p]) => `+${v} (${p}%)`).join(" · ")} — 큰 쿠폰일수록 드물어요.<br>쿠폰은 코인을 바로 주는 게 아니라 <b>그날 코인 한도를 늘려 줘요.</b> 한도가 찬 뒤에도 계속 작업하면 그만큼 <b>보너스 코인</b>이 쌓이고, 쿠폰 숫자까지 모을 수 있어요. (작업 6분 · 글자 200자 · 뽀모 1개 3코인 · 공유 30분 = 1코인)</p>
        <p class="pet-man-h">💘 하트 코인</p>
        <p>프로필 카드에 💘 하트를 쏠 때마다 <b>코인 +1</b>이 따로 쌓여요. 하루 코인 한도(${maxDay}점)와는 <b>완전히 별개</b>라 한도에 안 들어가요. 한 사람에게는 하루에 한 번만 쏠 수 있어서 같은 사람에게 두 번 받지는 않아요.</p>
        <p class="pet-man-h">🍀 행운 코인</p>
        <p>하트를 쏠 때 <b>그날 처음 ${LUCK_MAX}번</b>은 행운 코인 티켓이 한 장씩 나와요. 가려진 9칸 중 하나를 골라 긁으면 코인이 나와요!<br>${LUCK_TABLE.map(([v, p]) => `${v ? "+" + v : "꽝"} (${p}%)`).join(" · ")}<br>하트 코인처럼 하루 한도(${maxDay}점)와는 <b>별개</b>로 더해져요. 티켓은 [나중에]로 닫아도 my hero 탭에서 다시 긁을 수 있어요.</p>
        <p class="pet-man-h">⬆ 레벨과 승급</p>
        <p>쌓인 총점이 다음 레벨의 점수에 닿으면 레벨이 올라요. Lv.${XP_FLAT_FROM}까지는 점점 조금씩 더 필요하고, <b>Lv.${XP_FLAT_FROM + 1}부터는 한 레벨에 ${XP_FLAT}점씩</b> 일정해요. 모습이 바뀌는 때는 아래와 같아요.</p>
        <table class="pet-man-t"><tr><td>레벨</td><td>필요한 총점</td><td>${L ? "내 모습" : "모습"}</td></tr>${lv}</table>
        <p>레벨이 오를 때마다 채팅에 알려요. 모습이 바뀌는 Lv.${STAGE_AT.slice(1).join(" · ")}에서는 그림과 함께 크게, 나머지는 작은 한 줄로 떠요. 마지막 모습이 된 뒤에도 레벨은 계속 올라가요.</p>
        <p class="pet-man-h">💤 쉬면 어떻게 돼요?</p>
        <p>점수를 못 받은 지 <b>${HUNGRY_AT}일</b> → 배고파요 (HP가 줄어요)<br><b>${SICK_AT}일</b> → 쓰러져요<br><b>${RUN_AT}일</b> → 모험을 떠나요 (점수는 0부터 새로, 최고 레벨 기록은 남아요)<br>글을 쓰면 그날 바로 기운을 차려요!</p>
        <p class="pet-man-h">🔄 다른 모습이 궁금하면</p>
        <p>나의 작업 › my hero 탭 맨 아래 <b>[전직하기]</b> 를 누르면 <b>못 만난 직업 중 하나로 Lv.1부터</b> 다시 시작해요. 지금 영웅은 <b>진행 그대로 도감에 저장</b>돼요. (Lv.${MAXLV}에 닿으면 [새 영웅 부르기]를 써요)</p>
        <p>도감에서 저장된 영웅을 누르면 <b>그 영웅으로 돌아가 이어서</b> 키워요. 영웅마다 <b>[↺ 리셋]</b>으로 그 영웅만 Lv.1부터 다시 키울 수 있어요. (완성한 영웅은 훈장이라 리셋 불가)</p>
        <p class="pet-man-h">🎲 처음 시작할 때</p>
        <p>왕족(왕자·공주) · 용사 · 마법사 · 기사 · 사제 · 백성 · 해적 · 닌자 · 탐험가 · 요정 · 마녀 중 한 라인이 <b>랜덤</b>으로 정해져요.</p>
        <p class="pet-man-note">내 캐릭터 카드는 나만 볼 수 있어요. 승급 소식만 채팅창에 떠요.</p>
        <div class="npop-btns"><button type="button" class="hello-ok pet-man-ok">알겠어요</button></div>
      </div>`;
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add("on"));
    const close = () => { document.removeEventListener("keydown", onKey, true); veil.remove(); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", onKey, true);
    veil.addEventListener("click", (e) => { if (e.target === veil || e.target.closest(".pet-man-ok")) close(); });
  }

  /* ---------- 켜기 ---------- */
  function bind() {
    /* ★ 나의 작업 창(.modal-content)은 안쪽 클릭을 onclick="event.stopPropagation()" 으로 막아 둡니다 →
         바깥(document)에서 '버블링'으로 듣는 클릭은 그 안의 [새 영웅 부르기]·[전직하기] 에 닿지 못합니다.
         그래서 이 단추들은 **캡처 단계**(맨 먼저 듣는 단계)에서 받습니다. (한 번만 처리 — 아래 버블 리스너에는 두지 않습니다) */
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t || !t.closest) return;
      const pk = t.closest("[data-pet='pick']"); if (pk) { pickHero(pk.dataset.k); return; }
      const rs = t.closest("[data-pet='reset']"); if (rs) { resetHero(rs.dataset.k); return; }
      if (t.closest("[data-pet='egg']")) { giveEgg(); return; }
      if (t.closest("[data-pet='next']")) { nextHero(); return; }
      if (t.closest("[data-pet='job']")) { changeJob(); return; }
      if (t.closest("[data-pet='luck']")) { luckOpen(false); return; }
    }, true);
    document.addEventListener("click", (e) => {
      if (e.target.closest("#dock-pill-pet")) { window.togglePetCard(); return; }
      if (e.target.closest(".pet-card") && !e.target.closest("button")) manual();   // 카드를 누르면 설명서
    });
    syncPill();
  }

  function start() {
    bind();
    let tries = 0;
    const first = setInterval(() => {
      tries++;
      if (nick() && window.db) { clearInterval(first); sync(); }
      else if (tries > 40) clearInterval(first);
    }, 3000);
    setInterval(() => { sync(); }, 10 * 60000);
    setInterval(liveTick, 60000);   // 카드가 켜져 있을 때만 오늘 코인을 1분마다 새로 셉니다
    setInterval(syncPill, 4000);   // 알약이 늦게 만들어져도 켜짐 표시를 맞춥니다
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);

  /* 시험용 — 콘솔에서 window.PetDebug.view() 등 */
  window.PetDebug = { avatarPreview: (h) => window.heroAvatarHtml(h), dexPreview: (st) => { const o = [_st, _today, _loaded]; _loaded = true; _today = { w: 0, c: 0, p: 0, a: 0, s: 0, pts: 0 }; _st = st; try { return dexHtml(); } finally { [_st, _today, _loaded] = o; } }, dexHtml, nextHero, preview: (ln, lvl, lite, mood) => { const o = [_st, _today, _loaded]; _loaded = true; _today = { w: 0, c: 0, p: 0, a: 0, s: 0, pts: 0 };
      _st = { ln, born: "2026-01-01", xp: needFor(lvl), sync: dk(), fed: mood === "hungry" ? addDays(dk(), -2) : dk(), gone: false };
      try { return cardHtml("me", !!lite); } finally { [_st, _today, _loaded] = o; } }, bgHtml, view, sync, liveTick, manual, FOOD, LINES, STAGE_AT, MILESTONES, levelOf, needFor, heroSvg };
})();
