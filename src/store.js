// Observer pattern - estado global reactivo
const listeners = {};

const state = {
  cart:     [],   // { product, qty, subtotal }
  discount: null, // { type: 'pct'|'fixed', value: number }
  view:     'pos',
};

export function getState() { return state; }

export function subscribe(event, fn) {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(fn);
}

function emit(event) {
  (listeners[event] || []).forEach(fn => fn(state));
}

// --- Cart ---
export function addToCart(product, qty = 1) {
  const existing = state.cart.find(i => i.product.id === product.id);
  if (existing) {
    existing.qty += qty;
    existing.subtotal = existing.qty * existing.product.price;
  } else {
    state.cart.push({ product, qty, subtotal: qty * product.price });
  }
  emit('cart');
}

export function updateCartQty(productId, qty) {
  const item = state.cart.find(i => i.product.id === productId);
  if (!item) return;
  if (qty <= 0) {
    state.cart.splice(state.cart.indexOf(item), 1);
  } else {
    item.qty = qty;
    item.subtotal = qty * item.product.price;
  }
  emit('cart');
}

export function clearCart() {
  state.cart     = [];
  state.discount = null;
  emit('cart');
}

export function setDiscount(discount) {
  state.discount = discount; // null | { type:'pct'|'fixed', value }
  emit('cart');
}

export function cartSubtotal() {
  return state.cart.reduce((s, i) => s + i.subtotal, 0);
}

export function cartTotal() {
  const sub = cartSubtotal();
  if (!state.discount) return sub;
  if (state.discount.type === 'pct')   return Math.max(0, sub - sub * (state.discount.value / 100));
  if (state.discount.type === 'fixed') return Math.max(0, sub - state.discount.value);
  return sub;
}

export function discountAmount() {
  return cartSubtotal() - cartTotal();
}

// --- Navigation ---
export function navigate(view) {
  state.view = view;
  emit('navigate');
}
