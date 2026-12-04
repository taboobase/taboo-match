# MATCH PENDING.｜TABOO BASE 匿名配對聊天室

- 客人端：`index.html`（掃 QR 進入）
- 後台：`admin.html`（管理 PIN 登入；第一次輸入的 PIN 會成為正式 PIN）
- 設定：`config.js`（只要貼 Firebase 設定）
- 資料庫規則：`database.rules.json` → 貼到 Firebase › Realtime Database › 規則 › 發布

## 上線檢查（每場）
1. 後台 › 設定：填通關碼、確認「開放配對」打開 → 儲存
2. 兩支手機實測：入場 → 配對 → 聊天 → 都選想見面 → 看到暗號
3. 吧台手機登入後台 › 兌換分頁
4. 活動結束：後台 › 資料 › 輸入 CLEAR 清空

## 架構
Firebase Realtime Database（即時資料＋匿名登入）＋ GitHub Pages（網站）。
配對用資料庫交易（transaction）避免重複配對；隱私由資料庫規則保護：
IG／LINE 只有雙方都留時才讀得到，撲克牌只有雙方都選見面才讀得到。
