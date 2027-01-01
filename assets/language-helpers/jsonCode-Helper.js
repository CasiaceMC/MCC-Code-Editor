// ── JSON helper ──
(function () {
  function configureDiagnostics(monacoInstance) {
    monacoInstance.languages.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      allowComments: false,
      schemaValidation: "warning",
      schemas: []
    });
  }

  var SNIPPET_RULES = {
    "new-manifest":      function (c) { return c.name === "manifest.json"; },
    "new-entity":        function (c) { return c.folderName === "entities"; },
    "new-client-entity": function (c) { return c.folderName === "entity"; },
    "new-item":          function (c) { return c.folderName === "items" && c.packType === "behavior"; },
    "new-block":         function (c) { return c.folderName === "blocks" && c.packType === "behavior"; }
  };

  function getActiveFileContext(model) {
    try {
      var filePath = decodeURIComponent(model.uri.path.replace(/^\//, ""));
      return (window.filesPanel && window.filesPanel.getFileContext && window.filesPanel.getFileContext(filePath)) || null;
    } catch (err) {
      return null;
    }
  }

  // ── Snippets ──
  function registerJsonSnippets(monacoInstance) {
    monacoInstance.languages.registerCompletionItemProvider("json", {
      provideCompletionItems: function (model, position) {
        var word = model.getWordUntilPosition(position);
        var range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };

        var suggestions = [
          {
            label: "new-manifest",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: [
              "{",
              "\t\"format_version\": 2,",
              "\t\"header\": {",
              "\t\t\"name\": \"${1:Pack Name}\",",
              "\t\t\"description\": \"${2:Pack Description}\",",
              "\t\t\"uuid\": \"${3:00000000-0000-0000-0000-000000000000}\",",
              "\t\t\"version\": [1, 0, 0],",
              "\t\t\"min_engine_version\": [1, 21, 0]",
              "\t},",
              "\t\"modules\": [",
              "\t\t{",
              "\t\t\t\"type\": \"${4|data,resources|}\",",
              "\t\t\t\"uuid\": \"${5:00000000-0000-0000-0000-000000000001}\",",
              "\t\t\t\"version\": [1, 0, 0]",
              "\t\t}",
              "\t]",
              "}"
            ].join("\n"),
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Scaffold a new manifest.json",
            range: range
          },
          {
            label: "new-entity",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: [
              "{",
              "\t\"format_version\": \"1.21.0\",",
              "\t\"minecraft:entity\": {",
              "\t\t\"description\": {",
              "\t\t\t\"identifier\": \"${1:namespace}:${2:entity_name}\",",
              "\t\t\t\"is_spawnable\": true,",
              "\t\t\t\"is_summonable\": true,",
              "\t\t\t\"is_experimental\": false",
              "\t\t},",
              "\t\t\"components\": {",
              "\t\t\t$0",
              "\t\t}",
              "\t}",
              "}"
            ].join("\n"),
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Scaffold a new behavior-pack entity file",
            range: range
          },
          {
            label: "new-client-entity",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: [
              "{",
              "\t\"format_version\": \"1.10.0\",",
              "\t\"minecraft:client_entity\": {",
              "\t\t\"description\": {",
              "\t\t\t\"identifier\": \"${1:namespace}:${2:entity_name}\",",
              "\t\t\t\"materials\": { \"default\": \"entity_alphatest\" },",
              "\t\t\t\"textures\": { \"default\": \"textures/entity/${2:entity_name}\" },",
              "\t\t\t\"geometry\": { \"default\": \"geometry.${2:entity_name}\" },",
              "\t\t\t\"render_controllers\": [\"controller.render.default\"]",
              "\t\t}",
              "\t}",
              "}"
            ].join("\n"),
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Scaffold a new resource-pack client entity file",
            range: range
          },
          {
            label: "new-item",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: [
              "{",
              "\t\"format_version\": \"1.21.0\",",
              "\t\"minecraft:item\": {",
              "\t\t\"description\": {",
              "\t\t\t\"identifier\": \"${1:namespace}:${2:item_name}\"",
              "\t\t},",
              "\t\t\"components\": {",
              "\t\t\t$0",
              "\t\t}",
              "\t}",
              "}"
            ].join("\n"),
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Scaffold a new behavior-pack item file",
            range: range
          },
          {
            label: "new-block",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: [
              "{",
              "\t\"format_version\": \"1.21.0\",",
              "\t\"minecraft:block\": {",
              "\t\t\"description\": {",
              "\t\t\t\"identifier\": \"${1:namespace}:${2:block_name}\"",
              "\t\t},",
              "\t\t\"components\": {",
              "\t\t\t$0",
              "\t\t}",
              "\t}",
              "}"
            ].join("\n"),
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Scaffold a new behavior-pack block file",
            range: range
          },
          {
            label: "format_version",
            kind: monacoInstance.languages.CompletionItemKind.Snippet,
            insertText: "\"format_version\": \"${1:1.21.0}\"",
            insertTextRules: monacoInstance.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: "Bedrock format_version field",
            range: range
          }
        ];

        var ctx = getActiveFileContext(model);

        return {
          suggestions: suggestions.filter(function (s) {
            var rule = SNIPPET_RULES[s.label];
            return !rule || (!!ctx && rule(ctx));
          })
        };
      }
    });
  }

  // ── Material inheritance (name:parent) ──
  function registerMaterialColors(monacoInstance, editorInstance) {
    var decorations = editorInstance.createDecorationsCollection();
    var timer = null;

    function paint() {
      var model = editorInstance.getModel();
      var list = [];
      if (model && /\.material$/i.test(model.uri.path)) {
        model.getLinesContent().forEach(function (content, index) {
          var match = /^(\s*"[^"\\:]+):([^"\\]+)"\s*:/.exec(content);
          if (!match) return;
          var start = match[1].length + 2;
          list.push({
            range: new monacoInstance.Range(index + 1, start, index + 1, start + match[2].length),
            options: { inlineClassName: "mcc-parent", stickiness: 1 }
          });
        });
      }
      decorations.set(list);
    }

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(paint, 150);
    }

    editorInstance.onDidChangeModel(schedule);
    editorInstance.onDidChangeModelContent(schedule);
  }

  function setup(monacoInstance, editorInstance) {
    if (!monacoInstance) return;
    configureDiagnostics(monacoInstance);
    if (editorInstance) registerMaterialColors(monacoInstance, editorInstance);

    if (!window.__jsonHelperSnippetsRegistered) {
      registerJsonSnippets(monacoInstance);
      window.__jsonHelperSnippetsRegistered = true;
    }
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.json = {
    setup: setup,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
