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

  // ── Project paths and names ──
  var VANILLA_RENDER_CONTROLLERS = ["controller.render.default", "controller.render.item_default", "controller.render.armor"];
  var packCache = new Map();

  function parseLoose(text) {
    // Drops comments and trailing commas but leaves strings as they are.
    var clean = text.replace(/("(?:\\.|[^"\\\n])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, function (m, str) { return str || " "; })
      .replace(/("(?:\\.|[^"\\\n])*")|,(?=\s*[}\]])/g, function (m, str) { return str || ""; })
      .replace(/^\uFEFF/, "");
    try { return JSON.parse(clean); } catch (err) { return null; }
  }

  function keysOf(value) {
    return value && typeof value === "object" ? Object.keys(value) : [];
  }

  // Names that one JSON file defines.
  function definedNames(file) {
    var cached = packCache.get(file.path);
    if (cached && cached.content === file.content) return cached.names;
    var names = [];
    var data = parseLoose(file.content);
    var folder = file.rel.split("/")[0];
    var add = function (kind, name) { if (typeof name === "string") names.push({ kind: kind, name: name }); };
    if (data) {
      if (folder === "render_controllers") keysOf(data.render_controllers).forEach(function (n) { add("render", n); });
      if (folder === "animations") keysOf(data.animations).forEach(function (n) { add("animation", n); });
      if (folder === "animation_controllers") keysOf(data.animation_controllers).forEach(function (n) { add("animation", n); });
      if (folder === "models") {
        [].concat(data["minecraft:geometry"] || []).forEach(function (g) { add("geometry", g && g.description && g.description.identifier); });
        keysOf(data).forEach(function (n) { if (n.indexOf("geometry.") === 0) add("geometry", n.split(":")[0]); });
      }
      if (folder === "particles") add("particle", data.particle_effect && data.particle_effect.description && data.particle_effect.description.identifier);
      if (file.rel === "sounds/sound_definitions.json") keysOf(data.sound_definitions || data).forEach(function (n) { if (n !== "format_version") add("sound", n); });
    }
    packCache.set(file.path, { content: file.content, names: names });
    return names;
  }

  // Finds the string under the cursor and the keys that lead to it.
  function stringAt(text, offset) {
    var stack = [];
    var i = 0;
    while (i < offset) {
      var c = text[i];
      var top = stack[stack.length - 1];
      if (c === "/" && text[i + 1] === "/") {
        var eol = text.indexOf("\n", i);
        i = eol === -1 ? text.length : eol;
        continue;
      }
      if (c === "/" && text[i + 1] === "*") {
        var close = text.indexOf("*/", i + 2);
        i = close === -1 ? text.length : close + 2;
        continue;
      }
      if (c === "\"") {
        var j = i + 1;
        while (j < text.length && text[j] !== "\"" && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1;
        var isKey = !!top && top.type === "{" && !top.inValue;
        if (offset <= j) {
          var keys = stack.map(function (f) { return f.type === "{" && f.inValue ? f.key : null; })
            .filter(function (k) { return k !== null; });
          return { start: i + 1, end: j, keys: keys, isKey: isKey, inArray: stack.some(function (f) { return f.type === "["; }) };
        }
        if (isKey) top.key = text.slice(i + 1, j);
        i = j + 1;
        continue;
      }
      if (c === "{" || c === "[") stack.push({ type: c, key: null, inValue: false });
      else if (c === "}" || c === "]") stack.pop();
      else if (c === ":" && top) top.inValue = true;
      else if (c === "," && top) top.inValue = false;
      i++;
    }
    return null;
  }

  // Decides what the string under the cursor is asking for.
  function wantedKinds(spot, typed, rel, packType) {
    var keys = spot.keys;
    var last = keys[keys.length - 1] || "";
    var has = function (key) { return keys.indexOf(key) !== -1; };
    var folder = rel.split("/")[0];
    var file = rel.split("/").pop();
    var resource = packType === "resource";

    if (spot.isKey) {
      return resource && folder !== "render_controllers" && last === "render_controllers" && spot.inArray ? ["render"] : [];
    }
    if (resource && folder !== "render_controllers" && last === "render_controllers") return ["render"];
    if (has("description") && (has("animations") || has("animation_controllers")) && folder !== "animation_controllers") return ["animation"];
    if (folder !== "models" && (has("geometry") || has("minecraft:geometry")) && (last !== "bone_visibility")) return ["geometry"];
    if (last === "particle_effect" || (has("particle_effects") && folder !== "animations" && folder !== "animation_controllers")) return ["particle"];

    if (resource) {
      if (typed.indexOf("textures/") === 0) return ["texture"];
      if (typed.indexOf("sounds/") === 0) return ["soundFile"];
      if (file === "sound_definitions.json") return has("sounds") && (last === "sounds" || last === "name") ? ["soundFile"] : [];
      if (file === "sounds.json") return last === "sound" || (has("events") && last !== "volume" && last !== "pitch") ? ["sound"] : [];
      if (has("sound_effects") && folder !== "animations" && folder !== "animation_controllers") return ["sound"];
      var shortNames = file === "blocks.json";
      if (!shortNames && (has("textures") || last === "texture" || last === "flipbook_texture")) return ["texture"];
    }
    return [];
  }

  var TEXTURE_FILE = /\.(png|tga|jpe?g)$/i;
  var SOUND_FILE = /\.(ogg|wav|fsb)$/i;

  function valuesFor(kind, files, packType) {
    // Models, particles, textures and sounds always live in the resource pack.
    var pack = kind === "animation" ? packType : "resource";
    var values = kind === "render" ? VANILLA_RENDER_CONTROLLERS.slice() : [];
    files.forEach(function (file) {
      if (file.pack !== pack) return;
      if (kind === "texture" || kind === "soundFile") {
        var media = kind === "texture" ? TEXTURE_FILE : SOUND_FILE;
        var root = kind === "texture" ? "textures/" : "sounds/";
        if (media.test(file.rel) && file.rel.indexOf(root) === 0) values.push(file.rel.replace(/\.[^.\/]+$/, ""));
      } else if (file.content !== null) {
        definedNames(file).forEach(function (d) { if (d.kind === kind) values.push(d.name); });
      }
    });
    return values.filter(function (v, i) { return values.indexOf(v) === i; }).sort();
  }

  function registerProjectSuggestions(monacoInstance) {
    var Kind = monacoInstance.languages.CompletionItemKind;
    monacoInstance.languages.registerCompletionItemProvider("json", {
      triggerCharacters: ["\"", "/", ".", ":", "_"],
      provideCompletionItems: function (model, position) {
        var none = { suggestions: [] };
        var panel = window.filesPanel;
        if (!panel || !panel.getPackFiles) return none;
        var offset = model.getOffsetAt(position);
        var text = model.getValue();
        var spot = stringAt(text, offset);
        if (!spot) return none;

        var filePath = decodeURIComponent(model.uri.path.replace(/^\//, ""));
        var files = panel.getPackFiles();
        var current = files.find(function (f) { return f.path === filePath; });
        if (!current) return none;

        var kinds = wantedKinds(spot, text.slice(spot.start, offset), current.rel, current.pack);
        if (!kinds.length) return none;

        var from = model.getPositionAt(spot.start);
        var to = model.getPositionAt(Math.max(spot.end, offset));
        var line = position.lineNumber;
        var range = {
          insert: new monacoInstance.Range(line, from.column, line, position.column),
          replace: new monacoInstance.Range(line, from.column, line, to.column)
        };

        var suggestions = [];
        kinds.forEach(function (kind) {
          var isFile = kind === "texture" || kind === "soundFile";
          valuesFor(kind, files, current.pack).forEach(function (value) {
            suggestions.push({
              label: value,
              kind: isFile ? Kind.File : Kind.Reference,
              insertText: value,
              range: range
            });
          });
        });
        return { suggestions: suggestions };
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
      registerProjectSuggestions(monacoInstance);
      window.__jsonHelperSnippetsRegistered = true;
    }
  }

  window.languageHelpers = window.languageHelpers || {};
  window.languageHelpers.json = {
    setup: setup,
    prepareTokenizer: function () { return Promise.resolve(); }
  };
})();
