/**
 * Oculus Phyrexiano — Visual Camera & Scanned Image Translator
 * Performs:
 *   1. Real-time canvas image preprocessing (auto-polarity Otsu binarization & contrast filter)
 *   2. Visual character & word segmentation with numbered AR bounding boxes
 *   3. Hybrid Cloud Oracle (/scan + /translate) + Local Phi_normal_sf_3.1 Glyph OCR fallback
 *   4. Full bidirectional translation (ES / EN <-> Phyrexian) with separated characters & morphemes
 */

const CODEX_SERVER_URL = 'https://phyrexian.3-147-129-93.sslip.io';

const OCULUS_GLYPH_META = [
  { ch: "'", ipa: 'ʔ', name: 'Glottal' },
  { ch: 'p', ipa: 'p', name: 'p' },
  { ch: 'π', ipa: "p'", name: 'Clanked p' },
  { ch: 'φ', ipa: 'ɸ', name: 'f / ph' },
  { ch: 'b', ipa: 'b', name: 'b' },
  { ch: 't', ipa: 't', name: 't' },
  { ch: 'ţ', ipa: 'tʰ', name: 'Sliced t' },
  { ch: 'ť', ipa: "t'", name: 'Clanked t' },
  { ch: 'd', ipa: 'd', name: 'd' },
  { ch: 'θ', ipa: 'θ', name: 'th' },
  { ch: 'ð', ipa: 'ð', name: 'dh' },
  { ch: 'k', ipa: 'k', name: 'k' },
  { ch: 'ķ', ipa: 'kʰ', name: 'Sliced k' },
  { ch: 'ǩ', ipa: "k'", name: 'Clanked k' },
  { ch: 'g', ipa: 'g', name: 'g' },
  { ch: 'ǥ', ipa: 'gʰ', name: 'Sliced g' },
  { ch: 'ǧ', ipa: "g'", name: 'Clanked g' },
  { ch: 'q', ipa: 'q', name: 'q' },
  { ch: 'ɢ', ipa: 'ɢ', name: 'Uvular G' },
  { ch: 's', ipa: 's', name: 's' },
  { ch: 'z', ipa: 'z', name: 'z' },
  { ch: 'š', ipa: 'ʃ', name: 'sh' },
  { ch: 'ž', ipa: 'ʒ', name: 'zh' },
  { ch: 'č', ipa: 'tʃ', name: 'ch' },
  { ch: 'ǆ', ipa: 'dʒ', name: 'j' },
  { ch: 'x', ipa: 'x', name: 'x / kh' },
  { ch: 'χ', ipa: 'χ', name: 'Uvular kh' },
  { ch: 'ɣ', ipa: 'ɣ', name: 'gh' },
  { ch: 'ʁ', ipa: 'ʁ', name: 'Uvular r' },
  { ch: 'h', ipa: 'h', name: 'h' },
  { ch: 'f', ipa: 'f', name: 'f' },
  { ch: 'v', ipa: 'v', name: 'v' },
  { ch: 'l', ipa: 'l', name: 'l' },
  { ch: 'ɬ', ipa: 'ɬ', name: 'hl' },
  { ch: 'ɮ', ipa: 'ɮ', name: 'dl' },
  { ch: 'r', ipa: 'r', name: 'r' },
  { ch: 'm', ipa: 'm', name: 'm' },
  { ch: 'n', ipa: 'n', name: 'n' },
  { ch: 'ŋ', ipa: 'ŋ', name: 'ng' },
  { ch: 'ɴ', ipa: 'ɴ', name: 'Uvular N' },
  { ch: 'w', ipa: 'w', name: 'w' },
  { ch: 'j', ipa: 'j', name: 'y' },
  { ch: 'a', ipa: 'a', name: 'a' },
  { ch: 'ɒ', ipa: 'ɒ', name: 'aw' },
  { ch: 'e', ipa: 'e', name: 'e' },
  { ch: 'ə', ipa: 'ə', name: 'uh' },
  { ch: 'ø', ipa: 'ø', name: 'eu' },
  { ch: 'i', ipa: 'i', name: 'i' },
  { ch: 'y', ipa: 'y', name: 'ü' },
  { ch: 'o', ipa: 'o', name: 'o' },
  { ch: 'u', ipa: 'u', name: 'u' },
  { ch: 'ẅ', ipa: 'ɯ', name: 'oo' }
];

const OCULUS_GLYPH_MAP = new Map(OCULUS_GLYPH_META.map(g => [g.ch, g]));

class PhyrexianLens {
  constructor(engine, callbacks = {}) {
    this.engine = engine;
    this.onResult = callbacks.onResult || (() => {});
    this.onStatus = callbacks.onStatus || (() => {});

    this.stream = null;
    this.facingMode = 'environment';
    this.isFrozen = false;
    this.highContrast = false;
    this.rawImageDataUrl = null;
    this.lastImageDataUrl = null;
    this.segmentedBoxes = [];
    this.lastMask = null;
    this.detectedOrientation = 'horizontal';
    this.glyphTemplates = null;
  }

  attachElements(els) {
    this.video = els.video;
    this.canvas = els.canvas;
    this.overlay = els.overlay;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.oCtx = this.overlay.getContext('2d');
  }

  clearOverlay() {
    if (this.overlay && this.oCtx) {
      this.oCtx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }
    this.segmentedBoxes = [];
    this.lastMask = null;
  }

  async startCamera() {
    this.stopCamera();
    this.isFrozen = false;
    this.highContrast = false;
    this.clearOverlay();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus('Cámara en vivo no disponible. Usa "Tomar Foto" o "Galería" para escanear.', 'warn');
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
      this.onStatus('Cámara activa — apunta al texto o carta y pulsa "ESCANEAR"', 'ok');
      return true;
    } catch (err) {
      this.onStatus(`Cámara no accesible (${err.message}). Usa "Tomar Foto" o "Galería".`, 'warn');
      return false;
    }
  }

  resumeCamera() {
    if (!this.stream) return this.startCamera();
    this.isFrozen = false;
    this.highContrast = false;
    this.clearOverlay();
    this.video.classList.remove('hidden');
    this.canvas.classList.add('hidden');
    this.onStatus('Cámara activa — apunta al texto y pulsa "ESCANEAR"', 'ok');
    return Promise.resolve(true);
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
      this.onStatus('Primero activa la cámara o sube una fotografía.', 'warn');
      return null;
    }
    const maxDim = 1024;
    let w = this.video.videoWidth, h = this.video.videoHeight;
    if (w > maxDim || h > maxDim) {
      const s = maxDim / Math.max(w, h);
      w = Math.round(w * s);
      h = Math.round(h * s);
    }
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.drawImage(this.video, 0, 0, w, h);
    this.isFrozen = true;
    this.highContrast = false;
    this.video.classList.add('hidden');
    this.canvas.classList.remove('hidden');
    this.rawImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.88);
    this.lastImageDataUrl = this.rawImageDataUrl;
    this.segmentCharacters();
    return this.lastImageDataUrl;
  }

  loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          this.stopCamera();
          const maxDim = 1024;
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
          this.highContrast = false;
          this.video.classList.add('hidden');
          this.canvas.classList.remove('hidden');
          this.rawImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.88);
          this.lastImageDataUrl = this.rawImageDataUrl;
          const seg = this.segmentCharacters();
          this.onStatus(
            seg.length
              ? `Imagen cargada — ${seg.length} caracteres/segmentos detectados. Analizando...`
              : 'Imagen cargada — consultando al Oráculo...',
            'ok'
          );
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
    if (!this.isFrozen || !this.rawImageDataUrl) return;
    this.highContrast = !this.highContrast;
    const img = new Image();
    img.onload = () => {
      this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
      if (this.highContrast) {
        const w = this.canvas.width, h = this.canvas.height;
        const imgData = this.ctx.getImageData(0, 0, w, h);
        const { threshold, isDarkBg } = this.computeOtsuMask(imgData.data, w, h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const isInk = isDarkBg ? (lum > threshold) : (lum < threshold);
          const v = isInk ? 248 : 12;
          d[i] = d[i + 1] = d[i + 2] = v;
        }
        this.ctx.putImageData(imgData, 0, 0);
      }
      // Keep lastImageDataUrl synchronized with filtered canvas so re-scans use it
      this.lastImageDataUrl = this.canvas.toDataURL('image/jpeg', 0.88);
      const seg = this.segmentCharacters();
      this.onStatus(
        this.highContrast
          ? `Filtro Alto Contraste activo (${seg.length} caracteres detectados) — pulsa ESCANEAR para re-analizar`
          : `Imagen original restaurada (${seg.length} caracteres detectados)`,
        'ok'
      );
    };
    img.src = this.rawImageDataUrl;
  }

  /**
   * Computes Otsu binarization threshold and foreground mask (auto-polarity: light-on-dark or dark-on-light)
   */
  computeOtsuMask(rgba, w, h) {
    const n = w * h;
    const hist = new Uint32Array(256);
    const gray = new Uint8Array(n);
    let borderSum = 0;
    let borderCount = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const lum = Math.round(0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2]);
        gray[y * w + x] = lum;
        hist[lum]++;
        if (x < 6 || x >= w - 6 || y < 6 || y >= h - 6) {
          borderSum += lum;
          borderCount++;
        }
      }
    }

    // Otsu's method (use midpoint between class means for bimodal robustness)
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, wF = 0, maxVar = -1, threshold = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      wF = n - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) {
        maxVar = between;
        threshold = Math.round((mB + mF) / 2);
      }
    }

    const borderAvg = borderCount ? borderSum / borderCount : 128;
    const isDarkBg = borderAvg < threshold;

    const mask = new Uint8Array(n);
    let inkPixels = 0;
    for (let i = 0; i < n; i++) {
      const isInk = isDarkBg ? (gray[i] > threshold) : (gray[i] < threshold);
      if (isInk) {
        mask[i] = 1;
        inkPixels++;
      }
    }

    // Safety flip if mask inverted (> 65% foreground)
    if (inkPixels > n * 0.65) {
      for (let i = 0; i < n; i++) mask[i] = mask[i] ? 0 : 1;
    }

    return { mask, threshold, isDarkBg, w, h };
  }

  /**
   * Real Visual Character & Word Segmentation via Projection Profiles
   * Separates individual characters/glyphs in both horizontal and vertical layouts
   * and draws numbered AR bounding boxes on the overlay canvas.
   */
  segmentCharacters() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!w || !h) return [];

    this.overlay.width = w;
    this.overlay.height = h;
    this.oCtx.clearRect(0, 0, w, h);

    const imgData = this.ctx.getImageData(0, 0, w, h).data;
    const { mask } = this.computeOtsuMask(imgData, w, h);
    this.lastMask = { mask, w, h };

    // 1. Horizontal & vertical ink projections to detect lines/columns
    const rowInk = new Uint32Array(h);
    const colInk = new Uint32Array(w);
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      let rSum = 0;
      for (let x = 0; x < w; x++) {
        if (mask[rowOff + x]) {
          rSum++;
          colInk[x]++;
        }
      }
      rowInk[y] = rSum;
    }

    const findSpans = (arr, minVal, minLen, mergeGap) => {
      const raw = [];
      let start = -1;
      for (let i = 0; i < arr.length; i++) {
        if (arr[i] >= minVal) {
          if (start === -1) start = i;
        } else if (start !== -1) {
          if (i - start >= minLen) raw.push([start, i - 1]);
          start = -1;
        }
      }
      if (start !== -1 && arr.length - start >= minLen) raw.push([start, arr.length - 1]);
      if (!raw.length) return [];
      const merged = [raw[0]];
      for (let i = 1; i < raw.length; i++) {
        const prev = merged[merged.length - 1];
        if (raw[i][0] - prev[1] <= mergeGap) {
          prev[1] = raw[i][1];
        } else {
          merged.push(raw[i]);
        }
      }
      return merged;
    };

    const rowSpans = findSpans(rowInk, Math.max(2, Math.floor(w * 0.008)), 6, 3);
    const colSpans = findSpans(colInk, Math.max(2, Math.floor(h * 0.008)), 6, 3);

    // Determine if primary text layout is vertical (tall narrow columns) or horizontal (wide rows)
    let isVertical = false;
    if (colSpans.length >= 1 && rowSpans.length >= 1) {
      const avgRowAspect = rowSpans.reduce((acc, [a, b]) => acc + (b - a + 1), 0) / rowSpans.length;
      const avgColAspect = colSpans.reduce((acc, [a, b]) => acc + (b - a + 1), 0) / colSpans.length;
      if (h > w * 1.15 && avgRowAspect > h * 0.45 && avgColAspect < w * 0.32) {
        isVertical = true;
      }
    }
    this.detectedOrientation = isVertical ? 'vertical' : 'horizontal';

    const boxes = [];
    const maxBoxArea = w * h * 0.35;

    if (!isVertical) {
      // Horizontal lines -> separate characters along X
      let wordCounter = 0;
      rowSpans.forEach(([y0, y1], lineIdx) => {
        const lineH = y1 - y0 + 1;
        if (lineH < 6 || lineH > h * 0.72) return;
        const localCol = new Uint32Array(w);
        for (let y = y0; y <= y1; y++) {
          const rowOff = y * w;
          for (let x = 0; x < w; x++) {
            if (mask[rowOff + x]) localCol[x]++;
          }
        }
        // Detect Phyrexian spine (a continuous horizontal stroke across most of the line)
        // Subtract spine baseline so connected Phyrexian glyphs separate cleanly!
        const nonZeroCols = [];
        for (let x = 0; x < w; x++) if (localCol[x] > 0) nonZeroCols.push(localCol[x]);
        nonZeroCols.sort((a, b) => a - b);
        const baseline = nonZeroCols.length > 10 ? nonZeroCols[Math.floor(nonZeroCols.length * 0.18)] : 0;
        const cutThresh = baseline > 0 && baseline <= Math.max(3, lineH * 0.16) ? baseline + 1 : 1;

        const charSpans = findSpans(localCol, cutThresh, 3, 1);
        const wordGapThresh = Math.max(8, lineH * 0.34);

        let prevX1 = null;
        for (const [x0, x1] of charSpans) {
          const cw = x1 - x0 + 1;
          if (cw < 3 || cw * lineH > maxBoxArea) continue;
          if (prevX1 !== null && (x0 - prevX1) > wordGapThresh) {
            wordCounter++;
          }
          // Tighten top/bottom Y inside this character span
          let ty0 = y1, ty1 = y0;
          for (let y = y0; y <= y1; y++) {
            const rowOff = y * w;
            for (let x = x0; x <= x1; x++) {
              if (mask[rowOff + x]) {
                if (y < ty0) ty0 = y;
                if (y > ty1) ty1 = y;
              }
            }
          }
          const ch = Math.max(4, ty1 - ty0 + 1);
          // Split overly wide connected glyph runs (e.g. ligatures or unbroken spine)
          const approxCharW = Math.max(10, Math.round(lineH * 0.62));
          if (cw > approxCharW * 2.2) {
            const splits = Math.min(8, Math.round(cw / approxCharW));
            const step = cw / splits;
            for (let s = 0; s < splits; s++) {
              const sx = Math.round(x0 + s * step);
              const sw = Math.max(4, Math.round(step) - 1);
              boxes.push({ x: sx, y: ty0, w: sw, h: ch, lineIdx, wordIdx: wordCounter });
            }
          } else {
            boxes.push({ x: x0, y: ty0, w: cw, h: ch, lineIdx, wordIdx: wordCounter });
          }
          prevX1 = x1;
        }
        wordCounter++;
      });
    } else {
      // Vertical Phyrexian columns -> separate characters along Y
      let wordCounter = 0;
      colSpans.forEach(([x0, x1], colIdx) => {
        const colW = x1 - x0 + 1;
        if (colW < 6 || colW > w * 0.72) return;
        const localRow = new Uint32Array(h);
        for (let y = 0; y < h; y++) {
          const rowOff = y * w;
          for (let x = x0; x <= x1; x++) {
            if (mask[rowOff + x]) localRow[y]++;
          }
        }
        const nonZeroRows = [];
        for (let y = 0; y < h; y++) if (localRow[y] > 0) nonZeroRows.push(localRow[y]);
        nonZeroRows.sort((a, b) => a - b);
        const baseline = nonZeroRows.length > 10 ? nonZeroRows[Math.floor(nonZeroRows.length * 0.18)] : 0;
        const cutThresh = baseline > 0 && baseline <= Math.max(3, colW * 0.16) ? baseline + 1 : 1;

        const charSpans = findSpans(localRow, cutThresh, 3, 1);
        const wordGapThresh = Math.max(8, colW * 0.34);
        let prevY1 = null;
        for (const [y0, y1] of charSpans) {
          const ch = y1 - y0 + 1;
          if (ch < 3 || colW * ch > maxBoxArea) continue;
          if (prevY1 !== null && (y0 - prevY1) > wordGapThresh) {
            wordCounter++;
          }
          boxes.push({ x: x0, y: y0, w: colW, h: ch, lineIdx: colIdx, wordIdx: wordCounter });
          prevY1 = y1;
        }
        wordCounter++;
      });
    }

    // Cap to top 60 cleanest segments
    this.segmentedBoxes = boxes.slice(0, 60).map((b, idx) => ({ ...b, index: idx + 1 }));

    // Render AR brackets & individual separated character boxes
    if (this.segmentedBoxes.length > 0) {
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (const b of this.segmentedBoxes) {
        if (b.x < minX) minX = b.x;
        if (b.y < minY) minY = b.y;
        if (b.x + b.w > maxX) maxX = b.x + b.w;
        if (b.y + b.h > maxY) maxY = b.y + b.h;
      }
      const pad = 8;
      this.drawARBrackets(
        Math.max(2, minX - pad),
        Math.max(2, minY - pad),
        Math.min(w - 4, maxX - minX + pad * 2),
        Math.min(h - 4, maxY - minY + pad * 2)
      );
      this.drawCharacterBoxes(this.segmentedBoxes);
    }

    return this.segmentedBoxes;
  }

  drawCharacterBoxes(boxes) {
    const ctx = this.oCtx;
    ctx.save();
    ctx.shadowBlur = 0;
    const lw = Math.max(1.2, this.overlay.width / 520);
    const fontSize = Math.max(9, Math.min(13, Math.round(this.overlay.width / 58)));
    ctx.font = `700 ${fontSize}px monospace`;
    ctx.textBaseline = 'bottom';

    for (const b of boxes) {
      ctx.strokeStyle = 'rgba(245, 220, 147, 0.82)';
      ctx.lineWidth = lw;
      ctx.fillStyle = 'rgba(190, 18, 60, 0.14)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      if (boxes.length <= 36) {
        ctx.fillStyle = '#f5dc93';
        ctx.fillText(String(b.index), b.x + 1, Math.max(fontSize + 1, b.y - 1));
      }
    }
    ctx.restore();
  }

  drawARBrackets(x, y, w, h) {
    const ctx = this.oCtx;
    const len = Math.max(18, Math.min(w, h) * 0.16);
    ctx.save();
    ctx.strokeStyle = '#f5dc93';
    ctx.lineWidth = Math.max(2.5, this.overlay.width / 280);
    ctx.shadowColor = 'rgba(200, 155, 60, 0.85)';
    ctx.shadowBlur = 10;

    ctx.fillStyle = 'rgba(200, 155, 60, 0.05)';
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
    ctx.restore();
  }

  /**
   * Build 20x20 normalized bitmap templates for the 52 official Phyrexian glyphs
   * using the locally loaded PhiNormal font (used for offline local OCR).
   */
  async ensureGlyphTemplates() {
    if (this.glyphTemplates) return this.glyphTemplates;
    try {
      await document.fonts.ready;
    } catch (_) {}
    const S = 20;
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const gCtx = c.getContext('2d', { willReadFrequently: true });
    const templates = [];

    for (const meta of OCULUS_GLYPH_META) {
      gCtx.clearRect(0, 0, 48, 48);
      gCtx.fillStyle = '#ffffff';
      gCtx.font = '32px PhiNormal, serif';
      gCtx.textAlign = 'center';
      gCtx.textBaseline = 'middle';
      gCtx.fillText(meta.ch, 24, 24);

      const d = gCtx.getImageData(0, 0, 48, 48).data;
      let minX = 48, minY = 48, maxX = -1, maxY = -1;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          if (d[(y * 48 + x) * 4 + 3] > 60) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX) continue;
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const vec = new Uint8Array(S * S);
      let count = 0;
      for (let ty = 0; ty < S; ty++) {
        const sy = minY + Math.min(bh - 1, Math.floor((ty / S) * bh));
        for (let tx = 0; tx < S; tx++) {
          const sx = minX + Math.min(bw - 1, Math.floor((tx / S) * bw));
          if (d[(sy * 48 + sx) * 4 + 3] > 60) {
            vec[ty * S + tx] = 1;
            count++;
          }
        }
      }
      templates.push({ ch: meta.ch, vec, count: Math.max(1, count), aspect: bw / Math.max(1, bh) });
    }
    this.glyphTemplates = templates;
    return templates;
  }

  /**
   * Local Offline Phyrexian Glyph Recognizer
   * Matches each segmented character bounding box against PhiNormal templates.
   */
  async recognizeLocalGlyphs() {
    if (!this.segmentedBoxes.length || !this.lastMask) return null;
    const templates = await this.ensureGlyphTemplates();
    if (!templates.length) return null;

    const S = 20;
    const { mask, w } = this.lastMask;
    const words = [];
    let currentWordIdx = this.segmentedBoxes[0].wordIdx;
    let currentWord = '';

    for (const box of this.segmentedBoxes.slice(0, 32)) {
      if (box.wordIdx !== currentWordIdx) {
        if (currentWord) words.push(currentWord);
        currentWord = '';
        currentWordIdx = box.wordIdx;
      }
      const vec = new Uint8Array(S * S);
      let fgCount = 0;
      for (let ty = 0; ty < S; ty++) {
        const sy = box.y + Math.min(box.h - 1, Math.floor((ty / S) * box.h));
        const rowOff = sy * w;
        for (let tx = 0; tx < S; tx++) {
          const sx = box.x + Math.min(box.w - 1, Math.floor((tx / S) * box.w));
          if (mask[rowOff + sx]) {
            vec[ty * S + tx] = 1;
            fgCount++;
          }
        }
      }
      if (fgCount < 4) continue;

      const boxAspect = box.w / Math.max(1, box.h);
      let bestCh = 'φ';
      let bestScore = -1;

      for (const tpl of templates) {
        let inter = 0;
        let union = 0;
        for (let i = 0; i < S * S; i++) {
          const a = vec[i], b = tpl.vec[i];
          if (a & b) inter++;
          if (a | b) union++;
        }
        const iou = union ? inter / union : 0;
        const aspectPenalty = Math.min(0.25, Math.abs(boxAspect - tpl.aspect) * 0.08);
        const score = iou - aspectPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestCh = tpl.ch;
        }
      }
      currentWord += bestCh;
    }
    if (currentWord) words.push(currentWord);
    const ortho = words.join(' ').trim();
    return ortho || null;
  }

  /**
   * Separate Phyrexian orthography into individual characters with IPA & phonetic names,
   * grouped by word index so the UI can display every recognized glyph clearly.
   */
  buildCharacterSeparation(phyrexianOrtho) {
    const clean = (phyrexianOrtho || '')
      .replace(/[\^.,!?|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [];

    const words = clean.split(' ').filter(Boolean);
    const chars = [];
    words.forEach((word, wordIdx) => {
      for (const ch of word) {
        const meta = OCULUS_GLYPH_MAP.get(ch.toLowerCase()) || OCULUS_GLYPH_MAP.get(ch);
        chars.push({
          ch,
          ipa: meta ? meta.ipa : ch,
          name: meta ? meta.name : ch,
          wordIndex: wordIdx,
          word
        });
      }
    });
    return chars;
  }

  /**
   * Offline dominant-color analyzer to suggest matching Phyrexian MTG cards
   */
  detectOfflineCardMatches() {
    const w = this.canvas.width, h = this.canvas.height;
    if (!w || !h || !this.engine?.corpus?.length) return [];
    const d = this.ctx.getImageData(0, 0, w, h).data;
    let rSum = 0, gSum = 0, bSum = 0, count = 0;
    for (let i = 0; i < d.length; i += 40) {
      rSum += d[i]; gSum += d[i + 1]; bSum += d[i + 2]; count++;
    }
    const r = rSum / count, g = gSum / count, b = bSum / count;
    const avg = (r + g + b) / 3;
    let keywords = ['Norn', 'Sheo', 'Ura', 'Vori', 'Jin', 'Scriptures'];
    if (avg < 85) keywords = ['Sheo', 'Yawg', 'Swamp', 'Krrk', 'Dismember', 'Scriptures'];
    else if (r > g + 22 && r > b + 22) keywords = ['Ura', 'Mountain', 'Lukka', 'Nahiri'];
    else if (g > r + 14 && g > b + 14) keywords = ['Vori', 'Forest', 'Nissa', 'Vraska'];
    else if (b > r + 14 && b > g + 10) keywords = ['Jin', 'Island', 'Jace', 'Tamiyo'];
    else if (avg > 155) keywords = ['Norn', 'Plains', 'Ajani'];

    const matches = [];
    for (const kw of keywords) {
      const found = this.engine.corpus.find(c =>
        c.name.toLowerCase().includes(kw.toLowerCase()) ||
        c.english.toLowerCase().includes(kw.toLowerCase())
      );
      if (found && !matches.includes(found)) matches.push(found);
    }
    return matches.slice(0, 5);
  }

  /**
   * Check whether /scan returned a placeholder / non-text scene description
   * rather than an actual legible inscription or Latin phrase.
   */
  isNoTextResponse(parsed) {
    const rawOrtho = (parsed.phyrexian_orthography || '').trim().toLowerCase();
    const cardName = (parsed.card_name || '').trim();
    if (cardName) return false;
    if (['nihil', 'none', 'n/a', 'ninguno', 'sin texto', ''].includes(rawOrtho)) {
      return true;
    }
    return false;
  }

  async analyzeImage() {
    if (!this.lastImageDataUrl) {
      if (this.stream) {
        this.captureFromCamera();
      } else {
        this.onStatus('Captura con la cámara o sube una fotografía primero.', 'warn');
        return;
      }
    }

    // Ensure visual character segmentation is computed
    const segBoxes = this.segmentedBoxes.length ? this.segmentedBoxes : this.segmentCharacters();
    this.onStatus(
      segBoxes.length
        ? `Separando ${segBoxes.length} caracteres y consultando al Oráculo...`
        : 'Consultando al Oráculo visual del Códice...',
      'loading'
    );

    try {
      const base64Data = this.lastImageDataUrl.split(',')[1];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(`${CODEX_SERVER_URL}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ imageBase64: base64Data, mimeType: 'image/jpeg' })
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`Servidor respondió ${res.status}`);
      const parsed = await res.json();
      if (!parsed.ok) throw new Error(parsed.error || 'No se pudo interpretar la imagen');

      const detectedType = (parsed.detected_type || '').toLowerCase();
      const rawOrtho = (parsed.phyrexian_orthography || '').trim();

      // Case A: Image has no readable inscription (scene / artwork only)
      if (this.isNoTextResponse(parsed)) {
        this.onStatus('No se detectó texto legible en la imagen — enfoca más cerca la inscripción.', 'warn');
        this.onResult({
          mode: 'no-text',
          detected_type: detectedType,
          card_name: '',
          phyrexian_orthography: '',
          script: '',
          ipa: '',
          guide: '',
          translation_es: parsed.translation_es || 'No se detectó texto legible en la fotografía. Acerca la cámara a los glifos o texto e intenta de nuevo.',
          translation_en: parsed.translation_en || 'No legible text detected. Move closer to the glyphs or text and scan again.',
          breakdown: parsed.breakdown || '',
          confidence: parsed.confidence || 'low',
          characters: [],
          tokens: [],
          segmentedCount: segBoxes.length,
          orientation: this.detectedOrientation
        });
        return;
      }

      // Case B: Legible text or Phyrexian script or MTG card -> Full translation + character separation
      let engineResult = null;
      let ortho = rawOrtho;
      let direction = 'from-phyrexian';
      let recognizedText = rawOrtho;

      const isAlreadyPhyrexian = ortho && this.engine.isPhyrexianInput(ortho);

      if (detectedType === 'latin_text' || (!isAlreadyPhyrexian && (parsed.translation_es || parsed.translation_en || parsed.card_name))) {
        // Source is Spanish/English OR server returned Latin translation in phyrexian_orthography
        direction = detectedType === 'latin_text' ? 'to-phyrexian' : 'from-phyrexian';
        const sourcePhrase = (
          detectedType === 'latin_text'
            ? (rawOrtho || parsed.translation_es || parsed.translation_en)
            : (parsed.card_name || parsed.translation_en || parsed.translation_es || rawOrtho)
        ).trim();
        recognizedText = sourcePhrase;
        engineResult = this.engine.translateToPhyrexian(sourcePhrase);
        if (engineResult && engineResult.phyrexian) {
          ortho = engineResult.phyrexian;
        }
      } else if (isAlreadyPhyrexian) {
        direction = 'from-phyrexian';
        recognizedText = ortho;
        engineResult = this.engine.translateFromPhyrexian(ortho);
      }

      // Build separated characters & morphemes
      const characters = this.buildCharacterSeparation(ortho);
      const tokens = engineResult?.tokens || [];
      const finalIpa = engineResult?.ipa || (parsed.ipa || '').replace(/^[/\[]|[/\]]$/g, '');
      const finalGuide = engineResult?.guide || (window.ipaToGuide ? window.ipaToGuide(finalIpa) : ortho);

      const finalEs = parsed.translation_es || engineResult?.es || recognizedText;
      const finalEn = parsed.translation_en || engineResult?.en || recognizedText;

      this.onStatus(
        `¡Traducción lista! ${characters.length} caracteres separados · ${tokens.length} palabras`,
        'ok'
      );

      this.onResult({
        mode: 'oracle-vision',
        direction,
        detected_type: detectedType,
        recognized_text: recognizedText,
        card_name: parsed.card_name || '',
        phyrexian_orthography: ortho,
        script: ortho ? this.engine.formatScript(ortho) : '',
        ipa: finalIpa,
        guide: finalGuide,
        translation_es: finalEs,
        translation_en: finalEn,
        breakdown: parsed.breakdown || engineResult?.notes || '',
        confidence: parsed.confidence || 'high',
        characters,
        tokens,
        segmentedCount: segBoxes.length,
        orientation: this.detectedOrientation
      });
    } catch (err) {
      // Offline / network fallback: Local Canvas Glyph OCR + MTG card suggestions
      const localOrtho = await this.recognizeLocalGlyphs();
      const offlineMatches = this.detectOfflineCardMatches();

      if (localOrtho) {
        const localTr = this.engine.translateFromPhyrexian(localOrtho);
        const characters = this.buildCharacterSeparation(localOrtho);
        this.onStatus(
          `Modo Local Offline — ${characters.length} glifos separados y analizados localmente.`,
          'warn'
        );
        this.onResult({
          mode: 'offline-ocr',
          direction: 'from-phyrexian',
          detected_type: 'phyrexian_script',
          recognized_text: localOrtho,
          phyrexian_orthography: localOrtho,
          script: this.engine.formatScript(localOrtho),
          ipa: localTr?.ipa || localOrtho,
          guide: localTr?.guide || localOrtho,
          translation_es: localTr?.es || localOrtho,
          translation_en: localTr?.en || localOrtho,
          breakdown: `Reconocimiento óptico local (${characters.length} caracteres). Si algún glifo varió por luz/ángulo, corrígelo en el teclado inferior o elige una carta sugerida.`,
          confidence: 'medium',
          characters,
          tokens: localTr?.tokens || [],
          segmentedCount: segBoxes.length,
          orientation: this.detectedOrientation,
          offlineMatches
        });
      } else {
        this.onStatus('Sin conexión con el Oráculo — transcribe los glifos o selecciona una carta.', 'warn');
        this.onResult({
          mode: 'offline-assist',
          translation_es: 'Modo Offline: no se pudo conectar con el Oráculo. Selecciona una carta compatible abajo o transcribe los glifos manualmente:',
          translation_en: 'Offline Mode: could not reach Oracle. Tap a matching Phyrexian card below or transcribe glyphs manually.',
          characters: [],
          tokens: [],
          segmentedCount: segBoxes.length,
          offlineMatches
        });
      }
    }
  }
}

window.CODEX_SERVER_URL = CODEX_SERVER_URL;
window.PhyrexianLens = PhyrexianLens;
