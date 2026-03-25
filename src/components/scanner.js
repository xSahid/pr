import { ProductRepo } from '../db.js';
import { addToCart } from '../store.js';

let codeReader = null;
let scanning   = false;
let stream     = null;

// ── Lector físico de código de barras (USB/Bluetooth) ────────
export function initScanner(onResult) {
  let buffer  = '';
  let lastKey = 0;
  document.addEventListener('keydown', e => {
    const now = Date.now();
    if (now - lastKey > 300) buffer = '';
    lastKey = now;
    if (e.key === 'Enter' && buffer.length > 2) {
      onResult(buffer.trim());
      buffer = '';
    } else if (e.key.length === 1) {
      buffer += e.key;
    }
  });
}

// ── Cámara ───────────────────────────────────────────────────
export async function startCameraScanner(videoEl, onResult) {
  if (scanning) return;

  // Sin getUserMedia no hay nada que hacer
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showCameraError(videoEl,
      'La cámara requiere HTTPS. Accede por <strong>localhost</strong> o usa ngrok para HTTPS.');
    return;
  }

  // Intentar ZXing primero (decodifica automáticamente)
  if (window.ZXing) {
    try {
      const { BrowserMultiFormatReader } = window.ZXing;
      codeReader = new BrowserMultiFormatReader();
      scanning   = true;

      // Preferir cámara trasera
      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      const back = devices.find(d =>
        /back|rear|trasera|environment/i.test(d.label)
      );
      const deviceId = back ? back.deviceId : (devices[0]?.deviceId);

      await codeReader.decodeFromVideoDevice(deviceId, videoEl, (result, err) => {
        if (result) onResult(result.getText());
      });
      return;
    } catch (err) {
      console.warn('ZXing falló, usando getUserMedia nativo:', err);
      scanning   = false;
      codeReader = null;
    }
  }

  // Fallback: getUserMedia nativo — intenta cámara trasera, luego cualquiera
  const constraints = [
    { video: { facingMode: { exact: 'environment' } } },
    { video: { facingMode: 'environment' } },
    { video: true },
  ];

  for (const c of constraints) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(c);
      videoEl.srcObject = stream;
      await videoEl.play();
      scanning = true;

      // Aviso: sin ZXing no hay decodificación automática
      insertNote(videoEl, 'Apunta el código de barras a la cámara. Sin decodificación automática en este modo.');
      return;
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        showCameraError(videoEl, 'Permiso de cámara denegado. Permite el acceso en la configuración del navegador.');
        return;
      }
      // Intentar siguiente constraint
    }
  }

  showCameraError(videoEl, 'No se pudo acceder a la cámara. Verifica que el dispositivo tenga cámara disponible.');
}

export function stopCameraScanner() {
  if (codeReader) { try { codeReader.reset(); } catch (_) {} codeReader = null; }
  if (stream)     { stream.getTracks().forEach(t => t.stop()); stream = null; }
  scanning = false;
}

export async function handleBarcode(barcode) {
  const product = await ProductRepo.getByBarcode(barcode);
  if (product) { addToCart(product, 1); return product; }
  return null;
}

// ── Helpers ──────────────────────────────────────────────────
function insertNote(videoEl, msg) {
  const existing = videoEl.parentElement.querySelector('.camera-note');
  if (existing) return;
  const p = document.createElement('p');
  p.className = 'camera-note';
  p.style.cssText = 'font-size:12px;color:var(--text-muted);text-align:center;margin-top:6px;padding:0 4px';
  p.textContent = msg;
  videoEl.insertAdjacentElement('afterend', p);
}

function showCameraError(videoEl, msg) {
  videoEl.classList.add('hidden');
  const existing = videoEl.parentElement.querySelector('.camera-error');
  if (existing) existing.remove();
  const div = document.createElement('div');
  div.className = 'camera-error';
  div.style.cssText = 'background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:8px;padding:12px 14px;font-size:13px;margin-top:10px;text-align:center;line-height:1.5';
  div.innerHTML = msg;
  videoEl.insertAdjacentElement('afterend', div);
}
