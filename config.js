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
    // 首頁與大廳文字（後台「設定」可改）
    tagline: "OPEN CONNECTION · 匿名聊天 × 現場相遇",
    intro: "人在 TABOO BASE，先匿名聊，聊得來就現場相認。",
    codeHint: "問問吧台或看現場海報",
    rules: [
      "尊重對方，不舒服可以隨時結束或檢舉",
      "不偷拍、不外流別人的對話",
      "收到檢舉時，工作人員會查看該段對話",
      "活動結束後，所有聊天紀錄會全部清除"
    ],
    lobbyTitle: "今晚想\n怎麼玩？",
    heartDesc: "想認識女生，看看今晚會不會來電",
    friendDesc: "單純交個朋友，一起聽歌喝酒",
    announce: "",
    meetPoint: "心動舞台",
    rewardFriend: "兩人憑撲克牌到吧台，各換 1 杯免費 shot 🥃",
    rewardHeart: "兩人憑撲克牌到吧台，各換 1 杯免費 shot 🥃\n＋ 雙人特調兩杯優惠價 $500 🍸",
    closedTitle: "Oops! 聊天室還沒開放 🥹",
    closedMsg: "開放時間請留意 TABOO BASE 公告，\n先去吧台點一杯，等等再來 🍸",
    iceHeart: [
      "先坦白：你是會先傳訊息的那種人嗎？👀",
      "說一個你覺得很性感、但別人不一定懂的特質",
      "你的理想約會，會從幾點開始？🌙",
      "如果等等見面，你希望我先說哪一句話？💘"
    ],
    iceFriend: [
      "今晚的你，用一首歌形容是？🎧",
      "最近讓你笑最大聲的一件事？",
      "推薦一家你私藏的宵夜或酒吧？",
      "今晚在 TABOO BASE 最想做的一件事？"
    ],
    icebreakers: [
      "今晚的你，用一首歌形容是？🎧",
      "坦白從寬：你最大的 red flag 是什麼？🚩",
      "第一次約會，你會帶對方去哪？",
      "如果我們等等見面，你的第一句話會是？👀"
    ]
  }
};
