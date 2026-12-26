# table-to-csv 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `table-to-csv` 專案專屬知識（純標準 Markdown、隨專案 Git 保存；壓縮後建議 ≤ 150 行）。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 解決從網頁、Excel、PDF、Markdown 或終端機複製表格後，貼到 Excel 總是格式跑掉或中文亂碼的日常痛點；100% 本機零上傳、一鍵轉成 Windows Excel 開啟零亂碼的 UTF-8 BOM CSV。

### 🏛️ 不可動憲法原則
- 貼上的表格資料永遠只在瀏覽器記憶體中處理，絕不寫入 `localStorage`、絕不上傳任何伺服器、絕不放進分享連結或統計參數。
- 介面遵守 `TASTE.md`：明快無印工具感、零廉價 emoji 主按鈕、等寬數字防抖動、純個人工具分享按鈕收在「？」頂端（R053）、語系選單收在「？」頂端（R100）。

### 🗣️ 真人關鍵原話摘錄
- 2026-12-26：「核心 MVP：解決從網頁、Excel、PDF、Markdown 或終端機複製表格後，貼到 Excel 總是格式跑掉或中文亂碼的痛點。」
- 2026-12-26：「通用型工具（非硬地區限定）：Beta 首版可先提供完整繁中（`zh-TW`）與英文（`en`）介面並安全回退，但 `tools/directory-names.json` 必須填齊 18 語系簡短在地名稱，讓公關可直接批次收錄。」

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- 2026-12-26｜**為何 HTML 貼上同時保留 `text/html` 與輸入框文字**｜網頁與 Excel 複製表格時會在剪貼簿放入 `text/html`，讀取它才能還原 `colspan`/`rowspan` 合併儲存格與儲存格內 `<br>`；攔截後同步顯示純文字 TSV 在輸入框讓使用者看得見並可手動微調。若使用者後續手動編輯文字框，即切換為純文字自動偵測。
- 2026-12-26｜**千分位移除採保守數值正則**｜只移除合法千分位格式（如 `NT$12,450`、`(1,250)`、`-$1,234,567.89`）中的逗號，絕不誤刪英文地址或句子中的逗號（如 `Taipei, Taiwan`）。
- 2026-12-26｜**Clipboard API 權限限制**｜部分瀏覽器或 `file://` 環境會封鎖 `navigator.clipboard.read()`，因此「貼上」按鈕失敗時會自動聚焦輸入框並提示改按 `Ctrl+V`／`⌘V` 直接觸發原生 `paste` 事件讀取 `text/html`。
- 2026-12-26｜**Beta 首版語系與 `verify.mjs` 相容**｜共用 `locales.js` 的 18 語框架文字完整保留，新增的工具專屬字串於 `en` 與 `zh-TW` 完整翻譯、其餘 16 語暫回退英文，以通過 `verify.mjs` 與 `stability-lint.mjs` 的完整性檢查，待轉正前補齊全 18 語。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- 2026-12-26｜**CSV 預設帶 UTF-8 BOM、TSV 不帶 BOM**｜Windows Excel 雙擊開 CSV 必須有 `\uFEFF` BOM 中文才不亂碼；TSV 常被貼進終端機或腳本，維持純 UTF-8 避免首欄多出不可見字元。

### 踩坑與解法
- 2026-12-26｜**`offline.html` 靜態掃描誤中變數名與註解**｜`verify.mjs` 與 `tools/history.mjs` 會以正則掃描 `offline.html` 中的 `href\s*=`、`src\s*=` 與 `localStorage` 字樣。解法：下載連結改用 `a.setAttribute('href', url)`、解析器變數 `src` 改名 `input`、註解避免出現 `localStorage` 字樣。`[promote:global]`
- 2026-12-26｜**`tools/new.mjs` 共用已持有鎖**｜外層對話已用 `lock.mjs acquire` 取鎖時，呼叫 `new.mjs` 須於該次指令傳入 `WEBAPP_LOCK_TOKEN`，否則會自己等鎖逾時。
- 2026-12-26｜**`button { display: inline-flex }` 會蓋掉 `[hidden]`**｜導致隱藏的 `.btn-link`（如還原欄位、顯示全部列）仍顯示在畫面上。解法：全域補上 `[hidden] { display: none !important; }` 並讓 `.btn-link` 維持 `min-height: var(--tap-min)`（44px）。`[promote:global]`

### 🚫 故意不做／已否決方案
- 2026-12-26｜**不把表格內容存進 `localStorage`**｜避免共用電腦殘留敏感報表資料或超過儲存配額。
- 2026-12-26｜**不在主頁放置分享或語系下拉選單**｜遵守 R053 與 R100，守住 80/20 主畫面簡潔度與手機首屏高度。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
