// ── Minecraft .lang helper ──
(function () {
  var monaco = null;
  var lastMarkers = new WeakMap();

  function setMarkers(model, markers) {
    var signature = JSON.stringify(markers);
    if (lastMarkers.get(model) === signature) return;
    lastMarkers.set(model, signature);
    monaco.editor.setModelMarkers(model, "mcc", markers);
  }

  function lineMarker(model, line, message, severity) {
    return {
      startLineNumber: line,
      startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1,
      endLineNumber: line,
      endColumn: model.getLineMaxColumn(line),
      message: message,
      severity: severity
    };
  }

  // ── languages.json ──
  function listWarning(path) {
    var parts = path.split("/");
    var name = parts.pop();
    var folder = parts.join("/");
    if (parts[parts.length - 1] !== "texts") return null;
    var code = name.replace(/\.lang$/i, "");
    var text = window.filesPanel && window.filesPanel.getTextAt(folder + "/languages.json");
    if (text === undefined) return null;
    if (text === null) return "texts/languages.json is missing";
    try {
      var list = JSON.parse(text);
      return Array.isArray(list) && list.indexOf(code) === -1 ? code + " is not listed in languages.json" : null;
    } catch (err) {
      return null;
    }
  }

  function validate(model) {
    if (!monaco || model.isDisposed() || model.getLanguageId() !== "mclang") return;
    var Severity = monaco.MarkerSeverity;
    var seen = new Map();
    var markers = [];

    model.getLinesContent().forEach(function (content, index) {
      var line = index + 1;
      var text = content.replace(/^\uFEFF/, "").trim();
      if (!text || text.indexOf("##") === 0) return;
      var at = text.indexOf("=");
      if (at === -1) {
        markers.push(lineMarker(model, line, "Missing '=' after the key \"" + text + "\"", Severity.Error));
        return;
      }
      var key = text.slice(0, at);
      if (seen.has(key)) markers.push(lineMarker(model, line, "Duplicate key \"" + key + "\"", Severity.Warning));
      else seen.set(key, line);
    });

    var warning = listWarning(decodeURIComponent(model.uri.path.replace(/^\//, "")));
    if (warning) markers.push(lineMarker(model, 1, warning, Severity.Warning));
    setMarkers(model, markers);
  }

  // ── Colors ──
  function tokenizer() {
    return {
      tokenPostfix: "",
      tokenizer: {
        root: [
          [/^\s*##.*$/, "comment.mineral"],
          [/^[^=]+(?==)/, "property.mineral"],
          [/=/, "delimiter.mineral", "@value"],
          [/.+$/, "identifier.mineral"]
        ],
        value: [
          [/^(?=.)/, { token: "", next: "@pop" }],
          [/\t+#.*$/, "comment.mineral"],
          [/%(\d+\$)?[sd]|%\d+/, "number.mineral"],
          [/§./, "literal.mineral"],
          [/[^%§\t]+/, "string.mineral"],
          [/./, "string.mineral"]
        ]
      }
    };
  }

  function setup(monacoInstance) {
    if (monaco || !monacoInstance) return;
    monaco = monacoInstance;
    monaco.languages.register({ id: "mclang" });
    monaco.languages.setMonarchTokensProvider("mclang", tokenizer());
    monaco.editor.onDidCreateModel(function (model) {
      if (model.getLanguageId() !== "mclang") return;
      var timer = null;
      model.onDidChangeContent(function () {
        clearTimeout(timer);
        timer = setTimeout(function () { validate(model); }, 300);
      });
      validate(model);
    });
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.mclang = {
    setup: setup,
    validate: validate,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
