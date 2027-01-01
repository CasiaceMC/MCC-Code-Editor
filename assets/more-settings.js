(function () {
  const $ = (id) => document.getElementById(id);
  const KEY = "mccCode";
  const FONTS = [9, 10.3, 11, 12, 14, 16];
  const TABS = [2, 4, 8];
  const state = { font: 10.3, tab: 4, bg: "#b49bff", fg: "#000000" };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  let monacoInstance = null;
  let world = null;

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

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
    $("world-label").textContent = world ? "Uploaded" : "Built-in";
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
    const missing = ["server", "server-ui", "schemas", "commands", "molang"]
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

  ["bg", "fg"].forEach((key) => {
    const btn = $("hl-" + key);
    const paint = () => { btn.querySelector(".swatch").style.background = state[key]; };
    paint();
    btn.addEventListener("click", () => window.pickers.color(btn.textContent, state[key], (hex) => {
      state[key] = hex;
      save();
      applyColors();
      paint();
    }));
  });

  const NAME_KEY = "mccWorldName";
  const nameInput = $("world-name");
  const showName = () => {
    try { nameInput.value = localStorage.getItem(NAME_KEY) || "test_world"; } catch (e) { nameInput.value = "test_world"; }
  };
  showName();
  nameInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const name = nameInput.value.replace(/\.mcworld$/i, "").replace(/[\\/:*?"<>|]/g, "").trim();
    try { localStorage.setItem(NAME_KEY, name || "test_world"); } catch (err) {}
    nameInput.blur();
  });
  nameInput.addEventListener("blur", showName);
  $("btn-world-name").addEventListener("click", () => { nameInput.focus(); nameInput.select(); });

  $("btn-world").addEventListener("click", () => $("world-input").click());
  $("btn-world-delete").addEventListener("click", () => setWorld(null));
  $("world-input").addEventListener("change", (e) => {
    readWorld(e.target.files).catch((err) => console.warn("Could not read world", err));
    e.target.value = "";
  });

  const choose = (id, options, key, apply) => window.pickers.list($(id), options,
    () => state[key], (value) => { state[key] = value; save(); apply(); });
  choose("font-field", FONTS, "font", applyFont);
  choose("tab-field", TABS, "tab", applyTab);

  // ── Tabs ──
  const body = $("settings-body");
  const tabs = Array.from(document.querySelectorAll(".settings-tab"));
  const panes = Array.from(body.querySelectorAll(".settings-pane"));
  tabs.forEach((tab, i) => tab.addEventListener("click", () =>
    body.scrollTo({ left: i * body.clientWidth, behavior: "smooth" })));
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.intersectionRatio < 0.6) return;
    tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.pane === entry.target.dataset.pane));
  }), { root: body, threshold: 0.6 });
  panes.forEach((pane) => observer.observe(pane));
  applyColors();
  window.editorStorage.getMeta("customWorld", null).then((files) => { world = files; renderWorld(); });
  window.caches?.keys().then((keys) => {
    const key = keys.find((k) => k.startsWith("casiacemc-app-"));
    if (key) $("app-version").textContent = key.replace("casiacemc-app-", "");
  });
  setTimeout(autoInstall, 3000, 5);
  window.addEventListener("online", () => setTimeout(autoInstall, 3000, 5));
})();
