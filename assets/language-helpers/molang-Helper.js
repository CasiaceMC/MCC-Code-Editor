// ── Molang helper (inside JSON strings) ──
(function () {
  var monaco = null;
  var editor = null;
  var decorations = null;
  var library = null;
  var timer = null;

  var MATH = ("abs acos asin atan atan2 ceil clamp cos die_roll die_roll_integer exp floor hermite_blend lerp " +
    "lerprotate ln max min min_angle mod pi pow random random_integer round sin sqrt trunc").split(" ");

  var SCOPES = { v: ["variable", "v"], variable: ["variable", "v"], t: ["temp", "t"], temp: ["temp", "t"],
    c: ["context", "c"], context: ["context", "c"] };

  var PATH = /^(textures|models|sounds|shaders)\//;
  var IS_MOLANG = /(^|[^\w.])(query|q|variable|v|temp|t|context|c|math)\.[a-z_]/i;
  var STRING = /"(?:[^"\\]|\\.)*"/g;
  var TOKEN = /('(?:[^'\\]|\\.)*')|\b(query|q|variable|v|temp|t|context|c|math)\.([a-z_][\w.]*)|(\d+(?:\.\d+)?)|([+\-*\/?:!<>=&|]+)/gi;

  // ── Colors ──
  function paint() {
    var model = editor.getModel();
    var list = [];

    function add(line, start, length, name) {
      list.push({
        range: new monaco.Range(line, start + 1, line, start + 1 + length),
        options: { inlineClassName: name, stickiness: 1 }
      });
    }

    function paintString(line, offset, text) {
      var match;
      TOKEN.lastIndex = 0;
      while ((match = TOKEN.exec(text))) {
        var at = offset + match.index;
        if (match[1]) add(line, at, match[1].length, "mcc-mo-str");
        else if (match[2]) {
          var prefix = match[2].length + 1;
          var called = /^(query|q|math)$/i.test(match[2]);
          add(line, at, prefix, "mcc-mo-prefix");
          add(line, at + prefix, match[3].length, called ? "mcc-mo-call" : "mcc-mo-var");
        } else if (match[4]) add(line, at, match[4].length, "mcc-mo-num");
        else add(line, at, match[5].length, "mcc-mo-op");
      }
    }

    if (model && model.getLanguageId() === "json") {
      model.getLinesContent().forEach(function (content, index) {
        var match;
        STRING.lastIndex = 0;
        while ((match = STRING.exec(content))) {
          var inner = match[0].slice(1, -1);
          if (IS_MOLANG.test(inner) && !PATH.test(inner)) paintString(index + 1, match.index + 1, inner);
        }
      });
    }
    decorations.set(list);
  }

  function schedulePaint() {
    clearTimeout(timer);
    timer = setTimeout(paint, 150);
  }

  // ── Suggestions ──
  function insideString(text) {
    return (text.replace(/\\./g, "").split('"').length - 1) % 2 === 1;
  }

  // The open file without the word being typed, plus the other JSON files if wanted.
  function sources(model, position, wholeProject) {
    var lines = model.getLinesContent();
    var line = lines[position.lineNumber - 1];
    lines[position.lineNumber - 1] = line.slice(0, position.column - 1).replace(/\w*$/, "") + line.slice(position.column - 1);
    var texts = [lines.join("\n")];
    if (!wholeProject || !window.filesPanel) return texts;
    var open = decodeURIComponent(model.uri.path.replace(/^\//, ""));
    window.filesPanel.getProjectFiles().forEach(function (file) {
      if (file.path !== open && /\.json$/i.test(file.path) && typeof file.content === "string") texts.push(file.content);
    });
    return texts;
  }

  function usedNames(texts, prefixes) {
    var pattern = new RegExp("(?:^|[^\\w.])(?:" + prefixes.join("|") + ")\\.([a-z_]\\w*)", "gi");
    var names = new Set();
    texts.forEach(function (text) {
      var match;
      pattern.lastIndex = 0;
      while ((match = pattern.exec(text))) names.add(match[1]);
    });
    return Array.from(names);
  }

  function entries(prefix, model, position) {
    var Kind = monaco.languages.CompletionItemKind;
    if (prefix === "query" || prefix === "q") {
      var queries = (library && library.queries) || [];
      if (!queries.length) {
        return usedNames(sources(model, position, true), ["query", "q"]).map(function (name) {
          return { label: name, kind: Kind.Property, detail: "Used in this project" };
        });
      }
      return queries.map(function (q) {
        return { label: q.name.replace(/^query\./, ""), kind: Kind.Property, detail: q.description };
      });
    }
    if (prefix === "math") {
      var math = library && library.math && library.math.length ? library.math : MATH.map(function (name) { return { name: name }; });
      return math.map(function (m) {
        return { label: m.name.replace(/^math\./, ""), kind: Kind.Function, detail: m.description || "" };
      });
    }
    // Temp variables only live inside one script, so they stay per file.
    var shared = !/^(t|temp)$/.test(prefix);
    return usedNames(sources(model, position, shared), SCOPES[prefix]).map(function (name) {
      return { label: name, kind: Kind.Variable, detail: shared ? "Used in this project" : "Used in this file" };
    });
  }

  function suggest(model, position) {
    var before = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
    var match = /(^|[^\w.])(query|q|variable|v|temp|t|context|c|math)\.([a-z_]\w*|)$/i.exec(before);
    if (!match || !insideString(before)) return { suggestions: [] };
    var range = new monaco.Range(position.lineNumber, position.column - match[3].length, position.lineNumber, position.column);
    var build = function () {
      return {
        suggestions: entries(match[2].toLowerCase(), model, position).map(function (item) {
          item.insertText = item.label;
          item.range = range;
          return item;
        })
      };
    };
    return library ? build() : loadLibrary().then(build);
  }

  // ── Library ──
  function loadLibrary() {
    if (!window.editorStorage) return Promise.resolve();
    return window.editorStorage.getPackage("molang").then(function (record) {
      library = (record && record.current) || null;
    }).catch(function (err) { console.warn("Could not load Molang list", err); });
  }

  function setup(monacoInstance, editorInstance) {
    if (monaco || !monacoInstance || !editorInstance) return;
    monaco = monacoInstance;
    editor = editorInstance;
    decorations = editor.createDecorationsCollection();
    editor.onDidChangeModel(schedulePaint);
    editor.onDidChangeModelContent(schedulePaint);
    monaco.languages.registerCompletionItemProvider("json", {
      triggerCharacters: ["."],
      provideCompletionItems: suggest
    });
    document.addEventListener("mcc-packages-changed", function (e) {
      if (e.detail && e.detail.id === "molang") loadLibrary();
    });
    loadLibrary();
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.molang = {
    setup: setup,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
