const DB_NAME = "kotyk-lessons";
const DB_VERSION = 2;

let dbPromise = null;

function txFailure(tx, fallback) {
  return tx.error || new Error(fallback);
}

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const oldVersion = event.oldVersion;

        if (oldVersion < 1) {
          db.createObjectStore("students", { keyPath: "id", autoIncrement: true });
        }
        if (oldVersion < 2) {
          db.createObjectStore("groups", { keyPath: "id", autoIncrement: true });
          db.createObjectStore("lessons", { keyPath: "id", autoIncrement: true });
          db.createObjectStore("payments", { keyPath: "id", autoIncrement: true });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error("Failed to open IndexedDB"));
      };
      request.onblocked = () => {
        dbPromise = null;
        reject(new Error("IndexedDB upgrade blocked by another tab"));
      };
    });
  }
  return dbPromise;
}

async function dbGetAll(storeName) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db
      .transaction(storeName, "readonly")
      .objectStore(storeName)
      .getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error(`Failed to read ${storeName}`));
  });
}

async function dbPut(storeName, item) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, `Failed to save item in ${storeName}`));
    tx.onabort = () => reject(txFailure(tx, `Transaction aborted while saving in ${storeName}`));
  });
}

async function dbDelete(storeName, id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, `Failed to delete item from ${storeName}`));
    tx.onabort = () => reject(txFailure(tx, `Transaction aborted while deleting from ${storeName}`));
  });
}

async function dbPutMany(storeName, items) {
  if (!items.length) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    items.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, `Failed to save items in ${storeName}`));
    tx.onabort = () => reject(txFailure(tx, `Transaction aborted while saving items in ${storeName}`));
  });
}

async function dbDeleteMany(storeName, ids) {
  if (!ids.length) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    ids.forEach((id) => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, `Failed to delete items from ${storeName}`));
    tx.onabort = () => reject(txFailure(tx, `Transaction aborted while deleting items from ${storeName}`));
  });
}

const ALL_STORES = ["students", "groups", "lessons", "payments"];

async function dbExportAll() {
  const data = {};
  for (const name of ALL_STORES) {
    data[name] = await dbGetAll(name);
  }
  return {
    app: "kotyk-lessons",
    format: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

async function dbReplaceAll(data) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALL_STORES, "readwrite");
    ALL_STORES.forEach((name) => {
      const store = tx.objectStore(name);
      store.clear();
      (data[name] || []).forEach((item) => store.put(item));
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(txFailure(tx, "Failed to replace database contents"));
    tx.onabort = () => reject(txFailure(tx, "Transaction aborted while replacing database contents"));
  });
}
