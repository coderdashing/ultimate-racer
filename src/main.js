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
import { DriverMonitor, renderBustToCanvas } from './driverMonitor.js';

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
const hudFps = document.getElementById('hud-fps');
const hudBiome = document.getElementById('hud-biome');
const hudHearts = document.getElementById('hud-hearts');
const hudItemSlot = document.getElementById('hud-item-slot');
const hudItemLabel = document.getElementById('hud-item-label');
const hudItemIcon = document.getElementById('hud-item-icon');
const hudItemName = document.getElementById('hud-item-name');
const hudItemQueue = document.getElementById('hud-item-queue');
const driftBarFill = document.getElementById('drift-bar-fill');
const driftTierLabel = document.getElementById('drift-tier-label');
const eventToast = document.getElementById('event-toast');
const activePowerupsEl = document.getElementById('active-powerups');
const cornerDisclaimer = document.getElementById('corner-disclaimer');
const btnMute = document.getElementById('btn-mute');
const btnBboxToggle = document.getElementById('btn-bbox-toggle');
const hudLanePill = document.getElementById('hud-lane-pill');
const hudLaneVal = document.getElementById('hud-lane-val');
const hudProxPill = document.getElementById('hud-prox-pill');
const hudProxVal = document.getElementById('hud-prox-val');

// Overlay DOM refs
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayGameOver = document.getElementById('overlay-gameover');
const overlayGarage = document.getElementById('overlay-garage');
const overlayDriverDialog = document.getElementById('overlay-driver-dialog');
const overlayCameraContinue = document.getElementById('overlay-camera-continue');
const pauseSubtitle = document.getElementById('pause-subtitle');
const goBadge = document.getElementById('go-badge');
const goTitle = document.getElementById('go-title');
const goSubtitle = document.getElementById('go-subtitle');
const goScore = document.getElementById('go-score');
const goDist = document.getElementById('go-dist');
const goCoins = document.getElementById('go-coins');
const goBest = document.getElementById('go-best');
const btnCamKeepOn = document.getElementById('btn-cam-keep-on');
const btnCamTurnOff = document.getElementById('btn-cam-turn-off');

// Pause quick settings DOM refs
const btnPauseMute = document.getElementById('btn-pause-mute');
const btnPauseBbox = document.getElementById('btn-pause-bbox');
const btnPausePip = document.getElementById('btn-pause-pip');
const btnPauseBiome = document.getElementById('btn-pause-biome');
const btnPauseCamera = document.getElementById('btn-pause-camera');
const btnPauseDriver = document.getElementById('btn-pause-driver');
const btnTitlePause = document.getElementById('btn-title-pause');
const pauseOptDifficulty = document.getElementById('pause-opt-difficulty');

// Corner Pause & Driver Guard DOM refs
const btnPauseCorner = document.getElementById('btn-pause-corner');
const btnDriverGuard = document.getElementById('btn-driver-guard');
const driverGuardLabel = document.getElementById('driver-guard-label');
const driverMiniPanel = document.getElementById('driver-mini-panel');
const miniBustCanvas = document.getElementById('mini-bust-canvas');
const driverVideo = document.getElementById('driver-video');
const driverCamOffBadge = document.getElementById('driver-cam-off-badge');
const driverMiniStatus = document.getElementById('driver-mini-status');
const btnSimLookaway = document.getElementById('btn-sim-lookaway');
const btnSwitchCamera = document.getElementById('btn-switch-camera');
const driverWarningBanner = document.getElementById('driver-warning-banner');
const bustPreviewCanvas = document.getElementById('bust-preview-canvas');
const dialogCameraPreview = document.getElementById('dialog-camera-preview');
const driverDialogBadge = document.getElementById('driver-dialog-badge');
const driverSourceVal = document.getElementById('driver-source-val');
const bustFeatureSummary = document.getElementById('bust-feature-summary');
const driverDialogError = document.getElementById('driver-dialog-error');
const btnRandomizeBust = document.getElementById('btn-randomize-bust');
const btnDialogUseCam = document.getElementById('btn-dialog-use-cam');
const btnDriverYes = document.getElementById('btn-driver-yes');
const btnDriverNo = document.getElementById('btn-driver-no');

const sound = new SoundEngine();
const state = new GameState(sound);
const renderer3d = new Renderer3D(canvas3d);
const cornerViews = new CornerScrollingViews(canvasVertical, canvasHorizontal);
const pipeline = new CustomizationPipeline();
const driverMonitor = new DriverMonitor(sound);
// Expose pipeline, multiplayer & driver monitor hooks globally
window.neonKartPipeline = pipeline;
window.neonKartNet = state.net;
window.neonKartDriverMonitor = driverMonitor;

let garageOpen = false;
let modeBeforeGarage = 'start';
let driverDialogOpen = false;
let driverDialogAnswered = false;
let cameraContinueDialogOpen = false;
let startRaceAfterDialog = false;
let dialogPreviewMode = 'bust'; // 'bust' | 'camera'

const input = {
  left: false,
  right: false,
  drift: false,
};

function syncPauseSettings() {
  if (btnPauseMute) {
    btnPauseMute.textContent = sound.muted ? 'OFF' : 'ON';
    btnPauseMute.classList.toggle('active', !sound.muted);
  }
  if (btnPauseBbox) {
    const on = Boolean(state.config.showNpcBoundingBoxes);
    btnPauseBbox.textContent = on ? 'ON' : 'OFF';
    btnPauseBbox.classList.toggle('active', on);
  }
  if (btnPausePip) {
    const pip = PIP_MODES[state.config.pipView] || PIP_MODES.standard;
    btnPausePip.textContent = pip.label;
    btnPausePip.classList.toggle('active', pip.id === 'wide');
  }
  if (btnPauseBiome) {
    const b = state.getActiveBiome();
    btnPauseBiome.textContent = b.short;
  }
  if (btnPauseCamera) {
    const camOn = Boolean(driverMonitor.enabled && driverMonitor.mode === 'camera' && driverMonitor.cameraActive);
    btnPauseCamera.textContent = camOn ? 'ON' : 'OFF';
    btnPauseCamera.classList.toggle('active', camOn);
  }
  if (pauseOptDifficulty) {
    pauseOptDifficulty.innerHTML = '';
    for (const d of Object.values(DIFFICULTY_LEVELS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${d.id === state.config.difficulty ? ' active' : ''}`;
      btn.textContent = d.label;
      btn.addEventListener('click', () => {
        state.saveConfig({ difficulty: d.id });
        syncPauseSettings();
        renderGarageOptions();
      });
      pauseOptDifficulty.appendChild(btn);
    }
  }
}

function syncOverlays() {
  overlayGarage.classList.toggle('overlay-visible', garageOpen);
  if (overlayDriverDialog) {
    overlayDriverDialog.classList.toggle('overlay-visible', !garageOpen && driverDialogOpen);
  }
  if (overlayCameraContinue) {
    overlayCameraContinue.classList.toggle(
      'overlay-visible',
      !garageOpen && !driverDialogOpen && cameraContinueDialogOpen
    );
  }
  const anyModal = garageOpen || driverDialogOpen || cameraContinueDialogOpen;
  overlayStart.classList.toggle('overlay-visible', !anyModal && state.mode === 'start');
  overlayPause.classList.toggle('overlay-visible', !anyModal && state.mode === 'paused');
  overlayGameOver.classList.toggle('overlay-visible', !anyModal && state.mode === 'gameover');

  if (btnPauseCorner) {
    const isPaused = state.mode === 'paused';
    btnPauseCorner.innerHTML = isPaused ? '▶ RESUME <kbd>P</kbd>' : '⏸ PAUSE <kbd>P</kbd>';
    btnPauseCorner.classList.toggle('is-paused', isPaused);
  }
  if (pauseSubtitle) {
    pauseSubtitle.textContent =
      driverMonitor.lastPauseReason || 'Engine idling on the neon grid.';
  }
  if (state.mode === 'paused') {
    syncPauseSettings();
  }

  if (state.mode === 'gameover') {
    const stoppedByCam = Boolean(driverMonitor.lastRoundEndReason);
    if (goBadge) goBadge.textContent = stoppedByCam ? 'NO RESPONSE (10s)' : 'RUN COMPLETE';
    if (goTitle) goTitle.textContent = stoppedByCam ? 'ROUND STOPPED' : 'WIPEOUT ON THE GRID';
    if (goSubtitle) {
      goSubtitle.textContent = driverMonitor.lastRoundEndReason || '';
      goSubtitle.classList.toggle('hidden', !stoppedByCam);
    }
    goScore.textContent = Math.floor(state.score).toLocaleString();
    goDist.textContent = `${state.distance.toLocaleString()}m`;
    goCoins.textContent = String(state.coins);
    goBest.textContent = state.bestScore.toLocaleString();
  }
}

function requestContinueOrRestart() {
  if (driverMonitor.enabled) {
    cameraContinueDialogOpen = true;
    syncOverlays();
    return;
  }
  driverMonitor.lastPauseReason = null;
  driverMonitor.lastRoundEndReason = null;
  state.startGame();
  driverMonitor.notifyPlayerInput(state.time);
  syncOverlays();
}

function openDriverDialog({ startAfter = false } = {}) {
  startRaceAfterDialog = startAfter;
  if (state.mode === 'playing') {
    state.mode = 'paused';
  }
  driverDialogOpen = true;
  dialogPreviewMode = 'bust';
  if (driverDialogError) {
    driverDialogError.textContent = '';
    driverDialogError.classList.add('hidden');
  }
  if (dialogCameraPreview) dialogCameraPreview.classList.add('hidden');
  if (bustPreviewCanvas) bustPreviewCanvas.classList.remove('hidden');
  if (driverDialogBadge) driverDialogBadge.textContent = 'DRIVER PRESENCE • TEST BUST MODE';
  if (driverSourceVal) driverSourceVal.textContent = 'RANDOM TEST BUST';
  if (bustFeatureSummary) bustFeatureSummary.textContent = `112D VECTOR · SEED #${driverMonitor.bustSpec.seed % 10000}`;
  renderBustToCanvas(bustPreviewCanvas, driverMonitor.bustSpec, { time: state.time, lookAway: false, scanline: true });
  syncOverlays();
}

function closeDriverDialog() {
  driverDialogOpen = false;
  if (dialogPreviewMode === 'camera' && !driverMonitor.enabled) {
    driverMonitor.stopCamera();
  }
  syncOverlays();
}

function syncDriverMiniPanel() {
  if (!driverMiniPanel) return;
  const active = driverMonitor.enabled;
  driverMiniPanel.classList.toggle('hidden', !active);

  if (btnDriverGuard) {
    btnDriverGuard.classList.toggle('is-active', active && driverMonitor.cameraActive && driverMonitor.isLooking);
    btnDriverGuard.classList.toggle('is-warn', active && (!driverMonitor.isLooking || driverMonitor.unresponsiveTimer > 0));
    if (driverGuardLabel) {
      driverGuardLabel.textContent = active
        ? driverMonitor.cameraActive
          ? (driverMonitor.mode === 'bust' ? 'GUARD: BUST' : 'GUARD: CAM')
          : 'GUARD: OFF'
        : 'DRIVER GUARD';
    }
  }

  if (!active) return;

  const isBust = driverMonitor.mode === 'bust';
  if (miniBustCanvas) miniBustCanvas.classList.toggle('hidden', !isBust);
  if (driverVideo) driverVideo.classList.toggle('hidden', isBust);
  if (driverCamOffBadge) driverCamOffBadge.classList.toggle('hidden', driverMonitor.cameraActive);

  if (driverMiniStatus) {
    driverMiniStatus.textContent = driverMonitor.statusLabel;
    driverMiniStatus.classList.toggle('is-warn', !driverMonitor.isLooking || driverMonitor.unresponsiveTimer > 0);
    driverMiniStatus.classList.toggle('is-idle', !driverMonitor.cameraActive);
  }

  if (btnSimLookaway) {
    btnSimLookaway.classList.toggle('hidden', !isBust);
    btnSimLookaway.textContent = driverMonitor.simulatedLookAway ? 'LOOK BACK' : 'LOOK AWAY';
    btnSimLookaway.classList.toggle('is-away', driverMonitor.simulatedLookAway);
  }
  if (btnSwitchCamera) {
    btnSwitchCamera.textContent = !driverMonitor.cameraActive
      ? (isBust ? 'RE-ARM BUST' : 'CAM ON')
      : (isBust ? 'USE CAM' : 'CAM OFF');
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

  if (driverDialogOpen) {
    if (code === 'Escape') {
      closeDriverDialog();
    }
    return;
  }

  if (cameraContinueDialogOpen) {
    if (code === 'Escape') {
      cameraContinueDialogOpen = false;
      syncOverlays();
    }
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') {
    input.left = true;
    driverMonitor.notifyPlayerInput(state.time);
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    input.right = true;
    driverMonitor.notifyPlayerInput(state.time);
  } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') {
    if (state.mode === 'start' && code === 'Space') {
      e.preventDefault();
      if (!driverDialogAnswered) {
        openDriverDialog({ startAfter: true });
      } else {
        state.startGame();
        driverMonitor.notifyPlayerInput(state.time);
        syncOverlays();
      }
      return;
    }
    if (state.mode === 'gameover' && code === 'Space') {
      e.preventDefault();
      requestContinueOrRestart();
      return;
    }
    if (code === 'Space') e.preventDefault();
    input.drift = true;
    driverMonitor.notifyPlayerInput(state.time);
  } else if (code === 'KeyE' || code === 'KeyF' || code === 'KeyW' || code === 'ArrowUp' || code === 'Enter') {
    if (state.mode === 'start' && code === 'Enter') {
      if (!driverDialogAnswered) {
        openDriverDialog({ startAfter: true });
      } else {
        state.startGame();
        driverMonitor.notifyPlayerInput(state.time);
        syncOverlays();
      }
      return;
    }
    if (state.mode === 'playing') {
      state.triggerItem();
      driverMonitor.notifyPlayerInput(state.time);
    }
  } else if (code === 'KeyP' || code === 'Escape') {
    if (state.mode === 'playing' || state.mode === 'paused') {
      if (state.mode === 'paused') driverMonitor.lastPauseReason = null;
      state.togglePause();
      if (state.mode === 'playing') driverMonitor.notifyPlayerInput(state.time);
      syncOverlays();
    }
  } else if (code === 'KeyR' && (state.mode === 'gameover' || state.mode === 'paused')) {
    requestContinueOrRestart();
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
  syncPauseSettings();
}

// UI Buttons
document.getElementById('btn-start').addEventListener('click', () => {
  if (!driverDialogAnswered) {
    openDriverDialog({ startAfter: true });
    return;
  }
  state.startGame();
  driverMonitor.notifyPlayerInput(state.time);
  syncOverlays();
});
document.getElementById('btn-resume').addEventListener('click', () => {
  driverMonitor.lastPauseReason = null;
  state.togglePause();
  driverMonitor.notifyPlayerInput(state.time);
  syncOverlays();
});
document.getElementById('btn-restart-pause').addEventListener('click', () => {
  driverMonitor.lastPauseReason = null;
  state.startGame();
  driverMonitor.notifyPlayerInput(state.time);
  syncOverlays();
});
if (btnTitlePause) {
  btnTitlePause.addEventListener('click', () => {
    driverMonitor.lastPauseReason = null;
    driverMonitor.stopCamera();
    state.reset();
    state.mode = 'start';
    syncDriverMiniPanel();
    syncOverlays();
  });
}
if (btnPauseMute) {
  btnPauseMute.addEventListener('click', toggleMute);
}
if (btnPauseBbox) {
  btnPauseBbox.addEventListener('click', () => {
    state.toggleNpcBoundingBoxes();
    syncBboxButton();
    syncPauseSettings();
  });
}
if (btnPausePip) {
  btnPausePip.addEventListener('click', () => {
    const next = state.config.pipView === 'wide' ? 'standard' : 'wide';
    state.saveConfig({ pipView: next });
    syncPauseSettings();
    renderGarageOptions();
  });
}
if (btnPauseBiome) {
  btnPauseBiome.addEventListener('click', () => {
    state.cycleBiomeLive();
    syncPauseSettings();
    renderGarageOptions();
  });
}
if (btnPauseCamera) {
  btnPauseCamera.addEventListener('click', async () => {
    const camOn = Boolean(driverMonitor.enabled && driverMonitor.mode === 'camera' && driverMonitor.cameraActive);
    if (camOn) {
      driverMonitor.stopCamera();
      driverMonitor.statusLabel = 'CAM OFF';
      syncDriverMiniPanel();
      syncPauseSettings();
      return;
    }
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: !driverMonitor.storedProfile });
      driverMonitor.isLooking = true;
      driverMonitor.unresponsiveTimer = 0;
      driverMonitor.consecutiveTimeouts = 0;
      driverMonitor.postTenSecActive = false;
      driverMonitor.postTenSecTimer = 0;
      driverMonitor.statusLabel = 'LIVE CAM ACTIVE';
      state.showToast('CAMERA ON', '#39ff88', 1.2);
    } catch {
      state.showToast('CAMERA UNAVAILABLE', '#ff3355', 1.8);
    }
    syncDriverMiniPanel();
    syncPauseSettings();
  });
}
if (btnPauseDriver) {
  btnPauseDriver.addEventListener('click', () => {
    openDriverDialog({ startAfter: false });
  });
}
document.getElementById('btn-restart').addEventListener('click', () => {
  requestContinueOrRestart();
});

if (btnCamKeepOn) {
  btnCamKeepOn.addEventListener('click', async () => {
    cameraContinueDialogOpen = false;
    driverMonitor.lastPauseReason = null;
    driverMonitor.lastRoundEndReason = null;
    driverMonitor.unresponsiveTimer = 0;
    driverMonitor.consecutiveTimeouts = 0;
    driverMonitor.postTenSecActive = false;
    driverMonitor.postTenSecTimer = 0;
    if (driverMonitor.mode === 'camera') {
      try {
        await driverMonitor.startCamera(driverVideo, { enrollNow: !driverMonitor.storedProfile });
        driverMonitor.isLooking = true;
        driverMonitor.statusLabel = 'LIVE CAM ACTIVE';
      } catch {
        state.showToast('CAMERA UNAVAILABLE', '#ff3355', 2.0);
      }
    } else if (driverMonitor.mode === 'bust') {
      driverMonitor.cameraActive = true;
      driverMonitor.setSimulatedLookAway(false);
      driverMonitor.statusLabel = 'TEST BUST ACTIVE';
    }
    state.startGame();
    driverMonitor.notifyPlayerInput(state.time);
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnCamTurnOff) {
  btnCamTurnOff.addEventListener('click', () => {
    cameraContinueDialogOpen = false;
    driverMonitor.lastPauseReason = null;
    driverMonitor.lastRoundEndReason = null;
    driverMonitor.unresponsiveTimer = 0;
    driverMonitor.consecutiveTimeouts = 0;
    driverMonitor.postTenSecActive = false;
    driverMonitor.postTenSecTimer = 0;
    driverMonitor.stopCamera();
    driverMonitor.enabled = false;
    driverMonitor.statusLabel = 'DISABLED';
    state.startGame();
    driverMonitor.notifyPlayerInput(state.time);
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnPauseCorner) {
  btnPauseCorner.addEventListener('click', () => {
    if (state.mode === 'playing' || state.mode === 'paused') {
      if (state.mode === 'paused') driverMonitor.lastPauseReason = null;
      state.togglePause();
      if (state.mode === 'playing') driverMonitor.notifyPlayerInput(state.time);
      syncOverlays();
    }
  });
}

if (btnDriverGuard) {
  btnDriverGuard.addEventListener('click', () => openDriverDialog({ startAfter: false }));
}
const btnOpenDriverDialog = document.getElementById('btn-open-driver-dialog');
if (btnOpenDriverDialog) {
  btnOpenDriverDialog.addEventListener('click', () => openDriverDialog({ startAfter: true }));
}

if (btnRandomizeBust) {
  btnRandomizeBust.addEventListener('click', () => {
    dialogPreviewMode = 'bust';
    driverMonitor.stopCamera();
    driverMonitor.randomizeBust();
    if (dialogCameraPreview) dialogCameraPreview.classList.add('hidden');
    if (bustPreviewCanvas) bustPreviewCanvas.classList.remove('hidden');
    if (driverDialogBadge) driverDialogBadge.textContent = 'DRIVER PRESENCE • TEST BUST MODE';
    if (driverSourceVal) driverSourceVal.textContent = 'RANDOM TEST BUST';
    if (bustFeatureSummary) bustFeatureSummary.textContent = `112D VECTOR · SEED #${driverMonitor.bustSpec.seed % 10000}`;
    renderBustToCanvas(bustPreviewCanvas, driverMonitor.bustSpec, { time: state.time, lookAway: false, scanline: true });
  });
}

if (btnDialogUseCam) {
  btnDialogUseCam.addEventListener('click', async () => {
    if (driverDialogError) driverDialogError.classList.add('hidden');
    try {
      await driverMonitor.startCamera(dialogCameraPreview, { enrollNow: false });
      dialogPreviewMode = 'camera';
      if (bustPreviewCanvas) bustPreviewCanvas.classList.add('hidden');
      if (dialogCameraPreview) dialogCameraPreview.classList.remove('hidden');
      if (driverDialogBadge) driverDialogBadge.textContent = 'DRIVER PRESENCE • LIVE CAMERA';
      if (driverSourceVal) driverSourceVal.textContent = 'LIVE WEBCAM FEED';
      if (bustFeatureSummary) bustFeatureSummary.textContent = '112D LIVE FEATURE CAPTURE';
    } catch (err) {
      if (driverDialogError) {
        driverDialogError.textContent = `Camera unavailable: ${err.message || err}`;
        driverDialogError.classList.remove('hidden');
      }
    }
  });
}

if (btnDriverYes) {
  btnDriverYes.addEventListener('click', async () => {
    driverDialogAnswered = true;
    sound.unlock();
    if (dialogPreviewMode === 'camera') {
      try {
        await driverMonitor.startCamera(driverVideo, { enrollNow: true });
        state.showToast('LIVE DRIVER FEATURES STORED', '#39ff88', 1.6);
      } catch (err) {
        if (driverDialogError) {
          driverDialogError.textContent = `Camera error: ${err.message || err}`;
          driverDialogError.classList.remove('hidden');
        }
        return;
      }
    } else {
      driverMonitor.enrollFromBust(bustPreviewCanvas);
      state.showToast('TEST BUST FEATURES STORED', '#39ff88', 1.6);
    }

    closeDriverDialog();
    if (startRaceAfterDialog || state.mode === 'start') {
      state.startGame();
    } else if (state.mode === 'paused') {
      driverMonitor.lastPauseReason = null;
      state.mode = 'playing';
    }
    driverMonitor.notifyPlayerInput(state.time);
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnDriverNo) {
  btnDriverNo.addEventListener('click', () => {
    driverDialogAnswered = true;
    driverMonitor.stopCamera();
    driverMonitor.enabled = false;
    closeDriverDialog();
    if (startRaceAfterDialog && state.mode === 'start') {
      state.startGame();
    }
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnSimLookaway) {
  btnSimLookaway.addEventListener('click', () => {
    if (driverMonitor.mode !== 'bust') return;
    if (!driverMonitor.cameraActive) {
      driverMonitor.cameraActive = true;
      driverMonitor.setSimulatedLookAway(false);
    } else {
      driverMonitor.setSimulatedLookAway(!driverMonitor.simulatedLookAway);
    }
    syncDriverMiniPanel();
  });
}

if (btnSwitchCamera) {
  btnSwitchCamera.addEventListener('click', async () => {
    if (!driverMonitor.cameraActive && driverMonitor.mode === 'bust') {
      // Re-arm virtual bust feed
      driverMonitor.cameraActive = true;
      driverMonitor.setSimulatedLookAway(false);
      driverMonitor.statusLabel = 'TEST BUST ACTIVE';
      syncDriverMiniPanel();
      return;
    }
    if (driverMonitor.mode === 'camera' && driverMonitor.cameraActive) {
      driverMonitor.stopCamera();
      driverMonitor.statusLabel = 'CAM OFF';
      syncDriverMiniPanel();
      return;
    }
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: true });
      state.showToast('LIVE CAMERA GUARD ACTIVE', '#39ff88', 1.6);
      syncDriverMiniPanel();
    } catch (err) {
      state.showToast('CAMERA ACCESS DENIED', '#ff3355', 2.0);
    }
  });
}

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
const HUD_UPDATE_INTERVAL_MS = 100;
let lastHudUpdateMs = 0;
let fpsFrameCount = 0;
let currentFps = 60;
let lastPowerupKey = '';

function updateHUD(fpsVal) {
  const p = state.player;
  const biome = state.getActiveBiome();

  hudPos.textContent = `${state.playerRank}/${state.totalRacers}`;
  hudScore.textContent = Math.floor(state.score).toLocaleString();
  hudDist.textContent = `${state.distance.toLocaleString()}m`;
  hudCoins.textContent = String(state.coins);
  hudBest.textContent = Math.max(state.bestScore, Math.floor(state.score)).toLocaleString();
  if (hudFps) hudFps.textContent = String(fpsVal);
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

  // LIFO Power-Up Stack Slot (top item activates first)
  const stack = p.itemStack || [];
  if (hudItemLabel) hudItemLabel.textContent = `STACK (${stack.length})`;
  if (stack.length > 0) {
    const topId = stack[stack.length - 1];
    const info = ITEM_TYPES[topId] || ITEM_TYPES.TURBO;
    hudItemIcon.textContent = info.icon;
    hudItemName.textContent = info.name;
    hudItemName.style.color = info.color;
    hudItemSlot.classList.add('has-item');
    if (hudItemQueue) {
      const below = stack.slice(0, -1).reverse().slice(0, 4).map((id) => (ITEM_TYPES[id] ? ITEM_TYPES[id].icon : ''));
      hudItemQueue.textContent = below.join('');
    }
  } else {
    hudItemIcon.textContent = '—';
    hudItemName.textContent = 'EMPTY';
    hudItemName.style.color = '';
    hudItemSlot.classList.remove('has-item');
    if (hudItemQueue) hudItemQueue.textContent = '';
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

  // Render live active power-ups in use indicator (avoids unnecessary DOM churn)
  if (activePowerupsEl) {
    const activeList = state.getActivePowerUps();
    const key = activeList.map((pu) => `${pu.id}:${Math.round(pu.pct * 20)}:${pu.time ? pu.time.toFixed(1) : ''}`).join('|');
    if (key !== lastPowerupKey) {
      lastPowerupKey = key;
      activePowerupsEl.innerHTML = '';
      for (const pu of activeList) {
        const chip = document.createElement('div');
        chip.className = 'pu-chip';
        chip.style.borderColor = pu.color;
        chip.style.boxShadow = `0 0 12px ${pu.color}55`;
        const timeTxt = pu.time !== null ? ` ${pu.time.toFixed(1)}s` : '';
        chip.innerHTML = `
          <span>${pu.icon}</span>
          <span style="color:${pu.color}">${pu.label}${timeTxt}</span>
          <span class="pu-bar"><span class="pu-bar-fill" style="width:${Math.round(pu.pct * 100)}%;background:${pu.color}"></span></span>
        `;
        activePowerupsEl.appendChild(chip);
      }
    }
  }

  // Update live lane detection & predicted path pill
  if (hudLaneVal && state.pathPrediction) {
    const pred = state.pathPrediction;
    if (pred.isOffRoad) {
      hudLaneVal.textContent = pred.predictedLane ? `OFF→L${pred.predictedLane}` : 'OFF-ROAD';
    } else if (pred.predictedLane === null) {
      hudLaneVal.textContent = `L${pred.currentLane}→OFF`;
    } else if (pred.laneShift) {
      hudLaneVal.textContent = `${pred.currentLane}→${pred.predictedLane}`;
    } else {
      hudLaneVal.textContent = `${pred.currentLane}/4`;
    }
    hudLanePill.classList.toggle('is-shifting', pred.laneShift || pred.isOffRoad || pred.predictedLane === null);
  }

  // Update closest vehicle distance & speed telemetry pill
  if (hudProxVal && state.proximity) {
    const n = state.proximity.nearest;
    if (n) {
      const dir = n.direction === 'AHEAD' ? '▲' : n.direction === 'BEHIND' ? '▼' : '◆';
      const distStr = `${Math.round(n.distance)}m`;
      const spdStr = `${Math.round(n.speedKmh)} KM/H`;
      hudProxVal.textContent = `${dir} ${n.name} · ${distStr} · ${spdStr}`;
      hudProxPill.classList.toggle('is-close', n.brakingZone === 'critical');
      hudProxPill.classList.toggle('is-caution', n.brakingZone === 'caution');
    } else {
      hudProxVal.textContent = 'CLEAR';
      hudProxPill.classList.remove('is-close', 'is-caution');
    }
  }

  // Driver Monitor & Hazard Warning Banner sync
  syncDriverMiniPanel();
  if (driverWarningBanner) {
    const wb = driverMonitor.warningBanner;
    driverWarningBanner.classList.toggle('hidden', !wb.active);
    if (wb.active) {
      driverWarningBanner.textContent = wb.text;
      driverWarningBanner.classList.toggle('is-warn', wb.severity === 'warn');
    }
  }

  if (state.mode !== lastMode) {
    lastMode = state.mode;
    syncOverlays();
  }
}

let lastTime = performance.now();
lastHudUpdateMs = lastTime;

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  fpsFrameCount++;

  state.update(dt, input);
  driverMonitor.update(dt, state, input, miniBustCanvas);
  if (driverDialogOpen && dialogPreviewMode === 'bust' && bustPreviewCanvas) {
    renderBustToCanvas(bustPreviewCanvas, driverMonitor.bustSpec, {
      time: now * 0.001,
      lookAway: false,
      scanline: true,
    });
  }
  pipeline.tickScroll(state);
  renderer3d.render(state);
  cornerViews.render(state);

  // Immediately sync overlays if game mode transitioned
  if (state.mode !== lastMode) {
    lastMode = state.mode;
    syncOverlays();
  }

  // Throttle frame rate and HUD statistics updates to at most every 100ms
  const elapsedHudMs = now - lastHudUpdateMs;
  if (elapsedHudMs >= HUD_UPDATE_INTERVAL_MS) {
    currentFps = Math.round((fpsFrameCount * 1000) / elapsedHudMs);
    fpsFrameCount = 0;
    lastHudUpdateMs = now;
    updateHUD(currentFps);
  }

  requestAnimationFrame(loop);
}

renderGarageOptions();
syncBboxButton();
syncOverlays();
updateHUD(60);
requestAnimationFrame(loop);
