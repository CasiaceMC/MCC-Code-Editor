// ── Minecraft .mcfunction helper ──
(function () {
  var monaco = null;
  var commands = [];
  var known = new Set();
  var lastMarkers = new WeakMap();

  var SELECTORS = {
    a: "All players",
    p: "Nearest player",
    r: "Random player",
    s: "The one running the command",
    e: "All entities",
    n: "Nearest entity",
    initiator: "Player using the NPC"
  };

  function setMarkers(model, markers) {
    var signature = JSON.stringify(markers);
    if (lastMarkers.get(model) === signature) return;
    lastMarkers.set(model, signature);
    monaco.editor.setModelMarkers(model, "mcc", markers);
  }

  // ── Unknown commands ──
  function commandsIn(line) {
    var found = [];
    var match = /^(\s*\/?)([^\s]+)/.exec(line);
    if (!match || match[2].charAt(0) === "#") return found;
    var run = /\srun\s+\/?([^\s]+)/g;
    var name = match[2];
    var start = match[1].length;
    found.push({ name: name, start: start });
    while (name.toLowerCase() === "execute") {
      run.lastIndex = start + name.length;
      var next = run.exec(line);
      if (!next) break;
      name = next[1];
      start = next.index + next[0].length - name.length;
      found.push({ name: name, start: start });
    }
    return found;
  }

  function validate(model) {
    if (!monaco || model.isDisposed() || model.getLanguageId() !== "mcfunction") return;
    var markers = [];
    if (known.size) {
      model.getLinesContent().forEach(function (content, index) {
        commandsIn(content).forEach(function (command) {
          if (known.has(command.name.toLowerCase())) return;
          markers.push({
            startLineNumber: index + 1,
            startColumn: command.start + 1,
            endLineNumber: index + 1,
            endColumn: command.start + command.name.length + 1,
            message: "Unknown command \"" + command.name + "\"",
            severity: monaco.MarkerSeverity.Warning
          });
        });
      });
    }
    setMarkers(model, markers);
  }

  // ── Command library ──
  function loadLibrary() {
    if (!window.editorStorage) return;
    window.editorStorage.getPackage("commands").then(function (record) {
      commands = (record && record.current && record.current.commands) || [];
      known = new Set();
      commands.forEach(function (command) {
        [command.name].concat(command.aliases || []).forEach(function (name) { known.add(name.toLowerCase()); });
      });
      monaco.editor.getModels().forEach(validate);
    }).catch(function (err) { console.warn("Could not load commands", err); });
  }

  // ── Colors ──
  function tokenizer() {
    return {
      tokenPostfix: "",
      tokenizer: {
        root: [
          [/^\s*#.*$/, "comment.mineral"],
          [/^(\s*\/?)([A-Za-z?_-]+)/, ["", "keyword.mineral"]],
          [/(run)(\s+\/?)([A-Za-z?_-]+)/, ["function.mineral", "", "keyword.mineral"]],
          [/@(initiator|[aeprsn])/, "type.mineral"],
          [/"(?:[^"\\]|\\.)*"?/, "string.mineral"],
          [/[A-Za-z_][\w:.\-]*/, "identifier.mineral"],
          [/[~^]/, "operator.mineral"],
          [/-?\d*\.?\d+/, "number.mineral"],
          [/[\[\]{}=,!:]/, "delimiter.mineral"]
        ]
      }
    };
  }

  // ── Suggestions ──
  function suggest(model, position) {
    var before = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
    if (/^\s*#/.test(before)) return { suggestions: [] };

    function rangeFrom(length) {
      return new monaco.Range(position.lineNumber, position.column - length, position.lineNumber, position.column);
    }

    var selector = /@([a-z]*)$/.exec(before);
    if (selector) {
      return {
        suggestions: Object.keys(SELECTORS).map(function (key) {
          return {
            label: "@" + key,
            kind: monaco.languages.CompletionItemKind.Variable,
            insertText: "@" + key,
            detail: SELECTORS[key],
            range: rangeFrom(selector[0].length)
          };
        })
      };
    }

    var command = /^\s*\/?([A-Za-z?_-]*)$/.exec(before) ||
      (/^\s*\/?execute\s/.test(before) && /\srun\s+\/?([A-Za-z?_-]*)$/.exec(before));
    if (!command) return { suggestions: [] };
    return {
      suggestions: commands.map(function (item) {
        return {
          label: item.name,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: item.name,
          detail: item.description || "",
          range: rangeFrom(command[1].length)
        };
      })
    };
  }

  function setup(monacoInstance) {
    if (monaco || !monacoInstance) return;
    monaco = monacoInstance;
    monaco.languages.register({ id: "mcfunction" });
    monaco.languages.setMonarchTokensProvider("mcfunction", tokenizer());
    monaco.languages.setLanguageConfiguration("mcfunction", {
      comments: { lineComment: "#" },
      brackets: [["{", "}"], ["[", "]"]],
      autoClosingPairs: [{ open: "{", close: "}" }, { open: "[", close: "]" }, { open: '"', close: '"' }]
    });
    monaco.languages.registerCompletionItemProvider("mcfunction", {
      triggerCharacters: ["@", " "],
      provideCompletionItems: suggest
    });
    monaco.editor.onDidCreateModel(function (model) {
      if (model.getLanguageId() !== "mcfunction") return;
      var timer = null;
      model.onDidChangeContent(function () {
        clearTimeout(timer);
        timer = setTimeout(function () { validate(model); }, 300);
      });
      validate(model);
    });
    document.addEventListener("mcc-packages-changed", function (e) {
      if (e.detail && e.detail.id === "commands") loadLibrary();
    });
    loadLibrary();
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.mcfunction = {
    setup: setup,
    validate: validate,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
