// ── Color wheel ──
window.pickers = (function () {
  const SIZE = 200;
  const R = SIZE / 2;

  function hsvToRgb(h, s, v) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return [f(5), f(3), f(1)];
  }

  function hexToHsv(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, max ? d / max : 0, max];
  }

  const toHex = (rgb) => "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("");

  function open(title, hex, onChange) {
    let [h, s, v] = hexToHsv(hex);
    const scrim = document.createElement("div");
    scrim.className = "drop-scrim";
    scrim.innerHTML =
      '<div id="wheel-box">' +
      '<div id="wheel-title"></div>' +
      '<canvas id="wheel-canvas" width="' + SIZE + '" height="' + SIZE + '"></canvas>' +
      '<input type="range" id="wheel-value" min="0" max="100">' +
      '<div id="wheel-foot"><span id="wheel-swatch"></span><span id="wheel-hex"></span><button id="wheel-done">Done</button></div>' +
      '</div>';
    document.body.appendChild(scrim);

    const find = (sel) => scrim.querySelector(sel);
    const canvas = find("#wheel-canvas");
    const ctx = canvas.getContext("2d");
    const slider = find("#wheel-value");
    find("#wheel-title").textContent = title;
    slider.value = Math.round(v * 100);
    fill(slider);

    const disc = ctx.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dist = Math.hypot(x - R, y - R);
        if (dist > R) continue;
        const angle = (Math.atan2(y - R, x - R) * 180 / Math.PI + 360) % 360;
        const rgb = hsvToRgb(angle, dist / R, 1);
        disc.data.set([rgb[0], rgb[1], rgb[2], Math.min(1, R - dist) * 255], (y * SIZE + x) * 4);
      }
    }

    function draw() {
      ctx.putImageData(disc, 0, 0);
      const angle = h * Math.PI / 180;
      ctx.beginPath();
      ctx.arc(R + Math.cos(angle) * s * (R - 7), R + Math.sin(angle) * s * (R - 7), 6, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      const value = toHex(hsvToRgb(h, s, v));
      find("#wheel-swatch").style.background = value;
      find("#wheel-hex").textContent = value.toUpperCase();
      return value;
    }

    function pick(e) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * SIZE / rect.width - R;
      const y = (e.clientY - rect.top) * SIZE / rect.height - R;
      h = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
      s = Math.min(1, Math.hypot(x, y) / R);
      if (v < 0.15) { v = 1; slider.value = 100; fill(slider); }
      onChange(draw());
    }

    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); pick(e); });
    canvas.addEventListener("pointermove", (e) => { if (canvas.hasPointerCapture(e.pointerId)) pick(e); });
    slider.addEventListener("input", () => { v = slider.value / 100; onChange(draw()); });
    find("#wheel-done").addEventListener("click", () => scrim.remove());
    scrim.addEventListener("click", (e) => { if (e.target === scrim) scrim.remove(); });
    draw();
  }

  // ── Dropdown list ──
  function list(field, options, get, set) {
    const show = () => { field.textContent = Math.floor(get()); };
    field.onclick = () => {
      const scrim = document.createElement("div");
      scrim.className = "drop-scrim";
      const box = document.createElement("div");
      box.className = "drop-list";
      options.forEach((value) => {
        const item = document.createElement("button");
        item.textContent = Math.floor(value);
        if (value === get()) item.className = "active";
        item.addEventListener("click", () => {
          set(value);
          show();
          scrim.remove();
        });
        box.appendChild(item);
      });
      scrim.addEventListener("click", (e) => { if (e.target === scrim) scrim.remove(); });
      scrim.appendChild(box);
      document.body.appendChild(scrim);
      const rect = field.getBoundingClientRect();
      box.style.width = rect.width + "px";
      box.style.left = rect.left + "px";
      box.style.top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - box.offsetHeight - 8)) + "px";
    };
    show();
  }

  // ── Slider fill ──
  function fill(range) {
    const min = Number(range.min) || 0;
    const max = Number(range.max) || 100;
    range.style.setProperty("--fill", (range.value - min) / (max - min) * 100 + "%");
  }

  document.addEventListener("input", (e) => { if (e.target.type === "range") fill(e.target); });

  return { color: open, list, fill };
})();
