/**
 * Oculus Phyrexiano — Visual Camera & Scanned Image Translator
 * Connects directly to the dedicated Phyrexian Codex Cloud Server for
 * automatic card/inscription recognition, with full offline fallback.
 */

const CODEX_SERVER_URL = 'https://phyrexian.3-147-129-93.sslip.io';

class PhyrexianLens {
  constructor(engine, callbacks = {}) {
    this.engine = engine;
    this.onResult = callbacks.onResult || (() => {});
    this.onStatus = callbacks.onStatus || (() => {});

    this.stream = null;
    this.facingMode = 'environment';
    this.isFrozen = false;
    this.highContrast = false;
    this.lastImageDataUrl = null;
  }

  attachElements(els) {
    this.video = els.video;
    this.canvas = els.canvas;
    this.overlay = els.overlay;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.oCtx = this.overlay.getContext('2d');
  }

  async startCamera() {
    this.stopCamera();
    this.isFrozen = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus('Cámara no disponible en este navegador. Usa "Subir Imagen" para escanear fotos.', 'warn');
      return false;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: this.facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      this.video.srcObject = this.stream;
      await this.video.play();
      this.video.classList.remove('hidden');
      this.canvas.classList.add('hidden');
      this.onStatus('Cámara activa — apunta al texto Phyrexiano y pulsa "ESCANEAR"', 'ok');
      return true;
    } catch (err) {
      this.onStatus(`Permiso de cámara denegado o no encontrado (${err.message}). Puedes subir una imagen.`, 'warn');
      return false;
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
  }

  async switchCamera() {
    this.facingMode = this.facingMode === 'environment' ? 'user' : 'environment';
    if (this.stream) {
      await this.startCamera();
    }
  }

  captureFromCamera() {
    if (!this.video || !this.video.videoWidth) {
      this.onStatus('Primero activa la cámara o sube una imagen.', 'warn');
      return null;
    }
    this.canvas.width = this.video.videoWidth;
    this.canvas.height = this.video.videoHeight;
    this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
    this.isFrozen = true;
    this.video.classList.add('hidden');
    this.canvas.classList.remove('hidden');
    this.lastImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.86);
    this.detectScriptRegions();
    return this.lastImageDataUrl;
  }

  loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          this.stopCamera();
          const maxDim = 1280;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          this.canvas.width = w;
          this.canvas.height = h;
          this.ctx.drawImage(img, 0, 0, w, h);
          this.isFrozen = true;
          this.video.classList.add('hidden');
          this.canvas.classList.remove('hidden');
          this.lastImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.86);
          this.detectScriptRegions();
          this.onStatus('Imagen cargada — analizando regiones de escritura...', 'ok');
          resolve(this.lastImageDataUrl);
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  toggleContrastFilter() {
    if (!this.isFrozen || !this.lastImageDataUrl) return;
    this.highContrast = !this.highContrast;
    const img = new Image();
    img.onload = () => {
      this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
      if (this.highContrast) {
        const imgData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const v = lum > 128 ? 245 : 14;
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        this.ctx.putImageData(imgData, 0, 0);
      }
      this.detectScriptRegions();
    };
    img.src = this.lastImageDataUrl;
  }

  detectScriptRegions() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!w || !h) return;

    this.overlay.width = w;
    this.overlay.height = h;
    this.oCtx.clearRect(0, 0, w, h);

    const gridCols = 12, gridRows = 8;
    const cw = Math.floor(w / gridCols);
    const ch = Math.floor(h / gridRows);
    const data = this.ctx.getImageData(0, 0, w, h).data;

    const activeBoxes = [];
    for (let gy = 0; gy < gridRows; gy++) {
      for (let gx = 0; gx < gridCols; gx++) {
        let edges = 0;
        let samples = 0;
        for (let y = gy * ch + 2; y < (gy + 1) * ch - 2; y += 4) {
          for (let x = gx * cw + 2; x < (gx + 1) * cw - 2; x += 4) {
            const idx = (y * w + x) * 4;
            const idxR = (y * w + (x + 2)) * 4;
            const idxD = ((y + 2) * w + x) * 4;
            const l = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
            const lR = (data[idxR] + data[idxR + 1] + data[idxR + 2]) / 3;
            const lD = (data[idxD] + data[idxD + 1] + data[idxD + 2]) / 3;
            if (Math.abs(l - lR) > 38 || Math.abs(l - lD) > 38) edges++;
            samples++;
          }
        }
        const ratio = samples ? edges / samples : 0;
        if (ratio > 0.14 && ratio < 0.72) {
          activeBoxes.push({ x: gx * cw, y: gy * ch, w: cw, h: ch });
        }
      }
    }

    if (activeBoxes.length > 0) {
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (const b of activeBoxes) {
        if (b.x < minX) minX = b.x;
        if (b.y < minY) minY = b.y;
        if (b.x + b.w > maxX) maxX = b.x + b.w;
        if (b.y + b.h > maxY) maxY = b.y + b.h;
      }
      this.drawARBrackets(minX, minY, maxX - minX, maxY - minY);
    }
  }

  drawARBrackets(x, y, w, h) {
    const ctx = this.oCtx;
    const len = Math.max(18, Math.min(w, h) * 0.14);
    ctx.strokeStyle = '#f5dc93';
    ctx.lineWidth = Math.max(3, this.overlay.width / 260);
    ctx.shadowColor = 'rgba(200, 155, 60, 0.85)';
    ctx.shadowBlur = 12;

    ctx.fillStyle = 'rgba(200, 155, 60, 0.08)';
    ctx.fillRect(x, y, w, h);

    const corners = [
      [[x, y + len], [x, y], [x + len, y]],
      [[x + w - len, y], [x + w, y], [x + w, y + len]],
      [[x, y + h - len], [x, y + h], [x + len, y + h]],
      [[x + w - len, y + h], [x + w, y + h], [x + w, y + h - len]]
    ];
    for (const pts of corners) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[1][0], pts[1][1]);
      ctx.lineTo(pts[2][0], pts[2][1]);
      ctx.stroke();
    }
  }

  async analyzeImage() {
    if (!this.lastImageDataUrl) {
      if (this.stream) {
        this.captureFromCamera();
      } else {
        this.onStatus('Captura con la cámara o sube una imagen primero.', 'warn');
        return;
      }
    }

    this.onStatus('Consultando al Oráculo visual del Códice...', 'loading');
    try {
      const base64Data = this.lastImageDataUrl.split(',')[1];
      const res = await fetch(`${CODEX_SERVER_URL}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64Data, mimeType: 'image/jpeg' })
      });
      if (!res.ok) throw new Error(`Servidor respondió ${res.status}`);
      const parsed = await res.json();
      if (!parsed.ok) throw new Error(parsed.error || 'No se pudo interpretar la imagen');

      this.onStatus('¡Inscripción decodificada por el Oráculo!', 'ok');
      this.onResult({
        mode: 'oracle-vision',
        ...parsed,
        script: this.engine.formatScript(parsed.phyrexian_orthography || '')
      });
    } catch (err) {
      this.onStatus('Sin conexión al Oráculo — modo local activo (usa el teclado de glifos o el catálogo de cartas abajo).', 'warn');
      this.onResult({
        mode: 'offline-assist',
        translation_es: 'Región de texto detectada. Sin conexión al servidor del Oráculo, puedes transcribir los glifos con el teclado visual o buscar entre las 46 cartas MTG locales.',
        translation_en: 'Script region detected. Offline mode active — use the visual glyph keyboard or 46 local MTG cards below.'
      });
    }
  }
}

window.CODEX_SERVER_URL = CODEX_SERVER_URL;
window.PhyrexianLens = PhyrexianLens;
