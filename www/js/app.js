/**
 * Códice Phyrexiano — Main Application Controller
 */

const PHYREXIAN_ALPHABET = [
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

const engine = new window.PhyrexianEngine();
const synth = new window.PhyrexianAudioSynth();
let lens = null;

const state = {
  direction: 'to-phyrexian',
  orientation: 'vertical',
  lastResult: null,
  dictCategory: 'all',
  lastARResult: null,
  oracleOnline: false,
  vitralStyle: 'vitral',
  lastVitralDataUrl: null
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), 2800);
}

// ==================== ORACLE HEALTH CHECK ====================
async function checkOracleHealth() {
  try {
    const res = await fetch(`${window.CODEX_SERVER_URL}/health`);
    const data = await res.json();
    if (data && data.ok && data.ready) {
      state.oracleOnline = true;
      $('oracle-dot').classList.add('online');
      $('oracle-status-text').textContent = 'Oráculo Activo';
      return;
    }
  } catch (_) {}
  state.oracleOnline = false;
  $('oracle-dot').classList.remove('online');
  $('oracle-status-text').textContent = 'Modo Local';
}

// ==================== TABS ====================
function initTabs() {
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${target}`));
      if (target !== 'lens' && lens) {
        lens.stopCamera();
      }
    });
  });
}

// ==================== TRANSLATOR ====================
function renderTranslation(res) {
  state.lastResult = res;
  if (!res) {
    $('phyrexian-script-output').textContent = '^.';
    $('out-orthography').textContent = '—';
    $('out-ipa').textContent = '—';
    $('morpheme-list').innerHTML = '';
    $('out-confidence-note').textContent = '';
    $('out-decoded-box').classList.add('hidden');
    return;
  }

  $('phyrexian-script-output').textContent = res.script || '^.';
  $('out-orthography').textContent = res.phyrexian || '—';
  $('out-ipa').innerHTML = `/${res.ipa || ''}/ · <span class="muted">${res.guide || ''}</span>`;
  $('out-confidence-note').textContent = res.notes || '';

  if (res.direction === 'from-phyrexian' || res.showDecoded) {
    $('out-decoded-box').classList.remove('hidden');
    $('out-decoded-es').textContent = `ES: ${res.es}`;
    $('out-decoded-en').textContent = `EN: ${res.en}`;
  } else {
    $('out-decoded-box').classList.add('hidden');
  }

  const list = $('morpheme-list');
  list.innerHTML = '';
  for (const tok of (res.tokens || [])) {
    const pill = document.createElement('div');
    pill.className = `morpheme-pill ${tok.status || 'attested'}`;
    pill.title = tok.notes || tok.class || '';
    pill.innerHTML = `
      <span class="m-glyph">${tok.phyrexian}</span>
      <span class="m-ortho">${tok.phyrexian}</span>
      <span class="m-gloss">${tok.es || tok.en}</span>
    `;
    list.appendChild(pill);
  }
}

function runTranslate() {
  const val = $('translator-input').value.trim();
  if (!val) {
    renderTranslation(null);
    return;
  }
  let res;
  if (state.direction === 'from-phyrexian' || engine.isPhyrexianInput(val)) {
    res = engine.translateFromPhyrexian(val);
  } else {
    res = engine.translateToPhyrexian(val);
  }
  renderTranslation(res);
}

async function runDeepOracleTranslate() {
  const val = $('translator-input').value.trim();
  if (!val) {
    showToast('Escribe una frase primero.');
    return;
  }
  const btn = $('btn-deep-translate');
  btn.disabled = true;
  btn.textContent = '⏳ Oráculo...';
  try {
    const res = await fetch(`${window.CODEX_SERVER_URL}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: val, direction: state.direction })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Error del servidor');
    const ortho = (data.phyrexian_orthography || '').trim();
    renderTranslation({
      direction: data.direction || state.direction,
      showDecoded: true,
      input: val,
      phyrexian: ortho,
      script: engine.formatScript(ortho),
      ipa: (data.ipa || '').replace(/^\/|\/$/g, ''),
      guide: window.ipaToGuide ? window.ipaToGuide(data.ipa || '') : ortho,
      es: data.translation_es || val,
      en: data.translation_en || val,
      notes: `✦ Oráculo Compleat · ${data.notes || ''}`,
      tokens: data.tokens || []
    });
    showToast('Traducción contextual completada');
  } catch (_) {
    showToast('Oráculo sin conexión — usando motor local');
    runTranslate();
  } finally {
    btn.disabled = false;
    btn.textContent = '✦ Oráculo';
  }
}

const PHY_ICON_SVG = '<svg class="phy-svg inline-phy" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3 L36 14 L35 50 L32 61 L29 50 L28 14 Z" fill="currentColor"/><path d="M32 13 C20.5 13 13 21.5 13 32 C13 42.5 20.5 51 32 51 C43.5 51 51 42.5 51 32 C51 21.5 43.5 13 32 13 Z M32 20 C39.2 20 44 25.2 44 32 C44 38.8 39.2 44 32 44 C24.8 44 20 38.8 20 32 C20 25.2 24.8 20 32 20 Z" fill="currentColor"/></svg>';

function updateDirectionUI() {
  if (state.direction === 'to-phyrexian') {
    $('source-lang-label').textContent = 'Español · EN';
    $('target-lang-label').innerHTML = `Phyrexiano ${PHY_ICON_SVG}`;
    $('input-hint').textContent = 'Texto de entrada (ES / EN)';
    $('translator-input').placeholder = "Ej: Todos seremos uno / Great Yawgmoth, Father of Machines";
  } else {
    $('source-lang-label').innerHTML = `Phyrexiano ${PHY_ICON_SVG}`;
    $('target-lang-label').textContent = 'Español · EN';
    $('input-hint').textContent = 'Glifos Phyrexianos';
    $('translator-input').placeholder = "Ej: ^xe pe φyrx 'ii. / φyrxkeθəɢð / jɒ'gmo'θ";
  }
  runTranslate();
}

function buildGlyphKeyboard(containerEl, targetInputEl, onAfterInsert) {
  containerEl.innerHTML = '';
  for (const item of PHYREXIAN_ALPHABET) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'glyph-key';
    btn.title = `${item.name} (/${item.ipa}/)`;
    btn.innerHTML = `<span class="gk-phi">${item.ch}</span><span class="gk-lat">${item.ch}</span>`;
    btn.addEventListener('click', () => {
      const start = targetInputEl.selectionStart || targetInputEl.value.length;
      const end = targetInputEl.selectionEnd || targetInputEl.value.length;
      targetInputEl.value = targetInputEl.value.slice(0, start) + item.ch + targetInputEl.value.slice(end);
      targetInputEl.focus();
      if (onAfterInsert) onAfterInsert();
    });
    containerEl.appendChild(btn);
  }
  const sp = document.createElement('button');
  sp.type = 'button';
  sp.className = 'glyph-key';
  sp.innerHTML = `<span class="gk-phi">␣</span><span class="gk-lat">espacio</span>`;
  sp.addEventListener('click', () => {
    targetInputEl.value += ' ';
    if (onAfterInsert) onAfterInsert();
  });
  containerEl.appendChild(sp);

  const bk = document.createElement('button');
  bk.type = 'button';
  bk.className = 'glyph-key';
  bk.innerHTML = `<span class="gk-phi">⌫</span><span class="gk-lat">borrar</span>`;
  bk.addEventListener('click', () => {
    targetInputEl.value = targetInputEl.value.slice(0, -1);
    if (onAfterInsert) onAfterInsert();
  });
  containerEl.appendChild(bk);
}

/**
 * Multi-Style Phyrexian Poster Renderer (1080x1350):
 *   - vitral  : Gothic Renaissance Cathedral Stained Glass
 *   - piedra  : Carved Monolithic Basalt Stone Tablet
 *   - aceite  : Glistening Phyrexian Oil Engraved on Stone
 *   - maquina : Laser-Etched Brushed Metal Armor Plate
 */
/**
 * Draw authentic Magic: The Gathering Phyrexian Symbol (NOT Greek Phi)
 * Tapered vertical obsidian/gold spear piercing a bold Phyrexian ring.
 */
function drawPhyrexianSymbol(ctx, cx, cy, size, opts = {}) {
  const { fill = '#f5dc93', stroke = null, strokeWidth = 2.5, shadowColor = null, shadowBlur = 0 } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  const rOuter = size * 0.44;
  const rInner = size * 0.27;
  const spearHalfH = size * 0.72;
  const spearHalfW = size * 0.085;

  if (shadowColor && shadowBlur) {
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = shadowBlur;
  }

  // Outer-to-inner Phyrexian ring with subtle top/bottom taper
  ctx.beginPath();
  ctx.arc(0, 0, rOuter, 0, Math.PI * 2, false);
  ctx.arc(0, 0, rInner, 0, Math.PI * 2, true);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }

  // Sharp tapered Phyrexian vertical spear piercing through the ring
  ctx.beginPath();
  ctx.moveTo(0, -spearHalfH);
  ctx.lineTo(spearHalfW, -spearHalfH * 0.62);
  ctx.lineTo(spearHalfW * 0.82, spearHalfH * 0.62);
  ctx.lineTo(0, spearHalfH);
  ctx.lineTo(-spearHalfW * 0.82, spearHalfH * 0.62);
  ctx.lineTo(-spearHalfW, -spearHalfH * 0.62);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function wrapCanvasLines(ctx, text, maxWidth) {
  const words = (text || '').split(' ');
  const lines = [];
  let line = '';
  for (const wd of words) {
    const test = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = wd;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawStoneGrain(ctx, w, h, darkBase, speckLight, speckDark, cracks = true) {
  ctx.fillStyle = darkBase;
  ctx.fillRect(0, 0, w, h);
  // Procedural mineral noise
  for (let i = 0; i < 4500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * w;
    const y = (Math.sin(i * 78.233) * 43758.5453 % 1 + 1) % 1 * h;
    const r = (i % 3) + 1;
    ctx.fillStyle = i % 2 === 0 ? speckLight : speckDark;
    ctx.fillRect(x, y, r, r);
  }
  if (cracks) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 2;
    const crackPaths = [
      [[80, 140], [160, 210], [140, 290], [210, 350]],
      [[980, 220], [910, 280], [935, 390], [870, 440]],
      [[120, 1140], [210, 1080], [270, 1120]],
      [[960, 1060], [880, 1130], [910, 1210]]
    ];
    for (const pts of crackPaths) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.stroke();
    }
  }
}

async function renderVitralCanvas(styleName) {
  if (!state.lastResult || !state.lastResult.script) return null;
  await document.fonts.ready;
  const style = styleName || state.vitralStyle || 'vitral';
  const c = $('export-canvas');
  const w = 1080, h = 1350;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const scriptText = state.lastResult.script;
  const orthoText = state.lastResult.phyrexian || '';
  const quoteText = `"${state.lastResult.input || ''}"`;

  if (style === 'vitral') {
    // 1. CATHEDRAL STAINED GLASS
    const grad = ctx.createRadialGradient(w / 2, h * 0.55, 90, w / 2, h / 2, 920);
    grad.addColorStop(0, '#2a0c18');
    grad.addColorStop(0.55, '#130812');
    grad.addColorStop(1, '#070609');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle diamond lead-came lattice on lower pane
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.09)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 68) {
      ctx.beginPath(); ctx.moveTo(x, 540); ctx.lineTo(x + 810, 1350); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, 1350); ctx.lineTo(x + 810, 540); ctx.stroke();
    }

    await new Promise((resolve) => {
      const heroImg = new Image();
      heroImg.onload = () => {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(heroImg, 44, 44, w - 88, 540);
        ctx.restore();
        const fade = ctx.createLinearGradient(0, 380, 0, 590);
        fade.addColorStop(0, 'rgba(7,6,9,0)');
        fade.addColorStop(1, 'rgba(18,8,14,1)');
        ctx.fillStyle = fade;
        ctx.fillRect(44, 380, w - 88, 215);
        resolve();
      };
      heroImg.onerror = resolve;
      heroImg.src = 'assets/cathedral-hero.jpg';
    });

    // Double gilded cathedral frame
    ctx.strokeStyle = '#c89b3c'; ctx.lineWidth = 6; ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.strokeStyle = 'rgba(245, 220, 147, 0.4)'; ctx.lineWidth = 2; ctx.strokeRect(58, 58, w - 116, h - 116);

    ctx.fillStyle = '#f5dc93'; ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('❖', w / 2 - 74, 650);
    ctx.fillText('❖', w / 2 + 74, 650);
    drawPhyrexianSymbol(ctx, w / 2, 640, 62, { fill: '#f5dc93', stroke: '#9f1239', strokeWidth: 2, shadowColor: 'rgba(245, 220, 147, 0.55)', shadowBlur: 14 });

    ctx.fillStyle = '#f7f0e4';
    ctx.shadowColor = 'rgba(245, 220, 147, 0.6)'; ctx.shadowBlur = 24;
    ctx.font = '76px PhiNormal, serif';
    const lines = wrapCanvasLines(ctx, scriptText, w - 180);
    const startY = 835 - ((lines.length - 1) * 52);
    lines.forEach((ln, idx) => ctx.fillText(ln, w / 2, startY + idx * 108));

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f5dc93'; ctx.font = '26px monospace'; ctx.fillText(orthoText, w / 2, h - 250);
    ctx.fillStyle = '#f7f0e4'; ctx.font = 'italic 34px Georgia, serif'; ctx.fillText(quoteText, w / 2, h - 184);
    ctx.fillStyle = '#c89b3c'; ctx.font = '22px Georgia, serif'; ctx.fillText('CÓDICE PHYREXIANO · VITRAL DE CATEDRAL', w / 2, h - 92);

  } else if (style === 'piedra') {
    // 2. CARVED MONOLITHIC STONE TABLET
    drawStoneGrain(ctx, w, h, '#28272a', 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.22)', true);
    const stoneVig = ctx.createRadialGradient(w / 2, h * 0.45, 160, w / 2, h / 2, 860);
    stoneVig.addColorStop(0, 'rgba(215, 210, 200, 0.14)');
    stoneVig.addColorStop(1, 'rgba(8, 8, 10, 0.85)');
    ctx.fillStyle = stoneVig;
    ctx.fillRect(0, 0, w, h);

    // Chiseled recessed stone border (top-left dark bevel, bottom-right light bevel)
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 10; ctx.strokeRect(48, 48, w - 96, h - 96);
    ctx.strokeStyle = 'rgba(230,225,215,0.26)'; ctx.lineWidth = 3; ctx.strokeRect(58, 58, w - 116, h - 116);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(76, 76, w - 152, h - 152);

    // Carved stone Phyrexian emblem at top
    ctx.textAlign = 'center';
    drawPhyrexianSymbol(ctx, w / 2 + 4, 214, 130, { fill: 'rgba(235, 230, 220, 0.24)' });
    drawPhyrexianSymbol(ctx, w / 2, 210, 130, { fill: '#111013', stroke: 'rgba(0,0,0,0.85)', strokeWidth: 3 });

    // Chiseled Phyrexian script (embossed/engraved depth effect)
    ctx.font = '82px PhiNormal, serif';
    const lines = wrapCanvasLines(ctx, scriptText, w - 200);
    const startY = 640 - ((lines.length - 1) * 58);
    lines.forEach((ln, idx) => {
      const y = startY + idx * 116;
      // Bottom-right pale stone rim
      ctx.fillStyle = 'rgba(235, 230, 220, 0.34)'; ctx.fillText(ln, w / 2 + 3, y + 3);
      // Deep carved shadow core
      ctx.fillStyle = '#0c0c0e'; ctx.fillText(ln, w / 2, y);
    });

    // Carved lower inscription
    ctx.fillStyle = 'rgba(225, 220, 210, 0.58)'; ctx.font = '26px monospace'; ctx.fillText(orthoText, w / 2, h - 255);
    ctx.fillStyle = 'rgba(240, 235, 225, 0.78)'; ctx.font = 'italic 34px Georgia, serif'; ctx.fillText(quoteText, w / 2, h - 188);
    ctx.fillStyle = 'rgba(190, 185, 175, 0.55)'; ctx.font = '22px Georgia, serif'; ctx.fillText('MONOLITO DE PIREXIA · GRABADO EN PIEDRA', w / 2, h - 96);

  } else if (style === 'aceite') {
    // 3. GLISTENING OIL ENGRAVED ON STONE
    drawStoneGrain(ctx, w, h, '#17161a', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.35)', true);

    // Iridescent glistening black oil pools & sheen
    const oilSheen = ctx.createRadialGradient(w * 0.5, h * 0.42, 60, w * 0.5, h * 0.45, 760);
    oilSheen.addColorStop(0, 'rgba(18, 8, 28, 0.92)');
    oilSheen.addColorStop(0.38, 'rgba(15, 38, 44, 0.55)');
    oilSheen.addColorStop(0.68, 'rgba(64, 12, 34, 0.42)');
    oilSheen.addColorStop(1, 'rgba(5, 5, 7, 0.94)');
    ctx.fillStyle = oilSheen;
    ctx.fillRect(0, 0, w, h);

    // Glossy oil drips streaming from top edge
    const drips = [140, 260, 390, 540, 690, 820, 940];
    drips.forEach((dx, idx) => {
      const dh = 140 + ((idx * 73) % 210);
      const dw = 18 + (idx % 3) * 8;
      const dg = ctx.createLinearGradient(dx, 0, dx + dw, dh);
      dg.addColorStop(0, '#020204');
      dg.addColorStop(0.65, '#0b0a12');
      dg.addColorStop(1, '#1b1024');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(dx - dw / 2, 42);
      ctx.lineTo(dx + dw / 2, 42);
      ctx.lineTo(dx + dw / 3, 42 + dh);
      ctx.arc(dx, 42 + dh, dw / 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Specular highlight on oil drop
      ctx.fillStyle = 'rgba(130, 235, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(dx - 3, 42 + dh - 3, dw / 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Border etched in dark oil & iridescent rim
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)'; ctx.lineWidth = 4; ctx.strokeRect(44, 44, w - 88, h - 88);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.32)'; ctx.lineWidth = 2; ctx.strokeRect(58, 58, w - 116, h - 116);

    // Iridescent Oil Phyrexian emblem
    ctx.textAlign = 'center';
    const phiGrad = ctx.createLinearGradient(w / 2 - 60, 140, w / 2 + 60, 290);
    phiGrad.addColorStop(0, '#38bdf8');
    phiGrad.addColorStop(0.5, '#c084fc');
    phiGrad.addColorStop(1, '#f43f5e');
    drawPhyrexianSymbol(ctx, w / 2, 218, 132, { fill: '#040406', stroke: phiGrad, strokeWidth: 3.2, shadowColor: 'rgba(192, 132, 252, 0.6)', shadowBlur: 24 });

    // Glossy oil-on-stone Phyrexian calligraphy
    ctx.font = '82px PhiNormal, serif';
    const lines = wrapCanvasLines(ctx, scriptText, w - 200);
    const startY = 640 - ((lines.length - 1) * 58);
    const scriptGrad = ctx.createLinearGradient(160, startY - 60, w - 160, startY + 200);
    scriptGrad.addColorStop(0, '#e0f2fe');
    scriptGrad.addColorStop(0.35, '#a855f7');
    scriptGrad.addColorStop(0.7, '#2dd4bf');
    scriptGrad.addColorStop(1, '#fb7185');
    lines.forEach((ln, idx) => {
      const y = startY + idx * 116;
      ctx.shadowColor = 'rgba(45, 212, 191, 0.45)'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#040407'; ctx.fillText(ln, w / 2, y);
      ctx.shadowBlur = 10; ctx.strokeStyle = scriptGrad; ctx.lineWidth = 2.2; ctx.strokeText(ln, w / 2, y);
    });

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#67e8f9'; ctx.font = '26px monospace'; ctx.fillText(orthoText, w / 2, h - 255);
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'italic 34px Georgia, serif'; ctx.fillText(quoteText, w / 2, h - 188);
    ctx.fillStyle = '#c084fc'; ctx.font = '22px Georgia, serif'; ctx.fillText('ACEITE BRILLANTE · ÓLEO SOBRE PIEDRA', w / 2, h - 96);

  } else if (style === 'maquina') {
    // 4. LASER-ETCHED BRUSHED METAL ARMOR PLATE
    const metalGrad = ctx.createLinearGradient(0, 0, w, h);
    metalGrad.addColorStop(0, '#1c2026');
    metalGrad.addColorStop(0.35, '#2d333d');
    metalGrad.addColorStop(0.55, '#181c22');
    metalGrad.addColorStop(0.8, '#2b3038');
    metalGrad.addColorStop(1, '#101318');
    ctx.fillStyle = metalGrad;
    ctx.fillRect(0, 0, w, h);

    // Horizontal brushed steel hairlines
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, w, 1);
    }

    // Industrial armor plate seams & corner rivets
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)'; ctx.lineWidth = 4; ctx.strokeRect(42, 42, w - 84, h - 84);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.lineWidth = 3; ctx.strokeRect(48, 48, w - 96, h - 96);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(66, 66, w - 132, h - 132);

    const rivets = [[88, 88], [w - 88, 88], [88, h - 88], [w - 88, h - 88], [w / 2, 88], [w / 2, h - 88]];
    for (const [rx, ry] of rivets) {
      ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#0d1014'; ctx.fill();
      ctx.beginPath(); ctx.arc(rx - 2, ry - 2, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#475569'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    // Technical precision crosshairs & engraved Phi serial plate
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(90, 340); ctx.lineTo(w - 90, 340); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(90, h - 320); ctx.lineTo(w - 90, h - 320); ctx.stroke();

    ctx.textAlign = 'center';
    drawPhyrexianSymbol(ctx, w / 2 + 3, 217, 128, { fill: '#090b0e' });
    drawPhyrexianSymbol(ctx, w / 2, 214, 128, { fill: '#e2e8f0', stroke: '#f43f5e', strokeWidth: 2, shadowColor: 'rgba(244, 63, 94, 0.5)', shadowBlur: 18 });

    // Laser-etched metallic Phyrexian script
    ctx.font = '82px PhiNormal, serif';
    const lines = wrapCanvasLines(ctx, scriptText, w - 200);
    const startY = 640 - ((lines.length - 1) * 58);
    lines.forEach((ln, idx) => {
      const y = startY + idx * 116;
      // Dark etched groove
      ctx.shadowBlur = 0; ctx.fillStyle = '#090b0e'; ctx.fillText(ln, w / 2 + 2, y + 3);
      // Glowing machined silver-chrome edge
      ctx.shadowColor = 'rgba(244, 63, 94, 0.45)'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#f1f5f9'; ctx.fillText(ln, w / 2, y);
    });

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fb7185'; ctx.font = '26px monospace'; ctx.fillText(orthoText, w / 2, h - 250);
    ctx.fillStyle = '#e2e8f0'; ctx.font = '600 32px monospace'; ctx.fillText(quoteText, w / 2, h - 184);
    ctx.fillStyle = '#94a3b8'; ctx.font = '20px monospace'; ctx.fillText('ORTODOXIA MAQUINAL · GRABADO SOBRE METAL // PHYREXIA', w / 2, h - 98);
  }

  const dataUrl = c.toDataURL('image/png');
  state.lastVitralDataUrl = dataUrl;
  $('vitral-preview-img').src = dataUrl;
  return dataUrl;
}

async function exportCalligraphyPNG() {
  if (!state.lastResult || !state.lastResult.script) {
    showToast('Traduce una frase primero para exportar.');
    return;
  }
  await renderVitralCanvas(state.vitralStyle);
  $('vitral-modal').classList.remove('hidden');
}

function initVitralModal() {
  const modal = $('vitral-modal');
  const close = () => modal.classList.add('hidden');
  $('btn-close-vitral').addEventListener('click', close);
  $('vitral-backdrop').addEventListener('click', close);

  // Style switcher buttons (Vitral / Piedra / Aceite / Máquina)
  document.querySelectorAll('#vitral-style-bar [data-vstyle]').forEach(btn => {
    btn.addEventListener('click', async () => {
      state.vitralStyle = btn.dataset.vstyle;
      document.querySelectorAll('#vitral-style-bar [data-vstyle]').forEach(b => b.classList.toggle('active', b === btn));
      await renderVitralCanvas(state.vitralStyle);
    });
  });

  $('btn-vitral-save').addEventListener('click', () => {
    if (!state.lastVitralDataUrl) return;
    const filename = `codice-phyrexiano-${state.vitralStyle}-${Date.now()}.png`;
    if (window.AndroidVitralBridge && typeof window.AndroidVitralBridge.savePng === 'function') {
      const base64 = state.lastVitralDataUrl.split(',')[1];
      const res = window.AndroidVitralBridge.savePng(base64, filename);
      if (res && res.startsWith('OK:')) {
        showToast(`Guardado (${state.vitralStyle}) en Galería`);
      } else {
        showToast(`Error al guardar: ${res || 'desconocido'}`);
      }
      return;
    }
    const link = document.createElement('a');
    link.download = filename;
    link.href = state.lastVitralDataUrl;
    link.click();
    showToast(`Imagen (${state.vitralStyle}) descargada`);
  });

  $('btn-vitral-share').addEventListener('click', async () => {
    if (!state.lastVitralDataUrl) return;
    const filename = `codice-phyrexiano-${state.vitralStyle}-${Date.now()}.png`;
    if (window.AndroidVitralBridge && typeof window.AndroidVitralBridge.sharePng === 'function') {
      const base64 = state.lastVitralDataUrl.split(',')[1];
      const res = window.AndroidVitralBridge.sharePng(base64, filename);
      if (res !== 'OK') showToast(`Error al compartir: ${res}`);
      return;
    }
    if (navigator.share) {
      try {
        const blob = await (await fetch(state.lastVitralDataUrl)).blob();
        const file = new File([blob], filename, { type: 'image/png' });
        await navigator.share({ title: 'Códice Phyrexiano', files: [file] });
      } catch (_) {}
    } else {
      showToast('Usa "Guardar en Galería" para descargar la imagen');
    }
  });
}

// ==================== OCULUS / CAMERA ====================
function renderLensResult(res) {
  state.lastARResult = res;
  const card = $('lens-ar-card');
  card.classList.remove('hidden');

  // Badge label by mode & direction
  let badgeText = 'OCULUS TRADUCTOR';
  if (res.mode === 'oracle-vision') {
    const dirLabel = res.direction === 'to-phyrexian' ? 'TEXTO → PHYREXIANO' : 'PHYREXIANO → ES/EN';
    badgeText = `ORÁCULO · ${dirLabel}`;
  } else if (res.mode === 'offline-ocr') {
    badgeText = 'OCR LOCAL · CARACTERES SEPARADOS';
  } else if (res.mode === 'no-text') {
    badgeText = 'ORÁCULO · SIN TEXTO LEGIBLE';
  } else if (res.mode === 'offline-glyphs') {
    badgeText = 'DECODIFICADO';
  } else if (res.mode === 'corpus') {
    badgeText = `CARTA LOCAL · ${res.card_name || 'MTG'}`;
  } else {
    badgeText = 'MODO OFFLINE';
  }
  $('ar-badge').textContent = badgeText;

  $('ar-script').textContent = res.script || '';
  $('ar-script').classList.toggle('hidden', !res.script);

  // Orthography + IPA readout
  const orthoRow = $('ar-ortho-row');
  if (res.phyrexian_orthography) {
    orthoRow.classList.remove('hidden');
    $('ar-ortho').textContent = res.phyrexian_orthography;
    $('ar-ipa').textContent = res.ipa ? `/${res.ipa}/${res.guide ? ` · ${res.guide}` : ''}` : '';
  } else {
    orthoRow.classList.add('hidden');
  }

  $('ar-es').textContent = res.translation_es || res.es || '';
  $('ar-en').textContent = res.translation_en || res.en || '';
  $('ar-notes').textContent = [res.card_name ? `Carta: ${res.card_name}` : '', res.breakdown || ''].filter(Boolean).join(' · ');

  // Separated individual characters strip
  const charsSection = $('ar-chars-section');
  const charsStrip = $('ar-chars-strip');
  charsStrip.innerHTML = '';
  const chars = res.characters || [];
  if (chars.length > 0) {
    charsSection.classList.remove('hidden');
    const segNote = res.segmentedCount ? ` (${res.segmentedCount} cajas en foto)` : '';
    $('ar-chars-count').textContent = `${chars.length} caracteres${segNote}`;
    let lastWordIdx = 0;
    chars.forEach((c, idx) => {
      if (idx > 0 && c.wordIndex !== lastWordIdx) {
        const sep = document.createElement('span');
        sep.className = 'ar-word-sep';
        sep.title = 'Separador de palabra';
        sep.textContent = '|';
        charsStrip.appendChild(sep);
        lastWordIdx = c.wordIndex;
      }
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'ar-char-tile';
      tile.title = `${c.name} (/${c.ipa}/) — Toca para escuchar`;
      tile.innerHTML = `
        <span class="ar-char-idx">${idx + 1}</span>
        <span class="ar-char-phi">${c.ch}</span>
        <span class="ar-char-lat">${c.ch}</span>
        <span class="ar-char-ipa">/${c.ipa}/</span>
      `;
      tile.addEventListener('click', () => {
        synth.speak(c.ch);
        showToast(`Glifo #${idx + 1}: "${c.ch}" (/${c.ipa}/ · ${c.name})`);
      });
      charsStrip.appendChild(tile);
    });
  } else {
    charsSection.classList.add('hidden');
  }

  // Separated words / morphemes breakdown
  const morphSection = $('ar-morphemes-section');
  const morphList = $('ar-morpheme-list');
  morphList.innerHTML = '';
  const tokens = res.tokens || [];
  if (tokens.length > 0) {
    morphSection.classList.remove('hidden');
    for (const tok of tokens) {
      const pill = document.createElement('div');
      pill.className = `morpheme-pill ${tok.status || 'attested'}`;
      pill.title = tok.notes || tok.class || '';
      pill.innerHTML = `
        <span class="m-glyph">${tok.phyrexian}</span>
        <span class="m-ortho">${tok.phyrexian}</span>
        <span class="m-gloss">${tok.es || tok.en}</span>
      `;
      morphList.appendChild(pill);
    }
  } else {
    morphSection.classList.add('hidden');
  }

  // Render offline suggested MTG card chips when offline
  const matchBox = $('ar-offline-matches');
  matchBox.innerHTML = '';
  if (res.offlineMatches && res.offlineMatches.length) {
    matchBox.classList.remove('hidden');
    for (const c of res.offlineMatches) {
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.textContent = `🃏 ${c.name}`;
      btn.addEventListener('click', () => {
        const tr = engine.translateToPhyrexian(c.english.split('.')[0]);
        const ortho = tr ? tr.phyrexian : '';
        renderLensResult({
          mode: 'corpus',
          direction: 'from-phyrexian',
          card_name: c.name,
          phyrexian_orthography: ortho,
          script: tr ? tr.script : '',
          ipa: tr ? tr.ipa : '',
          guide: tr ? tr.guide : '',
          translation_es: c.english,
          translation_en: c.notes || '',
          breakdown: c.breakdown,
          characters: lens ? lens.buildCharacterSeparation(ortho) : [],
          tokens: tr ? tr.tokens : []
        });
      });
      matchBox.appendChild(btn);
    }
  } else {
    matchBox.classList.add('hidden');
  }
}

function initLens() {
  lens = new window.PhyrexianLens(engine, {
    onStatus: (msg) => {
      $('lens-status').textContent = msg;
    },
    onResult: (res) => {
      $('lens-beam').classList.add('hidden');
      renderLensResult(res);
    }
  });

  lens.attachElements({
    video: $('lens-video'),
    canvas: $('lens-canvas'),
    overlay: $('lens-overlay')
  });

  const startCamHandler = async () => {
    $('lens-placeholder').classList.add('hidden');
    $('lens-ar-card').classList.add('hidden');
    const ok = await lens.startCamera();
    if (!ok) $('lens-placeholder').classList.remove('hidden');
  };

  $('btn-start-cam').addEventListener('click', startCamHandler);
  $('btn-lens-cam').addEventListener('click', startCamHandler);
  $('btn-lens-switch').addEventListener('click', () => lens.switchCamera());
  $('btn-lens-contrast').addEventListener('click', () => lens.toggleContrastFilter());

  $('btn-lens-scan').addEventListener('click', async () => {
    if (lens.stream && !lens.isFrozen) {
      lens.captureFromCamera();
    }
    if (!lens.lastImageDataUrl) {
      showToast('Abre la cámara, toma una foto o sube una imagen primero.');
      return;
    }
    $('lens-beam').classList.remove('hidden');
    await lens.analyzeImage();
  });

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $('lens-placeholder').classList.add('hidden');
    $('lens-ar-card').classList.add('hidden');
    await lens.loadImageFile(file);
    $('lens-beam').classList.remove('hidden');
    await lens.analyzeImage();
    e.target.value = '';
  };

  $('lens-file-input').addEventListener('change', handleFile);
  $('lens-file-input-2').addEventListener('change', handleFile);
  const camInput = $('lens-camera-input');
  if (camInput) camInput.addEventListener('change', handleFile);

  $('btn-close-ar').addEventListener('click', () => $('lens-ar-card').classList.add('hidden'));
  $('btn-ar-speak').addEventListener('click', () => {
    if (state.lastARResult?.phyrexian_orthography) {
      synth.speak(state.lastARResult.phyrexian_orthography);
    } else {
      showToast('No hay inscripción Phyrexiana para pronunciar.');
    }
  });
  $('btn-ar-copy').addEventListener('click', () => {
    const r = state.lastARResult;
    if (!r) return;
    const parts = [
      r.script,
      r.phyrexian_orthography ? `${r.phyrexian_orthography}${r.ipa ? ` (/${r.ipa}/)` : ''}` : '',
      r.translation_es ? `ES: ${r.translation_es}` : '',
      r.translation_en ? `EN: ${r.translation_en}` : ''
    ].filter(Boolean);
    navigator.clipboard?.writeText(parts.join('\n')).then(() => showToast('Traducción copiada al portapapeles'));
  });
  $('btn-ar-retake').addEventListener('click', async () => {
    $('lens-ar-card').classList.add('hidden');
    if (lens.stream) {
      await lens.resumeCamera();
    } else {
      await startCamHandler();
    }
  });
  $('btn-ar-send').addEventListener('click', () => {
    if (!state.lastARResult) return;
    const r = state.lastARResult;
    const usePhi = Boolean(r.phyrexian_orthography);
    const text = usePhi ? r.phyrexian_orthography : (r.translation_es || r.translation_en || '');
    if (text) {
      state.direction = usePhi ? 'from-phyrexian' : 'to-phyrexian';
      $('translator-input').value = text;
      document.querySelector('.nav-tab[data-tab="translate"]').click();
      updateDirectionUI();
    }
  });

  document.querySelectorAll('[data-assist]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.assist;
      document.querySelectorAll('[data-assist]').forEach(b => b.classList.toggle('active', b === btn));
      $('assist-glyphs-panel').classList.toggle('hidden', mode !== 'glyphs');
      $('assist-cards-panel').classList.toggle('hidden', mode !== 'cards');
    });
  });

  buildGlyphKeyboard($('lens-keyboard'), $('lens-glyph-input'));
  $('btn-lens-clear').addEventListener('click', () => { $('lens-glyph-input').value = ''; });
  $('btn-lens-decode').addEventListener('click', () => {
    const val = $('lens-glyph-input').value.trim();
    if (!val) return;
    const res = engine.translateFromPhyrexian(val);
    if (res) {
      renderLensResult({
        mode: 'offline-glyphs',
        direction: 'from-phyrexian',
        phyrexian_orthography: res.phyrexian,
        script: res.script,
        ipa: res.ipa,
        guide: res.guide,
        translation_es: res.es,
        translation_en: res.en,
        breakdown: res.notes,
        characters: lens.buildCharacterSeparation(res.phyrexian),
        tokens: res.tokens || []
      });
    }
  });

  renderCardCorpus('');
  $('card-search-input').addEventListener('input', (e) => renderCardCorpus(e.target.value));
}

function renderCardCorpus(query) {
  const q = (query || '').toLowerCase().trim();
  const list = $('card-corpus-list');
  const filtered = engine.corpus.filter(c =>
    !q || c.name.toLowerCase().includes(q) || c.english.toLowerCase().includes(q) || c.breakdown.toLowerCase().includes(q)
  );
  list.innerHTML = '';
  for (const c of filtered.slice(0, 46)) {
    const item = document.createElement('div');
    item.className = 'corpus-item';
    item.innerHTML = `
      <div class="corpus-name">${c.name}</div>
      <div class="corpus-en">${c.english}</div>
      <div class="corpus-break">${c.breakdown || ''}</div>
    `;
    item.addEventListener('click', () => {
      const tr = engine.translateToPhyrexian(c.english.split('.')[0]);
      const ortho = tr ? tr.phyrexian : '';
      renderLensResult({
        mode: 'corpus',
        direction: 'from-phyrexian',
        card_name: c.name,
        phyrexian_orthography: ortho,
        script: tr ? tr.script : '',
        ipa: tr ? tr.ipa : '',
        guide: tr ? tr.guide : '',
        translation_es: c.english,
        translation_en: c.notes || '',
        breakdown: c.breakdown,
        characters: lens ? lens.buildCharacterSeparation(ortho) : [],
        tokens: tr ? tr.tokens : []
      });
      showToast(`Carta ${c.name} cargada`);
    });
    list.appendChild(item);
  }
}

// ==================== DICTIONARY ====================
function renderDictionary() {
  const q = $('dict-search').value;
  const results = engine.searchDictionary(q, state.dictCategory);
  $('dict-count').textContent = `${Math.min(results.length, 120)} / ${results.length}`;

  const grid = $('dict-grid');
  grid.innerHTML = '';
  for (const e of results.slice(0, 120)) {
    const card = document.createElement('div');
    card.className = 'dict-card';
    card.innerHTML = `
      <div class="dict-top">
        <div class="dict-phi">^${e.phyrexian}.</div>
        <span class="dict-class">${e.class}</span>
      </div>
      <div class="dict-es">${e.es}</div>
      <div class="dict-en">${e.en}${e.plural ? ` · pl: ${e.plural}` : ''}</div>
      <div class="dict-meta">${e.phyrexian} · /${e.ipa}/</div>
      <div class="dict-actions">
        <button class="action-btn icon-only btn-d-speak" title="Escuchar">🔊</button>
        <button class="action-btn btn-d-use">Usar en Traductor</button>
      </div>
    `;
    card.querySelector('.btn-d-speak').addEventListener('click', () => synth.speak(e.phyrexian));
    card.querySelector('.btn-d-use').addEventListener('click', () => {
      $('translator-input').value = e.phyrexian;
      state.direction = 'from-phyrexian';
      updateDirectionUI();
      document.querySelector('.nav-tab[data-tab="translate"]').click();
    });
    grid.appendChild(card);
  }
}

// ==================== ALPHABET CHART ====================
function renderAlphabetChart() {
  const grid = $('alphabet-grid');
  grid.innerHTML = '';
  for (const a of PHYREXIAN_ALPHABET) {
    const cell = document.createElement('div');
    cell.className = 'alpha-cell';
    cell.innerHTML = `
      <span class="alpha-phi">${a.ch}</span>
      <span class="alpha-char">${a.ch}</span>
      <span class="alpha-ipa">/${a.ipa}/ · ${a.name}</span>
    `;
    cell.addEventListener('click', () => {
      synth.speak(a.ch);
      navigator.clipboard?.writeText(a.ch).catch(() => {});
      showToast(`Glifo "${a.ch}" (/${a.ipa}/) copiado`);
    });
    grid.appendChild(cell);
  }
}

// ==================== ABOUT MODAL ====================
function initAboutModal() {
  const modal = $('about-modal');
  $('btn-about').addEventListener('click', () => modal.classList.remove('hidden'));
  const close = () => modal.classList.add('hidden');
  $('btn-close-about').addEventListener('click', close);
  $('modal-backdrop').addEventListener('click', close);
}

// ==================== BOOT ====================
async function boot() {
  initTabs();
  initAboutModal();
  initVitralModal();
  await engine.load();
  checkOracleHealth();

  buildGlyphKeyboard($('translator-keyboard'), $('translator-input'), runTranslate);
  $('translator-input').addEventListener('input', runTranslate);
  $('btn-deep-translate').addEventListener('click', runDeepOracleTranslate);
  $('btn-clear').addEventListener('click', () => {
    $('translator-input').value = '';
    runTranslate();
  });
  $('btn-toggle-kb').addEventListener('click', () => {
    $('translator-keyboard').classList.toggle('hidden');
  });
  $('btn-swap-dir').addEventListener('click', () => {
    state.direction = state.direction === 'to-phyrexian' ? 'from-phyrexian' : 'to-phyrexian';
    if (state.lastResult) {
      $('translator-input').value = state.direction === 'from-phyrexian'
        ? state.lastResult.phyrexian
        : (state.lastResult.es || state.lastResult.en);
    }
    updateDirectionUI();
  });
  $('btn-orientation').addEventListener('click', () => {
    state.orientation = state.orientation === 'vertical' ? 'horizontal' : 'vertical';
    const stage = $('script-stage');
    stage.classList.toggle('vertical', state.orientation === 'vertical');
    stage.classList.toggle('horizontal', state.orientation === 'horizontal');
    $('btn-orientation').textContent = state.orientation === 'vertical' ? '↕ Vertical' : '↔ Horizontal';
  });
  $('btn-speak').addEventListener('click', () => {
    if (state.lastResult?.phyrexian) synth.speak(state.lastResult.phyrexian);
  });
  $('btn-copy-phi').addEventListener('click', () => {
    if (!state.lastResult) return;
    const text = `${state.lastResult.script}\n${state.lastResult.phyrexian} (/${state.lastResult.ipa}/)`;
    navigator.clipboard?.writeText(text).then(() => showToast('Copiado al portapapeles'));
  });
  $('btn-export-png').addEventListener('click', exportCalligraphyPNG);

  document.querySelectorAll('#quick-chips .chip').forEach(ch => {
    ch.addEventListener('click', () => {
      state.direction = 'to-phyrexian';
      $('translator-input').value = ch.dataset.phrase;
      updateDirectionUI();
    });
  });

  $('dict-search').addEventListener('input', renderDictionary);
  document.querySelectorAll('#dict-filters .chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.dictCategory = btn.dataset.cat;
      document.querySelectorAll('#dict-filters .chip').forEach(b => b.classList.toggle('active', b === btn));
      renderDictionary();
    });
  });

  initLens();
  renderDictionary();
  renderAlphabetChart();

  $('translator-input').value = 'All Will Be One';
  runTranslate();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
