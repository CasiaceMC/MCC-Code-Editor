window.editorStorage = (function () {
  const DB_NAME = "debugCodeEditorDB";
  const DB_VERSION = 3;
  const ENTRIES_STORE = "entries";
  const META_STORE = "meta";
  const PACKAGES_STORE = "packages";

  let dbPromise = null;

  function openDatabase() {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB is not available in this browser."));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        const tx = event.target.transaction;

        if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
          db.createObjectStore(ENTRIES_STORE, { keyPath: "path" });
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(PACKAGES_STORE)) {
          db.createObjectStore(PACKAGES_STORE, { keyPath: "id" });
        }

        if (db.objectStoreNames.contains("files") && event.oldVersion < 2) {
          const oldStore = tx.objectStore("files");
          const newStore = tx.objectStore(ENTRIES_STORE);
          oldStore.getAll().onsuccess = (e) => {
            const oldFiles = e.target.result || [];
            oldFiles.forEach((f, i) => {
              newStore.put({
                path: f.name,
                name: f.name,
                parentPath: null,
                type: "file",
                content: f.content,
                order: i,
                updatedAt: f.updatedAt || Date.now()
              });
            });
          };
          db.deleteObjectStore("files");
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return dbPromise;
  }

  function withStore(storeName, mode, callback) {
    return openDatabase().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const result = callback(store);
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    });
  }

  function readRecord(storeName, key, pick, fallback) {
    return openDatabase().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readonly");
        const request = tx.objectStore(storeName).get(key);
        request.onsuccess = () => resolve(request.result ? pick(request.result) : fallback);
        request.onerror = () => reject(request.error);
      });
    });
  }

  function init() {
    return openDatabase().then(() => undefined);
  }

  // ── Entries (files + folders) ──
  function getAllEntries() {
    return openDatabase().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(ENTRIES_STORE, "readonly");
        const request = tx.objectStore(ENTRIES_STORE).getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    });
  }

  function saveEntry(entry) {
    entry.updatedAt = Date.now();
    return withStore(ENTRIES_STORE, "readwrite", (store) => {
      store.put(entry);
    });
  }

  function saveEntries(entries) {
    return withStore(ENTRIES_STORE, "readwrite", (store) => {
      entries.forEach((entry) => {
        entry.updatedAt = Date.now();
        store.put(entry);
      });
    });
  }

  function deleteEntry(path) {
    return withStore(ENTRIES_STORE, "readwrite", (store) => {
      store.delete(path);
    });
  }

  function deleteEntries(paths) {
    return withStore(ENTRIES_STORE, "readwrite", (store) => {
      paths.forEach((path) => store.delete(path));
    });
  }

  // ── Meta pointers (single values, not tree data) ──
  function getMeta(key, fallback) {
    return readRecord(META_STORE, key, (rec) => rec.value, fallback);
  }

  function setMeta(key, value) {
    return withStore(META_STORE, "readwrite", (store) => {
      store.put({ key: key, value: value });
    });
  }

  function getActiveFile() { return getMeta("activeFile", null); }
  function setActiveFile(path) { return setMeta("activeFile", path); }

  function getExpandedFolders() { return getMeta("expandedFolders", null); }
  function setExpandedFolders(pathsArray) { return setMeta("expandedFolders", pathsArray); }

  function getProjectRoot() { return getMeta("projectRoot", null); }
  function setProjectRoot(path) { return setMeta("projectRoot", path); }

  function getDefaultManifests() { return getMeta("defaultManifests", { data: null, resources: null }); }
  function setDefaultManifests(value) { return setMeta("defaultManifests", value); }

  function getExportCount() { return getMeta("exportCount", 0); }
  function setExportCount(value) { return setMeta("exportCount", value); }

  // ── Downloaded packages (server.d.ts, server-ui.d.ts, schemas, commands, Molang) ──
  function getPackage(id) {
    return readRecord(PACKAGES_STORE, id, (rec) => rec, null);
  }

  function installPackage(id, data) {
    return openDatabase().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(PACKAGES_STORE, "readwrite");
        const store = tx.objectStore(PACKAGES_STORE);
        const request = store.get(id);
        let record = null;
        request.onsuccess = () => {
          record = { id: id, current: data };
          store.put(record);
        };
        tx.oncomplete = () => resolve(record);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    });
  }

  return {
    init: init,
    getAllEntries: getAllEntries,
    saveEntry: saveEntry,
    saveEntries: saveEntries,
    deleteEntry: deleteEntry,
    deleteEntries: deleteEntries,
    getActiveFile: getActiveFile,
    setActiveFile: setActiveFile,
    getExpandedFolders: getExpandedFolders,
    setExpandedFolders: setExpandedFolders,
    getProjectRoot: getProjectRoot,
    setProjectRoot: setProjectRoot,
    getDefaultManifests: getDefaultManifests,
    setDefaultManifests: setDefaultManifests,
    getExportCount: getExportCount,
    setExportCount: setExportCount,
    getMeta: getMeta,
    setMeta: setMeta,
    getPackage: getPackage,
    installPackage: installPackage
  };
})();
