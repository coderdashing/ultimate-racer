// Main entry point: wires simulation, WebGL2 3D renderer, synchronized corner scrolling views,
// Garage customization modal, keyboard inputs, HiDPI aspect-locked resizing, and HUD updates.

import { SoundEngine } from './audio.js';
import {
  BIOMES,
  CHASSIS_MODELS,
  DIFFICULTY_LEVELS,
  GameState,
  ITEM_TYPES,
  KART_COLORS,
  LANDSCAPE_DETAILS,
  LIMITED_EDITIONS,
  PIP_MODES,
  TRAIL_STYLES,
} from './gameState.js';
import { Renderer3D } from './renderer3d.js';
import { CornerScrollingViews } from './renderer2dViews.js';
import { CustomizationPipeline } from './customizationPipeline.js';

const canvas3d = document.getElementById('canvas-3d');
const canvasVertical = document.getElementById('canvas-vertical');
const canvasHorizontal = document.getElementById('canvas-horizontal');

// HUD DOM refs
const hudPos = document.getElementById('hud-pos');
const hudScore = document.getElementById('hud-score');
const hudDist = document.getElementById('hud-dist');
const hudCoins = document.getElementById('hud-coins');
const hudSpeed = document.getElementById('hud-speed');
const hudCombo = document.getElementById('hud-combo');
const hudBest = document.getElementById('hud-best');
const hudBiome = document.getElementById('hud-biome');
const hudHearts = document.getElementById('hud-hearts');
const hudItemSlot = document.getElementById('hud-item-slot');
const hudItemIcon = document.getElementById('hud-item-icon');
const hudItemName = document.getElementById('hud-item-name');
const driftBarFill = document.getElementById('drift-bar-fill');
const driftTierLabel = document.getElementById('drift-tier-label');
const eventToast = document.getElementById('event-toast');
const cornerDisclaimer = document.getElementById('corner-disclaimer');
const btnMute = document.getElementById('btn-mute');
const btnBboxToggle = document.getElementById('btn-bbox-toggle');

// Overlay DOM refs
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayGameOver = document.getElementById('overlay-gameover');
const overlayGarage = document.getElementById('overlay-garage');
const goScore = document.getElementById('go-score');
const goDist = document.getElementById('go-dist');
const goCoins = document.getElementById('go-coins');
const goBest = document.getElementById('go-best');

const sound = new SoundEngine();
const state = new GameState(sound);
const renderer3d = new Renderer3D(canvas3d);
const cornerViews = new CornerScrollingViews(canvasVertical, canvasHorizontal);
const pipeline = new CustomizationPipeline();
// Expose pipeline hook globally for future scroll-triggered API customization integrations
window.neonKartPipeline = pipeline;

let garageOpen = false;
let modeBeforeGarage = 'start';

const input = {
  left: false,
  right: false,
  drift: false,
};

function syncOverlays() {
  overlayGarage.classList.toggle('overlay-visible', garageOpen);
  overlayStart.classList.toggle('overlay-visible', !garageOpen && state.mode === 'start');
  overlayPause.classList.toggle('overlay-visible', !garageOpen && state.mode === 'paused');
  overlayGameOver.classList.toggle('overlay-visible', !garageOpen && state.mode === 'gameover');

  if (state.mode === 'gameover') {
    goScore.textContent = Math.floor(state.score).toLocaleString();
    goDist.textContent = `${state.distance.toLocaleString()}m`;
    goCoins.textContent = String(state.coins);
    goBest.textContent = state.bestScore.toLocaleString();
  }
}

function openGarage() {
  if (garageOpen) return;
  modeBeforeGarage = state.mode;
  if (state.mode === 'playing') {
    state.mode = 'paused';
  }
  garageOpen = true;
  renderGarageOptions();
  syncOverlays();
}

function closeGarage() {
  if (!garageOpen) return;
  garageOpen = false;
  if (modeBeforeGarage === 'playing') {
    state.mode = 'playing';
  }
  syncOverlays();
}

function buildChipGroup(containerId, items, activeKey, onSelect) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip-btn${item.id === activeKey ? ' active' : ''}`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      onSelect(item.id);
      renderGarageOptions();
    });
    el.appendChild(btn);
  }
}

function renderGarageSummary() {
  const sumEl = document.getElementById('garage-summary');
  if (!sumEl) return;
  const chassis = CHASSIS_MODELS[state.config.chassis] || CHASSIS_MODELS.interceptor;
  const color = state.getPlayerColor();
  const edition = LIMITED_EDITIONS[state.config.edition] || LIMITED_EDITIONS.none;
  const detail = LANDSCAPE_DETAILS[state.config.landscapeDetail] || LANDSCAPE_DETAILS.ultra;

  sumEl.innerHTML = '';
  const pills = [
    { text: chassis.label, cls: '' },
    { text: color.label.toUpperCase(), cls: '' },
    { text: `SCENERY: ${detail.label}`, cls: '' },
  ];
  if (edition.id !== 'none') {
    pills.push({ text: `★ ${edition.label}`, cls: 'edition' });
  }
  for (const p of pills) {
    const span = document.createElement('span');
    span.className = `summary-pill${p.cls ? ' ' + p.cls : ''}`;
    span.textContent = p.text;
    sumEl.appendChild(span);
  }
}

function renderEditionCards() {
  const el = document.getElementById('opt-edition-cards');
  if (!el) return;
  el.innerHTML = '';
  for (const ed of Object.values(LIMITED_EDITIONS)) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `edition-card${ed.id === state.config.edition ? ' active' : ''}`;
    card.style.borderColor = ed.id === state.config.edition ? ed.accentHex : '';
    card.innerHTML = `
      <div class="edition-top">
        <span class="edition-name">${ed.label}</span>
        <span class="edition-tag" style="color:${ed.accentHex}">${ed.tag}</span>
      </div>
      <div class="edition-desc">${ed.desc}</div>
    `;
    card.addEventListener('click', () => {
      state.saveConfig({ edition: ed.id });
      renderGarageOptions();
    });
    el.appendChild(card);
  }
}

function renderAiPlaceholderGrid() {
  const el = document.getElementById('ai-placeholder-grid');
  if (!el) return;
  el.innerHTML = '';
  for (const slot of pipeline.getAiSlots()) {
    const card = document.createElement('div');
    const isReady = Boolean(slot.generated);
    const isWarn = Boolean(slot.generated && slot.generated.copyrightWarning);
    card.className = `ai-slot-card${isReady ? ' is-ready' : ''}${isWarn ? ' is-warn' : ''}`;
    card.innerHTML = `
      <div class="ai-slot-top">
        <span class="ai-slot-cat">${slot.category}</span>
        <span class="ai-slot-status">${slot.status}</span>
      </div>
      <div class="ai-slot-visual">${isReady ? (slot.generated.label || 'GENERATED') : '+ AI SLOT'}</div>
      <div>
        <div class="ai-slot-title">${isReady ? (slot.generated.name || slot.title) : slot.title}</div>
        <div class="ai-slot-note">${isReady && slot.generated.description ? slot.generated.description : slot.note}</div>
      </div>
    `;
    el.appendChild(card);
  }
}

function renderGarageOptions() {
  renderGarageSummary();

  buildChipGroup('opt-chassis', Object.values(CHASSIS_MODELS), state.config.chassis, (id) =>
    state.saveConfig({ chassis: id })
  );

  // Color swatches
  const colorEl = document.getElementById('opt-color');
  colorEl.innerHTML = '';
  for (const c of Object.values(KART_COLORS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = c.label;
    btn.className = `swatch-btn${c.id === state.config.color ? ' active' : ''}`;
    btn.style.background = c.hex;
    btn.style.color = c.hex;
    btn.addEventListener('click', () => {
      state.saveConfig({ color: c.id });
      renderGarageOptions();
    });
    colorEl.appendChild(btn);
  }

  buildChipGroup('opt-trail', Object.values(TRAIL_STYLES), state.config.trail, (id) =>
    state.saveConfig({ trail: id })
  );

  const biomeItems = [
    { id: 'auto', label: 'AUTO CYCLE' },
    ...Object.values(BIOMES).map((b) => ({ id: b.id, label: b.short })),
  ];
  buildChipGroup('opt-biome', biomeItems, state.config.biomeMode, (id) =>
    state.saveConfig({ biomeMode: id })
  );

  buildChipGroup('opt-landscape', Object.values(LANDSCAPE_DETAILS), state.config.landscapeDetail, (id) =>
    state.saveConfig({ landscapeDetail: id })
  );

  buildChipGroup('opt-difficulty', Object.values(DIFFICULTY_LEVELS), state.config.difficulty, (id) =>
    state.saveConfig({ difficulty: id })
  );

  buildChipGroup('opt-pip', Object.values(PIP_MODES), state.config.pipView, (id) =>
    state.saveConfig({ pipView: id })
  );

  renderEditionCards();
  renderAiPlaceholderGrid();
}

// Garage Tab Switching
document.querySelectorAll('.garage-tab').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    const target = tabBtn.dataset.tab;
    document.querySelectorAll('.garage-tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
    document.querySelectorAll('.garage-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === `tab-${target}`);
    });
  });
});

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  renderer3d.resize(w, h, dpr);
  cornerViews.resize(w * 0.25, h * 0.25, dpr);
}

window.addEventListener('resize', handleResize);
handleResize();

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'KeyG') {
    if (garageOpen) closeGarage();
    else openGarage();
    return;
  }

  if (garageOpen) {
    if (code === 'Escape' || code === 'Enter') {
      closeGarage();
    }
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') {
    input.left = true;
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    input.right = true;
  } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') {
    if (state.mode === 'start' && code === 'Space') {
      e.preventDefault();
      state.startGame();
      syncOverlays();
      return;
    }
    if (state.mode === 'gameover' && code === 'Space') {
      e.preventDefault();
      state.startGame();
      syncOverlays();
      return;
    }
    if (code === 'Space') e.preventDefault();
    input.drift = true;
  } else if (code === 'KeyE' || code === 'KeyF' || code === 'KeyW' || code === 'ArrowUp' || code === 'Enter') {
    if (state.mode === 'start' && code === 'Enter') {
      state.startGame();
      syncOverlays();
      return;
    }
    if (state.mode === 'playing') {
      state.triggerItem();
    }
  } else if (code === 'KeyP' || code === 'Escape') {
    if (state.mode === 'playing' || state.mode === 'paused') {
      state.togglePause();
      syncOverlays();
    }
  } else if (code === 'KeyR' && (state.mode === 'gameover' || state.mode === 'paused')) {
    state.startGame();
    syncOverlays();
  } else if (code === 'KeyB') {
    state.toggleNpcBoundingBoxes();
    syncBboxButton();
  } else if (code === 'KeyV') {
    state.cycleBiomeLive();
    renderGarageOptions();
  } else if (code === 'KeyM') {
    toggleMute();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') input.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') input.right = false;
  else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') input.drift = false;
});

function toggleMute() {
  sound.unlock();
  sound.setMuted(!sound.muted);
  btnMute.textContent = sound.muted ? 'SFX OFF' : 'SFX ON';
}

// UI Buttons
document.getElementById('btn-start').addEventListener('click', () => {
  state.startGame();
  syncOverlays();
});
document.getElementById('btn-resume').addEventListener('click', () => {
  state.togglePause();
  syncOverlays();
});
document.getElementById('btn-restart-pause').addEventListener('click', () => {
  state.startGame();
  syncOverlays();
});
document.getElementById('btn-restart').addEventListener('click', () => {
  state.startGame();
  syncOverlays();
});

document.getElementById('btn-open-garage').addEventListener('click', openGarage);
document.getElementById('btn-garage-hud').addEventListener('click', openGarage);
document.getElementById('btn-garage-pause').addEventListener('click', openGarage);
document.getElementById('btn-garage-go').addEventListener('click', openGarage);
document.getElementById('btn-garage-close').addEventListener('click', closeGarage);
document.getElementById('btn-biome-hud').addEventListener('click', () => {
  state.cycleBiomeLive();
  renderGarageOptions();
});
function syncBboxButton() {
  if (!btnBboxToggle) return;
  const on = Boolean(state.config.showNpcBoundingBoxes);
  btnBboxToggle.textContent = on ? 'BBOX: ON' : 'BBOX: OFF';
  btnBboxToggle.classList.toggle('active', on);
}

btnMute.addEventListener('click', toggleMute);
if (btnBboxToggle) {
  btnBboxToggle.addEventListener('click', () => {
    state.toggleNpcBoundingBoxes();
    syncBboxButton();
  });
}

function renderHearts() {
  const p = state.player;
  if (hudHearts.childElementCount !== p.maxHearts) {
    hudHearts.innerHTML = '';
    for (let i = 0; i < p.maxHearts; i++) {
      const pip = document.createElement('div');
      pip.className = 'heart-pip';
      hudHearts.appendChild(pip);
    }
  }
  const pips = hudHearts.children;
  for (let i = 0; i < pips.length; i++) {
    pips[i].classList.toggle('lost', i >= p.hearts);
    pips[i].classList.toggle('shielded', p.shieldActive && i < p.hearts);
  }
}

let lastMode = state.mode;

function updateHUD() {
  const p = state.player;
  const biome = state.getActiveBiome();

  hudPos.textContent = `${state.playerRank}/${state.totalRacers}`;
  hudScore.textContent = Math.floor(state.score).toLocaleString();
  hudDist.textContent = `${state.distance.toLocaleString()}m`;
  hudCoins.textContent = String(state.coins);
  hudBest.textContent = Math.max(state.bestScore, Math.floor(state.score)).toLocaleString();
  hudBiome.textContent = biome.short;
  hudBiome.style.color = biome.pipCurbL;

  const kmh = Math.round(p.speed * 3.6);
  hudSpeed.textContent = String(kmh);

  if (state.combo > 1.01) {
    hudCombo.textContent = `x${state.combo.toFixed(1)}`;
    hudCombo.classList.remove('hidden');
  } else {
    hudCombo.classList.add('hidden');
  }

  if (p.heldItem) {
    const info = ITEM_TYPES[p.heldItem];
    hudItemIcon.textContent = info.icon;
    hudItemName.textContent = info.name;
    hudItemSlot.classList.add('has-item');
  } else {
    hudItemIcon.textContent = '—';
    hudItemName.textContent = 'EMPTY';
    hudItemSlot.classList.remove('has-item');
  }

  renderHearts();

  const chargePct = Math.min(100, (p.driftCharge / 2.0) * 100);
  driftBarFill.style.width = `${chargePct}%`;
  const tierNames = ['READY', 'MINI', 'SUPER', 'ULTRA!'];
  const tierColors = ['#00f5ff', '#00f5ff', '#ff7b00', '#ff2bd6'];
  driftTierLabel.textContent =
    p.driftDir !== 0
      ? tierNames[p.driftTier]
      : p.boostTimer > 0
      ? 'BOOST!'
      : p.isDrafting
      ? 'DRAFTING'
      : 'READY';
  driftTierLabel.style.color =
    p.boostTimer > 0 ? '#39ff88' : p.isDrafting ? '#00f5ff' : tierColors[p.driftTier];

  if (state.toast.timer > 0) {
    eventToast.textContent = state.toast.text;
    eventToast.style.borderColor = state.toast.color;
    eventToast.style.textShadow = `0 0 12px ${state.toast.color}`;
    eventToast.classList.add('visible');
  } else {
    eventToast.classList.remove('visible');
  }

  // Update corner fine-print disclaimer
  const disc = pipeline.getActiveDisclaimer(state);
  if (cornerDisclaimer.textContent !== disc.text) {
    cornerDisclaimer.textContent = disc.text;
  }
  cornerDisclaimer.classList.toggle('is-warn', disc.severity === 'warn');

  if (state.mode !== lastMode) {
    lastMode = state.mode;
    syncOverlays();
  }
}

let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  state.update(dt, input);
  pipeline.tickScroll(state);
  renderer3d.render(state);
  cornerViews.render(state);
  updateHUD();

  requestAnimationFrame(loop);
}

renderGarageOptions();
syncBboxButton();
syncOverlays();
requestAnimationFrame(loop);
