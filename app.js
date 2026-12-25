(() => {
  const STORAGE_KEYS = {
    transactions: "pfd_transactions_v1",
    goal: "pfd_savings_goal_v1",
  };

  const DEFAULT_SAVINGS_GOAL = 50000;
  const VALID_CATEGORIES = ["飲食", "交通", "娛樂", "收入"];

  // Helpers for dynamic month keys (relative to today's date so the 6-month trend stays current)
  function pad2(num) {
    return String(num).padStart(2, "0");
  }

  function formatDateISO(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getMonthKey(year, monthIndex) {
    return `${year}-${pad2(monthIndex + 1)}`;
  }

  function getRecentMonths(count = 6) {
    const now = new Date();
    const months = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: getMonthKey(d.getFullYear(), d.getMonth()),
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        label: `${d.getMonth() + 1}月`,
        fullLabel: `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`,
      });
    }
    return months;
  }

  function makeDateInOffsetMonth(monthOffset, day) {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - monthOffset, 1);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const safeDay =
      monthOffset === 0
        ? Math.min(day, Math.max(1, now.getDate()))
        : Math.min(day, maxDay);
    d.setDate(safeDay);
    return formatDateISO(d);
  }

  function formatCurrency(value) {
    return `NT$ ${Math.round(value).toLocaleString("zh-TW")}`;
  }

  function formatSignedCurrency(amount, isIncome) {
    const sign = isIncome ? "+" : "-";
    return `${sign}NT$ ${Math.abs(Math.round(amount)).toLocaleString("zh-TW")}`;
  }

  function formatDisplayDate(isoDate) {
    return isoDate.replace(/-/g, "/");
  }

  function generateId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  // Realistic Traditional Chinese sample data covering the past 6 months
  function createMockTransactions() {
    const seed = [
      // Month 0 (本月) — 收入 72,500 / 支出 31,395 / 淨儲蓄 41,105 (82%)
      { offset: 0, day: 1, category: "收入", description: "每月薪資入帳", amount: 64000 },
      { offset: 0, day: 2, category: "交通", description: "TPASS 通勤月票", amount: 1200 },
      { offset: 0, day: 3, category: "飲食", description: "健康餐盒與手沖咖啡", amount: 265 },
      { offset: 0, day: 5, category: "飲食", description: "全聯超市採買（本月累計）", amount: 3480 },
      { offset: 0, day: 7, category: "娛樂", description: "串流影音與音樂訂閱", amount: 480 },
      { offset: 0, day: 9, category: "飲食", description: "平日外食與便當累計", amount: 8650 },
      { offset: 0, day: 11, category: "交通", description: "雨天計程車與通勤補差", amount: 1340 },
      { offset: 0, day: 14, category: "收入", description: "週末接案設計尾款", amount: 8500 },
      { offset: 0, day: 15, category: "娛樂", description: "週末電影票與演唱會預購", amount: 3690 },
      { offset: 0, day: 17, category: "飲食", description: "早午餐與咖啡廳聚會", amount: 1520 },
      { offset: 0, day: 19, category: "交通", description: "高鐵來回車票（返鄉探親）", amount: 2980 },
      { offset: 0, day: 21, category: "飲食", description: "年末好友火鍋聚餐", amount: 2680 },
      { offset: 0, day: 23, category: "娛樂", description: "藝文展覽門票與年末禮品", amount: 3250 },
      { offset: 0, day: 24, category: "飲食", description: "外送晚餐與冬季水果", amount: 1860 },

      // Month 1 (上個月)
      { offset: 1, day: 1, category: "收入", description: "每月薪資入帳", amount: 64000 },
      { offset: 1, day: 3, category: "飲食", description: "超市食材採買", amount: 3850 },
      { offset: 1, day: 5, category: "交通", description: "TPASS 通勤月票", amount: 1200 },
      { offset: 1, day: 9, category: "娛樂", description: "週末溫泉小旅行", amount: 6800 },
      { offset: 1, day: 14, category: "飲食", description: "外食與咖啡月累計", amount: 8900 },
      { offset: 1, day: 18, category: "交通", description: "高鐵與接駁車", amount: 3200 },
      { offset: 1, day: 22, category: "娛樂", description: "演唱會門票", amount: 3800 },
      { offset: 1, day: 26, category: "飲食", description: "家人慶生餐廳", amount: 4200 },
      { offset: 1, day: 27, category: "娛樂", description: "串流影音與電子書", amount: 1120 },

      // Month 2 (前 2 個月)
      { offset: 2, day: 1, category: "收入", description: "每月薪資入帳", amount: 62000 },
      { offset: 2, day: 12, category: "收入", description: "ETF 季度配息", amount: 4200 },
      { offset: 2, day: 4, category: "飲食", description: "日常餐飲與聚會", amount: 13400 },
      { offset: 2, day: 7, category: "交通", description: "捷運通勤與加油", amount: 4100 },
      { offset: 2, day: 19, category: "娛樂", description: "露營裝備與營地費", amount: 7200 },
      { offset: 2, day: 25, category: "娛樂", description: "串流訂閱與電影", amount: 1650 },

      // Month 3 (前 3 個月)
      { offset: 3, day: 1, category: "收入", description: "每月薪資入帳", amount: 62000 },
      { offset: 3, day: 6, category: "飲食", description: "外食便當與採買", amount: 12800 },
      { offset: 3, day: 10, category: "交通", description: "交通月票與計程車", amount: 3650 },
      { offset: 3, day: 18, category: "娛樂", description: "中秋烤肉聚會與禮盒", amount: 5400 },
      { offset: 3, day: 24, category: "娛樂", description: "遊戲與串流訂閱", amount: 2290 },
      { offset: 3, day: 28, category: "飲食", description: "咖啡豆與甜點", amount: 1820 },

      // Month 4 (前 4 個月)
      { offset: 4, day: 1, category: "收入", description: "每月薪資入帳", amount: 62000 },
      { offset: 4, day: 15, category: "收入", description: "顧問諮詢費", amount: 9500 },
      { offset: 4, day: 5, category: "飲食", description: "夏季冷飲與外食", amount: 14600 },
      { offset: 4, day: 11, category: "交通", description: "國內租車與油資", amount: 5800 },
      { offset: 4, day: 17, category: "娛樂", description: "海邊住宿與水上活動", amount: 11200 },
      { offset: 4, day: 26, category: "娛樂", description: "電影與訂閱服務", amount: 1480 },

      // Month 5 (前 5 個月)
      { offset: 5, day: 1, category: "收入", description: "每月薪資入帳", amount: 61000 },
      { offset: 5, day: 20, category: "收入", description: "年中績效獎金", amount: 7500 },
      { offset: 5, day: 4, category: "飲食", description: "日常飲食與聚餐", amount: 13200 },
      { offset: 5, day: 9, category: "交通", description: "通勤月票與保養", amount: 4450 },
      { offset: 5, day: 16, category: "娛樂", description: "書展購書與展覽", amount: 4600 },
      { offset: 5, day: 25, category: "娛樂", description: "串流影音與健身課程", amount: 3150 },
    ];

    return seed.map((item, index) => ({
      id: `seed_${index + 1}`,
      date: makeDateInOffsetMonth(item.offset, item.day),
      category: item.category,
      description: item.description,
      amount: item.amount,
    }));
  }

  // Application State
  const state = {
    transactions: [],
    savingsGoal: DEFAULT_SAVINGS_GOAL,
    selectedCategory: "全部",
    selectedMonth: "all",
    searchQuery: "",
    lastAddedIds: new Set(),
    selectedPdfFile: null,
    aiPreviewItems: [],
    isExtracting: false,
  };

  let trendChartInstance = null;

  // DOM References
  const els = {
    currentPeriodLabel: document.getElementById("currentPeriodLabel"),
    resetDataBtn: document.getElementById("resetDataBtn"),
    jumpToFormBtn: document.getElementById("jumpToFormBtn"),

    monthlyIncomeValue: document.getElementById("monthlyIncomeValue"),
    incomeTrendPill: document.getElementById("incomeTrendPill"),
    incomeCountText: document.getElementById("incomeCountText"),

    monthlyExpenseValue: document.getElementById("monthlyExpenseValue"),
    expenseTrendPill: document.getElementById("expenseTrendPill"),
    expenseRatioText: document.getElementById("expenseRatioText"),

    savingsPercentValue: document.getElementById("savingsPercentValue"),
    savingsStatusTag: document.getElementById("savingsStatusTag"),
    savingsProgressBar: document.getElementById("savingsProgressBar"),
    savingsProgressFill: document.getElementById("savingsProgressFill"),
    savingsAmountText: document.getElementById("savingsAmountText"),
    savingsGoalText: document.getElementById("savingsGoalText"),
    editGoalBtn: document.getElementById("editGoalBtn"),

    trendChart: document.getElementById("trendChart"),
    chartFallback: document.getElementById("chartFallback"),

    listSummaryText: document.getElementById("listSummaryText"),
    searchInput: document.getElementById("searchInput"),
    monthFilter: document.getElementById("monthFilter"),
    filterChips: document.querySelectorAll(".filter-chips .chip"),
    tableBody: document.getElementById("transactionTableBody"),
    emptyState: document.getElementById("emptyState"),

    addRecordSection: document.getElementById("addRecordSection"),
    transactionForm: document.getElementById("transactionForm"),
    txDate: document.getElementById("txDate"),
    txDescription: document.getElementById("txDescription"),
    txAmount: document.getElementById("txAmount"),
    typeHint: document.getElementById("typeHint"),
    dateError: document.getElementById("dateError"),
    descError: document.getElementById("descError"),
    amountError: document.getElementById("amountError"),

    goalModal: document.getElementById("goalModal"),
    goalForm: document.getElementById("goalForm"),
    goalInput: document.getElementById("goalInput"),
    goalError: document.getElementById("goalError"),
    closeGoalModalBtn: document.getElementById("closeGoalModalBtn"),
    cancelGoalBtn: document.getElementById("cancelGoalBtn"),

    tabManual: document.getElementById("tabManual"),
    tabAI: document.getElementById("tabAI"),
    panelManual: document.getElementById("panelManual"),
    panelAI: document.getElementById("panelAI"),

    aiExtractForm: document.getElementById("aiExtractForm"),
    aiStatusBar: document.getElementById("aiStatusBar"),
    aiStatusDot: document.getElementById("aiStatusDot"),
    aiStatusText: document.getElementById("aiStatusText"),
    aiTextInput: document.getElementById("aiTextInput"),
    pdfDropzone: document.getElementById("pdfDropzone"),
    aiPdfInput: document.getElementById("aiPdfInput"),
    dropzoneEmpty: document.getElementById("dropzoneEmpty"),
    dropzoneFile: document.getElementById("dropzoneFile"),
    selectedFileName: document.getElementById("selectedFileName"),
    selectedFileSize: document.getElementById("selectedFileSize"),
    removePdfBtn: document.getElementById("removePdfBtn"),
    aiErrorBox: document.getElementById("aiErrorBox"),
    aiExtractBtn: document.getElementById("aiExtractBtn"),
    aiBtnSpinner: document.getElementById("aiBtnSpinner"),
    aiBtnIcon: document.getElementById("aiBtnIcon"),
    aiBtnLabel: document.getElementById("aiBtnLabel"),

    aiPreviewModal: document.getElementById("aiPreviewModal"),
    aiPreviewSubtitle: document.getElementById("aiPreviewSubtitle"),
    aiPreviewBody: document.getElementById("aiPreviewBody"),
    aiSelectAllCheckbox: document.getElementById("aiSelectAllCheckbox"),
    aiPreviewSummary: document.getElementById("aiPreviewSummary"),
    closeAiPreviewBtn: document.getElementById("closeAiPreviewBtn"),
    cancelAiPreviewBtn: document.getElementById("cancelAiPreviewBtn"),
    confirmAiImportBtn: document.getElementById("confirmAiImportBtn"),

    toastContainer: document.getElementById("toastContainer"),
  };

  // Persistence
  function loadState() {
    try {
      const savedTx = localStorage.getItem(STORAGE_KEYS.transactions);
      if (savedTx) {
        const parsed = JSON.parse(savedTx);
        if (Array.isArray(parsed)) {
          state.transactions = parsed.filter(
            (tx) =>
              tx &&
              typeof tx.date === "string" &&
              VALID_CATEGORIES.includes(tx.category) &&
              typeof tx.description === "string" &&
              Number.isFinite(Number(tx.amount)) &&
              Number(tx.amount) > 0
          );
        } else {
          state.transactions = createMockTransactions();
        }
      } else {
        state.transactions = createMockTransactions();
        saveTransactions();
      }
    } catch {
      state.transactions = createMockTransactions();
    }

    try {
      const savedGoal = Number(localStorage.getItem(STORAGE_KEYS.goal));
      state.savingsGoal =
        Number.isFinite(savedGoal) && savedGoal > 0 ? savedGoal : DEFAULT_SAVINGS_GOAL;
    } catch {
      state.savingsGoal = DEFAULT_SAVINGS_GOAL;
    }
  }

  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(state.transactions));
    } catch {
      // Ignore storage quota errors in restricted modes
    }
  }

  function saveGoal() {
    try {
      localStorage.setItem(STORAGE_KEYS.goal, String(state.savingsGoal));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Toast Notification
  function showToast(message, variant = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${variant === "success" ? "is-success" : ""}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  // Aggregation Helpers
  function getMonthTotals(monthKey) {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of state.transactions) {
      if (!tx.date.startsWith(monthKey)) continue;
      const amt = Number(tx.amount) || 0;
      if (tx.category === "收入") {
        income += amt;
        incomeCount += 1;
      } else {
        expense += amt;
        expenseCount += 1;
      }
    }

    return { income, expense, net: income - expense, incomeCount, expenseCount };
  }

  function renderDeltaPill(el, current, previous, isExpenseMetric) {
    el.classList.remove("is-positive", "is-negative");
    if (previous <= 0) {
      el.textContent = current > 0 ? "本月新增" : "較上月 —";
      return;
    }
    const diffPct = ((current - previous) / previous) * 100;
    const absPct = Math.abs(diffPct).toFixed(1);
    const arrow = diffPct >= 0 ? "↑" : "↓";
    el.textContent = `較上月 ${arrow} ${absPct}%`;

    if (Math.abs(diffPct) < 0.05) {
      el.textContent = "與上月持平";
      return;
    }

    // For income: higher is positive. For expense: lower is positive.
    const isGood = isExpenseMetric ? diffPct < 0 : diffPct > 0;
    el.classList.add(isGood ? "is-positive" : "is-negative");
  }

  // Render Top Summary Cards
  function renderSummary() {
    const months = getRecentMonths(6);
    const currentMonth = months[months.length - 1];
    const previousMonth = months[months.length - 2];

    els.currentPeriodLabel.textContent = `${currentMonth.fullLabel} 財務總覽・所有金額以新台幣計價`;

    const curr = getMonthTotals(currentMonth.key);
    const prev = getMonthTotals(previousMonth.key);

    // Income
    els.monthlyIncomeValue.textContent = formatCurrency(curr.income);
    renderDeltaPill(els.incomeTrendPill, curr.income, prev.income, false);
    els.incomeCountText.textContent = `${curr.incomeCount} 筆收入紀錄`;

    // Expense
    els.monthlyExpenseValue.textContent = formatCurrency(curr.expense);
    renderDeltaPill(els.expenseTrendPill, curr.expense, prev.expense, true);
    const expenseRatio = curr.income > 0 ? (curr.expense / curr.income) * 100 : 0;
    els.expenseRatioText.textContent =
      curr.income > 0 ? `佔收入 ${expenseRatio.toFixed(1)}%` : "尚無本月收入";

    // Savings Progress
    const savedAmount = curr.net;
    const rawPct = state.savingsGoal > 0 ? (savedAmount / state.savingsGoal) * 100 : 0;
    const clampedWidth = Math.max(0, Math.min(100, rawPct));
    const displayPct = Math.round(rawPct);

    els.savingsPercentValue.textContent = `${displayPct}%`;
    els.savingsProgressFill.style.width = `${clampedWidth}%`;
    els.savingsProgressBar.setAttribute("aria-valuenow", String(Math.round(clampedWidth)));

    els.savingsProgressFill.classList.remove("is-achieved", "is-warning");
    els.savingsStatusTag.classList.remove("is-achieved", "is-warning");

    if (savedAmount < 0) {
      els.savingsStatusTag.textContent = "超支提醒";
      els.savingsStatusTag.classList.add("is-warning");
      els.savingsProgressFill.classList.add("is-warning");
      els.savingsAmountText.textContent = `本月結餘 -${formatCurrency(Math.abs(savedAmount))}`;
    } else if (rawPct >= 100) {
      els.savingsStatusTag.textContent = "已達標";
      els.savingsStatusTag.classList.add("is-achieved");
      els.savingsProgressFill.classList.add("is-achieved");
      els.savingsAmountText.textContent = `已儲蓄 ${formatCurrency(savedAmount)}`;
    } else {
      els.savingsStatusTag.textContent = "進行中";
      els.savingsAmountText.textContent = `已儲蓄 ${formatCurrency(savedAmount)}`;
    }

    els.savingsGoalText.textContent = `目標 ${formatCurrency(state.savingsGoal)}`;
  }

  // Render Chart.js 6-Month Line Chart
  function renderChart() {
    if (typeof Chart === "undefined") {
      els.chartFallback.hidden = false;
      els.trendChart.hidden = true;
      return;
    }

    els.chartFallback.hidden = true;
    els.trendChart.hidden = false;

    const months = getRecentMonths(6);
    const labels = months.map((m) => m.label);
    const incomeData = months.map((m) => getMonthTotals(m.key).income);
    const expenseData = months.map((m) => getMonthTotals(m.key).expense);

    if (trendChartInstance) {
      trendChartInstance.data.labels = labels;
      trendChartInstance.data.datasets[0].data = incomeData;
      trendChartInstance.data.datasets[1].data = expenseData;
      trendChartInstance.update();
      return;
    }

    const ctx = els.trendChart.getContext("2d");

    const incomeGradient = ctx.createLinearGradient(0, 0, 0, 290);
    incomeGradient.addColorStop(0, "rgba(13, 148, 136, 0.22)");
    incomeGradient.addColorStop(1, "rgba(13, 148, 136, 0.0)");

    const expenseGradient = ctx.createLinearGradient(0, 0, 0, 290);
    expenseGradient.addColorStop(0, "rgba(239, 68, 68, 0.14)");
    expenseGradient.addColorStop(1, "rgba(239, 68, 68, 0.0)");

    trendChartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "收入",
            data: incomeData,
            borderColor: "#0d9488",
            backgroundColor: incomeGradient,
            borderWidth: 2.8,
            fill: true,
            tension: 0.35,
            pointRadius: 4.5,
            pointHoverRadius: 7,
            pointBackgroundColor: "#ffffff",
            pointBorderColor: "#0d9488",
            pointBorderWidth: 2.5,
            pointHoverBackgroundColor: "#0d9488",
            pointHoverBorderColor: "#ffffff",
          },
          {
            label: "支出",
            data: expenseData,
            borderColor: "#ef4444",
            backgroundColor: expenseGradient,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: 4.5,
            pointHoverRadius: 7,
            pointBackgroundColor: "#ffffff",
            pointBorderColor: "#ef4444",
            pointBorderWidth: 2.5,
            pointHoverBackgroundColor: "#ef4444",
            pointHoverBorderColor: "#ffffff",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "index",
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: "rgba(15, 41, 51, 0.94)",
            titleColor: "#f0fdfa",
            bodyColor: "#ffffff",
            borderColor: "rgba(20, 184, 166, 0.35)",
            borderWidth: 1,
            cornerRadius: 10,
            padding: 12,
            displayColors: true,
            boxPadding: 5,
            titleFont: {
              family: '"Inter", "Noto Sans TC", sans-serif',
              size: 13,
              weight: "600",
            },
            bodyFont: {
              family: '"Inter", "Noto Sans TC", sans-serif',
              size: 12.5,
              weight: "500",
            },
            callbacks: {
              title(items) {
                if (!items.length) return "";
                const idx = items[0].dataIndex;
                return months[idx] ? months[idx].fullLabel : items[0].label;
              },
              label(context) {
                return ` ${context.dataset.label}：${formatCurrency(context.parsed.y)}`;
              },
              afterBody(items) {
                if (items.length < 2) return "";
                const incItem = items.find((i) => i.datasetIndex === 0);
                const expItem = items.find((i) => i.datasetIndex === 1);
                const inc = incItem ? incItem.parsed.y || 0 : 0;
                const exp = expItem ? expItem.parsed.y || 0 : 0;
                const net = inc - exp;
                const sign = net >= 0 ? "+" : "-";
                return `\n 淨儲蓄：${sign}${formatCurrency(Math.abs(net))}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            border: {
              color: "#e2ecef",
            },
            ticks: {
              color: "#5b7680",
              font: {
                family: '"Inter", "Noto Sans TC", sans-serif',
                size: 12.5,
                weight: "500",
              },
              padding: 8,
            },
          },
          y: {
            beginAtZero: true,
            border: {
              display: false,
            },
            grid: {
              color: "#edf3f5",
              tickLength: 0,
            },
            ticks: {
              color: "#76909a",
              padding: 10,
              font: {
                family: '"Inter", "Noto Sans TC", sans-serif',
                size: 12,
              },
              callback(value) {
                if (value === 0) return "NT$ 0";
                if (value >= 10000) {
                  const w = value / 10000;
                  return `NT$ ${Number.isInteger(w) ? w : w.toFixed(1)}萬`;
                }
                return `NT$ ${value.toLocaleString("zh-TW")}`;
              },
            },
          },
        },
      },
    });
  }

  // Month Filter Dropdown
  function populateMonthFilter() {
    const months = getRecentMonths(6).slice().reverse();
    const extraKeys = new Set(months.map((m) => m.key));
    const options = [{ key: "all", label: "全部月份" }];

    for (const m of months) {
      options.push({ key: m.key, label: m.fullLabel });
    }

    // Include any older/future month added manually by user
    for (const tx of state.transactions) {
      const k = tx.date.slice(0, 7);
      if (k && !extraKeys.has(k)) {
        extraKeys.add(k);
        const [y, mm] = k.split("-");
        options.push({ key: k, label: `${y} 年 ${Number(mm)} 月` });
      }
    }

    const prevSelection = state.selectedMonth;
    els.monthFilter.innerHTML = "";
    for (const opt of options) {
      const el = document.createElement("option");
      el.value = opt.key;
      el.textContent = opt.label;
      els.monthFilter.appendChild(el);
    }

    const exists = options.some((opt) => opt.key === prevSelection);
    state.selectedMonth = exists ? prevSelection : "all";
    els.monthFilter.value = state.selectedMonth;
  }

  // Render Transaction List
  function renderTransactions() {
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = state.transactions
      .filter((tx) => {
        if (state.selectedCategory !== "全部" && tx.category !== state.selectedCategory) {
          return false;
        }
        if (state.selectedMonth !== "all" && !tx.date.startsWith(state.selectedMonth)) {
          return false;
        }
        if (query && !tx.description.toLowerCase().includes(query) && !tx.category.includes(query)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    els.tableBody.innerHTML = "";

    const totalIncome = filtered
      .filter((tx) => tx.category === "收入")
      .reduce((sum, tx) => sum + Number(tx.amount), 0);
    const totalExpense = filtered
      .filter((tx) => tx.category !== "收入")
      .reduce((sum, tx) => sum + Number(tx.amount), 0);

    els.listSummaryText.textContent =
      `顯示 ${filtered.length} 筆紀錄` +
      (filtered.length > 0
        ? `・收入 ${formatCurrency(totalIncome)}／支出 ${formatCurrency(totalExpense)}`
        : "");

    if (filtered.length === 0) {
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();

    for (const tx of filtered) {
      const isIncome = tx.category === "收入";
      const tr = document.createElement("tr");
      if (state.lastAddedIds.has(tx.id)) {
        tr.classList.add("is-new");
      }

      const tdDate = document.createElement("td");
      tdDate.className = "cell-date";
      tdDate.textContent = formatDisplayDate(tx.date);

      const tdCat = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = `badge badge-${tx.category}`;
      badge.textContent = tx.category;
      tdCat.appendChild(badge);

      const tdDesc = document.createElement("td");
      tdDesc.className = "cell-desc";
      tdDesc.textContent = tx.description;

      const tdAmount = document.createElement("td");
      tdAmount.className = `cell-amount ${isIncome ? "amount-income" : "amount-expense"}`;
      tdAmount.textContent = formatSignedCurrency(tx.amount, isIncome);

      const tdAction = document.createElement("td");
      tdAction.className = "col-action";
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.setAttribute("aria-label", `刪除「${tx.description}」`);
      delBtn.title = "刪除此筆紀錄";
      delBtn.dataset.deleteId = tx.id;
      delBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M19 6l-1 14H6L5 6" />
        </svg>
      `;
      tdAction.appendChild(delBtn);

      tr.append(tdDate, tdCat, tdDesc, tdAmount, tdAction);
      fragment.appendChild(tr);
    }

    els.tableBody.appendChild(fragment);

    if (state.lastAddedIds.size > 0) {
      window.setTimeout(() => {
        state.lastAddedIds.clear();
      }, 1700);
    }
  }

  function renderAll() {
    populateMonthFilter();
    renderSummary();
    renderChart();
    renderTransactions();
  }

  // Form Helpers
  function updateTypeHint() {
    const selected = els.transactionForm.querySelector('input[name="category"]:checked');
    const isIncome = selected && selected.value === "收入";
    els.typeHint.textContent = isIncome ? "收入" : "支出";
    els.typeHint.classList.toggle("is-income", Boolean(isIncome));
    els.typeHint.classList.toggle("is-expense", !isIncome);
  }

  function setFieldError(inputEl, errorEl, message) {
    if (message) {
      inputEl.classList.add("has-error");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      inputEl.classList.remove("has-error");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function clearFormErrors() {
    setFieldError(els.txDate, els.dateError, "");
    setFieldError(els.txDescription, els.descError, "");
    setFieldError(els.txAmount, els.amountError, "");
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    const checkedCategory = els.transactionForm.querySelector('input[name="category"]:checked');
    const category = checkedCategory ? checkedCategory.value : "飲食";
    const date = els.txDate.value.trim();
    const description = els.txDescription.value.trim();
    const amountRaw = Number(els.txAmount.value);

    let hasError = false;

    if (!date) {
      setFieldError(els.txDate, els.dateError, "請選擇交易日期");
      hasError = true;
    }

    if (!description) {
      setFieldError(els.txDescription, els.descError, "請輸入交易說明");
      hasError = true;
    }

    if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
      setFieldError(els.txAmount, els.amountError, "請輸入大於 0 的金額");
      hasError = true;
    }

    if (hasError) return;

    const newTx = {
      id: generateId(),
      date,
      category,
      description,
      amount: Math.round(amountRaw),
      createdAt: Date.now(),
    };

    state.transactions.unshift(newTx);
    state.lastAddedIds = new Set([newTx.id]);
    saveTransactions();

    // If current filter hides the newly added category/month, reset that filter so user sees it immediately
    if (state.selectedCategory !== "全部" && state.selectedCategory !== category) {
      state.selectedCategory = "全部";
      els.filterChips.forEach((chip) => {
        const active = chip.dataset.category === "全部";
        chip.classList.toggle("active", active);
        chip.setAttribute("aria-selected", String(active));
      });
    }

    const txMonthKey = date.slice(0, 7);
    if (state.selectedMonth !== "all" && state.selectedMonth !== txMonthKey) {
      state.selectedMonth = "all";
    }

    renderAll();

    // Reset description and amount while keeping date convenient
    els.txDescription.value = "";
    els.txAmount.value = "";
    els.txDescription.focus();

    showToast(`已新增「${category}」${description}（${formatCurrency(newTx.amount)}）`);
  }

  // Modal Controls
  function openGoalModal() {
    els.goalInput.value = String(state.savingsGoal);
    setFieldError(els.goalInput, els.goalError, "");
    els.goalModal.hidden = false;
    window.setTimeout(() => els.goalInput.select(), 10);
  }

  function closeGoalModal() {
    els.goalModal.hidden = true;
  }

  function handleGoalSubmit(event) {
    event.preventDefault();
    const val = Number(els.goalInput.value);
    if (!Number.isFinite(val) || val < 1000) {
      setFieldError(els.goalInput, els.goalError, "目標金額需至少為 NT$ 1,000");
      return;
    }
    state.savingsGoal = Math.round(val);
    saveGoal();
    closeGoalModal();
    renderSummary();
    showToast(`已更新本月儲蓄目標為 ${formatCurrency(state.savingsGoal)}`);
  }

  // AI Extraction: Tabs, Health Check, PDF Upload & Preview Modal
  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function showAiError(message) {
    if (!message) {
      els.aiErrorBox.hidden = true;
      els.aiErrorBox.textContent = "";
      return;
    }
    els.aiErrorBox.textContent = message;
    els.aiErrorBox.hidden = false;
  }

  function setExtracting(isLoading) {
    state.isExtracting = isLoading;
    els.aiExtractBtn.disabled = isLoading;
    els.aiBtnSpinner.hidden = !isLoading;
    els.aiBtnIcon.hidden = isLoading;
    els.aiBtnLabel.textContent = isLoading ? "正在以 AI 解析中..." : "AI 解析內容";
  }

  function switchInputMode(mode) {
    const isAI = mode === "ai";
    els.tabManual.classList.toggle("active", !isAI);
    els.tabManual.setAttribute("aria-selected", String(!isAI));
    els.panelManual.hidden = isAI;

    els.tabAI.classList.toggle("active", isAI);
    els.tabAI.setAttribute("aria-selected", String(isAI));
    els.panelAI.hidden = !isAI;

    if (isAI) {
      checkAiBackendHealth();
    }
  }

  async function checkAiBackendHealth() {
    els.aiStatusBar.hidden = false;
    els.aiStatusBar.classList.remove("is-ready", "is-warn");

    if (window.location.protocol === "file:") {
      els.aiStatusBar.classList.add("is-warn");
      els.aiStatusText.textContent =
        "目前以檔案直接開啟；使用 AI 擷取請先執行 npm start 並開啟 http://localhost:3000";
      return;
    }

    try {
      const res = await fetch("/api/health");
      if (!res.ok) throw new Error("health check failed");
      const data = await res.json();
      if (data.hasApiKey) {
        els.aiStatusBar.classList.add("is-ready");
        els.aiStatusText.textContent = `後端已連線（模型：${data.model}）`;
      } else {
        els.aiStatusBar.classList.add("is-warn");
        els.aiStatusText.textContent = "已連線後端，但尚未設定 .env 的 GEMINI_API_KEY";
      }
    } catch {
      els.aiStatusBar.classList.add("is-warn");
      els.aiStatusText.textContent = "尚未偵測到後端伺服器，請確認已執行 npm start";
    }
  }

  function setSelectedPdf(file) {
    showAiError("");
    if (!file) {
      state.selectedPdfFile = null;
      els.aiPdfInput.value = "";
      els.dropzoneEmpty.hidden = false;
      els.dropzoneFile.hidden = true;
      return;
    }

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      showAiError("僅支援 PDF 檔案（.pdf），請重新選擇。");
      return;
    }

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      showAiError("PDF 檔案超過 10 MB 上限，請壓縮或拆分後再上傳。");
      return;
    }

    state.selectedPdfFile = file;
    els.selectedFileName.textContent = file.name;
    els.selectedFileSize.textContent = formatFileSize(file.size);
    els.dropzoneEmpty.hidden = true;
    els.dropzoneFile.hidden = false;
  }

  function makeDuplicateKey(tx) {
    const desc = String(tx.description || "").trim().toLowerCase();
    return `${tx.date}|${Math.round(Number(tx.amount))}|${desc}`;
  }

  function updateAiPreviewSummary() {
    const selected = state.aiPreviewItems.filter((item) => item.checked);
    const income = selected
      .filter((item) => item.category === "收入")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const expense = selected
      .filter((item) => item.category !== "收入")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    els.aiPreviewSummary.textContent =
      `已選取 ${selected.length} / ${state.aiPreviewItems.length} 筆` +
      (selected.length > 0
        ? `（收入 ${formatCurrency(income)}／支出 ${formatCurrency(expense)}）`
        : "");

    const allChecked =
      state.aiPreviewItems.length > 0 && selected.length === state.aiPreviewItems.length;
    els.aiSelectAllCheckbox.checked = allChecked;
    els.aiSelectAllCheckbox.indeterminate =
      selected.length > 0 && selected.length < state.aiPreviewItems.length;

    els.confirmAiImportBtn.disabled = selected.length === 0;
    els.confirmAiImportBtn.textContent =
      selected.length > 0 ? `確認匯入 ${selected.length} 筆紀錄` : "確認匯入";
  }

  function renderAiPreviewRows() {
    els.aiPreviewBody.innerHTML = "";
    const fragment = document.createDocumentFragment();

    state.aiPreviewItems.forEach((item, index) => {
      const tr = document.createElement("tr");
      if (item.isDuplicate) {
        tr.classList.add("is-duplicate");
      }

      // Checkbox
      const tdCheck = document.createElement("td");
      tdCheck.className = "pcol-check";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = item.checked;
      checkbox.dataset.field = "checked";
      checkbox.dataset.index = String(index);
      checkbox.setAttribute("aria-label", `選取第 ${index + 1} 筆`);
      tdCheck.appendChild(checkbox);

      // Date
      const tdDate = document.createElement("td");
      const dateInput = document.createElement("input");
      dateInput.type = "date";
      dateInput.className = "preview-input";
      dateInput.value = item.date;
      dateInput.dataset.field = "date";
      dateInput.dataset.index = String(index);
      tdDate.appendChild(dateInput);

      // Category
      const tdCat = document.createElement("td");
      const catSelect = document.createElement("select");
      catSelect.className = "preview-select";
      catSelect.dataset.field = "category";
      catSelect.dataset.index = String(index);
      for (const cat of VALID_CATEGORIES) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        if (cat === item.category) opt.selected = true;
        catSelect.appendChild(opt);
      }
      tdCat.appendChild(catSelect);

      // Description
      const tdDesc = document.createElement("td");
      const descInput = document.createElement("input");
      descInput.type = "text";
      descInput.className = "preview-input";
      descInput.maxLength = 60;
      descInput.value = item.description;
      descInput.dataset.field = "description";
      descInput.dataset.index = String(index);
      tdDesc.appendChild(descInput);
      if (item.isDuplicate) {
        const dupTag = document.createElement("span");
        dupTag.className = "dup-tag";
        dupTag.textContent = "可能與現有紀錄重複";
        tdDesc.appendChild(dupTag);
      }

      // Amount
      const tdAmount = document.createElement("td");
      const amountInput = document.createElement("input");
      amountInput.type = "number";
      amountInput.min = "1";
      amountInput.step = "1";
      amountInput.className = "preview-input preview-input-amount";
      amountInput.value = String(item.amount);
      amountInput.dataset.field = "amount";
      amountInput.dataset.index = String(index);
      tdAmount.appendChild(amountInput);

      // Remove row button
      const tdDel = document.createElement("td");
      tdDel.className = "pcol-del";
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "delete-btn";
      removeBtn.title = "從預覽中移除";
      removeBtn.dataset.removePreviewIndex = String(index);
      removeBtn.setAttribute("aria-label", `移除第 ${index + 1} 筆`);
      removeBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 6L6 18" />
          <path d="M6 6l12 12" />
        </svg>
      `;
      tdDel.appendChild(removeBtn);

      tr.append(tdCheck, tdDate, tdCat, tdDesc, tdAmount, tdDel);
      fragment.appendChild(tr);
    });

    els.aiPreviewBody.appendChild(fragment);
    updateAiPreviewSummary();
  }

  function openAiPreviewModal(items) {
    const existingKeys = new Set(state.transactions.map(makeDuplicateKey));
    state.aiPreviewItems = items.map((item) => {
      const isDuplicate = existingKeys.has(makeDuplicateKey(item));
      return {
        ...item,
        isDuplicate,
        checked: !isDuplicate,
      };
    });

    const dupCount = state.aiPreviewItems.filter((i) => i.isDuplicate).length;
    els.aiPreviewSubtitle.textContent =
      dupCount > 0
        ? `共擷取 ${items.length} 筆，其中 ${dupCount} 筆可能重複（已預設取消勾選）`
        : `共擷取 ${items.length} 筆紀錄，請確認或微調欄位後匯入`;

    renderAiPreviewRows();
    els.aiPreviewModal.hidden = false;
  }

  function closeAiPreviewModal() {
    els.aiPreviewModal.hidden = true;
    state.aiPreviewItems = [];
  }

  async function handleAiExtractSubmit(event) {
    event.preventDefault();
    if (state.isExtracting) return;
    showAiError("");

    const text = els.aiTextInput.value.trim();
    const file = state.selectedPdfFile;

    if (!text && !file) {
      showAiError("請至少輸入一段文字或上傳一個 PDF 檔案。");
      return;
    }

    if (window.location.protocol === "file:") {
      showAiError(
        "請先啟動後端伺服器（npm start），再透過瀏覽器開啟 http://localhost:3000 使用 AI 擷取。"
      );
      return;
    }

    const formData = new FormData();
    if (text) formData.append("text", text);
    if (file) formData.append("file", file);

    setExtracting(true);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `伺服器回應錯誤（HTTP ${res.status}）`);
      }

      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        showAiError("AI 未從內容中辨識出有效的收支紀錄，請補充更明確的日期與金額後再試。");
        return;
      }

      openAiPreviewModal(items);
    } catch (err) {
      const fallbackMsg =
        err instanceof TypeError
          ? "無法連線到後端伺服器（/api/extract）。請確認已安裝 Node.js 並執行 npm start。"
          : err.message || "解析過程發生錯誤，請稍後再試。";
      showAiError(fallbackMsg);
    } finally {
      setExtracting(false);
    }
  }

  function handleConfirmAiImport() {
    const selected = state.aiPreviewItems.filter((item) => item.checked);
    if (selected.length === 0) return;

    const now = Date.now();
    const validToImport = [];

    for (const item of selected) {
      const date = String(item.date || "").trim();
      const category = String(item.category || "").trim();
      const description = String(item.description || "").trim().slice(0, 60);
      const amount = Math.round(Number(item.amount));

      if (!date || !VALID_CATEGORIES.includes(category) || !description || !Number.isFinite(amount) || amount <= 0) {
        showToast("有勾選項目的欄位尚未填妥（需有日期、說明與大於 0 的金額）", "default");
        return;
      }

      validToImport.push({
        id: generateId(),
        date,
        category,
        description,
        amount,
        createdAt: now,
      });
    }

    state.transactions.unshift(...validToImport);
    state.lastAddedIds = new Set(validToImport.map((tx) => tx.id));
    saveTransactions();

    // Clear filters so user immediately sees imported rows
    state.selectedCategory = "全部";
    state.selectedMonth = "all";
    state.searchQuery = "";
    els.searchInput.value = "";
    els.filterChips.forEach((chip) => {
      const active = chip.dataset.category === "全部";
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-selected", String(active));
    });

    closeAiPreviewModal();
    els.aiTextInput.value = "";
    setSelectedPdf(null);
    renderAll();

    showToast(`已成功匯入 ${validToImport.length} 筆 AI 擷取紀錄`);
  }

  // Wire Events
  function bindEvents() {
    els.jumpToFormBtn.addEventListener("click", () => {
      els.addRecordSection.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => {
        if (!els.panelManual.hidden) {
          els.txDescription.focus();
        } else {
          els.aiTextInput.focus();
        }
      }, 250);
    });

    els.resetDataBtn.addEventListener("click", () => {
      const ok = window.confirm("確定要還原成預設範例資料嗎？您手動新增或刪除的紀錄將會重設。");
      if (!ok) return;
      state.transactions = createMockTransactions();
      state.savingsGoal = DEFAULT_SAVINGS_GOAL;
      state.selectedCategory = "全部";
      state.selectedMonth = "all";
      state.searchQuery = "";
      els.searchInput.value = "";
      els.filterChips.forEach((chip) => {
        const active = chip.dataset.category === "全部";
        chip.classList.toggle("active", active);
        chip.setAttribute("aria-selected", String(active));
      });
      saveTransactions();
      saveGoal();
      renderAll();
      showToast("已還原預設範例資料");
    });

    els.transactionForm.addEventListener("change", (event) => {
      if (event.target.name === "category") {
        updateTypeHint();
      }
    });

    els.transactionForm.addEventListener("submit", handleFormSubmit);

    els.txDate.addEventListener("input", () => setFieldError(els.txDate, els.dateError, ""));
    els.txDescription.addEventListener("input", () =>
      setFieldError(els.txDescription, els.descError, "")
    );
    els.txAmount.addEventListener("input", () =>
      setFieldError(els.txAmount, els.amountError, "")
    );

    els.filterChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        state.selectedCategory = chip.dataset.category;
        els.filterChips.forEach((c) => {
          const active = c === chip;
          c.classList.toggle("active", active);
          c.setAttribute("aria-selected", String(active));
        });
        renderTransactions();
      });
    });

    els.monthFilter.addEventListener("change", (event) => {
      state.selectedMonth = event.target.value;
      renderTransactions();
    });

    els.searchInput.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderTransactions();
    });

    els.tableBody.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-delete-id]");
      if (!btn) return;
      const targetId = btn.dataset.deleteId;
      const idx = state.transactions.findIndex((tx) => tx.id === targetId);
      if (idx === -1) return;
      const removed = state.transactions[idx];
      state.transactions.splice(idx, 1);
      saveTransactions();
      renderAll();
      showToast(`已刪除「${removed.description}」`);
    });

    els.editGoalBtn.addEventListener("click", openGoalModal);
    els.closeGoalModalBtn.addEventListener("click", closeGoalModal);
    els.cancelGoalBtn.addEventListener("click", closeGoalModal);
    els.goalForm.addEventListener("submit", handleGoalSubmit);
    els.goalModal.addEventListener("click", (event) => {
      if (event.target === els.goalModal) closeGoalModal();
    });

    // AI Tab & Dropzone Events
    els.tabManual.addEventListener("click", () => switchInputMode("manual"));
    els.tabAI.addEventListener("click", () => switchInputMode("ai"));
    els.aiExtractForm.addEventListener("submit", handleAiExtractSubmit);

    els.pdfDropzone.addEventListener("click", (event) => {
      if (event.target.closest("#removePdfBtn")) return;
      els.aiPdfInput.click();
    });

    els.pdfDropzone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        els.aiPdfInput.click();
      }
    });

    els.aiPdfInput.addEventListener("change", () => {
      const file = els.aiPdfInput.files?.[0];
      if (file) setSelectedPdf(file);
    });

    els.removePdfBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      setSelectedPdf(null);
    });

    ["dragenter", "dragover"].forEach((evtName) => {
      els.pdfDropzone.addEventListener(evtName, (event) => {
        event.preventDefault();
        els.pdfDropzone.classList.add("is-dragover");
      });
    });

    ["dragleave", "drop"].forEach((evtName) => {
      els.pdfDropzone.addEventListener(evtName, (event) => {
        event.preventDefault();
        els.pdfDropzone.classList.remove("is-dragover");
      });
    });

    els.pdfDropzone.addEventListener("drop", (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (file) setSelectedPdf(file);
    });

    // AI Preview Modal Events
    els.closeAiPreviewBtn.addEventListener("click", closeAiPreviewModal);
    els.cancelAiPreviewBtn.addEventListener("click", closeAiPreviewModal);
    els.confirmAiImportBtn.addEventListener("click", handleConfirmAiImport);
    els.aiPreviewModal.addEventListener("click", (event) => {
      if (event.target === els.aiPreviewModal) closeAiPreviewModal();
    });

    els.aiSelectAllCheckbox.addEventListener("change", (event) => {
      const checked = event.target.checked;
      state.aiPreviewItems.forEach((item) => {
        item.checked = checked;
      });
      renderAiPreviewRows();
    });

    function syncPreviewField(event) {
      const idx = Number(event.target.dataset.index);
      const field = event.target.dataset.field;
      if (!Number.isInteger(idx) || !field || !state.aiPreviewItems[idx]) return;

      if (field === "checked") {
        state.aiPreviewItems[idx].checked = event.target.checked;
      } else if (field === "amount") {
        state.aiPreviewItems[idx].amount = Math.round(Number(event.target.value) || 0);
      } else {
        state.aiPreviewItems[idx][field] = event.target.value;
      }
      updateAiPreviewSummary();
    }

    els.aiPreviewBody.addEventListener("input", syncPreviewField);
    els.aiPreviewBody.addEventListener("change", syncPreviewField);

    els.aiPreviewBody.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-remove-preview-index]");
      if (!btn) return;
      const idx = Number(btn.dataset.removePreviewIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.aiPreviewItems.length) return;
      state.aiPreviewItems.splice(idx, 1);
      if (state.aiPreviewItems.length === 0) {
        closeAiPreviewModal();
        showToast("已清空預覽項目");
        return;
      }
      renderAiPreviewRows();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!els.aiPreviewModal.hidden) {
        closeAiPreviewModal();
      } else if (!els.goalModal.hidden) {
        closeGoalModal();
      }
    });
  }

  // Initialize
  function init() {
    els.txDate.value = formatDateISO(new Date());
    updateTypeHint();
    loadState();
    bindEvents();
    renderAll();
  }

  init();
})();
