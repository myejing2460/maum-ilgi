/**
 * 데모용 브라우저 저장소 (IndexedDB)
 * 서버 + Google Drive 역할을 대신한다. 데이터는 이 브라우저 밖으로 나가지 않는다.
 *
 * stores
 *  - records : 일기 기록 { id, patientId, createdTime, date, text, audio(Blob|null), analysis }
 *  - audit   : 의료진 열람 기록 { id(auto), at, action, ... }
 *  - meta    : 기타 값 { key, value } (예: 샘플 데이터 적재 여부)
 */
const DB_NAME = 'maum-ilgi-demo';
const DB_VERSION = 1;

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const records = db.createObjectStore('records', { keyPath: 'id' });
      records.createIndex('patientId', 'patientId');
      db.createObjectStore('audit', { keyPath: 'id', autoIncrement: true });
      db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function run(storeName, mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

export const db = {
  put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
  get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
  getAll: (store) => run(store, 'readonly', (s) => s.getAll()),
  getAllByIndex: (store, index, value) =>
    run(store, 'readonly', (s) => s.index(index).getAll(value)),
  add: (store, value) => run(store, 'readwrite', (s) => s.add(value)),
};

/** 데모 데이터 전체 삭제 (IndexedDB + 브라우저 저장값) */
export async function resetDemo() {
  if (dbPromise) {
    (await dbPromise).close();
    dbPromise = null;
  }
  await new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('maum.'))
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch {
    /* 저장소 접근이 막힌 환경 — 무시 */
  }
}
