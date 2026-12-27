/* more-settings.js — Code, Package and About settings */
(function () {
  const $ = (id) => document.getElementById(id);
  const KEY = "mccCode";
  const FONTS = [9, 10.3, 11, 12, 14, 16];
  const TABS = [2, 4, 8];
  const BUNDLED = ["db/000003.log", "db/CURRENT", "db/MANIFEST-000002", "level.dat"];
  const state = { font: 10.3, tab: 4, bg: "#b49bff", fg: "#000000" };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  let monacoInstance = null;
  let world = null;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  const body = $("settings-body");
  const code = document.createElement("div");
  code.innerHTML =
    '<div class="settings-section-title"><span class="icon i-code"></span>Code</div>' +
    '<div class="ui-row"><span>Font size</span><div class="choice-group" id="font-sizes"></div></div>' +
    '<div class="ui-row"><span>Tab size</span><div class="choice-group" id="tab-sizes"></div></div>' +
    '<div class="ui-row"><span><span class="icon i-highlighter"></span> Highlight</span><button class="choice-btn" id="btn-hl">Open</button></div>' +
    '<div id="hl-dropdown">' +
    '<label>Background<input type="color" id="hl-bg"></label>' +
    '<label>Font<input type="color" id="hl-fg"></label>' +
    '<div id="hl-preview"><span>0</span><mark>//&gt; Hello World</mark></div>' +
    '</div>' +
    '<div class="ui-row"><span>Libraries</span></div>';
  body.appendChild(code);

  body.querySelectorAll(":scope > .settings-section-title").forEach((el) => {
    if (!el.querySelector(".icon")) el.remove();
  });
  ["settings-warning", "row-server", "row-server-ui", "row-schemas"].forEach((id) => code.appendChild($(id)));

  const extra = document.createElement("div");
  extra.innerHTML =
    '<div class="settings-section-title"><span class="icon i-pack"></span>Package</div>' +
    '<div id="world-box"><div id="world-tree"></div>' +
    '<input type="file" id="world-input" webkitdirectory directory multiple class="visually-hidden">' +
    '<div class="bg-actions">' +
    '<button class="choice-btn" id="btn-world"><span class="icon i-upload"></span><span id="world-label"></span></button>' +
    '<button class="choice-btn danger" id="btn-world-delete">✕ Delete</button>' +
    '</div><div id="world-note"></div></div>' +
    '<div class="settings-section-title"><span class="icon i-info"></span>About</div>' +
    '<div class="ui-row"><span>Version</span><span id="app-version">Unknown</span></div>';
  body.appendChild(extra);

  function choices(id, list, key, apply) {
    const box = $(id);
    box.innerHTML = "";
    list.forEach((value) => {
      const btn = document.createElement("button");
      btn.className = "choice-btn" + (state[key] === value ? " active" : "");
      btn.textContent = Math.floor(value);
      btn.addEventListener("click", () => {
        state[key] = value;
        save();
        choices(id, list, key, apply);
        apply();
      });
      box.appendChild(btn);
    });
  }

  const applyFont = () => monacoInstance?.editor.getEditors()[0]?.updateOptions({ fontSize: state.font });
  const applyTab = () => monacoInstance?.editor.getModels().forEach((m) => m.updateOptions({ tabSize: state.tab }));

  const colors = document.createElement("style");
  document.head.appendChild(colors);

  function applyColors() {
    const target = "body .monaco-editor .view-line span.highlight-line-decoration.highlight-line-decoration";
    colors.textContent = target + "," + target + " *{background-color:" + state.bg +
      " !important;color:" + state.fg + " !important}";
    const mark = $("hl-preview").querySelector("mark");
    mark.style.background = state.bg;
    mark.style.color = state.fg;
  }

  function renderWorld() {
    const paths = (world ? world.map((f) => f.path) : BUNDLED).filter((p) => p !== "world_icon.jpeg");
    const tree = $("world-tree");
    tree.innerHTML = "";
    const add = (text, inside) => {
      const line = document.createElement("div");
      line.textContent = text;
      if (inside) line.className = "inside";
      tree.appendChild(line);
    };
    add("db/");
    paths.filter((p) => p.startsWith("db/")).forEach((p) => add(p.slice(3), true));
    add("level.dat");
    $("world-label").textContent = world ? "Replace World" : "Upload World";
    $("btn-world-delete").style.display = world ? "flex" : "none";
  }

  function setWorld(files) {
    world = files;
    window.editorStorage.setMeta("customWorld", files).catch((err) => console.warn("Could not save world", err));
    renderWorld();
  }

  async function readWorld(list) {
    const picked = Array.from(list)
      .map((file) => ({ file, path: file.webkitRelativePath.split("/").slice(1).join("/") }))
      .filter((f) => f.path === "level.dat" || f.path === "world_icon.jpeg" || f.path.startsWith("db/"));
    if (!picked.some((f) => f.path === "level.dat") || !picked.some((f) => f.path.startsWith("db/"))) {
      $("world-note").textContent = "Pick a world folder with level.dat and db/";
      return;
    }
    $("world-note").textContent = "";
    setWorld(await Promise.all(picked.map(async (f) => ({
      path: f.path, bytes: new Uint8Array(await f.file.arrayBuffer())
    }))));
  }

  function historyFile(packs, type) {
    const list = packs.filter((p) => p.packType === type).map((p) => {
      let name = p.folderName;
      try { name = JSON.parse(p.files.find((f) => f.relPath === "manifest.json").content).header.name; } catch (e) {}
      return { can_be_redownloaded: false, name, uuid: p.uuid, version: p.version };
    });
    if (!list.length) return [];
    return [{ root: true, relPath: "world_" + type + "_pack_history.json", content: JSON.stringify({ packs: list }, null, 2) }];
  }

  const exportWorld = window.worldArchiver.exportWorld;
  window.worldArchiver.exportWorld = (packs, levelName, dbFiles, levelDat, onSaved) => {
    if (world) {
      levelDat = world.find((f) => f.path === "level.dat").bytes;
      dbFiles = world.filter((f) => f.path !== "level.dat").map((f) => (
        f.path.startsWith("db/")
          ? { relPath: f.path.slice(3), bytes: f.bytes }
          : { root: true, relPath: f.path, bytes: f.bytes }
      ));
    }
    dbFiles = dbFiles.concat(historyFile(packs, "behavior"), historyFile(packs, "resource"));
    exportWorld(packs, levelName, dbFiles, levelDat, onSaved);
  };

  function autoInstall(tries) {
    const missing = ["server", "server-ui", "schemas"]
      .filter((id) => !window.settingsPanel.getInstalledCurrent(id));
    missing.forEach((id) => {
      const btn = $("btn-update-" + id);
      if (!btn.disabled) btn.click();
    });
    if (missing.length && tries > 0) setTimeout(autoInstall, 3000, tries - 1);
  }

  const applyTheme = window.interfaceSettings.apply;
  window.interfaceSettings.apply = (monaco) => {
    applyTheme(monaco);
    monacoInstance = monaco;
    monaco.editor.onDidCreateModel((m) => setTimeout(() => m.updateOptions({ tabSize: state.tab })));
    applyFont();
    applyTab();
  };

  $("btn-hl").addEventListener("click", () => $("hl-dropdown").classList.toggle("visible"));
  ["bg", "fg"].forEach((key) => {
    const input = $("hl-" + key);
    input.value = state[key];
    input.addEventListener("input", () => { state[key] = input.value; save(); applyColors(); });
  });
  $("btn-world").addEventListener("click", () => $("world-input").click());
  $("btn-world-delete").addEventListener("click", () => setWorld(null));
  $("world-input").addEventListener("change", (e) => {
    readWorld(e.target.files).catch((err) => console.warn("Could not read world", err));
    e.target.value = "";
  });

  choices("font-sizes", FONTS, "font", applyFont);
  choices("tab-sizes", TABS, "tab", applyTab);
  applyColors();
  window.editorStorage.getMeta("customWorld", null).then((files) => { world = files; renderWorld(); });
  window.caches?.keys().then((keys) => {
    const key = keys.find((k) => k.startsWith("casiacemc-app-"));
    if (key) $("app-version").textContent = key.replace("casiacemc-app-", "");
  });
  setTimeout(autoInstall, 3000, 5);
  window.addEventListener("online", () => setTimeout(autoInstall, 3000, 5));
})();