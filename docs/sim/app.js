/* ==========================================================================
   13. Hafta: Vibe Coding Simülatörü v5 — Ana Uygulama
   Oyun motoru: turlar, bütçe/kota, olay kartları, rozetler, puan tablosu,
   daktilo yanıtları, IDE temaları, sunum modu ve klavye kısayolları.
   (Canlı FVM: fvm-v2.js · Prompt Atölyesi: prompt-lab.js)
   ========================================================================== */

(function () {
  "use strict";

  const TURNS = window.TURNS;
  const LEADERBOARD_KEY = "vibesim.leaderboard.v5";
  const IDE_ORDER = ["auto", "ide1", "ide2", "ide3"];

  // Oturum boyunca kalan ayarlar (yeni oyunda korunur)
  const settings = {
    mode: "solo",
    teamName: "",
    budget: 0.8,
    events: "manual",
    anim: !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    ideOverride: "ide3"
  };

  // Oyun dışı ek bilgiler (rozet kontrolü için)
  const extra = { promptLabBest: 0 };

  function createInitialState() {
    return {
      currentTurnIndex: 0,
      decisions: {}, // turnId -> choiceId
      snapshots: {}, // turnId -> tur kararından önceki durum
      events: {}, // turnId -> { cardId, korundu, deltas, message }
      cost: 0,
      tokens: 0,
      time: 0,
      risk: 5,
      quality: 100,
      budget: settings.budget,
      extraBudgetCount: 0,
      ide: "ide1",
      ideLabel: "IDE-1: VS Code · Dengeli Model",
      sandboxPath: "Masaüstü\\?",
      files: [],
      corruptedFiles: [],
      activeFile: null,
      gitCommits: [],
      gitBranch: "henüz yok",
      terminalLogs: [
        "$ Bilgisayar Programlama 13. Hafta Simülatörü v5 başlatıldı.",
        "$ Sağ panelden karar seçerek ilerleyin; istediğiniz turda geri dönüp farklı seçeneği deneyebilirsiniz.",
        "$ Kısayollar için ? tuşuna basın."
      ],
      accidentActive: false,
      restoreDrillDone: false,
      scoreSaved: false
    };
  }

  // Tur kararıyla birlikte geri alınabilen alanlar
  const SNAPSHOT_KEYS = [
    "cost", "tokens", "time", "risk", "quality", "budget", "extraBudgetCount",
    "ide", "ideLabel", "sandboxPath", "files", "corruptedFiles", "activeFile",
    "gitCommits", "gitBranch", "terminalLogs", "accidentActive", "restoreDrillDone"
  ];

  let state = createInitialState();
  let earnedBadgeIds = new Set();

  // Animasyon durumu (daktilo / düşünme)
  const ui = { phase: null, timers: [], typing: null };

  const $ = (id) => document.getElementById(id);
  const el = {
    kpiBudget: $("kpiBudget"), budgetFill: $("budgetFill"),
    kpiCost: $("kpiCost"), kpiTime: $("kpiTime"), kpiRisk: $("kpiRisk"),
    kpiQuality: $("kpiQuality"), kpiScore: $("kpiScore"),
    playerLabel: $("playerLabel"),
    activeIdeLabel: $("activeIdeLabel"), sandboxPathLabel: $("sandboxPathLabel"),
    gitBranchLabel: $("gitBranchLabel"), turnStepper: $("turnStepper"),
    fileTree: $("fileTree"), gitGraph: $("gitGraph"),
    eventHistory: $("eventHistory"), eventsCountLabel: $("eventsCountLabel"),
    editorFilePath: $("editorFilePath"), editorFileBadge: $("editorFileBadge"), codeViewer: $("codeViewer"),
    terminalLog: $("terminalLog"),
    widgetRiskMatrix: $("widgetRiskMatrix"), riskMatrixContent: $("riskMatrixContent"),
    widgetSubagents: $("widgetSubagents"), burnRateBadge: $("burnRateBadge"), workerLanes: $("workerLanes"),
    burnMeterFill: $("burnMeterFill"), burnMeterValue: $("burnMeterValue"),
    widgetGitRecovery: $("widgetGitRecovery"), btnSimulateAccident: $("btnSimulateAccident"),
    btnGitRestore: $("btnGitRestore"), gitRecoveryStatus: $("gitRecoveryStatus"),
    widgetTests: $("widgetTests"), testList: $("testList"), testSummaryBadge: $("testSummaryBadge"),
    widgetContext: $("widgetContext"), contextBar: $("contextBar"), contextBadge: $("contextBadge"),
    turnBadge: $("turnBadge"), objectiveTag: $("objectiveTag"), turnTitle: $("turnTitle"), turnStory: $("turnStory"),
    turnHelperBox: $("turnHelperBox"), choicesContainer: $("choicesContainer"),
    thinkingBox: $("thinkingBox"), thinkingText: $("thinkingText"),
    outcomeBox: $("outcomeBox"), outcomeHeading: $("outcomeHeading"), outcomeDeltas: $("outcomeDeltas"),
    outcomeResponse: $("outcomeResponse"), outcomeTakeaway: $("outcomeTakeaway"), eventSlot: $("eventSlot"),
    btnRetryTurn: $("btnRetryTurn"), btnNextTurn: $("btnNextTurn"), btnDrawEvent: $("btnDrawEvent"),
    btnToggleTheme: $("btnToggleTheme"), btnResetSim: $("btnResetSim"), btnPresent: $("btnPresent"),
    btnHelp: $("btnHelp"), btnLeaderboard: $("btnLeaderboard"), ideThemeSelect: $("ideThemeSelect"),
    // Modallar
    setupModal: $("setupModal"), setupMode: $("setupMode"), setupTeamName: $("setupTeamName"),
    setupTeamField: $("setupTeamField"), setupBudget: $("setupBudget"), setupBudgetVal: $("setupBudgetVal"),
    setupEvents: $("setupEvents"), setupAnim: $("setupAnim"), btnSetupStart: $("btnSetupStart"),
    btnSetupLeaderboard: $("btnSetupLeaderboard"),
    budgetModal: $("budgetModal"), budgetModalText: $("budgetModalText"),
    btnBudgetRetry: $("btnBudgetRetry"), btnBudgetExtra: $("btnBudgetExtra"),
    leaderboardModal: $("leaderboardModal"), leaderboardTable: $("leaderboardTable"),
    btnCloseLeaderboard: $("btnCloseLeaderboard"), btnClearLeaderboard: $("btnClearLeaderboard"),
    helpModal: $("helpModal"), btnCloseHelp: $("btnCloseHelp"),
    finalModal: $("finalModal"), finalProfileTitle: $("finalProfileTitle"), finalPlayerLine: $("finalPlayerLine"),
    finalScore: $("finalScore"), finalKpis: $("finalKpis"), finalBadges: $("finalBadges"),
    finalAuditTable: $("finalAuditTable"), finalTakeaways: $("finalTakeaways"),
    btnCloseModal: $("btnCloseModal"), btnModalOpenFvm: $("btnModalOpenFvm"), btnModalRestart: $("btnModalRestart"),
    btnPrintReport: $("btnPrintReport"), btnSaveScore: $("btnSaveScore"),
    toastStack: $("toastStack"), confettiCanvas: $("confettiCanvas")
  };

  /* ------------------------------------------------------------------------
     Yardımcılar
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function money(v) {
    return `$${v.toFixed(2)}`;
  }

  function cloneSnapshot(s) {
    const snap = {};
    SNAPSHOT_KEYS.forEach((k) => { snap[k] = s[k]; });
    return JSON.parse(JSON.stringify(snap));
  }

  function restoreSnapshot(snap) {
    const copy = JSON.parse(JSON.stringify(snap));
    SNAPSHOT_KEYS.forEach((k) => { state[k] = copy[k]; });
  }

  function currentTurn() {
    return TURNS[state.currentTurnIndex];
  }

  function highlightLine(rawLine, fileName) {
    const escaped = escapeHtml(rawLine);
    if (fileName && fileName.endsWith(".md")) {
      if (/^#{1,3}\s/.test(rawLine)) return `<span class="tok-md">${escaped}</span>`;
      if (/&lt;!--/.test(escaped)) return `<span class="tok-danger">${escaped}</span>`;
      return escaped;
    }
    if (/^\s*\/\//.test(rawLine)) {
      const cls = /HATA|UYARI/.test(rawLine) ? "tok-danger" : "tok-com";
      return `<span class="${cls}">${escaped}</span>`;
    }
    const keywords = /\b(using|namespace|public|private|internal|static|class|void|double|int|bool|string|var|for|while|if|else|return|new|break|enum)\b/g;
    return escaped
      .replace(/(&quot;[^&]*&quot;)/g, '<span class="tok-str">$1</span>')
      .replace(keywords, '<span class="tok-kw">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `tab-${tabName}`);
    });
  }

  function toast(html, kind) {
    const t = document.createElement("div");
    t.className = `toast toast-${kind || "info"}`;
    t.innerHTML = html;
    el.toastStack.appendChild(t);
    setTimeout(() => t.classList.add("toast-out"), 3600);
    setTimeout(() => t.remove(), 4100);
  }

  function anyModalOpen() {
    return [el.setupModal, el.budgetModal, el.leaderboardModal, el.helpModal, el.finalModal]
      .some((m) => !m.classList.contains("hidden"));
  }

  /* ------------------------------------------------------------------------
     Puan & Rozetler
     ------------------------------------------------------------------------ */
  function eventsSurvived() {
    let n = 0;
    Object.keys(state.events).forEach((k) => { if (state.events[k].korundu) n++; });
    return n;
  }

  function badgeState() {
    return Object.assign({}, state, { eventsSurvived: eventsSurvived() });
  }

  function computeBadges() {
    const s = badgeState();
    return window.BADGES.filter((b) => {
      try { return Boolean(b.check(state.decisions, s, extra)); } catch (e) { return false; }
    });
  }

  function computeScore(badgeCount) {
    const raw = 10 * state.quality - 4 * state.risk - 250 * state.cost - 1.5 * state.time
      + 25 * badgeCount - 150 * state.extraBudgetCount;
    return Math.max(0, Math.round(raw));
  }

  function refreshBadges(announce) {
    const badges = computeBadges();
    const ids = new Set(badges.map((b) => b.id));
    if (announce) {
      badges.forEach((b) => {
        if (!earnedBadgeIds.has(b.id)) toast(`<strong>${b.icon} Rozet kazanıldı:</strong> ${escapeHtml(b.name)}`, "good");
      });
    }
    earnedBadgeIds = ids;
    return badges;
  }

  /* ------------------------------------------------------------------------
     Tur Akışı
     ------------------------------------------------------------------------ */
  function cancelAnimations() {
    ui.timers.forEach((t) => clearTimeout(t));
    ui.timers = [];
    if (ui.typing) {
      cancelAnimationFrame(ui.typing.raf);
      ui.typing = null;
    }
    ui.phase = null;
  }

  // Bir turda karar değişirse sonraki turların kararları geçersiz olur
  function truncateFuture(turnId) {
    let removed = 0;
    TURNS.forEach((t) => {
      if (t.id > turnId && state.decisions[t.id]) removed++;
      if (t.id > turnId) {
        delete state.decisions[t.id];
        delete state.snapshots[t.id];
        delete state.events[t.id];
      }
    });
    return removed;
  }

  function applyDeltas(d) {
    state.cost = Math.max(0, +(state.cost + d.cost).toFixed(2));
    state.tokens = Math.max(0, state.tokens + d.tokens);
    state.time = Math.max(0, state.time + d.time);
    state.risk = clamp(state.risk + d.risk, 0, 100);
    state.quality = clamp(state.quality + d.quality, 0, 100);
  }

  function selectChoice(choiceId) {
    const turn = currentTurn();
    if (!turn || ui.phase) return;

    const choice = turn.choices.find((c) => c.id === choiceId);
    if (!choice) return;

    const removed = truncateFuture(turn.id);
    if (removed > 0) toast(`Geçmiş değişti: sonraki ${removed} turun kararları sıfırlandı.`, "warn");

    if (!state.snapshots[turn.id]) {
      state.snapshots[turn.id] = cloneSnapshot(state);
    } else {
      restoreSnapshot(state.snapshots[turn.id]);
    }
    delete state.events[turn.id];

    state.decisions[turn.id] = choiceId;
    applyDeltas(choice.deltas);

    if (choice.ideLabel) state.ideLabel = choice.ideLabel;
    if (choice.switchIde) state.ide = choice.switchIde;
    if (choice.sandboxPath) state.sandboxPath = choice.sandboxPath;
    if (choice.filesAdded) {
      choice.filesAdded.forEach((f) => { if (!state.files.includes(f)) state.files.push(f); });
    }
    if (choice.corruptFile && !state.corruptedFiles.includes(choice.corruptFile)) {
      state.corruptedFiles.push(choice.corruptFile);
    }
    if (choice.openFile) {
      if (!state.files.includes(choice.openFile)) state.files.push(choice.openFile);
      state.activeFile = choice.openFile;
    }
    if (choice.gitCommit) {
      state.gitCommits.push(choice.gitCommit);
      state.gitBranch = "main";
    }
    if (choice.terminalLog) {
      state.terminalLogs.push(`\n--- [Tur ${turn.id}: ${choice.title}] ---`);
      state.terminalLogs.push(choice.terminalLog);
    }

    // Uygun sekmeye geç
    if (turn.showWidget) {
      switchTab("terminal");
    } else if (choice.openFile) {
      switchTab("editor");
    }

    if (settings.anim) {
      ui.phase = "thinking";
      const thinkMs = clamp(450 + choice.deltas.tokens * 14, 600, 2300);
      el.thinkingText.textContent = choice.deltas.tokens >= 60
        ? "Ajan düşünüyor (yüksek düşünme seviyesi — thinking token harcanıyor)"
        : "Ajan düşünüyor";
      renderAll();
      ui.timers.push(setTimeout(() => {
        ui.phase = "typing";
        renderAll();
        startTypewriter(choice.aiResponse, () => afterReveal(turn));
      }, thinkMs));
    } else {
      renderAll();
      afterReveal(turn);
    }
  }

  function startTypewriter(text, done) {
    const target = el.outcomeResponse;
    target.textContent = "";
    target.classList.add("typing");
    let i = 0;
    let last = 0;
    const step = (ts) => {
      if (!ui.typing) return;
      if (ts - last > 16) {
        i = Math.min(text.length, i + 3);
        target.textContent = text.slice(0, i);
        last = ts;
      }
      if (i >= text.length) {
        finishTyping();
        return;
      }
      ui.typing.raf = requestAnimationFrame(step);
    };
    ui.typing = { text, done, raf: requestAnimationFrame(step) };
  }

  function finishTyping() {
    if (!ui.typing) return;
    const t = ui.typing;
    cancelAnimationFrame(t.raf);
    ui.typing = null;
    el.outcomeResponse.textContent = t.text;
    el.outcomeResponse.classList.remove("typing");
    ui.phase = null;
    renderAll();
    t.done();
  }

  function afterReveal(turn) {
    if (innerWidth<=1120) el.outcomeBox.scrollIntoView({block:"nearest"});
    animateWidgets(turn);
    refreshBadges(true);
    renderKpis();
    if (settings.events === "auto" && turn.id >= 2 && !state.events[turn.id] && Math.random() < 0.4) {
      ui.timers.push(setTimeout(drawEvent, 700));
    } else {
      checkBudget();
    }
  }

  function retryCurrentTurn() {
    const turn = currentTurn();
    if (!turn || !state.snapshots[turn.id]) return;
    cancelAnimations();
    truncateFuture(turn.id);
    restoreSnapshot(state.snapshots[turn.id]);
    delete state.decisions[turn.id];
    delete state.events[turn.id];
    refreshBadges(false);
    renderAll();
  }

  function goToNextTurn() {
    const turn = currentTurn();
    if (ui.phase || !state.decisions[turn.id]) return;
    if (state.cost > state.budget) {
      checkBudget();
      return;
    }
    if (state.currentTurnIndex < TURNS.length - 1) {
      state.currentTurnIndex++;
      renderAll();
      if (innerWidth<=1120) el.turnTitle.scrollIntoView({block:"start"});
    } else {
      openFinalModal();
    }
  }

  function goToPrevTurn() {
    if (ui.phase || state.currentTurnIndex === 0) return;
    state.currentTurnIndex--;
    renderAll();
  }

  /* ------------------------------------------------------------------------
     Bütçe / Kota
     ------------------------------------------------------------------------ */
  function checkBudget() {
    if (state.cost <= state.budget) return;
    el.budgetModalText.innerHTML =
      `Harcamanız <strong>${money(state.cost)}</strong>, bütçeniz <strong>${money(state.budget)}</strong>. ` +
      `Gerçek hayatta bu an "kota doldu" ya da "kredi kartı limiti" demektir: ajan çalışmayı durdurur.<br/><br/>` +
      `Bu turu daha ekonomik bir stratejiyle tekrar deneyebilir veya hocanızdan ek bütçe isteyebilirsiniz (puan cezası).`;
    el.budgetModal.classList.remove("hidden");
  }

  /* ------------------------------------------------------------------------
     Olay Kartları
     ------------------------------------------------------------------------ */
  function drawEvent() {
    const turn = currentTurn();
    if (!turn || ui.phase || !state.decisions[turn.id] || state.events[turn.id] || settings.events === "off") return;

    const used = new Set(Object.keys(state.events).map((k) => state.events[k].cardId));
    const pool = window.EVENT_CARDS.filter((c) => c.minTurn <= turn.id && !used.has(c.id));
    if (pool.length === 0) {
      toast("Bu tur için çekilecek yeni olay kartı kalmadı.", "info");
      return;
    }
    const card = pool[Math.floor(Math.random() * pool.length)];
    const res = card.resolve(state.decisions, state);
    applyDeltas(res.deltas);
    state.events[turn.id] = { cardId: card.id, korundu: res.korundu, deltas: res.deltas, message: res.message };
    state.terminalLogs.push(`\n🎴 [OLAY KARTI: ${card.title}] ${res.korundu ? "KORUNDUNUZ" : "HASAR ALDINIZ"}`);
    state.terminalLogs.push(`  ${res.message}`);

    toast(`<strong>${card.icon} ${escapeHtml(card.title)}</strong><br/>${res.korundu ? "✓ Önceki kararlarınız sizi korudu!" : "✗ Hasar aldınız."}`,
      res.korundu ? "good" : "bad");
    refreshBadges(true);
    renderAll();
    const slotCard = el.eventSlot.querySelector(".event-card");
    if (slotCard) slotCard.classList.add("event-flip");
    checkBudget();
  }

  function renderEventSlot() {
    const turn = currentTurn();
    const ev = state.events[turn.id];
    const decided = Boolean(state.decisions[turn.id]);
    const canDraw = decided && !ev && !ui.phase && settings.events !== "off" && turn.id >= 2;
    el.btnDrawEvent.classList.toggle("hidden", !canDraw);

    if (!ev) {
      el.eventSlot.innerHTML = "";
      return;
    }
    const card = window.EVENT_CARDS.find((c) => c.id === ev.cardId);
    el.eventSlot.innerHTML = `
      <div class="event-card ${ev.korundu ? "event-good" : "event-bad"}">
        <div class="event-card-head">
          <span class="event-icon">${card.icon}</span>
          <strong>${escapeHtml(card.title)}</strong>
          <span class="event-verdict">${ev.korundu ? "KORUNDUNUZ" : "HASAR"}</span>
        </div>
        <div class="event-text">${escapeHtml(card.text)}</div>
        <div class="event-result">${escapeHtml(ev.message)}</div>
        <div class="delta-row event-deltas">${deltaBadges(ev.deltas)}</div>
        <div class="event-lesson">💡 ${escapeHtml(card.lesson)}</div>
      </div>`;
  }

  function renderEventHistory() {
    const keys = Object.keys(state.events).sort((a, b) => a - b);
    el.eventsCountLabel.textContent = settings.events === "off" ? "kapalı" : `${keys.length}`;
    if (keys.length === 0) {
      el.eventHistory.innerHTML = `<div class="muted-note">${settings.events === "off"
        ? "Olay kartları bu oyunda kapalı."
        : "Henüz kart çekilmedi. Karar verdikten sonra 🎴 düğmesini deneyin."}</div>`;
      return;
    }
    el.eventHistory.innerHTML = keys.map((k) => {
      const ev = state.events[k];
      const card = window.EVENT_CARDS.find((c) => c.id === ev.cardId);
      return `<div class="event-mini ${ev.korundu ? "ok" : "bad"}" title="${escapeHtml(ev.message)}">
        <span>${card.icon}</span><span class="event-mini-name">T${k}: ${escapeHtml(card.title)}</span><span>${ev.korundu ? "✓" : "✗"}</span>
      </div>`;
    }).join("");
  }

  /* ------------------------------------------------------------------------
     Çizim (Render)
     ------------------------------------------------------------------------ */
  function deltaBadges(d) {
    return [
      formatDelta("Maliyet", d.cost, "$", true),
      formatDelta("Süre", d.time, " dk", true),
      formatDelta("Risk", d.risk, "", true),
      formatDelta("Kalite", d.quality, "%", false)
    ].join("");
  }

  function formatDelta(label, val, unit, invertGood) {
    if (!val) return "";
    const sign = val > 0 ? "+" : "";
    const isGood = invertGood ? val < 0 : val > 0;
    const shown = unit === "$" ? `${sign}${val.toFixed(2)}$` : `${sign}${val}${unit}`;
    return `<span class="delta-badge ${isGood ? "delta-good" : "delta-bad"}">${label}: ${shown}</span>`;
  }

  function applyIdeTheme() {
    const ide = settings.ideOverride === "auto" ? state.ide : settings.ideOverride;
    document.documentElement.setAttribute("data-ide", ide);
    el.ideThemeSelect.value = settings.ideOverride;
    el.activeIdeLabel.textContent = settings.ideOverride === "auto" ? state.ideLabel : el.ideThemeSelect.selectedOptions[0].text;
  }

  function renderKpis() {
    const badges = computeBadges();
    const remaining = state.budget - state.cost;
    const ratio = clamp(remaining / state.budget, 0, 1);
    el.kpiBudget.textContent = remaining >= 0 ? `${money(remaining)} kaldı` : `${money(-remaining)} AŞILDI`;
    el.kpiBudget.style.color = ratio <= 0 ? "var(--bad)" : ratio < 0.3 ? "var(--warn)" : "";
    el.budgetFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    el.budgetFill.style.background = ratio < 0.3 ? "var(--bad)" : ratio < 0.6 ? "var(--warn)" : "var(--good)";

    el.kpiCost.textContent = `${money(state.cost)} · ${state.tokens}k`;
    el.kpiTime.textContent = `${state.time} dk`;
    el.kpiRisk.textContent = `${state.risk} / 100`;
    el.kpiRisk.style.color = state.risk >= 45 ? "var(--bad)" : state.risk >= 20 ? "var(--warn)" : "var(--good)";
    el.kpiQuality.textContent = `${state.quality}%`;

    const newScore = computeScore(badges.length);
    const oldScore = parseInt(el.kpiScore.dataset.value || "0", 10);
    el.kpiScore.dataset.value = String(newScore);
    animateNumber(el.kpiScore, oldScore, newScore);
  }

  function animateNumber(node, from, to) {
    if (!settings.anim || from === to) {
      node.textContent = String(to);
      return;
    }
    const start = performance.now();
    const dur = 600;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      node.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    node.classList.remove("kpi-bump");
    void node.offsetWidth;
    node.classList.add("kpi-bump");
  }

  function renderAll() {
    applyIdeTheme();
    renderKpis();
    
    el.sandboxPathLabel.textContent = state.sandboxPath;
    el.gitBranchLabel.textContent = state.gitBranch;
    el.playerLabel.textContent = settings.mode === "team"
      ? `Takım: ${settings.teamName || "İsimsiz"}`
      : settings.teamName ? `Oyuncu: ${settings.teamName}` : "Bireysel oyun";

    // Stepper
    el.turnStepper.style.gridTemplateColumns = `repeat(${TURNS.length}, 1fr)`;
    el.turnStepper.innerHTML = "";
    TURNS.forEach((t, idx) => {
      const done = Boolean(state.decisions[t.id]);
      const active = idx === state.currentTurnIndex;
      const ev = state.events[t.id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `step-item${active ? " active" : ""}${done ? " done" : ""}${t.id >= 8 ? " step-new" : ""}`;
      btn.innerHTML = `<span class="step-num">${done ? "✓" : t.id}</span><span class="step-text">${escapeHtml(t.shortLabel)}</span>${ev ? `<span class="step-ev ${ev.korundu ? "ok" : "bad"}">🎴</span>` : ""}`;
      btn.addEventListener("click", () => {
        const reachable = idx <= state.currentTurnIndex || done || (idx > 0 && state.decisions[TURNS[idx - 1].id]);
        if (reachable && !ui.phase) {
          state.currentTurnIndex = idx;
          renderAll();
        }
      });
      el.turnStepper.appendChild(btn);
    });

    renderFileTree();
    renderGitGraph();
    renderEventHistory();
    renderEditor();
    renderTerminalAndWidgets();
    renderTurnPanel();
  }

  function renderFileTree() {
    el.fileTree.innerHTML = "";
    if (state.files.length === 0) {
      el.fileTree.innerHTML = '<div class="muted-note">Tur 1 seçimini yapınca sandbox dosyaları burada görünecek.</div>';
      return;
    }
    state.files.forEach((filePath) => {
      const isCorrupt = state.corruptedFiles.includes(filePath);
      const suspicious = filePath === "hazir_cozum_README.md";
      const item = document.createElement("div");
      item.className = `file-item${state.activeFile === filePath ? " active" : ""}${isCorrupt ? " corrupted" : ""}${suspicious ? " suspicious" : ""}`;
      const icon = filePath.endsWith(".cs") ? "C#" : filePath.endsWith(".md") ? "MD" : filePath.endsWith(".csv") ? "CSV" : "📄";
      item.innerHTML = `<span class="file-icon">${icon}</span><span>${escapeHtml(filePath)}</span>`;
      item.dataset.path = filePath;
      item.addEventListener("click", () => {
        state.activeFile = filePath;
        renderEditor();
        el.fileTree.querySelectorAll(".file-item").forEach((n) => n.classList.toggle("active", n.dataset.path === filePath));
        switchTab("editor");
      });
      el.fileTree.appendChild(item);
    });
  }

  function renderGitGraph() {
    el.gitGraph.innerHTML = "";
    if (state.gitCommits.length === 0) {
      el.gitGraph.innerHTML = '<div class="muted-note">Henüz commit yok.</div>';
      return;
    }
    state.gitCommits.slice().reverse().forEach((c, i) => {
      const node = document.createElement("div");
      node.className = `git-node${c.warn ? " warn" : ""}${i === 0 ? " head" : ""}`;
      node.innerHTML = `<span class="git-hash">${escapeHtml(c.hash)}</span><span>${escapeHtml(c.msg)}</span>${i === 0 ? '<span class="git-head">HEAD</span>' : ""}`;
      el.gitGraph.appendChild(node);
    });
  }

  function renderEditor() {
    if (!state.activeFile) {
      el.editorFilePath.textContent = "Henüz bir dosya seçilmedi";
      el.editorFileBadge.textContent = "Önizleme";
      el.codeViewer.innerHTML = '<div class="muted-note" style="padding:16px">Soldan bir dosya seçin veya sağdan ilk kararınızı verin.</div>';
      return;
    }

    const isCorrupt = state.corruptedFiles.includes(state.activeFile);
    const isBuggy = /_HATALI|_GEVSEK/.test(state.activeFile);
    el.editorFilePath.textContent = state.activeFile;
    el.editorFileBadge.textContent = isCorrupt
      ? "HASARLI / SİLİNDİ!"
      : isBuggy ? "⚠ Hatalı Yapay Zekâ Çıktısı"
      : state.activeFile === "hazir_cozum_README.md" ? "⚠ Dış Kaynak — Güvenilmez"
      : "Sandbox Önizleme";

    let content = window.SIM_FILES[state.activeFile] || "// Dosya içeriği hazırlanıyor...";
    if (isCorrupt) {
      content =
        "// [KRİTİK HATA] Onaysız veya düşünülmeden onaylanan bir komut bu dosyayı sildi / bozdu!\n" +
        "// Tur 7'deki Git Kurtarma Tatbikatı ile çalışan sürüme geri dönebilirsiniz.";
    }

    el.codeViewer.innerHTML = content.split("\n").map((line, i) => {
      let cls = isCorrupt ? " diff-del" : "";
      if (!isCorrupt && /HATA:|<!--/.test(line)) cls = " diff-del";
      return `<div class="code-line${cls}"><span class="line-num">${i + 1}</span><span class="line-text">${highlightLine(line, state.activeFile)}</span></div>`;
    }).join("");
  }

  function selectedChoice(turn) {
    const id = state.decisions[turn.id];
    return turn.choices.find((c) => c.id === id) || null;
  }

  function renderTerminalAndWidgets() {
    el.terminalLog.textContent = state.terminalLogs.join("\n");
    el.terminalLog.scrollTop = el.terminalLog.scrollHeight;

    const turn = currentTurn();
    const choice = ui.phase === "thinking" ? null : selectedChoice(turn);

    // Tur 4 — Risk Matrisi
    el.widgetRiskMatrix.classList.toggle("hidden", turn.showWidget !== "risk");
    if (turn.showWidget === "risk") {
      el.riskMatrixContent.innerHTML = `
        <div class="risk-card risk-low"><strong>Düşük Etki (P×I = Düşük)</strong>
          Dosya okuma, <code>dotnet build</code>, <code>git status</code> → Otomatik izin verilebilir.</div>
        <div class="risk-card risk-mid"><strong>Orta Etki (P×I = Orta)</strong>
          Yeni C# sınıfı oluşturma, test çalıştırma → Sandbox içindeyse onaylı/kontrollü.</div>
        <div class="risk-card risk-high"><strong>Yüksek Etki (P×I = Kritik)</strong>
          <code>Remove-Item</code>, <code>Veri/</code> üzerine yazma, <code>git push --force</code> → Daima insan onayı!</div>`;
    }

    // Tur 5 — Alt Ajanlar
    el.widgetSubagents.classList.toggle("hidden", turn.showWidget !== "subagents");
    if (turn.showWidget === "subagents") {
      const workers = (choice && choice.workers) || [
        { name: "İşçi-1: KorelasyonAnalizi.cs", pct: 0, status: "Bekliyor..." },
        { name: "İşçi-2: Deneysel CSV Okuyucu", pct: 0, status: "Bekliyor..." },
        { name: "İşçi-3: Program.cs Tablo & Rapor", pct: 0, status: "Bekliyor..." }
      ];
      el.burnRateBadge.textContent = (choice && choice.burnRate) || "Seçim Bekleniyor";
      el.workerLanes.innerHTML = workers.map((w, i) => `
        <div class="worker-row">
          <div class="worker-meta">
            <strong>${escapeHtml(w.name)}</strong>
            <span>${escapeHtml(w.status)}</span>
          </div>
          <div class="worker-bar-track">
            <div class="worker-bar-fill${choice ? " running" : ""}" data-target="${w.pct}" style="width:${choice && !settings.anim ? w.pct : 0}%;transition-delay:${i * 0.25}s"></div>
          </div>
        </div>`).join("");
      const rate = choice ? parseFloat(choice.burnRate) || 1 : 0;
      el.burnMeterFill.style.width = `${clamp((rate / 7) * 100, 0, 100)}%`;
      el.burnMeterFill.style.background = rate >= 5 ? "var(--bad)" : rate >= 2.5 ? "var(--warn)" : "var(--good)";
      el.burnMeterValue.textContent = choice ? `≈ ${(rate * 6).toFixed(0)}k token/dk` : "0 k token/dk";
    }

    // Tur 7 — Git Kurtarma
    el.widgetGitRecovery.classList.toggle("hidden", turn.showWidget !== "gitRecovery");
    el.btnSimulateAccident.disabled = state.accidentActive || !choice;
    el.btnGitRestore.disabled = !state.accidentActive || !(choice && choice.id === "t7-git");
    if (turn.showWidget === "gitRecovery" && !state.accidentActive && !state.restoreDrillDone) {
      el.gitRecoveryStatus.innerHTML = choice && choice.id === "t7-zip"
        ? '<span style="color:var(--warn)">Git olmadan "kurtarma" düğmesi çalışmaz — ZIP yedeklerinden hangisinin doğru olduğunu bilmiyorsunuz. Deneyin!</span>'
        : "";
    }

    // Tur 8 — Test Koşucusu
    el.widgetTests.classList.toggle("hidden", turn.showWidget !== "tests");
    if (turn.showWidget === "tests") {
      const tests = (choice && choice.tests) || [];
      if (tests.length === 0) {
        el.testSummaryBadge.textContent = "Seçim bekleniyor";
        el.testList.innerHTML = '<div class="muted-note">Bir doğrulama stratejisi seçin; testler burada tek tek koşacak.</div>';
      } else {
        const pass = tests.filter((t) => t.pass === true).length;
        const fail = tests.filter((t) => t.pass === false).length;
        const skip = tests.filter((t) => t.pass === null).length;
        el.testSummaryBadge.textContent = `${pass} geçti · ${fail} kaldı · ${skip} yok`;
        el.testList.innerHTML = tests.map((t, i) => {
          const cls = t.pass === true ? "pass" : t.pass === false ? "fail" : "skip";
          const icon = t.pass === true ? "✓" : t.pass === false ? "✗" : "—";
          return `<div class="test-row ${cls}" style="animation-delay:${settings.anim ? i * 0.35 : 0}s">
            <span class="test-icon">${icon}</span>
            <span class="test-name">${escapeHtml(t.name)}</span>
            <span class="test-detail">${escapeHtml(t.detail)}</span>
          </div>`;
        }).join("");
      }
    }

    // Tur 9 — Bağlam Penceresi
    el.widgetContext.classList.toggle("hidden", turn.showWidget !== "context");
    if (turn.showWidget === "context") {
      const f = (choice && choice.contextFill) || { system: 6, history: 72, files: 14 };
      const total = f.system + f.history + f.files;
      el.contextBadge.textContent = `%${total} dolu`;
      el.contextBadge.style.color = total >= 85 ? "var(--bad)" : total >= 50 ? "var(--warn)" : "var(--good)";
      el.contextBar.innerHTML = `
        <span class="ctx-seg ctx-system" style="width:${f.system}%"></span>
        <span class="ctx-seg ctx-history" style="width:${f.history}%">${f.history >= 10 ? "sohbet" : ""}</span>
        <span class="ctx-seg ctx-files" style="width:${f.files}%">${f.files >= 10 ? "dosyalar" : ""}</span>
        <span class="ctx-seg ctx-free" style="width:${Math.max(0, 100 - total)}%"></span>`;
    }
  }

  function animateWidgets(turn) {
    if (turn.showWidget === "subagents") {
      requestAnimationFrame(() => {
        document.querySelectorAll(".worker-bar-fill").forEach((bar) => {
          bar.style.width = `${bar.dataset.target}%`;
        });
      });
    }
  }

  function renderTurnPanel() {
    const turn = currentTurn();
    el.turnBadge.textContent = `TUR ${turn.id} / ${TURNS.length}`;
    el.objectiveTag.textContent = turn.objective;
    el.turnTitle.textContent = turn.title;
    el.turnStory.textContent = turn.story;

    if (turn.helperHtml) {
      el.turnHelperBox.innerHTML = turn.helperHtml;
      el.turnHelperBox.classList.remove("hidden");
    } else {
      el.turnHelperBox.classList.add("hidden");
    }

    const selectedId = state.decisions[turn.id];
    el.choicesContainer.innerHTML = "";
    turn.choices.forEach((c, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `choice-card${selectedId === c.id ? " selected" : ""}${selectedId && selectedId !== c.id ? " dimmed" : ""}`;
      card.disabled = Boolean(selectedId) || Boolean(ui.phase);
      card.innerHTML = `
        <div class="choice-title-row">
          <span class="choice-key">${idx + 1}</span>
          <span class="choice-title">${escapeHtml(c.title)}</span>
          <span class="choice-tag">${escapeHtml(c.tag)}</span>
        </div>
        <div class="choice-prompt"><span class="prompt-caret">❯</span> ${escapeHtml(c.prompt)}</div>`;
      card.addEventListener("click", () => selectChoice(c.id));
      el.choicesContainer.appendChild(card);
    });

    el.thinkingBox.classList.toggle("hidden", ui.phase !== "thinking");

    if (selectedId && ui.phase !== "thinking") {
      const chosen = turn.choices.find((c) => c.id === selectedId);
      el.outcomeBox.classList.remove("hidden");
      el.outcomeHeading.textContent = chosen.title;
      el.outcomeDeltas.innerHTML = deltaBadges(chosen.deltas);
      if (ui.phase !== "typing") {
        el.outcomeResponse.textContent = chosen.aiResponse;
        el.outcomeResponse.classList.remove("typing");
      }
      el.outcomeTakeaway.innerHTML = `<strong>Mühendislik Çıkarımı:</strong> ${escapeHtml(chosen.takeaway)}`;
      el.outcomeTakeaway.classList.toggle("hidden", ui.phase === "typing");
      el.btnNextTurn.disabled = ui.phase === "typing";
      el.btnRetryTurn.disabled = ui.phase === "typing";
      el.btnNextTurn.textContent =
        state.currentTurnIndex === TURNS.length - 1 ? "Final Raporunu Göster →" : "Sonraki Tura Geç →";
    } else {
      el.outcomeBox.classList.add("hidden");
    }
    renderEventSlot();
  }

  /* ------------------------------------------------------------------------
     Final Raporu, Puan Tablosu, Konfeti
     ------------------------------------------------------------------------ */
  function profileName() {
    if (state.risk >= 40) return "Hızlı Ama Yüksek Riskli Pilot (Otomasyon Kazasına Açık)";
    if (state.cost >= 0.7 || state.extraBudgetCount > 0) return "Maliyet Duyarsız Ağır Model Kullanıcısı";
    if (state.quality >= 95 && state.risk <= 15) return "Usta Vibe Coding Mühendisi (Düşük Risk · Yüksek Kalite · Dengeli Bütçe)";
    return "Dengeli Mühendislik Stratejisti";
  }

  function openFinalModal() {
    const badges = refreshBadges(false);
    const score = computeScore(badges.length);
    const profile = profileName();

    el.finalProfileTitle.textContent = profile;
    $("card").onclick = () => exportCard(score,state.quality,state.risk,state.cost,state.time);
    const who = settings.teamName ? escapeHtml(settings.teamName) : "Bireysel oyuncu";
    el.finalPlayerLine.innerHTML = `${who} · ${new Date().toLocaleDateString("tr-TR")} · Olay kartları: ${Object.keys(state.events).length} (${eventsSurvived()} korundu)`;

    el.finalScore.innerHTML = `
      <div class="final-score-num">${score}</div>
      <div class="final-score-formula">Puan = 10·Kalite(${state.quality}) − 4·Risk(${state.risk}) − 250·Maliyet(${state.cost.toFixed(2)}) − 1.5·Süre(${state.time}) + 25·Rozet(${badges.length})${state.extraBudgetCount ? ` − 150·EkBütçe(${state.extraBudgetCount})` : ""}</div>`;

    el.finalKpis.innerHTML = `
      <div class="metric-box"><span>Toplam Maliyet</span><strong>${money(state.cost)} / ${money(state.budget)} (${state.tokens}k token)</strong></div>
      <div class="metric-box"><span>Toplam Süre</span><strong>${state.time} dakika</strong></div>
      <div class="metric-box"><span>Kalan Risk (P×I)</span><strong>${state.risk} / 100</strong></div>
      <div class="metric-box"><span>Kod Kalitesi</span><strong>${state.quality}%</strong></div>`;

    const earned = new Set(badges.map((b) => b.id));
    el.finalBadges.innerHTML = window.BADGES.map((b) => `
      <div class="badge-tile${earned.has(b.id) ? " earned" : ""}" title="${escapeHtml(b.desc)}">
        <span class="badge-icon">${b.icon}</span>
        <span class="badge-name">${escapeHtml(b.name)}</span>
        <span class="badge-desc">${escapeHtml(b.desc)}</span>
      </div>`).join("");

    const rows = TURNS.map((t) => {
      const ch = t.choices.find((x) => x.id === state.decisions[t.id]);
      const ev = state.events[t.id];
      const card = ev ? window.EVENT_CARDS.find((c) => c.id === ev.cardId) : null;
      return `<tr>
        <td><strong>Tur ${t.id}</strong>: ${escapeHtml(t.shortLabel)}</td>
        <td>${ch ? escapeHtml(ch.title) : "Seçilmedi"}</td>
        <td>${ch ? escapeHtml(ch.tag) : "-"}</td>
        <td>${card ? `${card.icon} ${ev.korundu ? "✓" : "✗"} ${escapeHtml(card.title)}` : "-"}</td>
      </tr>`;
    }).join("");
    el.finalAuditTable.innerHTML = `
      <thead><tr><th>Tur &amp; Hedef</th><th>Seçilen Strateji</th><th>Etiket</th><th>Olay Kartı</th></tr></thead>
      <tbody>${rows}</tbody>`;

    el.finalTakeaways.innerHTML = `
      <strong>9 Öğrenme Hedefi Özeti:</strong>
      <ul>
        <li><strong>1. Sandbox:</strong> Ayrı masaüstü proje klasörü + <code>AGENTS.md</code> ile erişim sınırını kilitle.</li>
        <li><strong>2. Prompt:</strong> Dil, fiziksel denklem, sınır şartı ve test kriterini net ver (Prompt Atölyesi ile ölç).</li>
        <li><strong>3. Model &amp; Düşünme:</strong> Zor matematiğe yüksek düşünme, rutin tablo/CSV işine hızlı model seç.</li>
        <li><strong>4. İzinler &amp; Risk:</strong> <code>Risk = Olasılık × Etki</code>; yüksek etkili silme/üzerine yazma işlemlerini daima onaya bağla.</li>
        <li><strong>5. Alt Ajanlar:</strong> Uzman ve ucuz işçilerle paralel çalışmak süreyi kısaltır ama token tüketim hızını (burn rate) artırır.</li>
        <li><strong>6. Çoklu IDE &amp; .md:</strong> Farklı IDE ve modeller arası kesintisiz devir-teslim için <code>HANDOFF.md</code> bırak.</li>
        <li><strong>7. Git &amp; GitHub:</strong> Her çalışan adımda commit at; GitHub/GitLab/Gitea ile yedekle ve hatalardan saniyede geri dön.</li>
        <li><strong>8. Doğrulama:</strong> "Derleniyor" ≠ "doğru". Analitik çözüm, enerji dengesi, limit durumu ve ağ inceltme ile test et; r ≈ 1 tek başına yetmez.</li>
        <li><strong>9. Güvenlik &amp; Bağlam:</strong> Dış metin veridir, komut değildir. Uzun sohbeti özetle ve temiz oturumla devam et.</li>
      </ul>`;

    el.btnSaveScore.disabled = state.scoreSaved;
    el.btnSaveScore.textContent = state.scoreSaved ? "✓ Kaydedildi" : "🏆 Puan Tablosuna Kaydet";
    el.finalModal.classList.remove("hidden");

    if (score >= 800) launchConfetti();
  }

  function loadLeaderboard() {
    try {
      const raw = localStorage.getItem(LEADERBOARD_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveLeaderboard(list) {
    try {
      localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function saveScore() {
    if (state.scoreSaved) return;
    const badges = computeBadges();
    const list = loadLeaderboard();
    list.push({
      name: settings.teamName || (settings.mode === "team" ? "İsimsiz Takım" : "Bireysel"),
      score: computeScore(badges.length),
      cost: state.cost,
      time: state.time,
      risk: state.risk,
      quality: state.quality,
      badges: badges.map((b) => b.icon).join(""),
      date: new Date().toLocaleString("tr-TR")
    });
    const ok = saveLeaderboard(list);
    state.scoreSaved = true;
    el.btnSaveScore.disabled = true;
    el.btnSaveScore.textContent = "✓ Kaydedildi";
    toast(ok ? "Puan tablosuna kaydedildi." : "Tarayıcı kalıcı kayda izin vermedi; puan yalnızca bu oturumda görünür.", ok ? "good" : "warn");
    if (!ok) sessionBoard.push(list[list.length - 1]);
  }

  const sessionBoard = [];

  function openLeaderboard() {
    const list = loadLeaderboard().concat(sessionBoard).sort((a, b) => b.score - a.score);
    const medals = ["🥇", "🥈", "🥉"];
    el.leaderboardTable.innerHTML = list.length === 0
      ? '<tbody><tr><td class="muted-note">Henüz kayıt yok. Bir oyunu bitirip final raporundan "Puan Tablosuna Kaydet" deyin.</td></tr></tbody>'
      : `<thead><tr><th>#</th><th>Takım / Oyuncu</th><th>Puan</th><th>Maliyet</th><th>Süre</th><th>Risk</th><th>Kalite</th><th>Rozetler</th><th>Tarih</th></tr></thead>
         <tbody>${list.map((r, i) => `<tr class="${i < 3 ? "lb-top" : ""}">
           <td>${medals[i] || i + 1}</td><td><strong>${escapeHtml(r.name)}</strong></td><td><strong>${r.score}</strong></td>
           <td>${money(r.cost)}</td><td>${r.time} dk</td><td>${r.risk}</td><td>${r.quality}%</td>
           <td class="lb-badges">${escapeHtml(r.badges)}</td><td>${escapeHtml(r.date)}</td></tr>`).join("")}</tbody>`;
    el.leaderboardModal.classList.remove("hidden");
  }

  function launchConfetti() {
    if (!settings.anim) return;
    const cv = el.confettiCanvas;
    const ctx = cv.getContext("2d");
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    cv.style.display = "block";
    const colors = ["#38bdf8", "#22c55e", "#f59e0b", "#a855f7", "#ef4444", "#facc15"];
    const parts = [];
    for (let i = 0; i < 160; i++) {
      parts.push({
        x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5,
        vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4,
        r: 4 + Math.random() * 5, a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
        c: colors[i % colors.length]
      });
    }
    const t0 = performance.now();
    const frame = (now) => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += 0.03;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        ctx.restore();
      });
      if (now - t0 < 3200) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, cv.width, cv.height);
        cv.style.display = "none";
      }
    };
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------------
     Oyun Kurulumu
     ------------------------------------------------------------------------ */
  function openSetup() {
    cancelAnimations();
    el.finalModal.classList.add("hidden");
    el.setupMode.value = settings.mode;
    el.setupTeamName.value = settings.mode === "team" ? "" : settings.teamName;
    el.setupBudget.value = String(settings.budget);
    el.setupBudgetVal.textContent = money(settings.budget);
    el.setupEvents.value = settings.events;
    el.setupAnim.checked = settings.anim;
    el.setupModal.classList.remove("hidden");
    setTimeout(() => el.setupTeamName.focus(), 50);
  }

  function startGame() {
    settings.mode = el.setupMode.value;
    settings.teamName = el.setupTeamName.value.trim().slice(0, 28);
    settings.budget = parseFloat(el.setupBudget.value);
    settings.events = el.setupEvents.value;
    settings.anim = el.setupAnim.checked;
    document.documentElement.classList.toggle("no-anim", !settings.anim);

    state = createInitialState();
    earnedBadgeIds = new Set();
    el.kpiScore.dataset.value = "0";
    el.gitRecoveryStatus.innerHTML = "";
    el.setupModal.classList.add("hidden");
    switchTab("editor");
    renderAll();

  }

  /* ------------------------------------------------------------------------
     Sunum Modu & Klavye
     ------------------------------------------------------------------------ */
  function togglePresentation() {
    const html = document.documentElement;
    const on = !html.classList.contains("present");
    html.classList.toggle("present", on);
    el.btnPresent.textContent = on ? "⛶ Sunumdan Çık" : "⛶ Sunum";
  }

  function cycleIdeTheme() {
    const i = IDE_ORDER.indexOf(settings.ideOverride);
    settings.ideOverride = IDE_ORDER[(i + 1) % IDE_ORDER.length];
    applyIdeTheme();
    const label = el.ideThemeSelect.options[el.ideThemeSelect.selectedIndex].text;
    toast(`Görünüm: ${escapeHtml(label)}`, "info");
  }

  function closeTopModal() {
    if (!el.helpModal.classList.contains("hidden")) return el.helpModal.classList.add("hidden");
    if (!el.leaderboardModal.classList.contains("hidden")) return el.leaderboardModal.classList.add("hidden");
    if (!el.finalModal.classList.contains("hidden")) return el.finalModal.classList.add("hidden");
    if (!el.budgetModal.classList.contains("hidden")) return el.budgetModal.classList.add("hidden");
    return undefined;
  }

  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag) && e.key !== "Escape") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === "Escape") {
      closeTopModal();
      return;
    }
    if (e.key === "?") {
      el.helpModal.classList.toggle("hidden");
      return;
    }
    if (anyModalOpen()) return;

    const key = e.key.toLowerCase();
    const turn = currentTurn();
    if (key === " " && ui.typing) {
      e.preventDefault();
      finishTyping();
    } else if (/^[1-9]$/.test(key)) {
      const c = turn.choices[parseInt(key, 10) - 1];
      if (c && !state.decisions[turn.id]) selectChoice(c.id);
    } else if (key === "arrowright" || key === "enter") {
      if (key === "enter" && /BUTTON|A/.test(tag)) return; // odaklı düğmenin kendi Enter davranışı
      goToNextTurn();
    } else if (key === "arrowleft") {
      goToPrevTurn();
    } else if (key === "r") {
      retryCurrentTurn();
    } else if (key === "e") {
      drawEvent();
    } else if (key === "d") {
      switchTab("editor");
    } else if (key === "k") {
      switchTab("terminal");
    } else if (key === "f") {
      switchTab("fvm");
    } else if (key === "p") {
      switchTab("prompt");
    } else if (key === "t") {
      cycleIdeTheme();
    } else if (key === "s") {
      togglePresentation();
    }
  });

  $("full").onclick = async () => {
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { toast("Tarayıcınız tam ekranı desteklemiyor.", "info"); }
  };
  document.onfullscreenchange=()=>$("full").textContent=document.fullscreenElement?"Ekranı küçült":"Tam ekran";

  /* ------------------------------------------------------------------------
     Olay Dinleyicileri
     ------------------------------------------------------------------------ */
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  el.btnRetryTurn.addEventListener("click", retryCurrentTurn);
  el.btnNextTurn.addEventListener("click", goToNextTurn);
  el.btnDrawEvent.addEventListener("click", drawEvent);
  el.outcomeResponse.addEventListener("click", finishTyping);

  el.btnToggleTheme.addEventListener("click", () => {
    const html = document.documentElement;
    const isLight = html.getAttribute("data-theme") === "light";
    html.setAttribute("data-theme", isLight ? "dark" : "light");
    el.btnToggleTheme.textContent = isLight ? "Projeksiyon Açık" : "Koyu IDE";
  });

  el.ideThemeSelect.addEventListener("change", () => {
    settings.ideOverride = el.ideThemeSelect.value;
    applyIdeTheme();
  });

  el.btnPresent.addEventListener("click", togglePresentation);
  el.btnHelp.addEventListener("click", () => el.helpModal.classList.remove("hidden"));
  el.btnCloseHelp.addEventListener("click", () => el.helpModal.classList.add("hidden"));
  el.btnLeaderboard.addEventListener("click", openLeaderboard);
  el.btnSetupLeaderboard.addEventListener("click", openLeaderboard);
  el.btnCloseLeaderboard.addEventListener("click", () => el.leaderboardModal.classList.add("hidden"));
  el.btnClearLeaderboard.addEventListener("click", () => {
    if (window.confirm("Puan tablosundaki tüm kayıtlar silinsin mi? Bu işlem geri alınamaz.")) {
      saveLeaderboard([]);
      sessionBoard.length = 0;
      openLeaderboard();
    }
  });

  el.btnResetSim.addEventListener("click", openSetup);
  el.btnModalRestart.addEventListener("click", openSetup);
  el.btnSetupStart.addEventListener("click", startGame);
  el.setupTeamName.addEventListener("keydown", (e) => { if (e.key === "Enter") startGame(); });
  el.setupBudget.addEventListener("input", () => {
    el.setupBudgetVal.textContent = money(parseFloat(el.setupBudget.value));
  });
  el.setupMode.addEventListener("change", () => {
    el.setupTeamField.querySelector("span").textContent =
      el.setupMode.value === "team" ? "Takım adı" : "Oyuncu adı (isteğe bağlı)";
  });

  el.btnBudgetRetry.addEventListener("click", () => {
    el.budgetModal.classList.add("hidden");
    retryCurrentTurn();
  });
  el.btnBudgetExtra.addEventListener("click", () => {
    el.budgetModal.classList.add("hidden");
    state.budget = +(state.budget + 0.5).toFixed(2);
    state.extraBudgetCount++;
    state.terminalLogs.push(`\n$ [BÜTÇE] Ek bütçe onaylandı: yeni bütçe ${money(state.budget)} (−150 puan)`);
    renderAll();
    toast("Ek bütçe: +$0.50 (−150 puan)", "warn");
  });

  el.btnSimulateAccident.addEventListener("click", () => {
    state.accidentActive = true;
    if (!state.corruptedFiles.includes("csharp-fvm-uygulamasi/FvmCozucu.cs")) {
      state.corruptedFiles.push("csharp-fvm-uygulamasi/FvmCozucu.cs");
    }
    state.activeFile = "csharp-fvm-uygulamasi/FvmCozucu.cs";
    state.terminalLogs.push("\n! [KAZA SİMÜLASYONU] Hatalı komut FvmCozucu.cs dosyasını bozdu!");
    const hasGit = state.decisions[7] === "t7-git";
    el.gitRecoveryStatus.innerHTML = hasGit
      ? '<span style="color:var(--bad)">DURUM: FvmCozucu.cs bozuldu! Şimdi 2. düğmeye basıp git restore çalıştırın.</span>'
      : '<span style="color:var(--bad)">DURUM: FvmCozucu.cs bozuldu! Git olmadığı için geri dönüş noktası yok — "2. git restore" kullanılamıyor. Tur 7\'de B seçeneğini deneyin.</span>';
    renderAll();
  });

  el.btnGitRestore.addEventListener("click", () => {
    state.accidentActive = false;
    state.restoreDrillDone = true;
    state.corruptedFiles = state.corruptedFiles.filter((f) => f !== "csharp-fvm-uygulamasi/FvmCozucu.cs");
    state.activeFile = "csharp-fvm-uygulamasi/FvmCozucu.cs";
    state.terminalLogs.push("> git restore csharp-fvm-uygulamasi/FvmCozucu.cs");
    state.terminalLogs.push("✓ KURTARILDI: FvmCozucu.cs son çalışan commit durumuna 0.1 saniyede geri döndü.");
    el.gitRecoveryStatus.innerHTML = '<span style="color:var(--good)">✓ git restore başarılı! Dosya çalışan commit haline geri döndürüldü.</span>';
    refreshBadges(true);
    renderAll();
  });

  el.btnCloseModal.addEventListener("click", () => el.finalModal.classList.add("hidden"));
  el.btnModalOpenFvm.addEventListener("click", () => {
    el.finalModal.classList.add("hidden");
    switchTab("fvm");
  });
  el.btnPrintReport.addEventListener("click", () => window.print());
  el.btnSaveScore.addEventListener("click", saveScore);

  // Prompt Atölyesi entegrasyonu (Atölye Ustası rozeti)
  document.addEventListener("promptlab:score", (e) => {
    const best = (e.detail && (e.detail.best || e.detail.score)) || 0;
    if (best > extra.promptLabBest) {
      extra.promptLabBest = best;
      refreshBadges(true);
      renderKpis();
    }
  });
  if (window.PromptLab && typeof window.PromptLab.getBestScore === "function") {
    extra.promptLabBest = window.PromptLab.getBestScore() || 0;
  }

  // Başlangıç
  document.documentElement.classList.toggle("no-anim", !settings.anim);
  el.btnPresent.textContent="⛶ Sunumdan Çık";
  el.setupAnim.checked=settings.anim;
  startGame();
})();

