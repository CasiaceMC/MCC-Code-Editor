(function () {
  "use strict";

  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  const textEncoder = new TextEncoder();

  function utf8Bytes(str) { return str instanceof Uint8Array ? str : textEncoder.encode(str); }
  function u16(n) { return new Uint8Array([n & 0xFF, (n >>> 8) & 0xFF]); }
  function u32(n) { return new Uint8Array([n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]); }

  function concatBytes(arrays) {
    let total = 0;
    arrays.forEach((a) => { total += a.length; });
    const out = new Uint8Array(total);
    let offset = 0;
    arrays.forEach((a) => { out.set(a, offset); offset += a.length; });
    return out;
  }

  function buildZip(entries, onProgress) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const dosTime = 0;
    const dosDate = 0x21;

    entries.forEach((entry) => {
      const nameBytes = utf8Bytes(entry.name);
      const data = entry.data;
      const crc = crc32(data);
      const size = data.length;
      const externalAttrs = entry.isDir ? 0x10 : 0;

      const localHeader = concatBytes([
        u32(0x04034b50), u16(20), u16(0), u16(0), u16(dosTime), u16(dosDate),
        u32(crc), u32(size), u32(size), u16(nameBytes.length), u16(0)
      ]);
      localParts.push(localHeader, nameBytes, data);

      const centralHeader = concatBytes([
        u32(0x02014b50), u16(20), u16(20), u16(0), u16(0), u16(dosTime), u16(dosDate),
        u32(crc), u32(size), u32(size), u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(externalAttrs), u32(offset)
      ]);
      centralParts.push(centralHeader, nameBytes);

      offset += localHeader.length + nameBytes.length + data.length;
      if (onProgress) onProgress(Math.round((centralParts.length / 2) * 100 / entries.length));
    });

    const centralDirStart = offset;
    const centralDirBytes = concatBytes(centralParts);
    const endRecord = concatBytes([
      u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
      u32(centralDirBytes.length), u32(centralDirStart), u16(0)
    ]);

    return concatBytes([...localParts, centralDirBytes, endRecord]);
  }

  function setLevelName(levelDat, name) {
    const key = concatBytes([new Uint8Array([8]), u16(9), utf8Bytes("LevelName")]);
    const at = levelDat.findIndex((_, i) => key.every((b, j) => levelDat[i + j] === b));
    if (at === -1) throw new Error("LevelName not found in level.dat");
    const start = at + key.length;
    const oldLength = levelDat[start] | (levelDat[start + 1] << 8);
    const nameBytes = utf8Bytes(name);
    const out = concatBytes([
      levelDat.subarray(0, start), u16(nameBytes.length), nameBytes,
      levelDat.subarray(start + 2 + oldLength)
    ]);
    out.set(u32(out.length - 8), 4);
    return out;
  }

  function collectDirPaths(filePath, dirSet) {
    const parts = filePath.split("/");
    let cur = "";
    for (let i = 0; i < parts.length - 1; i++) {
      cur = cur ? cur + "/" + parts[i] : parts[i];
      dirSet.add(cur);
    }
  }

  function dirEntryName(path) {
    return path.endsWith("/") ? path : path + "/";
  }

  function buildWorldArchive(packs, levelName, dbFiles, levelDat, onProgress) {
    const fileEntries = [];
    const dirPaths = new Set();
    const behaviorEntries = [];
    const resourceEntries = [];

    (packs || []).forEach((pack) => {
      const containerDir = pack.packType === "behavior" ? "behavior_packs" : "resource_packs";
      dirPaths.add(containerDir);
      dirPaths.add(containerDir + "/" + pack.folderName);
      (pack.files || []).forEach((f) => {
        const zipPath = containerDir + "/" + pack.folderName + "/" + f.relPath;
        collectDirPaths(zipPath, dirPaths);
        fileEntries.push({ name: zipPath, data: utf8Bytes(f.content) });
      });
      const record = { pack_id: pack.uuid, version: pack.version };
      if (pack.packType === "behavior") behaviorEntries.push(record);
      else resourceEntries.push(record);
    });

    dirPaths.add("db");
    (dbFiles || []).forEach((f) => {
      const zipPath = f.root ? f.relPath : "db/" + f.relPath;
      collectDirPaths(zipPath, dirPaths);
      const data = f.bytes instanceof Uint8Array ? f.bytes : utf8Bytes(f.content || "");
      fileEntries.push({ name: zipPath, data });
    });

    const dirEntries = Array.from(dirPaths)
      .sort((a, b) => a.split("/").length - b.split("/").length)
      .map((p) => ({ name: dirEntryName(p), data: new Uint8Array(0), isDir: true }));

    const zipEntries = dirEntries.concat(fileEntries);
    if (behaviorEntries.length) {
      zipEntries.push({ name: "world_behavior_packs.json", data: utf8Bytes(JSON.stringify(behaviorEntries, null, 2)) });
    }
    if (resourceEntries.length) {
      zipEntries.push({ name: "world_resource_packs.json", data: utf8Bytes(JSON.stringify(resourceEntries, null, 2)) });
    }
    zipEntries.push({ name: "level.dat", data: setLevelName(levelDat, levelName) });
    zipEntries.push({ name: "levelname.txt", data: utf8Bytes(levelName) });

    return buildZip(zipEntries, onProgress);
  }

  function buildPackArchive(packs, onProgress) {
    const dirPaths = new Set();
    const files = [];
    packs.forEach((pack) => {
      const root = packs.length > 1 ? pack.packType + "_" + pack.folderName + "/" : "";
      pack.files.forEach((f) => {
        const name = root + f.relPath;
        collectDirPaths(name, dirPaths);
        files.push({ name, data: utf8Bytes(f.content) });
      });
    });
    const dirs = Array.from(dirPaths)
      .sort((a, b) => a.split("/").length - b.split("/").length)
      .map((p) => ({ name: dirEntryName(p), data: new Uint8Array(0), isDir: true }));
    return buildZip(dirs.concat(files), onProgress);
  }

  // ── Generic .zip build (used for per-folder and multi-select downloads ──
  function buildGenericArchive(entries) {
    const zipEntries = (entries || []).map((en) => (
      en.isDir
        ? { name: dirEntryName(en.name), data: new Uint8Array(0), isDir: true }
        : { name: en.name, data: utf8Bytes(en.content || "") }
    ));
    return buildZip(zipEntries);
  }

  self.addEventListener("message", (e) => {
    const msg = e.data || {};

    if (msg.type === "export" || msg.type === "pack") {
      try {
        let last = -1;
        const progress = (percent) => {
          if (percent === last) return;
          last = percent;
          self.postMessage({ type: "progress", percent });
        };
        const bytes = msg.type === "export"
          ? buildWorldArchive(msg.packs, msg.levelName, msg.dbFiles, msg.levelDat, progress)
          : buildPackArchive(msg.packs, progress);
        self.postMessage({ type: "done", bytes: bytes }, [bytes.buffer]);
      } catch (err) {
        self.postMessage({ type: "error", message: (err && err.message) || String(err) });
      }
      return;
    }

    if (msg.type === "zip") {
      try {
        const bytes = buildGenericArchive(msg.entries);
        self.postMessage({ type: "zip-done", bytes: bytes }, [bytes.buffer]);
      } catch (err) {
        self.postMessage({ type: "zip-error", message: (err && err.message) || String(err) });
      }
    }
  });
})();
