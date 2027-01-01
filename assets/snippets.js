(function () {
  const KEY = "customSnippets";
  const LIMIT = 100;
  const $ = (id) => document.getElementById(id);
  const LANGUAGE = { js: "javascript", json: "json" };
  let list = [];

  const save = () => window.editorStorage.setMeta(KEY, list).catch((err) => console.warn("Could not save snippets", err));
  const mainEditor = () => window.monaco?.editor.getEditors().find((e) => e.getContainerDomNode().id === "editor-container");

  function el(tag, props, children) {
    const node = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((child) => node.append(child));
    return node;
  }

  const icon = (name) => el("span", { className: "icon " + name });
  const tag = (type) => el("span", { className: "snip-tag " + type, textContent: type.toUpperCase() });

  function button(className, children, onClick) {
    const node = el("button", { type: "button", className }, children);
    node.addEventListener("click", onClick);
    return node;
  }

  function scrim(className) {
    const node = el("div", { className: "drop-scrim " + (className || "") });
    node.addEventListener("click", (e) => { if (e.target === node) node.remove(); });
    document.body.appendChild(node);
    return node;
  }

  // ── Settings list ──
  const createRow = button("ui-row snip-create", [
    el("span", { className: "row-label" }, [icon("i-create-snippet"), "Create Snippet"]),
    el("span", { id: "snip-count" })
  ], askName);
  const rows = el("div", { id: "snip-list" });

  // ── Toolbar button ──
  const toolbarBtn = button("toolbar-btn-wide", [icon("i-snippet")], openPicker);
  toolbarBtn.id = "btn-snippets";
  toolbarBtn.title = "Snippets";
  toolbarBtn.addEventListener("pointerdown", (e) => e.preventDefault());

  function render() {
    rows.textContent = "";
    list.forEach((snippet) => {
      const open = button("snip-open", [icon("i-snippet"), el("span", { className: "snip-name", textContent: snippet.name }), tag(snippet.type)],
        () => openEditor(snippet));
      const trash = button("bare-btn snip-trash", [icon("i-trash")], () => {
        confirmBox('Delete "' + snippet.name + '"?', "Delete", "Keep", () => {
          list = list.filter((s) => s !== snippet);
          save();
          render();
        });
      });
      rows.append(el("div", { className: "snip-row" }, [open, trash]));
    });
    $("snip-count").textContent = list.length + "/" + LIMIT;
    createRow.disabled = list.length >= LIMIT;
    toolbarBtn.style.display = list.length ? "flex" : "none";
  }

  function confirmBox(message, okText, stayText, onOk) {
    const back = scrim("center");
    back.append(el("div", { className: "snip-box" }, [
      el("div", { className: "snip-message", textContent: message }),
      el("div", { className: "snip-actions" }, [
        button("snip-btn", [stayText], () => back.remove()),
        button("snip-btn danger", [okText], () => { back.remove(); onOk(); })
      ])
    ]));
    return back;
  }

  // ── Phone back button ──
  function watchBack(onBack) {
    let stopped = false;
    if (window.CloseWatcher) {
      let watcher = null;
      const arm = () => {
        watcher = new window.CloseWatcher();
        watcher.onclose = () => {
          if (stopped) return;
          onBack();
          arm();
        };
      };
      arm();
      return () => { stopped = true; watcher.destroy(); };
    }
    const pop = () => {
      history.pushState({ snippet: true }, "");
      onBack();
    };
    history.pushState({ snippet: true }, "");
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      if (history.state?.snippet) history.back();
    };
  }

  // ── Name dialog ──
  function askName() {
    if (list.length >= LIMIT) return;
    let type = "js";
    const back = scrim("center");
    const input = el("input", { type: "text", maxLength: 40, placeholder: "Snippet name", autocomplete: "off", spellcheck: false });
    const note = el("div", { className: "snip-note" });
    const typeBtn = button("snip-btn", [], () => {
      const menu = scrim();
      const box = el("div", { className: "drop-list" }, ["js", "json"].map((value) =>
        button(value === type ? "active" : "", [value.toUpperCase()], () => { type = value; showType(); menu.remove(); })));
      menu.append(box);
      const rect = typeBtn.getBoundingClientRect();
      box.style.left = rect.left + "px";
      box.style.top = (rect.bottom + 4) + "px";
    });
    const showType = () => { typeBtn.textContent = ""; typeBtn.append(icon("i-file-code"), tag(type)); };
    const create = button("snip-btn primary", ["Create"], () => {
      const name = input.value.trim();
      if (!name) return;
      if (list.some((s) => s.name === name)) { note.textContent = "That name already exists"; return; }
      back.remove();
      openEditor({ name, type, code: "" }, true);
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") create.click(); });
    input.addEventListener("input", () => { note.textContent = ""; });
    showType();

    back.append(el("div", { className: "snip-box" }, [
      el("div", { className: "snip-head" }, ["New snippet", button("bare-btn", ["✕"], () => back.remove())]),
      input,
      note,
      el("div", { className: "snip-actions spread" }, [typeBtn, create])
    ]));
    input.focus();
  }

  // ── Snippet mode ──
  const hideClass = (id, name) => {
    const node = $(id);
    if (!node || !node.classList.contains(name)) return () => {};
    node.classList.remove(name);
    return () => node.classList.add(name);
  };

  function openEditor(snippet, isNew) {
    const editor = mainEditor();
    if (!editor || document.body.classList.contains("snippet-editing")) return;

    const previous = {
      model: editor.getModel(),
      view: editor.saveViewState(),
      readOnly: editor.getOption(window.monaco.editor.EditorOption.readOnly),
      name: $("current-file-name").textContent,
      type: $("current-file-type").className,
      typeText: $("current-file-type").textContent,
      dot: $("current-file-dot").className,
      disabled: ["btn-find", "btn-diagnose"].map((id) => [$(id), $(id).disabled])
    };

    const fileName = snippet.name.replace(/[\/\\]/g, "_") + "." + snippet.type;
    const uri = window.monaco.Uri.from({ scheme: "inmemory", authority: "snippet", path: "/" + fileName });
    window.monaco.editor.getModel(uri)?.dispose();
    const model = window.monaco.editor.createModel(snippet.code, LANGUAGE[snippet.type], uri);
    try {
      const tab = (JSON.parse(localStorage.getItem("mccCode")) || {}).tab;
      if (tab) model.updateOptions({ tabSize: tab });
    } catch (e) {}

    const closeOverlays = () => {
      ["find-dropdown", "find-bubble", "error-bubble", "goto-bar", "kb-action-menu"].forEach((id) => $(id)?.classList.remove("visible"));
      $("btn-find").classList.remove("active");
      window.touchInput?.hideSelectionHandles();
    };

    closeOverlays();
    const restore = [
      hideClass("settings-panel", "visible"),
      hideClass("files-panel", "visible"),
      hideClass("files-overlay", "visible"),
      hideClass("file-preview", "visible")
    ];
    const wasPreviewing = document.body.classList.contains("previewing");
    const noFile = $("no-file-state");
    const noFileShown = noFile && !noFile.classList.contains("hidden");
    document.body.classList.remove("previewing");
    document.body.classList.add("snippet-editing");
    noFile?.classList.add("hidden");
    previous.disabled.forEach(([node]) => { node.disabled = false; });

    $("current-file-name").textContent = snippet.name;
    $("current-file-type").className = "current-file-type snip-tag " + snippet.type;
    $("current-file-type").textContent = snippet.type.toUpperCase();
    $("current-file-dot").className = "current-file-dot snip-tag " + snippet.type;

    const error = el("div", { id: "snip-error" }, ["Nothing to save"]);
    let timer = null;
    let listener = null;

    const refresh = () => {
      window.keyboardToolbar?.updateUndoRedo();
      window.editorOverlays?.onMarkersChanged();
    };

    let dialog = null;
    let stopBack = null;
    const askCancel = () => {
      if (dialog?.isConnected) return;
      error.remove();
      dialog = confirmBox("Are you sure to cancel it?", "Cancel", "Keep editing", close);
    };

    const close = () => {
      clearTimeout(timer);
      stopBack();
      closeOverlays();
      listener.dispose();
      editor.setModel(previous.model);
      if (previous.view) editor.restoreViewState(previous.view);
      editor.updateOptions({ readOnly: previous.readOnly });
      model.dispose();

      bar.remove();
      error.remove();
      document.body.classList.remove("snippet-editing");
      document.body.classList.toggle("previewing", wasPreviewing);
      noFile?.classList.toggle("hidden", !noFileShown);
      $("current-file-name").textContent = previous.name;
      $("current-file-type").className = previous.type;
      $("current-file-type").textContent = previous.typeText;
      $("current-file-dot").className = previous.dot;
      previous.disabled.forEach(([node, disabled]) => { node.disabled = disabled; });
      if (!previous.model) ["btn-undo", "btn-redo"].forEach((id) => { $(id).disabled = true; });
      restore.forEach((show) => show());
      refresh();
    };

    const done = button("snip-done", [icon("i-file-code"), isNew ? "Create" : "Save"], () => {
      const code = model.getValue();
      if (!code.trim()) {
        document.body.appendChild(error);
        const rect = done.getBoundingClientRect();
        error.style.left = rect.left + "px";
        error.style.top = (rect.bottom + 8) + "px";
        clearTimeout(timer);
        timer = setTimeout(() => error.remove(), 2500);
        return;
      }
      snippet.code = code;
      if (isNew) list.push(snippet);
      save();
      close();
      render();
    });

    const trash = button("snip-back", [icon("i-trash")], askCancel);
    trash.title = "Cancel";
    const bar = el("div", { id: "snip-bar" }, [trash, el("span", { className: "snip-divider" }), done]);
    $("btn-files").before(bar);

    editor.setModel(model);
    editor.updateOptions({ readOnly: false });
    listener = model.onDidChangeContent(() => {
      error.remove();
      window.keyboardToolbar?.updateUndoRedo();
    });
    refresh();
    stopBack = watchBack(() => {
      if (dialog?.isConnected) dialog.remove();
      else askCancel();
    });
  }

  // ── Picker (top toolbar) ──
  function openPicker() {
    const editor = mainEditor();
    const language = editor?.getModel()?.getLanguageId();
    const matches = list.filter((s) => LANGUAGE[s.type] === language);
    const back = scrim();
    const search = el("input", { type: "text", placeholder: "Find snippet", autocomplete: "off", spellcheck: false, enterKeyHint: "search" });
    const clear = button("snip-clear", ["✕"], () => { search.value = ""; show(); search.focus(); });
    clear.addEventListener("pointerdown", (e) => e.preventDefault());
    const items = el("div", { id: "snip-items" });

    const show = () => {
      const query = search.value.trim().toLowerCase();
      clear.hidden = !search.value;
      items.textContent = "";
      matches.filter((s) => s.name.toLowerCase().includes(query)).forEach((snippet) => {
        items.append(button("", [snippet.name], () => {
          back.remove();
          editor.pushUndoStop();
          editor.executeEdits("snippet", [{ range: editor.getSelection(), text: snippet.code, forceMoveMarkers: true }]);
          editor.pushUndoStop();
          editor.focus();
          window.keyboardToolbar?.updateUndoRedo();
        }));
      });
      if (!items.children.length) items.append(el("div", { className: "snip-empty", textContent: "No snippets" }));
    };

    search.addEventListener("input", show);
    const box = el("div", { id: "snip-picker" }, [el("div", { className: "snip-search" }, [search, clear]), items]);
    back.append(box);
    const rect = toolbarBtn.getBoundingClientRect();
    box.style.left = rect.left + "px";
    box.style.top = (rect.bottom + 4) + "px";
    show();
  }

  $("hl-sub").after(createRow, rows);
  $("btn-files").after(toolbarBtn);
  render();
  window.editorStorage.getMeta(KEY, []).then((saved) => { list = saved || []; render(); });
})();
