// ── Interface settings ──
window.interfaceSettings = (function () {
  const KEY = "mccInterface";
  const SIZES = [32, 36, 42, 48, 54];
  const $ = (id) => document.getElementById(id);
  const state = { day: false, row: 42, brightness: 60, fade: 20 };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  let monacoInstance = null;
  let dayStyle = null;
  let image = null;
  let imageUrl = null;
  let layerWidth = 0;
  let layerHeight = 0;

  const DAY = {
    "20,22,26": "250,247,240", "28,31,38": "242,238,230", "35,38,46": "232,228,218",
    "42,45,53": "218,213,202", "50,54,63": "206,201,190", "31,34,41": "232,228,219",
    "58,63,74": "188,183,172", "74,79,90": "160,156,148", "232,227,216": "35,37,42",
    "210,212,226": "43,45,51", "178,184,206": "68,71,80", "140,145,153": "92,95,102",
    "149,102,255": "58,60,66", "157,128,255": "58,60,66", "180,155,255": "40,42,48",
    "201,184,255": "35,37,42", "232,212,77": "138,112,0", "132,224,211": "14,124,112",
    "95,214,138": "30,132,70", "234,252,201": "70,95,20"
  };

  // ── Day theme ──
  function buildDayStyle() {
    let css = "";
    Array.from(document.styleSheets).forEach((sheet) => {
if (!sheet.href || !/main\.css|\/styles\//.test(sheet.href)) return;
      Array.from(sheet.cssRules).forEach((rule) => {
        if (!rule.selectorText || rule.selectorText.includes("highlight-line")) return;
        let body = "";
        Array.from(rule.style).forEach((prop) => {
          const value = rule.style.getPropertyValue(prop);
          if (!prop.endsWith("color") || !value) return;
          const next = value.replace(/(rgba?\()(\d+), (\d+), (\d+)/g, (m, fn, r, g, b) =>
            DAY[r + "," + g + "," + b] ? fn + DAY[r + "," + g + "," + b] : m);
          body += prop + ":" + next + (rule.style.getPropertyPriority(prop) ? " !important" : "") + ";";
        });
        if (body) css += rule.selectorText + "{" + body + "}";
      });
    });
    dayStyle = document.createElement("style");
    dayStyle.textContent = css;
    dayStyle.media = "not all";
    document.head.appendChild(dayStyle);
  }

  function defineLightTheme() {
    const tokens = {
      comment: "7A7D85", keyword: "5B3FBF", module: "0F7A50", binding: "1B7F3B", definition: "7A35B5",
      operator: "2F6F62", string: "2E6B5E", number: "0B6E82", literal: "4B35A8", constant: "6A3FA0",
      delimiter: "6B6F7A", identifier: "2B2D33", variable: "3F4556", type: "6A2FD0", namespace: "0E7C70",
      function: "5C6B00", property: "4A3F9A", selfref: "0E7C70", event: "8A3FA8",
      "doc.tag": "0E7C70", "doc.type": "4A3F9A", "doc.name": "5C6B00"
    };
    const rules = Object.keys(tokens).map((k) => ({ token: k + ".mineral", foreground: tokens[k] }));
    rules.push(
      { token: "string.key.json", foreground: "4A3F9A" },
      { token: "string.value.json", foreground: "2E6B5E" },
      { token: "number.json", foreground: "0B6E82" },
      { token: "keyword.json", foreground: "4B35A8" }
    );
    monacoInstance.editor.defineTheme("mineral-light", {
      base: "vs", inherit: true, rules,
      colors: {
        "editor.background": "#FAF7F0",
        "editor.foreground": "#2B2D33",
        "editorLineNumber.foreground": "#A09C94",
        "editorLineNumber.activeForeground": "#2A2C31",
        "editorCursor.foreground": "#2A2C31",
        "editor.selectionBackground": "#3A3C4233",
        "editor.lineHighlightBackground": "#EFEBE280"
      }
    });
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function applyTheme() {
    if (dayStyle) dayStyle.media = state.day ? "all" : "not all";
    document.body.classList.toggle("day", state.day);
    monacoInstance?.editor.setTheme(state.day ? "mineral-light" : "mineral-dark");
    $("theme-icon").className = "icon " + (state.day ? "i-sun" : "i-moon");
    $("theme-label").textContent = state.day ? "Day" : "Night";
  }

  function applyRows() {
    document.documentElement.style.setProperty("--row-scale", state.row / 42);
    window.pickers.list($("rows-field"), SIZES, () => state.row, (size) => { state.row = size; save(); applyRows(); });
  }

  function applyLook() {
    const layer = $("editor-bg");
    const f = state.fade;
    const mask = f ? "linear-gradient(to right, transparent, #000 " + f + "%, #000 " + (100 - f) + "%, transparent), " +
      "linear-gradient(to bottom, #000 " + (100 - f) + "%, transparent)" : "none";
    [layer, $("bg-preview"), $("loading-bg")].forEach((el) => {
      el.style.filter = "brightness(" + state.brightness + "%)";
      el.style.webkitMaskImage = mask;
      el.style.maskImage = mask;
    });
  }

  // ── Custom background ──
  function applyImage() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = image ? URL.createObjectURL(image) : null;
    const value = imageUrl ? 'url("' + imageUrl + '")' : "none";
    $("editor-bg").style.backgroundImage = value;
    $("bg-preview").style.backgroundImage = value;
    $("loading-bg").style.backgroundImage = value;
    document.body.classList.toggle("has-bg", !!image);
    $("bg-empty").style.display = image ? "none" : "flex";
    $("bg-full").style.display = image ? "flex" : "none";
  }

  function setImage(file) {
    image = file;
    window.editorStorage.setMeta("bgImage", file).catch((err) => console.warn("Could not save background", err));
    applyImage();
  }

  // Holds the background at full-screen height so the keyboard can't resize it.
  function lockLayerSize() {
    const layer = $("editor-bg");
    if (layerWidth !== window.innerWidth) {
      layerWidth = window.innerWidth;
      layerHeight = 0;
    }
    layerHeight = Math.max(layerHeight, window.innerHeight);
    layer.style.height = layerHeight + "px";
  }

  // ── Setup ──
  function init() {
    const layer = document.createElement("div");
    layer.id = "editor-bg";
    document.body.appendChild(layer);
    lockLayerSize();
    window.addEventListener("resize", lockLayerSize);

    $("btn-theme").addEventListener("click", () => { state.day = !state.day; save(); applyTheme(); });
    $("btn-bg").addEventListener("click", () => $("bg-dropdown").classList.toggle("visible"));
    ["btn-bg-upload", "btn-bg-replace"].forEach((id) => $(id).addEventListener("click", () => $("bg-input").click()));
    $("btn-bg-delete").addEventListener("click", () => setImage(null));
    $("bg-input").addEventListener("change", (e) => {
      if (e.target.files[0]) setImage(e.target.files[0]);
      e.target.value = "";
    });
    ["brightness", "fade"].forEach((key) => {
      const input = $("bg-" + key);
      input.value = state[key];
      window.pickers.fill(input);
      input.addEventListener("input", () => { state[key] = Number(input.value); save(); applyLook(); });
    });

    buildDayStyle();
    applyTheme();
    applyRows();
    applyLook();
    window.editorStorage.getMeta("bgImage", null).then((file) => { image = file; applyImage(); });
  }

  init();

  return {
    apply(monaco) {
      monacoInstance = monaco;
      defineLightTheme();
      applyTheme();
    }
  };
})();
