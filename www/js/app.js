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
  oracleOnline: false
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

function updateDirectionUI() {
  if (state.direction === 'to-phyrexian') {
    $('source-lang-label').textContent = 'Español / English';
    $('target-lang-label').textContent = 'Phyrexiano (Φ)';
    $('input-hint').textContent = 'Texto de entrada (ES / EN)';
    $('translator-input').placeholder = "Ej: Todos seremos uno / Great Yawgmoth, Father of Machines";
  } else {
    $('source-lang-label').textContent = 'Phyrexiano (Φ)';
    $('target-lang-label').textContent = 'Español / English';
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
 * Export Gothic Renaissance Stained-Glass Cathedral PNG Poster
 */
async function exportCalligraphyPNG() {
  if (!state.lastResult || !state.lastResult.script) {
    showToast('Traduce una frase primero para exportar.');
    return;
  }
  await document.fonts.ready;
  const c = $('export-canvas');
  const w = 1080, h = 1350;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(w / 2, h * 0.45, 90, w / 2, h / 2, 900);
  grad.addColorStop(0, '#220b15');
  grad.addColorStop(1, '#070609');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  await new Promise((resolve) => {
    const heroImg = new Image();
    heroImg.onload = () => {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(heroImg, 44, 44, w - 88, 540);
      ctx.restore();
      const fade = ctx.createLinearGradient(0, 360, 0, 590);
      fade.addColorStop(0, 'rgba(7,6,9,0)');
      fade.addColorStop(1, 'rgba(11,8,13,1)');
      ctx.fillStyle = fade;
      ctx.fillRect(44, 360, w - 88, 230);
      resolve();
    };
    heroImg.onerror = resolve;
    heroImg.src = 'assets/cathedral-hero.jpg';
  });

  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 5;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.strokeStyle = 'rgba(245, 220, 147, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 58, w - 116, h - 116);

  ctx.fillStyle = '#f5dc93';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('❖  Φ  ❖', w / 2, 640);

  ctx.fillStyle = '#f7f0e4';
  ctx.shadowColor = 'rgba(200, 155, 60, 0.55)';
  ctx.shadowBlur = 22;
  ctx.font = '76px PhiNormal, serif';
  const scriptText = state.lastResult.script;
  const words = scriptText.split(' ');
  const lines = [];
  let line = '';
  for (const wd of words) {
    const test = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(test).width > w - 180 && line) {
      lines.push(line);
      line = wd;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const startY = 820 - ((lines.length - 1) * 52);
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, w / 2, startY + idx * 108);
  });

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f5dc93';
  ctx.font = '26px monospace';
  ctx.fillText(state.lastResult.phyrexian, w / 2, h - 255);

  ctx.fillStyle = '#f7f0e4';
  ctx.font = 'italic 34px Georgia, serif';
  ctx.fillText(`"${state.lastResult.input}"`, w / 2, h - 188);

  ctx.fillStyle = '#c89b3c';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('CÓDICE PHYREXIANO · VITRAL DE LOS PRETORES', w / 2, h - 92);

  const dataUrl = c.toDataURL('image/png');
  state.lastVitralDataUrl = dataUrl;
  $('vitral-preview-img').src = dataUrl;
  $('vitral-modal').classList.remove('hidden');
}

function initVitralModal() {
  const modal = $('vitral-modal');
  const close = () => modal.classList.add('hidden');
  $('btn-close-vitral').addEventListener('click', close);
  $('vitral-backdrop').addEventListener('click', close);

  $('btn-vitral-save').addEventListener('click', () => {
    if (!state.lastVitralDataUrl) return;
    const filename = `codice-phyrexiano-${Date.now()}.png`;
    if (window.AndroidVitralBridge && typeof window.AndroidVitralBridge.savePng === 'function') {
      const base64 = state.lastVitralDataUrl.split(',')[1];
      const res = window.AndroidVitralBridge.savePng(base64, filename);
      if (res && res.startsWith('OK:')) {
        showToast('Guardado en Galería (Pictures/CodicePhyrexiano)');
      } else {
        showToast(`Error al guardar: ${res || 'desconocido'}`);
      }
      return;
    }
    const link = document.createElement('a');
    link.download = filename;
    link.href = state.lastVitralDataUrl;
    link.click();
    showToast('Cuadro vitral PNG descargado');
  });

  $('btn-vitral-share').addEventListener('click', async () => {
    if (!state.lastVitralDataUrl) return;
    const filename = `codice-phyrexiano-${Date.now()}.png`;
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
function initLens() {
  lens = new window.PhyrexianLens(engine, {
    onStatus: (msg) => {
      $('lens-status').textContent = msg;
    },
    onResult: (res) => {
      $('lens-beam').classList.add('hidden');
      state.lastARResult = res;
      const card = $('lens-ar-card');
      card.classList.remove('hidden');
      $('ar-badge').textContent = res.mode === 'oracle-vision'
        ? `ORÁCULO VISUAL · ${(res.confidence || 'OK').toUpperCase()}`
        : 'MODO OFFLINE';
      $('ar-script').textContent = res.script || '';
      $('ar-es').textContent = res.translation_es || res.es || '';
      $('ar-en').textContent = res.translation_en || res.en || '';
      $('ar-notes').textContent = [res.card_name ? `Carta: ${res.card_name}` : '', res.breakdown || ''].filter(Boolean).join(' · ');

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
            state.lastARResult = {
              mode: 'corpus',
              card_name: c.name,
              phyrexian_orthography: tr ? tr.phyrexian : '',
              script: tr ? tr.script : '',
              translation_es: c.english,
              translation_en: c.notes || '',
              breakdown: c.breakdown
            };
            $('ar-badge').textContent = `CARTA LOCAL · ${c.name}`;
            $('ar-script').textContent = tr ? tr.script : '';
            $('ar-es').textContent = c.english;
            $('ar-en').textContent = c.notes || '';
            $('ar-notes').textContent = c.breakdown || '';
          });
          matchBox.appendChild(btn);
        }
      } else {
        matchBox.classList.add('hidden');
      }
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
      showToast('Abre la cámara o sube una imagen primero.');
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

  $('btn-close-ar').addEventListener('click', () => $('lens-ar-card').classList.add('hidden'));
  $('btn-ar-speak').addEventListener('click', () => {
    if (state.lastARResult?.phyrexian_orthography) {
      synth.speak(state.lastARResult.phyrexian_orthography);
    }
  });
  $('btn-ar-send').addEventListener('click', () => {
    if (!state.lastARResult) return;
    const text = state.lastARResult.phyrexian_orthography || state.lastARResult.translation_es || '';
    if (text) {
      $('translator-input').value = text;
      document.querySelector('.nav-tab[data-tab="translate"]').click();
      runTranslate();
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
      state.lastARResult = {
        mode: 'offline-glyphs',
        phyrexian_orthography: res.phyrexian,
        script: res.script,
        translation_es: res.es,
        translation_en: res.en,
        breakdown: res.notes
      };
      $('lens-ar-card').classList.remove('hidden');
      $('ar-badge').textContent = 'DECODIFICADO';
      $('ar-script').textContent = res.script;
      $('ar-es').textContent = res.es;
      $('ar-en').textContent = res.en;
      $('ar-notes').textContent = res.notes;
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
      state.lastARResult = {
        mode: 'corpus',
        card_name: c.name,
        phyrexian_orthography: '',
        script: '',
        translation_es: c.english,
        translation_en: c.notes || '',
        breakdown: c.breakdown
      };
      $('lens-ar-card').classList.remove('hidden');
      $('ar-badge').textContent = `CARTA MTG · ${c.name}`;
      $('ar-script').textContent = '';
      $('ar-es').textContent = c.english;
      $('ar-en').textContent = c.notes || '';
      $('ar-notes').textContent = c.breakdown || '';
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
