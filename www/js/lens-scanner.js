/**
 * Phyrexian Lens — Google Lens-style Camera & Scanned Image Translator
 * Supports:
 *   1. Live rear/front camera viewfinder with AR reticle & scan beam
 *   2. Image upload / drag-and-drop / clipboard paste
 *   3. Offline canvas contrast enhancement & Phyrexian script region detection
 *   4. Optional Gemini Vision AI (user-supplied API key in localStorage) for
 *      automatic Phyrexian glyph & MTG card recognition + ES/EN translation
 *   5. 100% offline fallback: interactive visual glyph transcriber & MTG card matcher
 */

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
      this.onStatus('Cámara activa — apunta al texto Phyrexiano y pulsa "Escanear"', 'ok');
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
    this.lastImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.88);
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
          const maxDim = 1400;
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
          this.lastImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.88);
          this.detectScriptRegions();
          this.onStatus('Imagen cargada — regiones de glifos detectadas.', 'ok');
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

  /**
   * Offline edge-density detector to highlight Phyrexian script regions (AR brackets)
   */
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
    ctx.strokeStyle = '#ff2a4b';
    ctx.lineWidth = Math.max(3, this.overlay.width / 260);
    ctx.shadowColor = 'rgba(255, 42, 75, 0.85)';
    ctx.shadowBlur = 12;

    // Subtle highlight fill
    ctx.fillStyle = 'rgba(255, 42, 75, 0.08)';
    ctx.fillRect(x, y, w, h);

    // 4 corner brackets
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

  /**
   * Analyze the captured/uploaded image via Gemini Vision API (if API key configured)
   * or guide the user into the Offline Glyph Transcriber + MTG Card Matcher.
   */
  async analyzeImage() {
    if (!this.lastImageDataUrl) {
      if (this.stream) {
        this.captureFromCamera();
      } else {
        this.onStatus('Captura con la cámara o sube una imagen primero.', 'warn');
        return;
      }
    }

    const apiKey = (localStorage.getItem('phyrexian_gemini_key') || '').trim();
    if (!apiKey) {
      this.onStatus('Modo Offline activo: usa el Teclado Visual de Glifos o el Buscador de Cartas MTG abajo, o agrega tu API Key gratuita de Gemini en Ajustes (⚙) para escaneo automático con IA.', 'info');
      this.onResult({
        mode: 'offline-assist',
        title: 'Región de texto Phyrexiano detectada',
        es: 'Usa el teclado visual de glifos debajo para transcribir los símbolos que ves, o configura una Gemini API Key gratuita en Ajustes (⚙) para traducción visual automática estilo Google Lens.',
        en: 'Use the visual glyph keyboard below to transcribe the symbols you see, or add a free Gemini API Key in Settings (⚙) for automatic Google Lens-style AI translation.'
      });
      return;
    }

    this.onStatus('Analizando glifos Phyrexianos con Gemini Vision...', 'loading');
    try {
      const base64Data = this.lastImageDataUrl.split(',')[1];
      const prompt = `You are a Magic: The Gathering Phyrexian language expert (WotC official orthography & r/PhyrexianLanguage linguistics).
Examine this image carefully. It may contain:
- A Phyrexian-language Magic: The Gathering card (e.g., Elesh Norn, Sheoldred, Urabrask, Vorinclex, Jin-Gitaxias, Ajani, Tamiyo, Phyrexian Scriptures, Swamp/Plains/Island/Mountain/Forest, etc.)
- Handwritten, printed, tattooed, or digital Phyrexian vertical/horizontal script
- Or English/Spanish text to translate into Phyrexian.

Respond ONLY with valid JSON (no markdown fences) in this exact schema:
{
  "detected_type": "phyrexian_card" | "phyrexian_script" | "latin_text" | "unknown",
  "card_name": "Name of MTG card if recognized, else empty string",
  "phyrexian_orthography": "Transcribed or translated text in official WotC lowercase Phyrexian orthography (e.g. xe pe φyrx 'ii)",
  "ipa": "IPA transcription",
  "translation_es": "Natural Spanish translation of the text",
  "translation_en": "Natural English translation of the text",
  "breakdown": "Brief morpheme-by-morpheme or grammatical explanation in Spanish/English",
  "confidence": "high" | "medium" | "low"
}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'image/jpeg', data: base64Data } }
              ]
            }],
            generationConfig: { temperature: 0.2 }
          })
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 140)}`);
      }
      const json = await res.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      this.onStatus('¡Traducción visual completada!', 'ok');
      this.onResult({
        mode: 'ai-vision',
        ...parsed,
        script: this.engine.formatScript(parsed.phyrexian_orthography || '')
      });
    } catch (err) {
      this.onStatus(`Error de Gemini Vision: ${err.message}. Puedes seguir usando el modo offline.`, 'error');
    }
  }
}

window.PhyrexianLens = PhyrexianLens;
