window.editorOverlays = (function () {
  const TOOLBAR_H = 64;

  let monacoInstance = null;
  let editorInstance = null;

  // ── Shared bubble helpers (error bubble + find bubble) ──
  function getErrorPixelPos(error) {
    if (!editorInstance || !monacoInstance) return { x: 60, y: 100 };

    const position = {
      lineNumber: error.startLineNumber,
      column: Math.max(1, error.startColumn)
    };

    const visible = editorInstance.getScrolledVisiblePosition(position);
    if (!visible) return { x: 60, y: 100 };

    return { x: visible.left, y: TOOLBAR_H + visible.top };
  }

  function placeBubble(bubble, arrow, anchor, opts) {
    const rect = bubble.getBoundingClientRect();
    const bW = rect.width  || opts.fallbackW;
    const bH = rect.height || opts.fallbackH;
    const arrowH = 10;
    const margin = 8;

    const vv = window.visualViewport;
    const keyboardTop = vv ? vv.height : window.innerHeight;
    const safeBottom = keyboardTop - margin;

    const panelLeft = Math.max(margin, Math.min(anchor.x - bW / 2, opts.rightEdge - bW - margin));

    const aboveTop = anchor.y - bH - arrowH - 4;
    const belowTop = anchor.y + 20 + arrowH;

    let panelTop;
    let arrowPointsDown;

    if (aboveTop >= opts.topBoundary + margin) {
      panelTop = aboveTop;
      arrowPointsDown = true;
    } else if (belowTop + bH <= safeBottom) {
      panelTop = belowTop;
      arrowPointsDown = false;
    } else {
      panelTop = Math.max(opts.topBoundary + margin, safeBottom - bH);
      arrowPointsDown = true;
    }

    bubble.style.left  = panelLeft + "px";
    bubble.style.top   = panelTop + "px";
    bubble.style.right = "auto";

    if (!arrow) return;

    const arrowLeft = Math.max(12, Math.min(anchor.x - panelLeft, bW - 12));
    arrow.style.bottom = "auto";
    arrow.style.left = arrowLeft + "px";
    if (arrowPointsDown) {
      arrow.style.top = bH + "px";
      arrow.style.borderTop = "10px solid " + opts.arrowColor;
      arrow.style.borderBottom = "none";
    } else {
      arrow.style.top = "-10px";
      arrow.style.borderBottom = "10px solid " + opts.arrowColor;
      arrow.style.borderTop = "none";
    }
  }

  // ── Error bubble state ──
  let currentErrors = [];
  let currentErrorIndex = 0;
  let bubbleVisible = false;

  function updateErrorIndicator() {
    const indicator = document.getElementById("error-indicator");
    if (!indicator) return;
    if (currentErrors.length > 0) {
      indicator.classList.add("has-errors");
      indicator.title = `${currentErrors.length} error${currentErrors.length > 1 ? "s" : ""}`;
    } else {
      indicator.classList.remove("has-errors");
      indicator.title = "No errors";
      hideBubble();
    }
  }

  // Warnings count as bugs only for .lang and .mcfunction files.
  const WARNING_LANGUAGES = ["mclang", "mcfunction"];
  const countsAsBug = (model, isError, isWarning) =>
    isError || (isWarning && !!model && WARNING_LANGUAGES.includes(model.getLanguageId()));

  function onMarkersChanged() {
    if (!monacoInstance || !editorInstance) return;
    const model = editorInstance.getModel();
    const allMarkers = model ? monacoInstance.editor.getModelMarkers({ resource: model.uri }) : [];

    currentErrors = allMarkers.filter((marker) => (
      countsAsBug(model, marker.severity === monacoInstance.MarkerSeverity.Error, marker.severity === monacoInstance.MarkerSeverity.Warning) &&
      !isVoidCommandNoise(Number(marker.code?.value ?? marker.code), marker.message) &&
      !isIgnored(pathOfModel(model), markerMessage(model, marker))
    ));

    currentErrorIndex = 0;
    updateErrorIndicator();
    window.keyboardToolbar?.updateUndoRedo();

    if (bubbleVisible) {
      if (currentErrors.length > 0) showBubble();
      else hideBubble();
    }
  }

  function showBubble() {
    if (currentErrors.length === 0) return;
    bubbleVisible = true;

    const error = currentErrors[currentErrorIndex];

    editorInstance.revealLineInCenter(error.startLineNumber);
    editorInstance.setPosition({ lineNumber: error.startLineNumber, column: error.startColumn });
    editorInstance.focus();

    repositionBubble();
  }

  function repositionBubble() {
    if (currentErrors.length === 0) return;

    const error     = currentErrors[currentErrorIndex];
    const bubble    = document.getElementById("error-bubble");
    const arrow     = document.getElementById("error-bubble-arrow");
    const msgEl     = document.getElementById("error-bubble-message");
    const locEl     = document.getElementById("error-bubble-location");
    const navEl     = document.getElementById("error-bubble-nav");
    const counterEl = document.getElementById("error-bubble-counter");

    if (!bubble) return;

    msgEl.textContent = error.message;
    locEl.textContent = `Line ${error.startLineNumber}, Col ${error.startColumn}`;

    if (currentErrors.length > 1) {
      navEl.style.display = "flex";
      counterEl.textContent = `${currentErrorIndex + 1} / ${currentErrors.length}`;
    } else {
      navEl.style.display = "none";
    }

    bubble.style.opacity = "0";
    bubble.classList.add("visible");

    requestAnimationFrame(() => {
      placeBubble(bubble, arrow, getErrorPixelPos(error), {
        fallbackW: 220,
        fallbackH: 80,
        topBoundary: TOOLBAR_H,
        rightEdge: window.innerWidth,
        arrowColor: "#FF4444"
      });
      bubble.style.opacity = "1";
    });
  }

  function hideBubble() {
    bubbleVisible = false;
    const bubble = document.getElementById("error-bubble");
    if (bubble) bubble.classList.remove("visible");
  }

  function toggleBubble() {
    if (bubbleVisible) {
      hideBubble();
    } else if (currentErrors.length > 0) {
      currentErrorIndex = 0;
      showBubble();
    }
  }

  function bindErrorBubble() {
    document.getElementById("error-indicator")?.addEventListener("click", toggleBubble);
    document.getElementById("error-bubble-close")?.addEventListener("click", hideBubble);

    document.getElementById("error-nav-prev")?.addEventListener("click", () => {
      if (currentErrors.length === 0) return;
      currentErrorIndex = (currentErrorIndex - 1 + currentErrors.length) % currentErrors.length;
      showBubble();
    });

    document.getElementById("error-nav-next")?.addEventListener("click", () => {
      if (currentErrors.length === 0) return;
      currentErrorIndex = (currentErrorIndex + 1) % currentErrors.length;
      showBubble();
    });

    document.addEventListener("click", (e) => {
      const bubble = document.getElementById("error-bubble");
      const indicatorEl = document.getElementById("error-indicator");
      if (!bubble || !indicatorEl) return;
      if (!bubble.contains(e.target) && !indicatorEl.contains(e.target)) {
        hideBubble();
      }
    });
  }

  // ── Find / Replace ──
  let findMatches = [];
  let findCurrentIndex = 0;
  let findBubbleVisible = false;

  function isFindFieldFocused() {
    const active = document.activeElement;
    return !!active && (active.id === "find-input" || active.id === "replace-input");
  }

  function hideFindBubble() {
    findBubbleVisible = false;
    const bubble = document.getElementById("find-bubble");
    if (bubble) bubble.classList.remove("visible");
  }

  function positionFindBubble(matchPos, skipFade) {
    const bubble = document.getElementById("find-bubble");
    const arrow  = document.getElementById("find-bubble-arrow");
    if (!bubble) return;

    if (!matchPos) {
      hideFindBubble();
      return;
    }

    findBubbleVisible = true;

    if (!skipFade) bubble.style.opacity = "0";
    bubble.classList.add("visible");

    const applyPosition = () => {
      const vv = window.visualViewport;
      const visibleWidth = vv ? vv.width : window.innerWidth;
      const visibleLeft  = vv ? vv.offsetLeft : 0;

      const dropdown = document.getElementById("find-dropdown");
      const dropdownVisible = dropdown && dropdown.classList.contains("visible");

      placeBubble(bubble, arrow, matchPos, {
        fallbackW: 200,
        fallbackH: 60,
        topBoundary: dropdownVisible ? dropdown.getBoundingClientRect().bottom : TOOLBAR_H,
        rightEdge: visibleLeft + visibleWidth,
        arrowColor: "#9D80FF"
      });

      if (!skipFade) bubble.style.opacity = "1";
    };

    if (skipFade) applyPosition();
    else requestAnimationFrame(applyPosition);
  }

  function getMatchPixelPos(match) {
    return getErrorPixelPos({
      startLineNumber: match.range.startLineNumber,
      startColumn: match.range.startColumn
    });
  }

  function repositionFindBubbleForScroll() {
    if (!findBubbleVisible || findMatches.length === 0) return;
    positionFindBubble(getMatchPixelPos(findMatches[findCurrentIndex]), true);
  }

  function revealFindMatch() {
    if (!editorInstance || findMatches.length === 0) return;
    const match = findMatches[findCurrentIndex];

    editorInstance.revealLineInCenter(match.range.startLineNumber);
    editorInstance.setSelection(match.range);

    const counterEl = document.getElementById("find-bubble-counter");
    if (counterEl) counterEl.textContent = `${findCurrentIndex + 1}/${findMatches.length}`;

    const showNav = findMatches.length > 1;
    const prevBtn = document.getElementById("find-nav-prev");
    const nextBtn = document.getElementById("find-nav-next");
    if (prevBtn) prevBtn.style.display = showNav ? "flex" : "none";
    if (nextBtn) nextBtn.style.display = showNav ? "flex" : "none";

    requestAnimationFrame(() => {
      positionFindBubble(getMatchPixelPos(match));
    });
  }

  function updateFindMatches(preserveIndex) {
    const findInput = document.getElementById("find-input");
    const model = editorInstance?.getModel();
    if (!model || !findInput) return;

    const query = findInput.value;
    if (!query) {
      findMatches = [];
      hideFindBubble();
      return;
    }

    findMatches = model.findMatches(query, false, false, false, null, false, 1000) || [];

    if (findMatches.length === 0) {
      hideFindBubble();
      return;
    }

    if (!preserveIndex || findCurrentIndex >= findMatches.length) {
      findCurrentIndex = 0;
    }

    revealFindMatch();
  }

  function performReplace() {
    if (!editorInstance || findMatches.length === 0) return;
    const replaceInput = document.getElementById("replace-input");
    const replaceText  = replaceInput ? replaceInput.value : "";
    const match = findMatches[findCurrentIndex];

    editorInstance.pushUndoStop();
    editorInstance.executeEdits("find-replace", [{
      range: match.range,
      text: replaceText
    }]);
    editorInstance.pushUndoStop();
    window.keyboardToolbar?.updateUndoRedo();

    updateFindMatches(true);
  }

  function performReplaceAll() {
    const model = editorInstance?.getModel();
    const query = document.getElementById("find-input")?.value;
    if (!model || !query) return;
    const matches = model.findMatches(query, false, false, false, null, false, Number.MAX_SAFE_INTEGER);
    if (!matches.length) return;
    const text = document.getElementById("replace-input")?.value || "";

    editorInstance.pushUndoStop();
    editorInstance.executeEdits("find-replace-all", matches.map((match) => ({ range: match.range, text })));
    editorInstance.pushUndoStop();
    window.keyboardToolbar?.updateUndoRedo();
    updateFindMatches(false);
  }

  function toggleFindDropdown() {
    const dropdown = document.getElementById("find-dropdown");
    const findBtn  = document.getElementById("btn-find");
    if (!dropdown) return;

    const isVisible = dropdown.classList.toggle("visible");
    findBtn?.classList.toggle("active", isVisible);

    if (isVisible) {
      document.getElementById("find-input")?.focus();
    }
  }

  function stepFindMatch(direction) {
    if (findMatches.length === 0) return;
    findCurrentIndex = (findCurrentIndex + direction + findMatches.length) % findMatches.length;
    revealFindMatch();
  }

  function bindFindPanel() {
    document.getElementById("btn-find")?.addEventListener("click", toggleFindDropdown);

    const findInput = document.getElementById("find-input");
    findInput?.addEventListener("input", () => updateFindMatches(false));
    findInput?.addEventListener("focus", () => {
      if (findMatches.length > 0) revealFindMatch();
    });
    findInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        stepFindMatch(1);
      }
    });

    document.getElementById("replace-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        performReplace();
      }
    });

    document.getElementById("btn-replace")?.addEventListener("click", (e) => {
      e.preventDefault();
      performReplace();
    });

    document.getElementById("btn-replace-all")?.addEventListener("click", performReplaceAll);

    document.getElementById("find-nav-prev")?.addEventListener("click", () => stepFindMatch(-1));
    document.getElementById("find-nav-next")?.addEventListener("click", () => stepFindMatch(1));

    document.getElementById("find-bubble-close")?.addEventListener("click", (e) => {
      e.stopPropagation();
      hideFindBubble();
    });
  }

  // ── Public API ──
  function onScrollChange() {
    if (bubbleVisible && currentErrors.length > 0) {
      repositionBubble();
    }
    repositionFindBubbleForScroll();
  }

  // ── Diagnose (on-demand full check) ──

  function flattenTsMessage(messageText) {
    if (typeof messageText === "string") return messageText;
    if (!messageText) return "";
    let msg = messageText.messageText || "";
    let next = messageText.next;
    while (next && next.length) {
      msg += " " + (next[0].messageText || "");
      next = next[0].next;
    }
    return msg;
  }

  function tsCategoryToSeverity(category) {
    if (category === 1) return "error";
    if (category === 0) return "warning";
    return "suggestion";
  }

  function importMessage(model, d) {
    const rest = model.getValue().slice(d.start || 0);
    if (d.code === 2307 || d.code === 2792) {
      const file = /^["'](\.[^"']*)["']/.exec(rest);
      return file ? "File not found: " + file[1] : null;
    }
    if ([2305, 2459, 2460, 2614, 2724].includes(d.code)) {
      const from = /from\s*["']([^"']+)["']/.exec(rest);
      return from ? "'" + rest.slice(0, d.length) + "' not found in " + from[1] : null;
    }
    return null;
  }

  function tsDiagnosticToResult(model, d) {
    const start = typeof d.start === "number" ? d.start : 0;
    const pos = model.getPositionAt(start);
    return {
      line: pos.lineNumber,
      column: pos.column,
      message: importMessage(model, d) || flattenTsMessage(d.messageText),
      severity: tsCategoryToSeverity(d.category)
    };
  }

  function markerSeverityToResult(marker) {
    let severity = "suggestion";
    if (monacoInstance) {
      if (marker.severity === monacoInstance.MarkerSeverity.Error) severity = "error";
      else if (marker.severity === monacoInstance.MarkerSeverity.Warning) severity = "warning";
    }
    return {
      line: marker.startLineNumber,
      column: marker.startColumn,
      message: marker.message,
      severity: severity
    };
  }

  function baseNameFromModel(model) {
    try {
      const full = decodeURIComponent(model.uri.path.replace(/^\//, ""));
      const idx = full.lastIndexOf("/");
      return idx === -1 ? full : full.slice(idx + 1);
    } catch (err) {
      return "";
    }
  }

  const IGNORE_KEY = "mccIgnoredErrors";
  const SHOW_ALL_KEY = "mccShowAll";
  let showAll = false;
  try { showAll = localStorage.getItem(SHOW_ALL_KEY) === "1"; } catch (e) {}
  const flatten = (text) => text.replace(/\s+/g, " ").trim();
  let ignoredErrors = new Set();
  try { ignoredErrors = new Set(JSON.parse(localStorage.getItem(IGNORE_KEY)) || []); } catch (e) {}

  function pathOfModel(model) {
    return model ? model.uri.path.replace(/^\//, "") : "";
  }

  function isIgnored(path, message) {
    if (!showAll) return false;
    const key = flatten(path + "|" + message);
    return Array.from(ignoredErrors).some((k) => flatten(k) === key);
  }

  function addIgnoreToggle(item, message, rerender) {
    const path = pathOfModel(editorInstance.getModel());
    const ignored = isIgnored(path, message);
    item.classList.toggle("ignored", ignored);
    item.addEventListener("click", () => {
      const key = flatten(path + "|" + message);
      ignoredErrors = new Set(Array.from(ignoredErrors).filter((k) => flatten(k) !== key));
      if (!ignored) ignoredErrors.add(key);
      try { localStorage.setItem(IGNORE_KEY, JSON.stringify(Array.from(ignoredErrors))); } catch (err) {}
      rerender();
      onMarkersChanged();
      document.dispatchEvent(new CustomEvent("mcc-ignored-changed"));
    });
  }

  const isVoidCommandNoise = (code, message) =>
    code === 2345 && message.includes("Type 'void' is not assignable to type 'CustomCommandResult'");

  // Live markers need the same wording and filters as the Diagnose list.
  function markerMessage(model, marker) {
    const code = Number(marker.code?.value ?? marker.code);
    if (model.getLanguageId() !== "javascript" || !code) return marker.message;
    const start = model.getOffsetAt({ lineNumber: marker.startLineNumber, column: marker.startColumn });
    const end = model.getOffsetAt({ lineNumber: marker.endLineNumber, column: marker.endColumn });
    return importMessage(model, { code, start, length: end - start }) || marker.message;
  }

  // ── Show All Bugs ──
  function applyShowAll() {
    monacoInstance.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: !showAll,
      noSyntaxValidation: false,
      noSuggestionDiagnostics: true
    });
    const iconName = "icon " + (showAll ? "i-bug" : "i-bug-off");
    ["btn-all-bugs", "btn-diag-bugs"].forEach((id) => {
      const icon = document.querySelector("#" + id + " .icon");
      if (icon) icon.className = iconName;
    });
    const label = document.querySelector("#btn-all-bugs .toggle-label");
    if (label) label.textContent = showAll ? "On" : "Off";
  }

  function toggleShowAll() {
    showAll = !showAll;
    try { localStorage.setItem(SHOW_ALL_KEY, showAll ? "1" : "0"); } catch (e) {}
    applyShowAll();
    onMarkersChanged();
    document.dispatchEvent(new CustomEvent("mcc-ignored-changed"));
  }

  async function getJsResults(model, full = true) {
    const access = await monacoInstance.languages.typescript.getJavaScriptWorker();
    const client = await access(model.uri);
    const uri = model.uri.toString();
    const lists = await Promise.all([
      client.getSyntacticDiagnostics(uri),
      full ? client.getSemanticDiagnostics(uri) : [],
      full ? client.getSuggestionDiagnostics(uri) : []
    ]);
    return [].concat(...lists.map((list) => list || []))
      .filter((d) => !isVoidCommandNoise(d.code, flattenTsMessage(d.messageText)))
      .map((d) => tsDiagnosticToResult(model, d));
  }

  async function getFileErrors(model) {
    const path = pathOfModel(model);
    window.languageHelpers?.[model.getLanguageId()]?.validate?.(model);
    const results = model.getLanguageId() === "javascript"
      ? await getJsResults(model, showAll)
      : monacoInstance.editor.getModelMarkers({ resource: model.uri }).map(markerSeverityToResult);
    return results.filter((r) => countsAsBug(model, r.severity === "error", r.severity === "warning") && !isIgnored(path, r.message));
  }

  function renderDiagnosticsList(results, filename) {
    const list = document.getElementById("diagnostics-list");
    const filenameEl = document.getElementById("diagnostics-panel-filename");
    if (filenameEl) filenameEl.textContent = filename || "";
    if (!list) return;

    if (!results || results.length === 0) {
      list.innerHTML = '<div id="diagnostics-empty-state">No issues found</div>';
      return;
    }

    const sorted = results.slice().sort((a, b) => (a.line - b.line) || (a.column - b.column));

    list.innerHTML = "";
    sorted.forEach((r) => {
      const item = document.createElement("div");
      item.className = "diagnostic-item severity-" + r.severity;

      const loc = document.createElement("div");
      loc.className = "diagnostic-location";
      loc.textContent = "Line " + r.line + ", Col " + r.column;

      const msg = document.createElement("div");
      msg.className = "diagnostic-message";
      msg.textContent = r.message;

      item.appendChild(loc);
      item.appendChild(msg);
      if (showAll && countsAsBug(editorInstance.getModel(), r.severity === "error", r.severity === "warning")) addIgnoreToggle(item, r.message, () => renderDiagnosticsList(results, filename));
      list.appendChild(item);
    });
  }

  let diagnosticsPanelVisible = false;
  let diagnosticsRunInProgress = false;
  let lastDiagnoseToggleTime = 0;
  const DIAGNOSE_TOGGLE_COOLDOWN_MS = 250;

  function showDiagnosticsPanel() {
    diagnosticsPanelVisible = true;
    document.getElementById("diagnostics-overlay")?.classList.add("visible");
    document.getElementById("diagnostics-panel")?.classList.add("visible");
  }

  function hideDiagnosticsPanel() {
    diagnosticsPanelVisible = false;
    document.getElementById("diagnostics-overlay")?.classList.remove("visible");
    document.getElementById("diagnostics-panel")?.classList.remove("visible");
  }

  async function runDiagnostics() {
    if (diagnosticsRunInProgress) return;
    diagnosticsRunInProgress = true;

    try {
      if (!editorInstance || !monacoInstance) return;
      const model = editorInstance.getModel();

      if (!model) {
        renderDiagnosticsList([], "");
        showDiagnosticsPanel();
        return;
      }

      const languageId = model.getLanguageId ? model.getLanguageId() : "";
      let results = [];

      if (languageId === "javascript") {
        try {
          results = await getJsResults(model);
        } catch (err) {
          console.warn("Diagnostics run failed", err);
        }
      } else {
        const markers = monacoInstance.editor.getModelMarkers({ resource: model.uri });
        results = markers.map(markerSeverityToResult);
      }

      renderDiagnosticsList(results, baseNameFromModel(model));
      showDiagnosticsPanel();
    } finally {
      diagnosticsRunInProgress = false;
    }
  }

  function toggleDiagnosticsPanel() {
    const now = Date.now();
    if (now - lastDiagnoseToggleTime < DIAGNOSE_TOGGLE_COOLDOWN_MS) return;
    lastDiagnoseToggleTime = now;

    if (diagnosticsPanelVisible) {
      hideDiagnosticsPanel();
      return;
    }
    runDiagnostics();
  }

  function bindDiagnostics() {
    document.getElementById("btn-diagnose")?.addEventListener("click", toggleDiagnosticsPanel);

    document.getElementById("diagnostics-overlay")?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      toggleDiagnosticsPanel();
    });
  }

  // ── Highlight comments ──
  const HIGHLIGHT_REGEX = /[/][/]>\s?/;
  const HIGHLIGHT_LANGUAGES = ["javascript", "plaintext"];
  let highlightDecorationIds = [];
  let highlightCompletionRegistered = false;

  function refreshHighlightDecorations() {
    if (!editorInstance || !monacoInstance) return;
    const model = editorInstance.getModel();
    if (!model || !HIGHLIGHT_LANGUAGES.includes(model.getLanguageId())) {
      highlightDecorationIds = editorInstance.deltaDecorations(highlightDecorationIds, []);
      return;
    }

    const newDecorations = [];
    const lineCount = model.getLineCount();

    for (let line = 1; line <= lineCount; line++) {
      const lineContent = model.getLineContent(line);
      const match = HIGHLIGHT_REGEX.exec(lineContent);
      if (!match) continue;

      const startCol = match.index + 1;
      const lineEnd = lineContent.length + 1;

      newDecorations.push({
        range: new monacoInstance.Range(line, startCol, line, lineEnd),
        options: { inlineClassName: "highlight-line-decoration", stickiness: 1 }
      });
    }

    highlightDecorationIds = editorInstance.deltaDecorations(highlightDecorationIds, newDecorations);
  }

  function isLineEligibleForHighlight(lineContent) {
    return lineContent.replace(/\s/g, "") === "//";
  }

  function registerHighlightCompletionProvider() {
    if (highlightCompletionRegistered || !monacoInstance) return;
    highlightCompletionRegistered = true;

    monacoInstance.languages.registerCompletionItemProvider(HIGHLIGHT_LANGUAGES, {
      triggerCharacters: ["/", " "],
      provideCompletionItems(model, position) {
        const line = model.getLineContent(position.lineNumber);
        const beforeCursor = line.slice(0, position.column - 1);
        const slashMatch = /\/\/\s*$/.exec(beforeCursor);
        if (!slashMatch) return { suggestions: [] };
        if (!isLineEligibleForHighlight(line)) return { suggestions: [] };

        const startCol = slashMatch.index + 1;

        return {
          suggestions: [{
            label: "//>",
            filterText: "//",
            sortText: "0",
            preselect: true,
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: "//> ",
            range: new monacoInstance.Range(position.lineNumber, startCol, position.lineNumber, position.column),
            detail: "Highlight this line"
          }]
        };
      }
    });
  }

  function bindHighlightSystem() {
    registerHighlightCompletionProvider();
    editorInstance?.onDidChangeModelContent(() => refreshHighlightDecorations());
    editorInstance?.onDidChangeModel(() => refreshHighlightDecorations());
    refreshHighlightDecorations();
  }

  function init(monaco, editor) {
    monacoInstance = monaco;
    editorInstance = editor;
    applyShowAll();
    document.getElementById("btn-all-bugs")?.addEventListener("click", toggleShowAll);
    document.getElementById("btn-diag-bugs")?.addEventListener("click", () => {
      toggleShowAll();
      runDiagnostics();
    });
    bindErrorBubble();
    bindFindPanel();
    bindDiagnostics();
    bindHighlightSystem();
  }

  return {
    init,
    onMarkersChanged,
    onScrollChange,
    isFindFieldFocused,
    getFileErrors
  };
})();
