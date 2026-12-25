# 個人財務儀表板（含 Gemini AI 文字／PDF 匯入）

## 功能特色

- 頂部三張摘要卡片：本月收入、本月支出、目前儲蓄進度（含動態進度條與可編輯儲蓄目標）
- 中間 Chart.js 折線圖：顯示最近 6 個月收支趨勢與淨儲蓄
- 下方交易紀錄列表：支援類別篩選（飲食／交通／娛樂／收入）、月份篩選、關鍵字搜尋與刪除
- **新增一筆記錄**：支援「手動輸入」與「**AI 智慧擷取**」雙模式
  - 可輸入一段文字、拖曳上傳 PDF（發票、信用卡帳單、薪資條等，上限 10 MB），或兩者同時提供
  - 後端採用 `@google/genai` 官方 SDK（Interactions API、`gemini-helium` 模型、`store: false` 不保留個人帳單內容）與 JSON Schema 結構化輸出
  - 擷取後先開啟**預覽確認視窗**，支援勾選、編輯欄位、自動偵測重複紀錄，確認後才寫入瀏覽器 `localStorage`（之後可隨時替換為 Supabase / PostgreSQL / SQLite）

## 啟動方式（需 Node.js 20 LTS 以上）

1. 安裝 [Node.js LTS](https://nodejs.org/)
2. 在專案資料夾開啟終端機，安裝套件：
   ```bash
   npm install
   ```
3. 複製 `.env.example` 為 `.env`，並填入你的 Gemini API 金鑰（可至 [Google AI Studio](https://aistudio.google.com/apikey) 申請）：
   ```env
   GEMINI_API_KEY=你的金鑰
   PORT=3000
   ```
4. 啟動伺服器：
   ```bash
   npm start
   ```
5. 在瀏覽器開啟 `http://localhost:3000` 即可使用。

> 若只是單純檢視儀表板、暫時不使用 AI 擷取，仍可直接以瀏覽器開啟 `index.html`。
