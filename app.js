/* TABOO · MATCH PENDING. 匿名聊天室（客人端） */
(function () {
  const CFG = window.TABOO_CONFIG, E = CFG.eventId;
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem("tm_" + E + "_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("tm_" + E + "_" + k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem("tm_" + E + "_" + k); } catch (e) { } }
  };
  const SCREENS = ["s-load", "s-gate", "s-lobby", "s-heart", "s-wait", "s-chat", "s-block"];
  function setBlockTitle(t) { const el = $("b-title"); el.textContent = t; const longest = Math.max(...String(t).split("\n").map(x => x.length)); el.classList.toggle("long", longest > 9); }
  // 關閉中：不管程式想切到哪個畫面，一律只顯示 Oops 頁（封鎖頁除外）
  let cfgLoaded = false, cfgRef = null;
  function show(id) {
    const c = cfgRef;
    if (cfgLoaded && c && c.open === false && id !== "s-block" && id !== "s-load") {
      id = "s-block";
      $("b-emoji").textContent = "🥹"; setBlockTitle(c.closedTitle || "Oops!"); $("b-msg").textContent = c.closedMsg || "";
    }
    SCREENS.forEach(s => $(s).classList.toggle("hide", s !== id)); window.scrollTo(0, 0);
  }
  function toast(t, ms) { const el = $("toast"); el.textContent = t; el.classList.remove("hide"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add("hide"), ms || 2600); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function openSheet(html, full) { $("ov-body").innerHTML = html; $("ov").classList.toggle("full", !!full); $("ov").classList.remove("hide"); }
  function closeSheet() { $("ov").classList.add("hide"); $("ov-body").innerHTML = ""; }
  $("ov").addEventListener("click", e => { if (e.target.id === "ov" && !$("ov").classList.contains("full") && !$("ov").dataset.lock) closeSheet(); });

  if (!CFG.firebase || String(CFG.firebase.apiKey).indexOf("PASTE") === 0) { $("load-msg").textContent = "系統尚未完成設定（config.js）"; return; }
  firebase.initializeApp(CFG.firebase);
  const db = firebase.database(), auth = firebase.auth(), TS = firebase.database.ServerValue.TIMESTAMP;
  const base = db.ref("ev/" + E);
  let offset = 0; db.ref(".info/serverTimeOffset").on("value", s => offset = s.val() || 0);
  const now = () => Date.now() + offset;

  let uid = null, me = null, cfg = Object.assign({}, CFG.defaults), banned = false;
  let Q = null, R = null;

  // ---------- 設定（後台即時更新） ----------
  let cfgReadyResolve; const cfgReady = new Promise(r => cfgReadyResolve = r);
  base.child("config").on("value", s => {
    cfg = Object.assign({}, CFG.defaults, s.val() || {});
    cfgRef = cfg; cfgLoaded = true; cfgReadyResolve();
    ["icebreakers", "iceHeart", "iceFriend"].forEach(k => { if (cfg[k] && !Array.isArray(cfg[k])) cfg[k] = Object.values(cfg[k]); });
    const a = (cfg.announce || "").trim();
    ["l-banner", "c-banner"].forEach(id => { $(id).textContent = "📣 " + a; $(id).classList.toggle("hide", !a); });
    $("l-meet").textContent = cfg.meetPoint;
    $("t-tagline").textContent = cfg.tagline || "";
    $("t-intro").textContent = cfg.intro || "";
    $("g-code").placeholder = cfg.codeHint || "";
    $("t-lobby").textContent = cfg.lobbyTitle || "";
    $("t-heart").textContent = cfg.heartDesc || "";
    $("t-friend").textContent = cfg.friendDesc || "";
    const rl = Array.isArray(cfg.rules) ? cfg.rules : Object.values(cfg.rules || {});
    $("t-rules").innerHTML = ""; rl.forEach(t => { const li = document.createElement("li"); li.textContent = t; $("t-rules").appendChild(li); });
    document.querySelectorAll(".mode").forEach(b => b.style.opacity = cfg.open === false ? .4 : 1);
    if (R) iceCount();
    gateCheck();
  });

  // ---------- 登入 ----------
  auth.signInAnonymously().catch(e => { $("load-msg").textContent = "連線失敗，請重新整理（" + e.code + "）"; });
  auth.onAuthStateChanged(async u => {
    if (!u || uid) return;
    uid = u.uid;
    base.child("bans/" + uid).on("value", s => {
      banned = !!s.val();
      if (banned) { stopQueue(true); if (R) cleanupRoom(); closeSheet(); $("b-emoji").textContent = "🚫"; $("b-title").textContent = "暫停使用"; $("b-msg").textContent = "你的聊天室權限已被暫停，有疑問請洽現場工作人員。"; show("s-block"); }
      else if (!$("s-block").classList.contains("hide")) boot();
    });
    boot();
  });

  // 關閉中 → 全員顯示 Oops 頁；換碼（gen 改變）→ 回到輸入通關碼
  let closedShown = false, myGen = null, booted = false;
  function gateCheck() {
    if (!uid || banned) return;
    if (cfg.open === false) {
      if (!closedShown) { closedShown = true; stopQueue(true); closeSheet(); }
      $("b-emoji").textContent = "🥹"; setBlockTitle(cfg.closedTitle || "Oops!"); $("b-msg").textContent = cfg.closedMsg || "";
      show("s-block"); return;
    }
    if (closedShown) { closedShown = false; boot(); return; }
    if (booted && myGen !== null && (cfg.gen || 0) !== myGen) { reEnter("通關碼已更新 🔑 請輸入新的通關碼"); }
  }
  function reEnter(msg) {
    stopQueue(true); if (R) leaveRoom(false, null, true); closeSheet();
    myGen = null; buildGate(); show("s-gate"); $("g-err").textContent = msg || "";
  }
  async function boot() {
    if (banned) return;
    await cfgReady;
    booted = true;
    if (cfg.open === false) return gateCheck();
    const card = LS.get("card");
    let reg = null;
    try { reg = (await base.child("users/" + uid).once("value")).val(); } catch (e) { }
    if (reg && card && (reg.g || 0) === (cfg.gen || 0)) {
      myGen = reg.g || 0;
      me = { card, nick: reg.n, suit: reg.s };
      renderMe();
      const room = LS.get("room");
      if (room) return enterRoom(room.room, room.mode);
      return goLobby();
    }
    buildGate(); show("s-gate");
    if (reg && card) $("g-err").textContent = "通關碼已更新 🔑 請輸入新的通關碼";
  }

  // ---------- 入場 ----------
  let gSuit = null, gRank = null;
  function buildGate() {
    $("g-suits").innerHTML = TM.SUITS.map(s => `<button class="chip suit ${s.red ? "red" : ""}" data-s="${s.k}" style="font-size:20px">${s.s}</button>`).join("");
    $("g-suits").querySelectorAll("button").forEach(b => b.onclick = () => { gSuit = b.dataset.s; gRank = null; $("g-suits").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); buildRanks(); });
    buildRanks();
  }
  function buildRanks() {
    const ranks = gSuit === "X" ? ["1", "2"] : TM.RANKS;
    $("g-ranks").innerHTML = ranks.map(r => `<button class="chip" data-r="${r}">${gSuit === "X" ? "Joker " + r : r}</button>`).join("");
    $("g-ranks").style.gridTemplateColumns = gSuit === "X" ? "1fr 1fr" : "";
    $("g-ranks").querySelectorAll("button").forEach(b => b.onclick = () => { gRank = b.dataset.r; $("g-ranks").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
  }
  $("g-go").onclick = async () => {
    const code = TM.normCode($("g-code").value), err = $("g-err");
    err.textContent = "";
    if (!code) return err.textContent = "先輸入現場通關碼 🔑";
    if (!gSuit || !gRank) return err.textContent = "選一下你手上的撲克牌 🃏";
    if (!$("g-agree").checked) return err.textContent = "勾選同意規則才能進場喔";
    if (cfg.open === false) return err.textContent = "聊天室暫時關閉中，等等再來 🙏";
    const key = TM.cardKey(gSuit, gRank), nick = TM.nickFor(uid);
    $("g-go").disabled = true;
    try {
      await base.child("users/" + uid).set({ code, n: nick, s: gSuit, g: cfg.gen || 0, ts: TS });
    } catch (e) { $("g-go").disabled = false; return err.textContent = "通關碼不對喔 🙈 再確認一次"; }
    try {
      const old = LS.get("card");
      const r = await base.child("cards/" + key).transaction(cur => (cur == null || cur === uid) ? uid : undefined);
      if (!r.committed) { $("g-go").disabled = false; return err.textContent = "這張牌已經有人登記了 🤔 確認一下，或找工作人員"; }
      if (old && old !== key) base.child("cards/" + old).remove().catch(() => { });
    } catch (e) { $("g-go").disabled = false; return err.textContent = "登記失敗，請再試一次"; }
    $("g-go").disabled = false;
    LS.set("card", key);
    myGen = cfg.gen || 0;
    me = { card: key, nick, suit: gSuit };
    renderMe(); goLobby();
  };
  function renderMe() { $("l-me").textContent = TM.suitOf(me.suit).s + " " + me.nick; }

  // ---------- 大廳 ----------
  let countsOn = false;
  function goLobby() {
    show("s-lobby");
    if (countsOn) return; countsOn = true;
    ["heart", "friend"].forEach(m => base.child("q/" + m).on("value", s => {
      const q = s.val() || {}, t = now();
      const n = Object.keys(q).filter(k => k !== uid && q[k] && q[k].u && !q[k].m && t - (q[k].ts || 0) < 90000).length;
      $("c-" + m).textContent = n ? n + " 人在等" : "";
    }, () => { }));
  }
  document.querySelectorAll(".mode").forEach(b => b.onclick = () => {
    if (cfg.open === false) return toast("聊天室暫停中，等等再來 🙏");
    if (b.dataset.mode === "friend") return startQueue("friend", {});
    buildHeart(); show("s-heart");
  });

  let hSelf = null, hSeek = null;
  function buildHeart() {
    const p = LS.get("prefs", {}); hSelf = p.self || null; hSeek = p.seek || null;
    $("h-self").innerHTML = TM.SELF.map(o => `<button class="chip ${hSelf === o.k ? "on" : ""}" data-k="${o.k}">${o.t}</button>`).join("");
    $("h-seek").innerHTML = TM.SEEK.map(o => `<button class="chip ${hSeek === o.k ? "on" : ""}" data-k="${o.k}">${o.t}</button>`).join("");
    $("h-self").querySelectorAll("button").forEach(b => b.onclick = () => { hSelf = b.dataset.k; $("h-self").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
    $("h-seek").querySelectorAll("button").forEach(b => b.onclick = () => { hSeek = b.dataset.k; $("h-seek").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); });
  }
  $("h-back").onclick = goLobby;
  $("l-reenter").onclick = () => reEnter("");
  $("h-go").onclick = () => {
    if (!hSelf || !hSeek) return $("h-err").textContent = "兩題都選一下 💘";
    $("h-err").textContent = "";
    LS.set("prefs", { self: hSelf, seek: hSeek });
    startQueue("heart", { self: hSelf, seek: hSeek });
  };

  // ---------- 配對佇列 ----------
  function getX() { const x = LS.get("x", {}), t = Date.now(), o = {}; Object.keys(x).forEach(k => { if (t - x[k] < TM.COOLDOWN) o[k] = x[k]; }); return o; }
  function addX(p) { if (!p) return; const x = getX(); x[p] = now(); LS.set("x", x); }
  function addBlock(p) { if (!p) return; const b = LS.get("blk", {}); b[p] = 1; LS.set("blk", b); }

  function startQueue(mode, prefs) {
    stopQueue(true);
    Q = { mode, prefs, active: true, t0: Date.now(), entry: base.child("q/" + mode + "/" + uid), busy: false };
    $("w-emoji").textContent = mode === "heart" ? "💘" : "🥳";
    $("w-msg").textContent = "正在幫你找一位同樣在等的人";
    $("w-relax").classList.add("hide");
    show("s-wait");
    Q.entry.on("value", s => { const v = s.val(); if (Q && Q.active && v && v.m) gotMatched(v.m); });
    Q.hb = setInterval(() => {
      if (!Q || !Q.active) return;
      enqueue(); // 定期重新掃描等待名單＋更新在線時間
      const sec = (Date.now() - Q.t0) / 1000;
      if (Q.mode === "heart" && Q.prefs.seek !== "A" && sec > 40) $("w-relax").classList.remove("hide");
      if (sec > 60) $("w-msg").textContent = "人有點少，再等一下下… 也可以先去吧台點杯酒 🍸";
    }, 10000);
    enqueue();
  }
  db.ref(".info/connected").on("value", s => { if (s.val() && Q && Q.active && !Q.busy) enqueue(); });

  async function enqueue() {
    if (!Q || !Q.active || Q.busy) return;
    Q.busy = true;
    const mode = Q.mode, qref = base.child("q/" + mode);
    const entry = { u: uid, ts: now(), n: me.nick, s: me.suit };
    const x = getX(); if (Object.keys(x).length) entry.x = x;
    const blk = LS.get("blk", {}); if (Object.keys(blk).length) entry.b = blk;
    if (mode === "heart") { entry.self = Q.prefs.self; entry.seek = Q.prefs.seek; }
    let out = null;
    try {
      const res = await qref.transaction(q => {
        q = q || {};
        const mine = q[uid];
        if (mine && mine.m && now() - (mine.mts || 0) < 60000) { out = { joined: mine.m }; return; }
        const best = TM.pickPartner(q, uid, entry, mode, now(), 90000, Date.now() - Q.t0 > 20000);
        if (best) {
          const room = base.child("rooms").push().key;
          q[best.k] = Object.assign({}, best.v, { m: room, by: uid, mts: now() });
          delete q[uid];
          out = { room, partner: best.k };
        } else { entry.ts = now(); q[uid] = entry; out = { waiting: true }; }
        return q;
      });
      Q && (Q.busy = false);
      if (!Q || !Q.active) return;
      if (out && out.joined) return gotMatched(out.joined);
      if (!res.committed) { setTimeout(enqueue, 1500); return; }
      if (out.room) {
        const mode2 = Q.mode; stopQueue(false);
        await base.child("rooms/" + out.room + "/meta").set({ a: uid, b: out.partner, mode: mode2, ts: TS });
        return enterRoom(out.room, mode2);
      }
      Q.entry.onDisconnect().remove();
    } catch (e) {
      if (Q) Q.busy = false;
      console.error(e); setTimeout(enqueue, 3000);
    }
  }
  function gotMatched(room) { const mode = Q.mode; stopQueue(true); enterRoom(room, mode); }
  function stopQueue(removeEntry) {
    if (!Q) return;
    const q = Q; Q = null; q.active = false;
    clearInterval(q.hb); q.entry.off();
    q.entry.onDisconnect().cancel().catch(() => { });
    if (removeEntry) q.entry.remove().catch(() => { });
  }
  $("w-cancel").onclick = async () => {
    if (!Q) return goLobby();
    const q = Q; let joined = null;
    try {
      await q.entry.transaction(v => { if (v && v.m) { joined = v.m; return; } return null; });
    } catch (e) { }
    if (joined && Q) return gotMatched(joined);
    stopQueue(true); goLobby();
  };
  $("w-relax").onclick = () => {
    if (!Q) return;
    const p = Object.assign({}, Q.prefs, { seek: "A" }); LS.set("prefs", p);
    startQueue("heart", p); toast("已放寬為「不限」⚡");
  };

  // ---------- 聊天室 ----------
  async function enterRoom(room, mode) {
    LS.set("room", { room, mode });
    const rref = base.child("rooms/" + room);
    let meta = null;
    for (let i = 0; i < 15 && !meta; i++) {
      try { meta = (await rref.child("meta").once("value")).val(); } catch (e) { }
      if (!meta) await new Promise(r => setTimeout(r, 800));
    }
    if (!meta) { LS.del("room"); toast("連線失敗，幫你重新配對"); return goLobby(); }
    const partner = meta.a === uid ? meta.b : meta.a;
    let pu = {};
    try { pu = (await base.child("users/" + partner).once("value")).val() || {}; } catch (e) { }
    R = { room, rref, mode: meta.mode || mode, partner, isA: meta.a === uid, my: {}, their: {}, qn: 0, done: false, outcome: null, pnick: pu.n || "神秘人", psuit: pu.s || "S" };
    addX(partner);
    $("c-name").textContent = TM.suitOf(R.psuit).s + " " + R.pnick;
    $("c-mode").textContent = R.mode === "heart" ? "開放心動 💘" : "聊聊交友 🥳";
    $("c-msgs").innerHTML = "";
    $("c-dec").textContent = "💌 要見面嗎？";
    sys("已連線 ✨ 你們都是匿名的，放輕鬆聊");
    iceCount();
    show("s-chat");
    const myRoom = R;
    rref.child("msgs").limitToLast(300).on("child_added", s => { if (R === myRoom) renderMsg(s.val()); });
    rref.child("state/" + uid).on("value", s => { if (R !== myRoom) return; R.my = s.val() || {}; if (R.my.left) { cleanupRoom(); goLobby(); return; } evaluate(); });
    rref.child("state/" + partner).on("value", s => { if (R !== myRoom) return; R.their = s.val() || {}; evaluate(); });
  }
  function iceList() { const l = R && R.mode === "heart" ? cfg.iceHeart : cfg.iceFriend; return (l && l.length ? l : cfg.icebreakers) || []; }
  function iceCount() { if (!R) return; const n = iceList().length; $("c-icen").textContent = Math.min(R.qn + 1, n) + "/" + n; }
  function sys(t) { if (R) R.lastU = null; const d = document.createElement("div"); d.className = "m sys"; d.textContent = t; $("c-msgs").appendChild(d); scrollDown(); }
  function scrollDown() { const m = $("c-msgs"); m.scrollTop = m.scrollHeight; }
  function renderMsg(v) {
    if (!v || !v.t) return;
    const d = document.createElement("div");
    if (v.k === "q") {
      R.qn = Math.max(R.qn, (v.i || 0) + 1);
      d.className = "m q"; d.innerHTML = `<small>破冰題 ${(v.i || 0) + 1}</small>${esc(v.t)}`;
      iceCount();
    } else {
      const mine = v.u === uid, side = mine ? "mine" : "theirs";
      if (R.lastU !== v.u) {
        const l = document.createElement("div"); l.className = "who-l " + side;
        l.textContent = mine ? TM.suitOf(me.suit).s + " " + me.nick + "（你）" : TM.suitOf(R.psuit).s + " " + R.pnick;
        $("c-msgs").appendChild(l);
      }
      d.className = "m " + side; d.textContent = v.t;
    }
    R.lastU = v.k === "q" ? null : v.u;
    $("c-msgs").appendChild(d); scrollDown();
  }
  $("c-form").onsubmit = e => {
    e.preventDefault();
    const t = $("c-input").value.trim(); if (!t || !R) return;
    $("c-input").value = "";
    R.rref.child("msgs").push({ u: uid, t: t.slice(0, 300), ts: TS }).catch(() => toast("沒送出去，再試一次"));
  };
  $("c-ice").onclick = () => {
    if (!R) return;
    const list = iceList();
    if (R.qn >= list.length) return toast("破冰題都用完啦，接下來靠你了 😏");
    R.rref.child("msgs").push({ u: uid, t: list[R.qn], k: "q", i: R.qn, ts: TS });
  };

  // ---------- 決定要不要見面 ----------
  $("c-dec").onclick = () => {
    if (!R) return;
    if (R.outcome) return showResult();
    if (R.my.c) return openSheet(`<div class="tag">DECISION SENT</div><h2>已送出 ✓</h2><p class="sub">你選了「${{ meet: "想見面 💘", social: "交換 IG／LINE 📱" }[R.my.c] || ""}」。等對方決定中… 對方看不到你選什麼 🤫</p><button class="btn ghost" id="d-re" style="margin-top:14px">我想改選</button><button class="btn" id="d-close" style="margin-top:10px">回聊天室</button>`)
      || bindReselect();
    let pick = null;
    openSheet(`<div class="tag">DECISION</div><h2>要見面嗎？</h2>
      <p class="sub">雙方都選一樣，才會出現結果。對方不會知道你選了什麼。</p>
      <button class="choice" data-c="meet">想見面 💘<small>到 ${esc(cfg.meetPoint)} 用撲克牌相認</small></button>
      <button class="choice" data-c="social">先交換 IG／LINE 📱<small>不急著見面，先加好友</small></button>
      <button class="choice" data-c="no">先不要 🙈<small>結束這段，找下一位</small></button>
      <div id="d-h" class="hide"><label class="lbl">留下你的 IG 或 LINE ID<span id="d-opt">（選填）</span></label>
      <input id="d-handle" maxlength="40" placeholder="例如 IG: @taboo.tw"></div>
      <div class="err" id="d-err"></div>
      <button class="btn hot" id="d-ok" style="margin-top:6px">送出</button>`);
    document.querySelectorAll(".choice").forEach(b => b.onclick = () => {
      pick = b.dataset.c; document.querySelectorAll(".choice").forEach(x => x.classList.toggle("on", x === b));
      $("d-h").classList.toggle("hide", pick === "no");
      $("d-opt").textContent = pick === "social" ? "" : "（選填，雙方都留才會交換）";
    });
    $("d-ok").onclick = async () => {
      if (!pick) return $("d-err").textContent = "選一個吧 👀";
      if (pick === "no") { closeSheet(); return leaveRoom(true, "已結束對話，幫你回到大廳"); }
      const h = $("d-handle").value.trim().slice(0, 40);
      if (pick === "social" && !h) return $("d-err").textContent = "要交換的話，留一下 IG 或 LINE 吧";
      try {
        await base.child("reveal/" + R.room + "/" + uid).set({ card: me.card, handle: h || null });
        await R.rref.child("state/" + uid).update({ c: pick, h: !!h });
        closeSheet(); toast("已送出，等對方決定 🤞");
      } catch (e) { $("d-err").textContent = "送出失敗，再試一次"; }
    };
  };
  function bindReselect() {
    $("d-close").onclick = closeSheet;
    $("d-re").onclick = async () => { await R.rref.child("state/" + uid).update({ c: null, h: null }); closeSheet(); $("c-dec").click(); };
  }

  async function evaluate() {
    if (!R || R.done) return;
    const my = R.my, th = R.their;
    if (th.left || th.c === "no") {
      if (R.outcome) { if (!R.leftNoted) { R.leftNoted = true; sys("對方已離開聊天室，祝你們今晚愉快 ✨"); } return; }
      return showShy();
    }
    if (R.outcome || !my.c || !th.c) return;
    const meet = my.c === "meet" && th.c === "meet";
    const social = !!my.h && !!th.h;
    if (!meet && !social) {
      if (R.missKey === my.c + th.c) return; R.missKey = my.c + th.c;
      return openSheet(`<div class="big-emoji">🥲</div><h2 class="center">差一點點！</h2><p class="sub center">你們的選擇沒對上：一個想直接見面，一個想先加好友。聊聊看，再重新選一次？</p><button class="btn hot" id="m-re" style="margin-top:14px">重新選擇</button><button class="btn ghost" id="m-close" style="margin-top:10px">回聊天室</button>`)
        || (($("m-close").onclick = closeSheet), ($("m-re").onclick = async () => { R.missKey = null; await R.rref.child("state/" + uid).update({ c: null, h: null }); closeSheet(); $("c-dec").click(); }));
    }
    const rv = base.child("reveal/" + R.room + "/" + R.partner);
    let card = null, handle = null;
    try { if (meet) card = (await rv.child("card").once("value")).val(); } catch (e) { }
    try { if (social) handle = (await rv.child("handle").once("value")).val(); } catch (e) { }
    R.outcome = { meet, social, card, handle };
    $("c-dec").textContent = meet ? "🎟️ 看見面暗號" : "📱 看對方 IG／LINE";
    sys(meet ? "💘 MATCH CONFIRMED — 雙方都想見面！" : "📱 交換成功！");
    if (meet && R.isA && card) base.child("meets/" + R.room).set({ ca: me.card, cb: card, mode: R.mode, ts: TS }).catch(() => { });
    const seen = LS.get("seen", {});
    if (!seen[R.room]) { seen[R.room] = 1; LS.set("seen", seen); showResult(); }
  }

  function cardHTML(key, cap) {
    if (!key) return "";
    const p = TM.cardParts(key);
    return `<div><div class="pcard ${p.red ? "red" : ""}"><div>${esc(p.rank === "JOKER" ? "🃏" : p.rank)}<br>${p.rank === "JOKER" ? "" : p.suit}</div><div class="big">${p.rank === "JOKER" ? "🃏" : p.suit}</div><div class="b">${esc(p.rank === "JOKER" ? "" : p.rank)}</div></div><div class="cap">${cap}</div></div>`;
  }
  function showResult() {
    const o = R.outcome; if (!o) return;
    const pair = TM.pairFor(R.room), mine = R.isA ? pair[0] : pair[1], theirs = R.isA ? pair[1] : pair[0];
    let h = "";
    if (o.meet) {
      h += `<div class="tag" style="color:var(--hot)">MATCH CONFIRMED</div><h2>見面吧 💘</h2>
        <p class="sub">到 <b style="color:var(--ink)">【${esc(cfg.meetPoint)}】</b> 找對方，亮出撲克牌相認。</p>
        <div class="cards">${cardHTML(o.card, "對方的牌")}${cardHTML(me.card, "你的牌")}</div>
        <div class="code"><div class="l">你先說</div><div class="v">「${esc(mine)}」</div><div class="l">對方會回</div><div class="v" style="margin:0">「${esc(theirs)}」</div></div>
        <div class="reward">🎁 ${esc(R.mode === "heart" ? cfg.rewardHeart : cfg.rewardFriend)}\n（請出示這個畫面＋兩張撲克牌）</div>`;
    } else {
      h += `<div class="tag" style="color:var(--acid)">CONNECTED</div><h2>交換成功 📱</h2><p class="sub">對方也想先加好友，記得私訊打個招呼 👋</p>`;
    }
    if (o.social && o.handle) h += `<div class="handle"><b>${esc(o.handle)}</b><button class="chip" id="r-copy">複製</button></div>`;
    h += `<button class="btn" id="r-back" style="margin-top:18px">回聊天室</button><button class="btn ghost" id="r-next" style="margin-top:10px">結束這段，找下一位</button>`;
    openSheet(h, true);
    $("r-back").onclick = closeSheet;
    $("r-next").onclick = () => { closeSheet(); leaveRoom(false, "祝你今晚愉快 ✨"); };
    if ($("r-copy")) $("r-copy").onclick = () => { navigator.clipboard && navigator.clipboard.writeText(o.handle).then(() => toast("已複製 ✓"), () => toast("長按文字也可以複製")); };
  }

  function showShy() {
    if (!R) return;
    R.done = true;
    const mode = R.mode;
    $("ov").dataset.lock = "1";
    openSheet(`<div class="big-emoji">🥺</div><h2 class="center">對方太害羞～已離開 🥺</h2><p class="sub center" style="font-size:16px">幫你繼續找下一位？✨</p>
      <button class="btn hot" id="s-next" style="margin-top:18px">繼續 🥳</button><button class="btn ghost" id="s-out" style="margin-top:10px">先離開聊天室🥺</button>`);
    $("s-next").onclick = () => { delete $("ov").dataset.lock; closeSheet(); leaveRoom(false, null, true); startQueue(mode, mode === "heart" ? LS.get("prefs", {}) : {}); };
    $("s-out").onclick = () => { delete $("ov").dataset.lock; closeSheet(); leaveRoom(false); };
  }

  function leaveRoom(saidNo, msg, silent) {
    if (!R) return goLobby();
    const r = R;
    r.rref.child("state/" + uid).update(saidNo ? { left: true, c: "no" } : { left: true }).catch(() => { });
    cleanupRoom();
    if (!silent) { goLobby(); if (msg) toast(msg); }
  }
  function cleanupRoom() {
    if (!R) return;
    const r = R; R = null;
    r.rref.child("msgs").off(); r.rref.child("state/" + uid).off(); r.rref.child("state/" + r.partner).off();
    LS.del("room");
  }
  $("c-leave").onclick = () => {
    openSheet(`<h2>結束這段對話？</h2><p class="sub">對方只會看到你「太害羞先離開了」🥺</p><button class="btn hot" id="x-ok" style="margin-top:14px">結束</button><button class="btn ghost" id="x-no" style="margin-top:10px">再聊一下</button>`);
    $("x-no").onclick = closeSheet;
    $("x-ok").onclick = () => { closeSheet(); leaveRoom(false, "已結束，隨時可以再配對 ✨"); };
  };
  $("c-report").onclick = () => {
    const reasons = ["讓我不舒服／騷擾", "色情或不當內容", "疑似未滿 18 歲", "詐騙或廣告", "其他"];
    openSheet(`<div class="tag">REPORT</div><h2>檢舉對方 🚩</h2><p class="sub">送出後會自動結束對話、不會再配到對方，工作人員會查看這段對話。</p>
      ${reasons.map(r => `<button class="choice" data-r="${esc(r)}">${esc(r)}</button>`).join("")}
      <button class="btn ghost" id="rp-no" style="margin-top:12px">取消</button>`);
    $("rp-no").onclick = closeSheet;
    document.querySelectorAll(".choice").forEach(b => b.onclick = async () => {
      const r = R; if (!r) return closeSheet();
      addBlock(r.partner);
      try { await base.child("reports").push({ r: r.room, by: uid, who: r.partner, why: b.dataset.r, ts: TS }); } catch (e) { }
      closeSheet(); leaveRoom(false, "已檢舉並結束對話，工作人員會處理 🙏");
    });
  };
})();
