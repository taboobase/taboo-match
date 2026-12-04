// ===== TABOO MATCH PENDING. 設定檔 =====
// 只需要改這裡：把 Firebase 的 firebaseConfig 貼進 firebase: { ... }
window.TABOO_CONFIG = {
  eventId: "1114",
  firebase: {
    apiKey: "AIzaSyBeF5ozNmm-yBZ71zc4xpRGyNG7ZqdiwqY",
    authDomain: "taboo-match-ae346.firebaseapp.com",
    databaseURL: "https://taboo-match-ae346-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "taboo-match-ae346",
    storageBucket: "taboo-match-ae346.firebasestorage.app",
    messagingSenderId: "991277970450",
    appId: "1:991277970450:web:6f997e7b77248fbf2654cb"
  },
  // 後台還沒設定時使用的預設值（後台儲存後會以後台為準）
  defaults: {
    open: true,
    announce: "",
    meetPoint: "心動舞台",
    rewardFriend: "兩人憑撲克牌到吧台，各換 1 杯免費 shot 🥃",
    rewardHeart: "兩人憑撲克牌到吧台，各換 1 杯免費 shot 🥃\n＋ 雙人特調兩杯優惠價 $500 🍸",
    icebreakers: [
      "今晚的你，用一首歌形容是？🎧",
      "坦白從寬：你最大的 red flag 是什麼？🚩",
      "第一次約會，你會帶對方去哪？",
      "如果我們等等見面，你的第一句話會是？👀"
    ]
  }
};
