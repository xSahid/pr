import { navigate, subscribe, getState } from './store.js';
import { initScanner, startCameraScanner, stopCameraScanner, handleBarcode } from './components/scanner.js';
import { renderCart } from './components/cart.js';
import { renderProducts } from './components/products.js';
import { renderSales } from './components/sales.js';
import { renderCashCut } from './components/cashcut.js';
import { renderDashboard } from './components/dashboard.js';
import { renderInventory } from './components/inventory.js';
import { renderSuppliers } from './components/suppliers.js';
import { ProductRepo } from './supabase.js';
import { addToCart } from './store.js';
import { showConfirm, skeletonCards, animateChildren } from './ui.js';

const views = {
  dashboard: renderDashboard,
  pos:       renderPOS,
  products:  renderProducts,
  inventory: renderInventory,
  sales:     renderSales,
  suppliers: renderSuppliers,
  cashcut:   renderCashCut,
};

const NAV_ITEMS = [
  { view: 'dashboard', label: 'Dashboard',      icon: iconDash() },
  { view: 'pos',       label: 'Punto de Venta', icon: iconPOS() },
  { view: 'products',  label: 'Productos',       icon: iconProducts() },
  { view: 'inventory', label: 'Inventario',      icon: iconInventory() },
  { view: 'sales',     label: 'Ventas',          icon: iconSales() },
  { view: 'suppliers', label: 'Proveedores',     icon: iconSuppliers() },
  { view: 'cashcut',   label: 'Corte de Caja',   icon: iconCash() },
];

// Exponer initApp globalmente para que el script inline del HTML lo llame
window.initApp = function initApp() {
  const app = document.getElementById('app');
  renderNav();
  renderMobileNav();
  subscribe('navigate', () => renderView(app));
  renderView(app);

  document.getElementById('btn-logout').addEventListener('click', async () => {
    const ok = await showConfirm('¿Deseas cerrar sesión?', {
      title: 'Cerrar sesión', confirmText: 'Salir', cancelText: 'Cancelar',
    });
    if (!ok) return;
    document.getElementById('shell').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('login-form').reset();
    document.getElementById('login-error').classList.add('hidden');
  });
};

function renderNav() {
  const sidebar = document.getElementById('sidebar');
  sidebar.innerHTML = '<ul class="nav-list">'
    + NAV_ITEMS.map(i =>
        `<li><button class="nav-btn${i.view === 'dashboard' ? ' active' : ''}" data-view="${i.view}">${i.icon} ${i.label}</button></li>`
      ).join('')
    + '</ul>';
  bindNavBtns(sidebar.querySelectorAll('.nav-btn'));
}

function renderMobileNav() {
  let mn = document.getElementById('mobile-nav');
  if (!mn) {
    mn = document.createElement('nav');
    mn.id = 'mobile-nav';
    document.getElementById('shell').appendChild(mn);
  }
  mn.innerHTML = NAV_ITEMS.map(i =>
    `<button class="mobile-nav-btn${i.view === 'dashboard' ? ' active' : ''}" data-view="${i.view}">
      ${i.icon}<span>${i.label.split(' ')[0]}</span>
    </button>`
  ).join('');
  bindNavBtns(mn.querySelectorAll('.mobile-nav-btn'));
}

function bindNavBtns(buttons) {
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll(`[data-view="${btn.dataset.view}"]`).forEach(b => b.classList.add('active'));
      navigate(btn.dataset.view);
    });
  });
}

async function renderView(app) {
  const view = getState().view;
  stopCameraScanner();
  app.innerHTML = `<div class="view-skeleton">${skeletonCards(6, 'row')}</div>`;
  await new Promise(r => setTimeout(r, 130));
  app.innerHTML = '';
  await views[view](app);
}

// ── POS View ─────────────────────────────────────────────────
async function renderPOS(container) {
  container.innerHTML = `
    <div class="pos-layout view-enter">
      <div class="page-header animate-child">
        <div>
          <div class="page-title">Punto de Venta</div>
          <div class="page-subtitle">Escanea o busca un producto para agregarlo</div>
        </div>
      </div>
      <div class="card scanner-card animate-child">
        <div class="scanner-bar">
          <input id="barcode-input" class="input" type="text" placeholder="Código de barras o nombre..." autocomplete="off" />
          <button id="btn-camera" class="btn btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            Cámara
          </button>
        </div>
        <div id="search-results" class="search-results hidden"></div>
        <video id="scanner-video" class="scanner-video hidden" autoplay playsinline muted></video>
      </div>
      <div class="card cart-card animate-child" id="cart-container"></div>
    </div>`;

  animateChildren(container, '.animate-child', 0, 80);
  renderCart(container.querySelector('#cart-container'));

  initScanner(async barcode => {
    const found = await handleBarcode(barcode);
    if (!found) showNotFound(container, barcode);
  });

  const barcodeInput = container.querySelector('#barcode-input');
  let searchTimeout;
  barcodeInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => liveSearch(container, barcodeInput), 200);
  });
  barcodeInput.addEventListener('keydown', async e => {
    if (e.key === 'Enter') {
      clearTimeout(searchTimeout);
      const val = barcodeInput.value.trim();
      if (!val) return;
      const byBarcode = await ProductRepo.getByBarcode(val);
      if (byBarcode) { addToCart(byBarcode, 1); barcodeInput.value = ''; hideResults(container); return; }
      await liveSearch(container, barcodeInput);
    }
    if (e.key === 'Escape') { hideResults(container); barcodeInput.value = ''; }
  });

  const videoEl = container.querySelector('#scanner-video');
  const btnCam  = container.querySelector('#btn-camera');
  let cameraOn  = false;
  btnCam.addEventListener('click', () => {
    if (cameraOn) {
      stopCameraScanner();
      videoEl.classList.add('hidden');
      btnCam.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg> Cámara`;
      cameraOn = false;
    } else {
      videoEl.classList.remove('hidden');
      btnCam.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2"/><line x1="2" y1="2" x2="22" y2="22"/></svg> Detener`;
      cameraOn = true;
      startCameraScanner(videoEl, async barcode => {
        const found = await handleBarcode(barcode);
        if (!found) showNotFound(container, barcode);
      });
    }
  });
}

async function liveSearch(container, input) {
  const val = input.value.trim();
  if (val.length < 1) { hideResults(container); return; }
  const all = await ProductRepo.getAll();
  const matches = all.filter(p =>
    p.name.toLowerCase().includes(val.toLowerCase()) || (p.barcode || '').includes(val)
  );
  showResults(container, matches, input);
}

function showResults(container, products, input) {
  const box = container.querySelector('#search-results');
  if (!products.length) {
    box.classList.remove('hidden');
    box.innerHTML = `<div class="result-item result-notfound">Sin resultados para "${input.value}"</div>`;
    return;
  }
  box.classList.remove('hidden');
  box.innerHTML = products.slice(0, 8).map(p =>
    `<div class="result-item" data-id="${p.id}">
      <div>
        <div class="result-name">${p.name}</div>
        <div class="result-meta">${p.barcode || 'Sin código'} · ${p.category || 'General'}</div>
      </div>
      <span class="result-price">$${p.price.toFixed(2)}</span>
    </div>`
  ).join('');
  box.querySelectorAll('.result-item').forEach(item => {
    item.addEventListener('click', () => {
      const p = products.find(x => x.id === Number(item.dataset.id));
      if (p) { addToCart(p, 1); input.value = ''; hideResults(container); }
    });
  });
}

function hideResults(c) {
  const el = c.querySelector('#search-results');
  if (el) el.classList.add('hidden');
}

function showNotFound(container, barcode) {
  const box = container.querySelector('#search-results');
  box.classList.remove('hidden');
  box.innerHTML = `<div class="result-item result-notfound">Código "${barcode}" no encontrado</div>`;
  setTimeout(() => box.classList.add('hidden'), 2800);
}

// ── Nav icons ─────────────────────────────────────────────────
function iconDash()      { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'; }
function iconPOS()       { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>'; }
function iconProducts()  { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'; }
function iconInventory() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>'; }
function iconSales()     { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>'; }
function iconSuppliers() { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'; }
function iconCash()      { return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>'; }

// Boot — solo registra SW, el login lo maneja index.html
document.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.error);
  }
});
