# table-to-csv 專案規則

此為獨立的 GitHub Pages 純靜態 Web App。先讀相鄰的 `../webapp-kit/AGENTS.md`、`../webapp-kit/docs/TASTE.md`、`../webapp-kit/publishing.md` 與本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md`。無法存取共用庫時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。

## 本專案特有需求與定位

- **分類定位**：通用型資料整理工具（非硬地區限定 `(C)` 類，不加 `data-region`）。
- **核心原則（80/20 MVP + 零上傳）**：
  - 使用者貼上的表格內容**僅存在記憶體中**，絕不寫入 `localStorage`、絕不上傳至任何遠端、絕不夾帶進分享網址或統計。
  - `localStorage` 僅保存 `table-to-csv.language`（手動語系）與 `table-to-csv.prefs`（`schemaVersion: 1`，含 `trim`、`stripThousands`、`skipEmpty` 偏好），一律包在 `try/catch` 內。
- **語系策略（Beta 期）**：
  - `v001 · Beta` 提供完整 `zh-TW`（繁體中文）與 `en`（英文）介面，其餘 16 語系共用說明／安裝框架沿用既有 18 語翻譯，工具專屬字串暫安全回退英文。轉正（移除 `Beta`）前補齊全 18 語介面並通過 5 角色黑盒假人驗貨（Persona QA）。
  - `tools/directory-names.json` 已填齊全 18 語系簡短在地名稱供公關批次收錄。
- **R053 分享二分與全站許願箱**：
  - 屬於純個人即時處理工具，分享網址按鈕（`#shareAppBtn`）收在「？」說明頁頂端，主頁不放分享按鈕。
  - 「？」說明頁底部保留 `id="otherApps"`（R042，`https://peterkuo.github.io/webApps/`）與 `id="feedback"`（`https://peterkuo.github.io/webApps/feedback/?app=table-to-csv&v=v001&lang=...`），離線單檔保留兩者，`tools/verify.mjs` 與 `tools/history.mjs` 僅放行這兩組精確連結，其餘外部 `href`/`src` 仍一律禁止。
- **版號格式**：`version.js` 嚴格保持 `const RELEASE = 'v001';`；畫面頂部以純文字不可點擊方式呈現 `v001 · Beta by TaiOne`。
- **常用指令**：
  - `node tools/prepare-preview.mjs`（準備版號與重建 `offline.html`）
  - `node --test tools/verify.mjs`（執行 20 項靜態／離線／安全／解析器單元測試）
  - `node tools/preview.mjs`（本機預覽）
  - `node ../webapp-kit/tools/stability-lint.mjs table-to-csv`
  - `node ../webapp-kit/tools/stability-smoke.mjs table-to-csv`
