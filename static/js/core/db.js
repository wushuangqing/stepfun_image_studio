/**
 * IndexedDB 存储层 — 生成历史持久化
 * 使用 idb-lite 模式（纯 Promise 包装，无依赖）
 */

const DB_NAME = 'stepfun-studio';
const DB_VERSION = 1;
const STORE_HISTORY = 'history';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const store = db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
        store.createIndex('created_at', 'created_at');
        store.createIndex('mode', 'mode');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(storeName, mode = 'readonly') {
  const db = await openDB();
  const transaction = db.transaction(storeName, mode);
  return transaction.objectStore(storeName);
}

/** 保存一条生成记录 */
export async function saveRecord(record) {
  const store = await tx(STORE_HISTORY, 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.put(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** 获取所有历史记录（按时间倒序） */
export async function getAllRecords(limit = 100) {
  const store = await tx(STORE_HISTORY);
  return new Promise((resolve, reject) => {
    const req = store.index('created_at').openCursor(null, 'prev');
    const results = [];
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor && results.length < limit) {
        results.push(cursor.value);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

/** 获取指定模式的历史 */
export async function getRecordsByMode(mode, limit = 50) {
  const store = await tx(STORE_HISTORY);
  return new Promise((resolve, reject) => {
    const idx = store.index('mode');
    const req = idx.openCursor(IDBKeyRange.only(mode), 'prev');
    const results = [];
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor && results.length < limit) {
        results.push(cursor.value);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

/** 删除一条记录 */
export async function deleteRecord(id) {
  const store = await tx(STORE_HISTORY, 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** 批量删除记录（单事务，高效） */
export async function deleteRecords(ids) {
  if (!ids || ids.length === 0) return 0;
  const store = await tx(STORE_HISTORY, 'readwrite');
  return new Promise((resolve, reject) => {
    let count = 0;
    for (const id of ids) {
      const req = store.delete(id);
      req.onsuccess = () => { count++; };
    }
    const txComplete = store.transaction;
    txComplete.oncomplete = () => resolve(count);
    txComplete.onerror = () => reject(txComplete.error);
  });
}

/** 清空所有历史 */
export async function clearAllRecords() {
  const store = await tx(STORE_HISTORY, 'readwrite');
  return new Promise((resolve, reject) => {
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/** 获取记录总数 */
export async function getRecordCount() {
  const store = await tx(STORE_HISTORY);
  return new Promise((resolve, reject) => {
    const req = store.count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
