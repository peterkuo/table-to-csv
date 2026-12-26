# table-to-csv 接手紀錄

## 目前狀態

- **版本**：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`；頂部純文字顯示 `v001 · Beta by TaiOne`）。
- **交付狀態**：**已完成本機交付與驗收，待 GH 發布員統一建倉發布**（嚴守新 App 首發 GH 單線解耦原則，本對話未執行 `gh repo create`、`git push` 或啟用 Pages）。
- **產品定位**：通用型純靜態表格整理與轉檔工具（非硬地區限定 `(C)` 類，公開清單不加 `data-region`）。

## 施工前查核與適用條件

- 查核日期：2026-12-26（台灣時間），已唯讀檢視 `webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`webapp-kit/START.md`、`webapp-kit/publishing.md`、`webapp-kit/docs/TASTE.md`、`webapp-kit/design.md`、`webapp-kit/languages.md`、`webapp-kit/legal.md`。
- 裝置優先：全裝置工具（桌面與手機直橫向均適配；手機高頻匯出區於底部且按鈕 ≥ `44×44px`，表格預覽限定於 `.preview-scroll` 內捲動避免整頁水平溢位）。
- 隱私與分享（R053）：純個人即時處理工具，表格內容僅留記憶體、不寫入 `localStorage`、不上傳伺服器。複製工具連結鈕 `#shareAppBtn` 收於「？」說明頁頂端；語言選單 `<select id="language">` 依 R100 收於「？」頂端，主頁頂列保持極簡。
- 許願箱與 R042：「？」說明頁底部保留 `#otherApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?app=table-to-csv&v=v001&lang=...`），離線單檔保留且僅放行這兩組精確連結。

## 預覽編號與檔案分工

- `version.js`：`const RELEASE = 'v001';`
- `parser.js`：獨立零依賴解析與匯出引擎（支援 HTML `table`／巢狀表格／`colspan`／`rowspan`／`<br>`、TSV、RFC 4180 CSV 與分號 CSV、Markdown 與 ASCII／Unicode 框線表格、空白對齊 PDF／終端機表格；智慧千分位移除不誤傷文句逗號；轉置、欄位勾選篩選、UTF-8 BOM CSV／TSV／GFM Markdown／JSON 匯出）。
- `app.js`：貼上 `text/html` 自動擷取、範例載入、4.5 秒 Undo 復原 Toast（R098 `popover="manual"` + R099）、`localStorage` 安全包裝（`schemaVersion: 1`，僅存語言與整理偏好）、全域錯誤逃生提示。
- `tools/icons.mjs`：自製幾何表格 PNG 圖示（180/192/512，深松綠 `#2e5946` + 象牙白 `#f5f3ec`）。
- `offline.html`：由 `node tools/prepare-preview.mjs` 產生，完整內嵌樣式、腳本與 MIT 授權，`file://` 可獨立離線運作。

## 18 語系與公開目錄名稱

- `tools/directory-names.json` 已填齊全部 18 語系簡短在地名稱並通過 `validateDirectoryNames()`。
- Beta 首版：`zh-TW` 與 `en` 介面完整翻譯；其餘 16 語系共用框架／安裝／說明／回報沿用 18 語翻譯，工具專屬字串暫安全回退英文。轉正前補齊全 18 語工具字串。

## 本機測試清單與 GH 發布員待辦

- Local 清單：完成本機提交後已執行 `node C:\projects\webApp\webapp-kit\tools\catalog.mjs --add table-to-csv` 登記。
- GH 發布員統一接手步驟：
  1. 依 `publishing.md` 建立公開 Repo `peterkuo/table-to-csv`（`main` 根目錄 GitHub Pages）。
  2. 推送本機乾淨 `main` 分支（沿用 `v001`，不加號）並啟用 Pages。
  3. 正式網址預期：`https://peterkuo.github.io/table-to-csv/`（About 英文簡介建議：`Universal table cleaner & converter: paste HTML, Excel, PDF, CSV, or Markdown tables and export clean UTF-8 BOM CSV, TSV, Markdown, or JSON locally.`）。
  4. 驗證線上 `version.js`、`offline.html` 與 GoatCounter 路徑 `/table-to-csv/`，並投遞 `directory-queue` 同步公開清單（標記 `Beta`，不加 `data-region`）。

## 驗收結果與已知限制

- 已通過：`node tools/prepare-preview.mjs`、`node --test tools/verify.mjs`（20/20 PASS）、`stability-lint.mjs table-to-csv`（0 error, 0 warn）、`stability-smoke.mjs table-to-csv`（5/5 gates PASS）、無頭 Edge 深度 E2E（巢狀 HTML `colspan`/`rowspan`/`<br>` 解析、範例整理與千分位移除、欄位勾選排除、轉置、清除＋4.5 秒 Undo 復原、`zh-TW`/`de`/`ar` RTL/`en` 彈窗與 `#feedback`／`#otherApps` 連結、`1280×800` 與 `390×844` Hit-Test 與零水平溢位、`file://` 實開 `offline.html`，0 筆錯誤）。
- 已知待補與實機待測：
  - Beta 轉正前須補齊其餘 16 語系工具專屬 UI 字串，並通過 5 角色黑盒假人驗貨（Persona QA）。
  - iOS Safari / Android Chrome 實機剪貼簿 `text/html` 貼上權限、`navigator.clipboard.read()` 支援度、主畫面安裝與離線單檔開啟仍待實機補測（不支援 Clipboard API 讀權限的環境已自動提示改用 `Ctrl+V / ⌘V` 直接貼入輸入框）。
  - 預覽區預設渲染前 200 列以確保大表流暢（可點「顯示全部列」，匯出永遠含全部資料）。
  - 未推送 GitHub、未啟用 Pages、尚未驗證線上 GoatCounter 後台入帳與搜尋引擎索引。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T18:50:01.405Z
- **GitHub 儲存庫**：https://github.com/peterkuo/table-to-csv（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/table-to-csv/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs table-to-csv --sync --queue` 投遞至 `webApps` 待合批收錄。
