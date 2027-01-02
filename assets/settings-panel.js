window.settingsPanel = (function () {
  const MONACO_CURRENT = "0.55.1";
  const MONACO_RELEASES_URL = "https://github.com/microsoft/monaco-editor/releases";

  const NPM_PACKAGES = {
    "server":    { npm: "@minecraft/server",    file: "index.d.ts" },
    "server-ui": { npm: "@minecraft/server-ui", file: "index.d.ts" }
  };

  const SCHEMA_REPO = "Blockception/Minecraft-bedrock-json-schemas";
  const SCHEMA_BRANCH = "main";

  const SCHEMA_MAP_VERSION = 4;

  const DATA_REPO = "Mojang/bedrock-samples";
  const DATA_LIBS = {
    commands: {
      label: "Mojang commands",
      path: "metadata/command_modules/mojang-commands.json",
      read: (json) => ({
        commands: json.commands.map((c) => ({ name: c.name, aliases: (c.aliases || []).map((a) => a.name || a), description: c.description || "" }))
      })
    },
    molang: {
      label: "Mojang Molang",
      path: "metadata/molang_modules/mojang-molang-queries.json",
      // Raise this when read() changes, so saved lists are downloaded again.
      listVersion: 2,
      read: (json) => ({
        queries: json.queries.filter((q) => !/^deprecated/i.test(q.description || "") &&
          !(q.version_ranges || []).every((range) => range.last_version)).map((q) => ({ name: q.name, description: q.description || "" })),
        math: (json.math_functions || []).map((m) => ({ name: m.name, description: m.description || "" }))
      })
    }
  };

  const IDS = ["server", "server-ui", "schemas", "commands", "molang"];

  const state = {
    installed: {},
    remote: {},
    patch: {},
    busy: {},
    failures: []
  };

  function $(id) { return document.getElementById(id); }

  function isOnline() { return navigator.onLine !== false; }

  function fetchJson(url) {
    return fetch(url, { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
      return r.json();
    });
  }

  function fetchText(url) {
    return fetch(url, { cache: "no-store" }).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
      return r.text();
    });
  }

  function parseVersion(v) {
    return String(v || "").split("-")[0].split(".").map((n) => parseInt(n, 10) || 0);
  }

  function isNewerVersion(remote, local) {
    const a = parseVersion(remote);
    const b = parseVersion(local);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || 0;
      const y = b[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    } catch (e) {
      return iso || "";
    }
  }

  // ── Rendering ──
  const bySha = (id) => id === "schemas" || !!DATA_LIBS[id];
  const labelOf = (id) => id === "schemas" ? "Blockception schemas" : DATA_LIBS[id] ? DATA_LIBS[id].label : NPM_PACKAGES[id].npm;

  function installedLabel(id, current) {
    if (!current) return null;
    if (bySha(id)) return "As of " + formatDate(current.date);
    return current.version;
  }

  function isNewAvailable(id) {
    const current = state.installed[id] && state.installed[id].current;
    const remote = state.remote[id];
    if (!current || !remote) return false;
    if (bySha(id)) return !!remote.sha && remote.sha !== current.sha;
    return isNewerVersion(remote.version, current.version);
  }

  function renderRow(id) {
    const record = state.installed[id];
    const current = record && record.current;
    const remote = state.remote[id];
    const online = isOnline();

    const verEl = $("ver-" + id);
    const newEl = $("new-" + id);
    const linkEl = $("link-" + id);
    const noteEl = $("note-" + id);
    const updateBtn = $("btn-update-" + id);
    if (!verEl) return;

    if (current) {
      verEl.textContent = installedLabel(id, current);
      verEl.classList.remove("no-install");
    } else {
      verEl.textContent = "No Install API";
      verEl.classList.add("no-install");
    }

    newEl.classList.toggle("visible", isNewAvailable(id));

    if (remote && remote.url && online) {
      linkEl.href = remote.url;
      linkEl.classList.add("visible");
    } else {
      linkEl.classList.remove("visible");
    }

    const missingFiles = current && current.missing;
    if (state.patch[id]) {
      noteEl.textContent = "Patch not applied: " + state.patch[id];
      noteEl.classList.add("visible");
    } else if (missingFiles && missingFiles.length) {
      noteEl.textContent = missingFiles.length + " schema file(s) not found: " + missingFiles.join(", ");
      noteEl.classList.add("visible");
    } else {
      noteEl.textContent = "";
      noteEl.classList.remove("visible");
    }

    const busy = !!state.busy[id];
    updateBtn.classList.toggle("busy", busy);

    const needsReinstall = id === "schemas" && !!current && current.mapVersion !== SCHEMA_MAP_VERSION;
    const hasUpdate = !!current && (isNewAvailable(id) || needsReinstall);
    const canUpdate = online && !busy && !!remote && (!current || hasUpdate);
    updateBtn.disabled = !canUpdate;
    updateBtn.style.display = online && hasUpdate ? "flex" : "none";
  }

  function renderAll() {
    IDS.forEach(renderRow);
    updateDot();
    renderWarning();
  }

  function updateDot() {
    const missing = IDS.some((id) => !(state.installed[id] && state.installed[id].current));
    $("settings-dot")?.classList.toggle("visible", missing);
  }

  function renderWarning() {
    const el = $("settings-warning");
    if (!el) return;
    if (isOnline() && state.failures.length > 0) {
      el.textContent = "Just in case: could not read " + state.failures.join(", ") +
        ". The source may be unreachable or its format changed.";
      el.classList.add("visible");
    } else {
      el.textContent = "";
      el.classList.remove("visible");
    }
  }

  // ── Installed state ──
  function loadInstalled() {
    if (!window.editorStorage) return Promise.resolve();
    return Promise.all(IDS.map((id) =>
      window.editorStorage.getPackage(id)
        .then((rec) => { state.installed[id] = rec; })
        .catch(() => { state.installed[id] = null; })
    ));
  }

  // ── Remote checks (online only, quiet) ──
  function checkNpm(id) {
    const def = NPM_PACKAGES[id];
    return fetchJson("https://data.jsdelivr.com/v1/package/npm/" + def.npm).then((info) => {
      const version = info && info.tags && info.tags.latest;
      if (!version) throw new Error("No latest tag for " + def.npm);
      state.remote[id] = {
        version: version,
        url: "https://www.npmjs.com/package/" + def.npm + "/v/" + version
      };
    });
  }

  function checkSchemas() {
    return fetchJson("https://api.github.com/repos/" + SCHEMA_REPO + "/commits/" + SCHEMA_BRANCH).then((info) => {
      const sha = info && info.sha;
      const date = info && info.commit && info.commit.committer && info.commit.committer.date;
      if (!sha || !date) throw new Error("Unexpected GitHub response");
      state.remote.schemas = {
        sha: sha,
        date: date,
        url: "https://github.com/" + SCHEMA_REPO
      };
    });
  }

  function checkData(id) {
    const def = DATA_LIBS[id];
    const url = "https://api.github.com/repos/" + DATA_REPO + "/commits?per_page=1&path=" + def.path;
    return fetchJson(url).then((list) => {
      const info = list && list[0];
      const date = info && info.commit && info.commit.committer && info.commit.committer.date;
      if (!info || !info.sha || !date) throw new Error("Not found: " + def.path);
      state.remote[id] = { sha: info.sha, date: date, url: "https://github.com/" + DATA_REPO };
    });
  }

  function checkMonaco() {
    const box = $("settings-monaco-notice");
    if (!box) return Promise.resolve();
    return fetchJson("https://data.jsdelivr.com/v1/package/npm/monaco-editor").then((info) => {
      const latest = info && info.tags && info.tags.latest;
      if (latest && isNewerVersion(latest, MONACO_CURRENT)) {
        $("monaco-notice-text").textContent = "Monaco " + latest + " is available (you have " + MONACO_CURRENT + ")";
        $("monaco-notice-link").href = MONACO_RELEASES_URL;
        box.classList.add("visible");
      } else {
        box.classList.remove("visible");
      }
    }).catch(() => box.classList.remove("visible"));
  }

  function checkAll() {
    if (!isOnline()) {
      $("settings-monaco-notice")?.classList.remove("visible");
      state.failures = [];
      renderAll();
      return Promise.resolve();
    }

    state.failures = [];
    const checks = [
      checkNpm("server").catch(() => state.failures.push("@minecraft/server")),
      checkNpm("server-ui").catch(() => state.failures.push("@minecraft/server-ui")),
      checkSchemas().catch(() => state.failures.push("Blockception schemas")),
      ...Object.keys(DATA_LIBS).map((id) => checkData(id).catch(() => state.failures.push(labelOf(id)))),
      checkMonaco()
    ];
    return Promise.all(checks).then(() => {
      renderAll();
      Object.keys(DATA_LIBS).forEach((id) => {
        const current = getInstalledCurrent(id);
        if (current && current.listVersion !== DATA_LIBS[id].listVersion) runInstall(id);
      });
    });
  }

  // ── Install ──
  function notifyChanged(id) {
    document.dispatchEvent(new CustomEvent("mcc-packages-changed", { detail: { id: id } }));
  }

  function installNpm(id) {
    const def = NPM_PACKAGES[id];
    const remote = state.remote[id];
    const url = "https://cdn.jsdelivr.net/npm/" + def.npm + "@" + remote.version + "/" + def.file;
    return fetchText(url).then((text) => {
      if (!text || text.length < 100) throw new Error("Downloaded file looks empty");
      return window.editorStorage.installPackage(id, {
        version: remote.version,
        text: text,
        installedAt: Date.now()
      });
    });
  }

  const SCHEMA_FILE_MAP = {
    "behavior/animation_controllers/animation_controller.json": "behavior/animation_controller.json",
    "behavior/animations/animations.json": "behavior/animations.json",
    "behavior/blocks/blocks.json": "behavior/blocks.json",
    "behavior/item_catalog/crafting_item_catalog.json": "behavior/crafting_item_catalog.json",
    "behavior/entities/entities.json": "behavior/entities.json",
    "behavior/items/items.json": "behavior/items.json",
    "behavior/loot_tables/loot_tables.json": "behavior/loot_tables.json",
    "behavior/recipes/recipes.json": "behavior/recipes.json",
    "behavior/spawn_rules/spawn_rules.json": "behavior/spawn_rules.json",
    "behavior/trading/trading.json": "behavior/trading.json",
    "resource/animations/animations.json": "resources/actor_animation.json",
    "resource/animation_controllers/animation_controller.json": "resources/animation_controller.json",
    "resource/attachables/attachables.json": "resources/attachables.json",
    "resource/biomes/biomes.json": "resources/biomes.json",
    "resource/blocks.json": "resources/blocks.json",
    "resource/entity/entity.json": "resources/entity.json",
    "resource/textures/flipbook_textures.json": "resources/flipbook_textures.json",
    "resource/fog/fog.json": "resources/fog.json",
    "resource/textures/item_texture.json": "resources/item_texture.json",
    "resource/materials/materials.json": "resources/materials.json",
    "resource/models/entity/model_entity.json": "resources/model_entity.json",
    "resource/sounds/music_definitions.json": "resources/music_definitions.json",
    "resource/particles/particles.json": "resources/particles.json",
    "resource/render_controllers/render_controllers.json": "resources/render_controllers.json",
    "resource/sounds/sound_definitions.json": "resources/sound_definitions.json",
    "resource/textures/terrain_texture.json": "resources/terrain_texture.json",
    "resource/textures/texture_list.json": "resources/textures_list.json",
    "resource/textures/texture_set.json": "resources/texture_set.json",
    "behavior/features/features.json": "behavior/features.json",
    "behavior/feature_rules/feature_rules.json": "behavior/feature_rules.json",
    "behavior/cameras/presets/cameras.json": "behavior/cameras.json",
    "behavior/dialogue/dialogue.json": "behavior/dialogue.json",
    "behavior/biomes/biomes.json": "behavior/biomes.json",
    "behavior/voxel_shapes/voxel_shape.json": "behavior/voxel_shape.json",
    "behavior/worldgen/jigsaw_structures/jigsaw.json": "behavior/jigsaw.json",
    "behavior/worldgen/processors/processor_list.json": "behavior/processor_list.json",
    "behavior/worldgen/structure_sets/structure_set.json": "behavior/structure_set.json",
    "behavior/worldgen/template_pools/template_pool.json": "behavior/template_pool.json",
    "resource/block_culling/block_culling.json": "resources/block_culling.json",
    "resource/lighting/lighting.json": "resources/lighting.json",
    "resource/atmospherics/atmospherics.json": "resources/atmospherics.json",
    "resource/color_grading/color_grading.json": "resources/color_grading.json",
    "resource/water/water.json": "resources/water.json",
    "resource/local_lighting/local_lighting.json": "resources/local_lighting.json",
    "resource/point_lights/point_lights.json": "resources/point_lights.json",
    "resource/pbr/pbr.json": "resources/pbr.json",
    "resource/shadows/shadows.json": "resources/shadows.json",
    "general/manifest.json": "manifest.json",
    "general/world_x_packs.json": "world_x_packs.json",
    "language/languages.json": "languages.json"
  };

  function installSchemas() {
    const remote = state.remote.schemas;
    const base = "https://cdn.jsdelivr.net/gh/" + SCHEMA_REPO + "@" + remote.sha;
    const listUrl = "https://data.jsdelivr.com/v1/packages/gh/" + SCHEMA_REPO + "@" + remote.sha + "?structure=flat";
    const files = {};
    const missing = [];

    function baseOf(p) { return p.slice(p.lastIndexOf("/") + 1); }

    return fetchJson(listUrl).catch(() => ({ files: [] })).then((listing) => {
      const names = ((listing && listing.files) || []).map((f) => f.name);
      const nameSet = new Set(names);
      const haveListing = names.length > 0;

      const jobs = Object.keys(SCHEMA_FILE_MAP).map((repoPath) => {
        const localName = SCHEMA_FILE_MAP[repoPath];
        let found = (!haveListing || nameSet.has("/" + repoPath)) ? "/" + repoPath : null;

        if (!found) {
          const top = "/" + repoPath.split("/")[0] + "/";
          const wanted = [baseOf(repoPath), baseOf(localName)];
          const candidates = names
            .filter((n) => n.startsWith(top) && wanted.indexOf(baseOf(n)) !== -1)
            .sort((a, b) => a.length - b.length);
          found = candidates[0] || null;
        }

        if (!found) {
          missing.push(localName);
          return Promise.resolve();
        }

        return fetchText(base + found)
          .then((text) => { files[localName] = text; })
          .catch(() => { missing.push(localName); });
      });

      return Promise.all(jobs).then(() => {
        if (Object.keys(files).length < 15) throw new Error("Too few schema files downloaded");
        return window.editorStorage.installPackage("schemas", {
          sha: remote.sha,
          date: remote.date,
          files: files,
          missing: missing,
          mapVersion: SCHEMA_MAP_VERSION,
          installedAt: Date.now()
        });
      });
    });
  }

  function installData(id) {
    const def = DATA_LIBS[id];
    const remote = state.remote[id];
    const url = "https://raw.githubusercontent.com/" + DATA_REPO + "/" + remote.sha + "/" + def.path;
    return fetchJson(url).then((json) => {
      const data = def.read(json);
      if (!Object.values(data)[0].length) throw new Error("Empty list in " + def.path);
      return window.editorStorage.installPackage(id, Object.assign({ sha: remote.sha, date: remote.date, listVersion: def.listVersion, installedAt: Date.now() }, data));
    });
  }

  function runInstall(id) {
    if (state.busy[id] || !isOnline() || !state.remote[id]) return;
    state.busy[id] = true;
    renderRow(id);

    const job = id === "schemas" ? installSchemas() : DATA_LIBS[id] ? installData(id) : installNpm(id);
    job.then((record) => {
      state.installed[id] = record;
      state.patch[id] = null;
      notifyChanged(id);
    }).catch((err) => {
      console.warn("Install failed", id, err);
      if (state.failures.indexOf(labelOf(id)) === -1) state.failures.push(labelOf(id));
    }).then(() => {
      state.busy[id] = false;
      renderAll();
    });
  }

  // ── Open / close ──
  function openPanel() {
    $("settings-panel")?.classList.add("visible");
    loadInstalled().then(() => {
      renderAll();
      checkAll();
    });
  }

  function closePanel() {
    $("settings-panel")?.classList.remove("visible");
  }

  function setPatchStatus(id, ok, message) {
    state.patch[id] = ok ? null : (message || "text did not match");
    renderRow(id);
  }

  function getInstalledCurrent(id) {
    const rec = state.installed[id];
    return rec && rec.current ? rec.current : null;
  }

  // ── Bind ──
  function bind() {
    $("btn-settings")?.addEventListener("click", openPanel);
    $("btn-settings-close")?.addEventListener("click", closePanel);

    IDS.forEach((id) => {
      $("btn-update-" + id)?.addEventListener("click", () => runInstall(id));
    });

    window.addEventListener("online", () => { if (isOnline()) checkAll(); });
    window.addEventListener("offline", renderAll);
  }

  function init() {
    bind();
    loadInstalled().then(() => {
      renderAll();
      checkAll();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return { setPatchStatus, getInstalledCurrent };
})();
