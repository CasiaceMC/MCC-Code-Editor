// ── Plain text helper ──
(function () {
  var lastIndentByModel = new WeakMap();

  function isPlaintextModel(model) {
    return !!model && typeof model.getLanguageId === "function" && model.getLanguageId() === "plaintext";
  }

  function registerIndentMemory(editorInstance) {
    if (window.__txtHelperIndentMemoryRegistered) return;
    window.__txtHelperIndentMemoryRegistered = true;

    editorInstance.onDidChangeModelContent(() => {
      const model = editorInstance.getModel();
      if (!isPlaintextModel(model)) return;

      const pos = editorInstance.getPosition();
      if (!pos) return;

      const lineContent = model.getLineContent(pos.lineNumber);
      const match = lineContent.match(/^[ \t]+/);
      if (match) lastIndentByModel.set(model, match[0]);
    });

    editorInstance.onKeyDown((e) => {
      const key = e.browserEvent && e.browserEvent.key;
      if (key !== "Tab" || (e.browserEvent && e.browserEvent.shiftKey)) return;

      const model = editorInstance.getModel();
      if (!isPlaintextModel(model)) return;

      const pos = editorInstance.getPosition();
      if (!pos) return;

      const lineContent = model.getLineContent(pos.lineNumber);
      const beforeCursor = lineContent.slice(0, pos.column - 1);
      if (!/^[ \t]*$/.test(beforeCursor)) return;

      const remembered = lastIndentByModel.get(model);
      if (!remembered) return;

      e.preventDefault();
      e.stopPropagation();

      const range = {
        startLineNumber: pos.lineNumber,
        startColumn: 1,
        endLineNumber: pos.lineNumber,
        endColumn: pos.column
      };

      editorInstance.pushUndoStop();
      editorInstance.executeEdits("txt-remember-indent", [{ range, text: remembered }]);
      editorInstance.pushUndoStop();
      editorInstance.setPosition({ lineNumber: pos.lineNumber, column: 1 + remembered.length });
    });
  }

  // ── Auto closing pairs ──
  function registerAutoClosingPairs(monacoInstance) {
    var pairs = [
      { open: "{", close: "}" },
      { open: "[", close: "]" },
      { open: "(", close: ")" },
      { open: "'", close: "'" },
      { open: '"', close: '"' },
      { open: "`", close: "`" }
    ];

    monacoInstance.languages.setLanguageConfiguration("plaintext", {
      brackets: [["{", "}"], ["[", "]"], ["(", ")"]],
      autoClosingPairs: pairs,
      surroundingPairs: pairs
    });
  }

  function setup(monacoInstance, editorInstance) {
    if (!monacoInstance || !editorInstance) return;
    registerAutoClosingPairs(monacoInstance);
    registerIndentMemory(editorInstance);
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.plaintext = {
    setup: setup,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
