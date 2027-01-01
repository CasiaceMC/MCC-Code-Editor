window.worldArchiver = (function () {
  let worker = null;
  let overlayEl = null;

  let activeExportWorker = null;

  function getWorker() {
    if (!worker) {
       worker = new Worker("assets/world-archiver/world-Archiver-worker.js");
    }
    return worker;
  }

  // ── Export loading overlay ──
  function buildOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "archiver-loading-overlay";
    overlayEl.innerHTML =
      '<div id="archiver-loading-inner">' +
      '<span id="archiver-percent">0%</span>' +
      '<div id="archiver-progress"><div id="archiver-progress-fill"></div></div>' +
      '<span id="archiver-loading-label"></span>' +
      '<div id="archiver-cancel-row">' +
      '<button id="archiver-cancel-btn" type="button">Cancel</button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(overlayEl);
    overlayEl.querySelector("#archiver-cancel-btn")?.addEventListener("click", cancelExport);
    return overlayEl;
  }

  function setProgress(percent) {
    const el = buildOverlay();
    el.querySelector("#archiver-percent").textContent = percent + "%";
    el.querySelector("#archiver-progress-fill").style.width = percent + "%";
  }

  function showLoading(filename) {
    buildOverlay().querySelector("#archiver-loading-label").textContent = "Building " + filename + "…";
    setProgress(0);
    overlayEl.classList.add("visible");
  }

  function hideLoading() {
    overlayEl?.classList.remove("visible");
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function cancelExport() {
    if (!activeExportWorker) { hideLoading(); return; }
    try { activeExportWorker.terminate(); } catch (err) {}
    activeExportWorker = null;
    worker = null;
    hideLoading();
  }

  function runWorkerJob(activeWorker, message, doneType, errorType, handlers) {
    function cleanup() {
      activeWorker.removeEventListener("message", onMessage);
      activeWorker.removeEventListener("error", onError);
      handlers.onFinish?.();
    }

    function onMessage(e) {
      const msg = e.data || {};
      if (msg.type === "progress") { handlers.onProgress?.(msg.percent); return; }
      if (msg.type === doneType) {
        cleanup();
        handlers.onDone(msg.bytes);
      } else if (msg.type === errorType) {
        cleanup();
        handlers.onFail(msg.message);
      }
    }

    function onError(err) {
      cleanup();
      handlers.onFail(err);
    }

    activeWorker.addEventListener("message", onMessage);
    activeWorker.addEventListener("error", onError);
    activeWorker.postMessage(message);
  }

  function runExport(message, filename, onSaved) {
    let activeWorker;
    try {
      activeWorker = getWorker();
    } catch (err) {
      console.warn("Could not start the archiver worker", err);
      return;
    }

    activeExportWorker = activeWorker;
    showLoading(filename);

    runWorkerJob(activeWorker, message, "done", "error", {
      onProgress: setProgress,
      onFinish: () => {
        if (activeExportWorker === activeWorker) activeExportWorker = null;
        hideLoading();
      },
      onDone: (bytes) => {
        try {
          triggerDownload(new Blob([bytes], { type: "application/octet-stream" }), filename);
          onSaved?.();
        } catch (err) {
          console.warn("Could not finalize the download", err);
        }
      },
      onFail: (reason) => console.warn("Archiver export failed", reason)
    });
  }

  function exportWorld(packs, levelName, dbFiles, levelDat, onSaved) {
    runExport({ type: "export", packs, levelName, dbFiles, levelDat }, (localStorage.getItem("mccWorldName") || "test_world") + ".mcworld", onSaved);
  }

  function exportPack(packs, filename, onSaved) {
    runExport({ type: "pack", packs }, filename, onSaved);
  }

  function downloadZip(entries, filename) {
    let activeWorker;
    try {
      activeWorker = getWorker();
    } catch (err) {
      console.warn("Could not start the archiver worker", err);
      return;
    }

    runWorkerJob(
      activeWorker,
      { type: "zip", entries },
      "zip-done",
      "zip-error",
      {
        onDone: (bytes) => {
          try {
            triggerDownload(new Blob([bytes], { type: "application/zip" }), filename || "download.zip");
          } catch (err) {
            console.warn("Could not finalize the .zip download", err);
          }
        },
        onFail: (reason) => console.warn("Archiver zip failed", reason)
      }
    );
  }

  return { exportWorld, exportPack, downloadZip };
})();
