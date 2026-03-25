// ============================================================
//  Supabase client — PostgreSQL en la nube
// ============================================================

const SUPABASE_URL = 'https://gholoctxjphxasxunzin.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WOn61qDFBQwcs_FaWwJpCQ_OMpB-MJD';

const headers = {
  'apikey':        SUPABASE_KEY,
  'Authorization': `Bearer ${SUPABASE_KEY}`,
  'Content-Type':  'application/json',
  'Prefer':        'return=representation',
};

async function sbFetch(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Supabase error ${res.status}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : [];
}

// Convierte snake_case de BD a camelCase para la app
function toApp(p) {
  if (!p) return p;
  return { ...p, expiryDate: p.expiry_date, deliveryDays: p.delivery_days };
}
function toDb(p) {
  const { expiryDate, deliveryDays, ...rest } = p;
  const out = { ...rest };
  if (expiryDate !== undefined) out.expiry_date = expiryDate || null;
  if (deliveryDays !== undefined) out.delivery_days = deliveryDays || null;
  return out;
}

// ── Products ─────────────────────────────────────────────────
export const ProductRepo = {
  getAll: () =>
    sbFetch('products?select=*&order=name.asc').then(r => r.map(toApp)),

  getByBarcode: (barcode) =>
    sbFetch(`products?barcode=eq.${encodeURIComponent(barcode)}&select=*`)
      .then(r => r[0] ? toApp(r[0]) : null),

  getById: (id) =>
    sbFetch(`products?id=eq.${id}&select=*`)
      .then(r => r[0] ? toApp(r[0]) : null),

  save: async (product) => {
    const data = toDb(product);
    if (data.id) {
      const { id, created_at, ...body } = data;
      const r = await sbFetch(`products?id=eq.${id}`, {
        method: 'PATCH', body: JSON.stringify(body),
      });
      return toApp(r[0]);
    }
    const { created_at, ...body } = data;
    const r = await sbFetch('products', {
      method: 'POST', body: JSON.stringify(body),
    });
    return toApp(r[0]);
  },

  delete: (id) =>
    sbFetch(`products?id=eq.${id}`, { method: 'DELETE' }),
};

// ── Sales ─────────────────────────────────────────────────────
export const SaleRepo = {
  getAll: () =>
    sbFetch('sales?select=*&order=date.desc'),

  getByRange: (from, to) =>
    sbFetch(`sales?date=gte.${encodeURIComponent(from)}&date=lte.${encodeURIComponent(to)}&select=*&order=date.asc`),

  save: async (sale) => {
    const { created_at, ...body } = sale;
    const r = await sbFetch('sales', {
      method: 'POST', body: JSON.stringify(body),
    });
    return r[0];
  },
};

// ── CashCuts ──────────────────────────────────────────────────
export const CashCutRepo = {
  getAll: () =>
    sbFetch('cashcuts?select=*&order=date.desc'),

  save: async (cut) => {
    const { salesIds, ...rest } = cut;
    const body = { ...rest, sales_ids: salesIds };
    const r = await sbFetch('cashcuts', {
      method: 'POST', body: JSON.stringify(body),
    });
    return r[0];
  },
};

// ── Suppliers ─────────────────────────────────────────────────
export const SupplierRepo = {
  getAll: () =>
    sbFetch('suppliers?select=*&order=name.asc').then(r => r.map(toApp)),

  save: async (supplier) => {
    const data = toDb(supplier);
    if (data.id) {
      const { id, created_at, ...body } = data;
      const r = await sbFetch(`suppliers?id=eq.${id}`, {
        method: 'PATCH', body: JSON.stringify(body),
      });
      return toApp(r[0]);
    }
    const { created_at, ...body } = data;
    const r = await sbFetch('suppliers', {
      method: 'POST', body: JSON.stringify(body),
    });
    return toApp(r[0]);
  },

  delete: (id) =>
    sbFetch(`suppliers?id=eq.${id}`, { method: 'DELETE' }),
};

// ── Health check ──────────────────────────────────────────────
export async function checkConnection() {
  try {
    await sbFetch('products?select=id&limit=1');
    return true;
  } catch {
    return false;
  }
}
