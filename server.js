import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = (process.env.GEMINI_MODEL || "gemini-helium").trim();
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const VALID_CATEGORIES = new Set(["飲食", "交通", "娛樂", "收入"]);

const app = express();
app.disable("x-powered-by");

// In-memory upload handler for PDF files (never writes sensitive bills to disk)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
});

const EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    transactions: {
      type: "array",
      description: "擷取出的收支交易明細陣列；若內容沒有任何有效交易則回傳空陣列。",
      items: {
        type: "object",
        properties: {
          date: {
            type: "string",
            description: "交易日期，格式必須為 YYYY-MM-DD。",
          },
          category: {
            type: "string",
            enum: ["飲食", "交通", "娛樂", "收入"],
            description: "交易類別：飲食、交通、娛樂 或 收入。",
          },
          description: {
            type: "string",
            description: "簡短明確的繁體中文交易說明（建議 20 字內）。",
          },
          amount: {
            type: "integer",
            description: "交易金額（正整數，新台幣 NT$，不含負號或逗號）。",
          },
        },
        required: ["date", "category", "description", "amount"],
      },
    },
  },
  required: ["transactions"],
};

function isValidISODate(dateStr) {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function sanitizeTransactions(rawList) {
  if (!Array.isArray(rawList)) return [];
  const cleaned = [];

  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;

    const date = typeof item.date === "string" ? item.date.trim() : "";
    const category = typeof item.category === "string" ? item.category.trim() : "";
    const description =
      typeof item.description === "string" ? item.description.trim().slice(0, 60) : "";
    const amount = Math.round(Number(item.amount));

    if (!isValidISODate(date)) continue;
    if (!VALID_CATEGORIES.has(category)) continue;
    if (!description) continue;
    if (!Number.isFinite(amount) || amount <= 0) continue;

    cleaned.push({ date, category, description, amount });
  }

  return cleaned;
}

function buildSystemInstruction(todayISO) {
  return [
    "你是專業的個人財務記帳資料擷取助理。",
    `今天的日期是 ${todayISO}；若內容只提到「今天」「昨天」「前天」「上週」或缺少西元年，請以此日期推算。`,
    "請從使用者提供的文字或 PDF 文件（例如信用卡帳單、發票、電子收據、薪資條、銀行明細）中，擷取每一筆真實的收支交易。",
    "分類規則（category 僅限以下 4 選 1）：",
    "- 飲食：餐飲、便當、飲料、咖啡、超市食材、外送、聚餐",
    "- 交通：捷運、公車、高鐵、台鐵、計程車、Uber、通勤月票、加油、停車費",
    "- 娛樂：電影、串流訂閱、音樂、遊戲、旅遊、住宿、展覽、聚會活動、禮品購物",
    "- 收入：薪資、獎金、稿費、接案收入、股息、利息、退款入帳",
    "嚴格排除以下非個別交易項目，避免重複記帳：",
    "- 信用卡帳單的「本期應繳總額」「前期未繳」「小計」「總計」「最低應繳」「紅利點數」等彙總欄位",
    "amount 一律輸出正整數（新台幣 NT$）；若原幣別非新台幣且文件未提供台幣金額，請保留四捨五入後數字並在說明中標註原幣別。",
    "所有 description 請使用簡潔自然的繁體中文（20 字內）。",
  ].join("\n");
}

function parseSinglePdfUpload(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error: "PDF 檔案過大，請上傳 10 MB 以內的檔案。",
      });
    }
    return res.status(400).json({
      error: "檔案上傳格式有誤，請重新選擇 PDF 檔案。",
    });
  });
}

function getConfiguredApiKey() {
  const key = process.env.GEMINI_API_KEY?.trim() || "";
  if (!key || key === "your_gemini_api_key_here") return "";
  return key;
}

// Health check for frontend status indicator
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    model: MODEL,
    hasApiKey: Boolean(getConfiguredApiKey()),
  });
});

// AI extraction endpoint (text and/or PDF -> structured transactions JSON)
app.post("/api/extract", parseSinglePdfUpload, async (req, res) => {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    return res.status(500).json({
      error: "尚未設定 GEMINI_API_KEY。請開啟專案資料夾的 .env 檔案，將 your_gemini_api_key_here 換成你的實際金鑰後重啟伺服器。",
    });
  }

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const file = req.file;

  if (!text && !file) {
    return res.status(400).json({
      error: "請至少輸入一段文字或上傳一個 PDF 檔案。",
    });
  }

  if (text.length > 12000) {
    return res.status(400).json({
      error: "文字內容過長（上限 12,000 字），請分段輸入。",
    });
  }

  if (file) {
    const looksPdfMime = file.mimetype === "application/pdf";
    const looksPdfExt = file.originalname?.toLowerCase().endsWith(".pdf");
    if ((!looksPdfMime && !looksPdfExt) || !isPdfBuffer(file.buffer)) {
      return res.status(400).json({
        error: "僅支援有效的 PDF 檔案（.pdf）。",
      });
    }
  }

  const now = new Date();
  const todayISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  const inputParts = [];

  if (file) {
    inputParts.push({
      type: "document",
      data: file.buffer.toString("base64"),
      mime_type: "application/pdf",
    });
  }

  if (text) {
    inputParts.push({
      type: "text",
      text: `使用者補充文字：\n${text}`,
    });
  } else {
    inputParts.push({
      type: "text",
      text: "請擷取這份 PDF 文件中的所有收支交易紀錄。",
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false, // Privacy-first: do not retain personal financial PDFs server-side
      system_instruction: buildSystemInstruction(todayISO),
      input: inputParts,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: EXTRACT_SCHEMA,
      },
    });

    const outputText = interaction.output_text || "{}";
    let parsed;
    try {
      parsed = JSON.parse(outputText);
    } catch {
      return res.status(502).json({
        error: "AI 回傳格式異常，無法解析為 JSON，請稍後再試。",
      });
    }

    const items = sanitizeTransactions(parsed.transactions);

    return res.json({
      items,
      model: MODEL,
      source: file ? (text ? "pdf+text" : "pdf") : "text",
    });
  } catch (err) {
    console.error("[/api/extract] Gemini API error:", err);
    const message =
      err?.status === 401 || err?.status === 403
        ? "Gemini API 金鑰無效或權限不足，請檢查 .env 中的 GEMINI_API_KEY。"
        : err?.status === 429
          ? "目前 API 請求次數已達上限，請稍後再試。"
          : "呼叫 Gemini API 解析失敗，請確認網路連線與伺服器終端機錯誤訊息。";
    return res.status(502).json({ error: message });
  }
});

// Explicitly serve only frontend assets (never expose .env, server.js, or package.json)
const STATIC_ALLOWLIST = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/index.html", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "application/javascript; charset=utf-8" }],
]);

for (const [route, meta] of STATIC_ALLOWLIST.entries()) {
  app.get(route, (_req, res) => {
    res.type(meta.type);
    res.sendFile(path.join(__dirname, meta.file));
  });
}

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "找不到指定的 API 路徑。" });
});

app.use((_req, res) => {
  res.status(404).send("Not Found");
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`個人財務儀表板已啟動：http://localhost:${PORT}`);
  if (!getConfiguredApiKey()) {
    console.warn("提醒：尚未填入真正的 GEMINI_API_KEY，請編輯 .env 後重啟伺服器。");
  }
});
