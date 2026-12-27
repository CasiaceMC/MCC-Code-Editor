/* projects-panel.js */
(function () {
  const LIMIT = 10;
  const store = window.editorStorage;
  const $ = (id) => document.getElementById(id);
  let names = [];
  let current = null;
  const selected = new Set();

  function loadProjects() {
    return Promise.all([store.getAllEntries(), store.getProjectRoot(), store.getMeta("noProjects", false)])
      .then(([entries, root, none]) => {
        names = entries.filter((e) => e.type === "folder" && e.parentPath === null)
          .map((e) => e.path).sort((a, b) => a.localeCompare(b));
        current = names.includes(root) ? root : null;
        document.body.classList.toggle("no-project", none);
        if (none) $("no-file-text").textContent = "No Code";
        render();
      });
  }

  function saveState() {
    if (!current) return Promise.resolve();
    return Promise.all([store.getActiveFile(), store.getExportCount(), store.getDefaultManifests()])
      .then(([activeFile, exportCount, defaults]) =>
        store.setMeta("project:" + current, { activeFile, exportCount, defaults }));
  }

  function openState(name) {
    return store.getMeta("project:" + name, null).then((saved) => {
      const s = saved || {};
      return Promise.all([
        store.setProjectRoot(name),
        store.setActiveFile(s.activeFile || null),
        store.setExportCount(s.exportCount || 0),
        store.setDefaultManifests(s.defaults || { data: null, resources: null }),
        store.setMeta("noProjects", !name)
      ]);
    });
  }

  function switchTo(name) {
    if (name === current) { $("home-view").classList.remove("visible"); return; }
    saveState().then(() => openState(name)).then(() => location.reload());
  }

    function createProject() {
    if (names.length >= LIMIT) return;
    const box = document.createElement("div");
    box.id = "pack-confirm";
    box.innerHTML =
      '<div id="pack-confirm-box">' +
      '<div class="pack-confirm-title">New project</div>' +
      '<div class="pack-confirm-text"></div>' +
      '<input type="text" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Project name">' +
      '<div class="pack-confirm-actions"><button data-no>Cancel</button><button data-yes disabled>Create</button></div>' +
      '</div>';
    document.body.appendChild(box);

    const input = box.querySelector("input");
    const yes = box.querySelector("[data-yes]");
    const submit = () => {
      if (yes.disabled) return;
      const name = input.value.trim();
      box.remove();
      makeProject(name);
    };
    input.addEventListener("input", () => {
      const name = input.value.trim();
      const taken = names.includes(name);
      box.querySelector(".pack-confirm-text").textContent = taken ? "That name already exists" : "";
      yes.disabled = !name || name.includes("/") || taken;
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    yes.addEventListener("click", submit);
    box.querySelector("[data-no]").addEventListener("click", () => box.remove());
    input.focus();
  }

  function makeProject(name) {
    saveState()
      .then(() => store.setMeta("project:" + name, null))
      .then(() => store.saveEntry({ path: name, name, parentPath: null, type: "folder", order: names.length }))
      .then(() => store.getExpandedFolders())
      .then((list) => store.setExpandedFolders((list || []).concat(name)))
      .then(() => openState(name))
      .then(() => location.reload());
  }

  function purgeLocal(list) {
    const inside = (path) => list.some((n) => path.startsWith(n + "/"));
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("mccView:") && inside(k.slice(8)))
        .forEach((k) => localStorage.removeItem(k));
      const ignored = JSON.parse(localStorage.getItem("mccIgnoredErrors")) || [];
      localStorage.setItem("mccIgnoredErrors", JSON.stringify(ignored.filter((k) => !inside(k))));
    } catch (err) {}
  }

  function removeProjects(list) {
    const gone = (path) => list.some((n) => path === n || path.startsWith(n + "/"));
    const rest = names.filter((n) => !list.includes(n));
    store.getAllEntries()
      .then((entries) => store.deleteEntries(entries.map((e) => e.path).filter(gone)))
      .then(() => Promise.all(list.map((n) => store.setMeta("project:" + n, null))))
      .then(() => store.getExpandedFolders())
      .then((paths) => store.setExpandedFolders((paths || []).filter((p) => !gone(p))))
      .then(() => {
        purgeLocal(list);
        selected.clear();
        if (!list.includes(current)) return loadProjects();
        return openState(rest[0] || null).then(() => location.reload());
      })
      .catch((err) => console.warn("Could not delete pack", err));
  }

  function askDelete(list) {
    const code = 10 + Math.floor(Math.random() * 90);
    const box = document.createElement("div");
    box.id = "pack-confirm";
    box.innerHTML =
      '<div id="pack-confirm-box">' +
      '<div class="pack-confirm-title">Delete pack?</div>' +
      '<div class="pack-confirm-text"></div>' +
      '<input type="text" inputmode="numeric" maxlength="2" autocomplete="off">' +
      '<div class="pack-confirm-actions"><button data-no>Cancel</button><button data-yes disabled>Delete</button></div>' +
      '</div>';
    box.querySelector(".pack-confirm-text").textContent =
      (list.length > 1 ? list.length + " packs" : '"' + list[0] + '"') +
      " will be permanently deleted. Type " + code + " to confirm.";

    const input = box.querySelector("input");
    const yes = box.querySelector("[data-yes]");
    input.addEventListener("input", () => { yes.disabled = input.value !== String(code); });
    box.querySelector("[data-no]").addEventListener("click", () => box.remove());
    yes.addEventListener("click", () => { box.remove(); removeProjects(list); });
    document.body.appendChild(box);
  }

  function toggle(name) {
    if (selected.has(name)) selected.delete(name);
    else selected.add(name);
    render();
  }

  function buildRow(name) {
    const row = document.createElement("div");
    row.className = "pack-row" + (name === current ? " active" : "") + (selected.has(name) ? " selected" : "");
    row.innerHTML = '<span class="icon i-pack"></span><span class="pack-name"></span>';
    row.querySelector(".pack-name").textContent = name;

    if (!selected.size) {
      const trash = document.createElement("button");
      trash.className = "bare-btn pack-trash";
      trash.innerHTML = '<span class="icon i-trash"></span>';
      trash.addEventListener("pointerdown", (e) => e.stopPropagation());
      trash.addEventListener("click", (e) => { e.stopPropagation(); askDelete([name]); });
      row.appendChild(trash);
    }

    let timer = null, held = false, x = 0, y = 0;
    const cancel = () => clearTimeout(timer);
    row.addEventListener("pointerdown", (e) => {
      held = false;
      x = e.clientX;
      y = e.clientY;
      if (selected.size) return;
      timer = setTimeout(() => { held = true; toggle(name); }, 450);
    });
    row.addEventListener("pointermove", (e) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) > 8) cancel();
    });
    row.addEventListener("pointerup", cancel);
    row.addEventListener("pointercancel", cancel);
    row.addEventListener("contextmenu", (e) => e.preventDefault());
    row.addEventListener("click", () => {
      if (held) return;
      if (selected.size) toggle(name);
      else switchTo(name);
    });
    return row;
  }

  function render() {
    const list = $("pack-list");
    list.innerHTML = "";
    names.forEach((name) => list.appendChild(buildRow(name)));
    $("pack-count").textContent = names.length + "/" + LIMIT;
    $("btn-pack-delete").style.display = selected.size ? "flex" : "none";
    $("btn-pack-add").disabled = names.length >= LIMIT;
  }

  $("btn-home").addEventListener("click", () => { selected.clear(); loadProjects(); });
  $("home-view").addEventListener("click", (e) => {
    if (e.target.id === "home-view") e.target.classList.remove("visible");
  });
  $("btn-pack-add").addEventListener("click", createProject);
  $("btn-pack-delete").addEventListener("click", () => askDelete(Array.from(selected)));
  $("btn-create-project").addEventListener("click", createProject);
  loadProjects();
})();