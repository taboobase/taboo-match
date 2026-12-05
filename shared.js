// 共用工具：撲克牌、代號、配對條件、暗號
(function (root) {
  const SUITS = [
    { k: "S", s: "♠", red: false }, { k: "H", s: "♥", red: true },
    { k: "D", s: "♦", red: true }, { k: "C", s: "♣", red: false },
    { k: "X", s: "🃏", red: false }
  ];
  const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const SELF = [{ k: "P", t: "P" }, { k: "T", t: "T" }, { k: "F", t: "不分" }, { k: "N", t: "先不說" }];
  const SEEK = [{ k: "P", t: "P" }, { k: "T", t: "T" }, { k: "A", t: "不限" }];

  const ADJ = ["微醺", "午夜", "失眠", "害羞", "野生", "閃亮", "迷路", "慵懶", "叛逆", "甜辣", "低調", "浮誇", "放電", "清醒", "危險", "溫柔"];
  const NOUN = ["檸檬", "貓咪", "黑膠", "海鹽", "月亮", "狐狸", "蜜桃", "氣泡", "刺蝟", "星球", "薄荷", "霓虹", "小鹿", "冰塊", "火龍果", "耳機"];

  // 暗號：一人說上句、一人回下句
  const PAIRS = [
    ["今晚月亮很圓", "但你比較亮"], ["這首歌好好聽", "你點的嗎？"], ["請問這裡有人嗎", "等你很久了"],
    ["我好像見過你", "在夢裡吧"], ["你的牌是幾號", "剛好配你"], ["喝什麼好呢", "先來杯 shot"],
    ["這裡有點吵", "那靠近一點"], ["你也是來找人？", "找到了"], ["Wi-Fi 密碼是？", "我們的暗號"],
    ["我只是路過", "騙誰啦"], ["DJ 放得不錯", "你更會放電"], ["Match pending", "Match confirmed"]
  ];

  function suitOf(k) { return SUITS.find(s => s.k === k) || SUITS[0]; }
  function cardKey(suit, rank) { return suit === "X" ? "X" + rank : suit + rank; } // Joker: X1 / X2
  function cardLabel(key) {
    if (!key) return "";
    const s = suitOf(key[0]);
    if (s.k === "X") return "🃏Joker" + key.slice(1);
    return s.s + key.slice(1);
  }
  function cardParts(key) {
    const s = suitOf(key[0]);
    return { suit: s.s, rank: s.k === "X" ? "JOKER" : key.slice(1), red: s.red };
  }
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function nickFor(uid) { const h = hash(uid); return ADJ[h % ADJ.length] + NOUN[(h >>> 8) % NOUN.length]; }
  function pairFor(room) { return PAIRS[hash(room) % PAIRS.length]; }
  function okSeek(seek, self) { return seek === "A" || seek === self; }
  function compatible(mode, me, other) {
    if (mode !== "heart") return true;
    return okSeek(me.seek, other.self) && okSeek(other.seek, me.self);
  }
  // 從佇列中為 me 找最早在等、條件符合的人（純函式，方便測試）
  const COOLDOWN = 10 * 60 * 1000;
  function normCode(str) {
    return String(str || "").replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[\s\u3000]/g, "").toUpperCase();
  }
  // allowRecent：等太久時，允許再配到剛聊過的人（避免現場人少時卡住）
  function pickPartner(queue, myUid, me, mode, now, maxAgeMs, allowRecent) {
    const strict = pick(queue, myUid, me, mode, now, maxAgeMs, false);
    return strict || (allowRecent ? pick(queue, myUid, me, mode, now, maxAgeMs, true) : null);
  }
  function pick(queue, myUid, me, mode, now, maxAgeMs, ignoreRecent) {
    let best = null;
    for (const k of Object.keys(queue || {})) {
      const v = queue[k];
      if (k === myUid || !v || !v.u || v.m) continue;
      if (now - (v.ts || 0) > maxAgeMs) continue;
      // 剛聊過的人冷卻 COOLDOWN 內不重複配對；檢舉／封鎖過的人永遠不配
      const recent = (m, id) => !!(m && m[id] && now - m[id] < COOLDOWN);
      if (!ignoreRecent && (recent(me.x, k) || recent(v.x, myUid))) continue;
      if ((me.b && me.b[k]) || (v.b && v.b[myUid])) continue;
      if (!compatible(mode, me, v)) continue;
      if (!best || (v.ts || 0) < (best.v.ts || 0)) best = { k, v };
    }
    return best;
  }

  const api = { COOLDOWN, normCode, SUITS, RANKS, SELF, SEEK, PAIRS, suitOf, cardKey, cardLabel, cardParts, nickFor, pairFor, compatible, pickPartner, hash };
  if (typeof module !== "undefined") module.exports = api; else root.TM = api;
})(typeof window !== "undefined" ? window : globalThis);
