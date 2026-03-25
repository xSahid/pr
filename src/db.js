// Repository pattern sobre IndexedDB
const DB_NAME = 'farmapos';
const DB_VERSION = 3;

let _db = null;

export function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('products')) {
        const ps = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        ps.createIndex('barcode', 'barcode', { unique: true });
        ps.createIndex('name', 'name', { unique: false });
      }
      if (!db.objectStoreNames.contains('sales')) {
        const ss = db.createObjectStore('sales', { keyPath: 'id', autoIncrement: true });
        ss.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('cashcuts')) {
        db.createObjectStore('cashcuts', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('suppliers')) {
        const ss = db.createObjectStore('suppliers', { keyPath: 'id', autoIncrement: true });
        ss.createIndex('name', 'name', { unique: false });
      }
    };
    req.onsuccess = e => { _db = e.target.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode = 'readonly') {
  return openDB().then(db => db.transaction(store, mode).objectStore(store));
}

// --- Products ---
export const ProductRepo = {
  getAll: () => tx('products').then(s => idbAll(s)),
  getByBarcode: (barcode) => tx('products').then(s => idbGet(s.index('barcode'), barcode)),
  getById: (id) => tx('products').then(s => idbGet(s, id)),
  save: (product) => tx('products', 'readwrite').then(s => idbPut(s, product)),
  delete: (id) => tx('products', 'readwrite').then(s => idbReq(s.delete(id))),
};

// --- Sales ---
export const SaleRepo = {
  getAll: () => tx('sales').then(s => idbAll(s)),
  getByRange: (from, to) => tx('sales').then(s => {
    const range = IDBKeyRange.bound(from, to);
    return idbAll(s.index('date'), range);
  }),
  save: (sale) => tx('sales', 'readwrite').then(s => idbPut(s, sale)),
};

// --- CashCuts ---
export const CashCutRepo = {
  getAll: () => tx('cashcuts').then(s => idbAll(s)),
  save: (cut) => tx('cashcuts', 'readwrite').then(s => idbPut(s, cut)),
};

// Helpers
function idbReq(req) {
  return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
}
function idbGet(store, key) { return idbReq(store.get(key)); }
function idbPut(store, val) { return idbReq(store.put(val)); }
function idbAll(store, query) {
  return new Promise((res, rej) => {
    const req = query ? store.getAll(query) : store.getAll();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
