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
  NPC_SPEED_ORDER,
  NPC_SPEED_TIERS,
  PIP_MODES,
  SPEED_TIER_ORDER,
  SPEED_TIERS,
  TRAIL_STYLES,
} from './gameState.js';
import { Renderer3D } from './renderer3d.js';
import { CornerScrollingViews } from './renderer2dViews.js';
import { CustomizationPipeline } from './customizationPipeline.js';
import { DriverMonitor } from './driverMonitor.js';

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
const btnPathToggle = document.getElementById('btn-path-toggle');
const hudSpeedGearPill = document.getElementById('hud-speed-gear-pill');
const hudSpeedTier = document.getElementById('hud-speed-tier');
const btnSpeedDown = document.getElementById('btn-speed-down');
const btnSpeedUp = document.getElementById('btn-speed-up');
const btnActLeft = document.getElementById('btn-act-left');
const btnActRight = document.getElementById('btn-act-right');
const btnActDrift = document.getElementById('btn-act-drift');
const btnActBrake = document.getElementById('btn-act-brake');
const btnActGas = document.getElementById('btn-act-gas');
const hudLanePill = document.getElementById('hud-lane-pill');
const hudLaneVal = document.getElementById('hud-lane-val');
const hudProxPill = document.getElementById('hud-prox-pill');
const hudProxVal = document.getElementById('hud-prox-val');

// Overlay DOM refs
const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayGameOver = document.getElementById('overlay-gameover');
const overlayGarage = document.getElementById('overlay-garage');
const overlayDirections = document.getElementById('overlay-directions');
const btnDirectionsCorner = document.getElementById('btn-directions-corner');
const btnOpenDirections = document.getElementById('btn-open-directions');
const btnDirectionsPause = document.getElementById('btn-directions-pause');
const btnDirectionsClose = document.getElementById('btn-directions-close');
const btnDebugCorner = document.getElementById('btn-debug-corner');
const btnTelemetryCorner = document.getElementById('btn-telemetry-corner');
const btnGarageBack = document.getElementById('btn-garage-back');
const garageDrillTitle = document.getElementById('garage-drill-title');
const overlayDriverDialog = document.getElementById('overlay-driver-dialog');
const overlayCameraContinue = document.getElementById('overlay-camera-continue');
const overlayCalibration = document.getElementById('overlay-calibration');
const calibTitle = document.getElementById('calib-title');
const calibDesc = document.getElementById('calib-desc');
const calibPreviewFrame = document.getElementById('calib-preview-frame');
const calibVideoPreview = document.getElementById('calib-video-preview');
const calibVideoOverlay = document.getElementById('calib-video-overlay');
const calibModeVal = document.getElementById('calib-mode-val');
const calibStatusText = document.getElementById('calib-status-text');
const calibProgressFill = document.getElementById('calib-progress-fill');
const calibProgressPct = document.getElementById('calib-progress-pct');
const btnCalibKeyMode = document.getElementById('btn-calib-key-mode');
const btnCalibCancel = document.getElementById('btn-calib-cancel');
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
const btnPauseBiome = document.getElementById('btn-pause-biome');
const btnPauseCamera = document.getElementById('btn-pause-camera');
const pauseOptControl = document.getElementById('pause-opt-control');
const pauseRowCalibrate = document.getElementById('pause-row-calibrate');
const btnPauseCalibrate = document.getElementById('btn-pause-calibrate');
const pauseRowTelemetry = document.getElementById('pause-row-telemetry');
const btnPauseTelemetry = document.getElementById('btn-pause-telemetry');
const btnPauseDebug = document.getElementById('btn-pause-debug');
const btnPauseDebugInfo = document.getElementById('btn-pause-debug-info');
const btnPauseDebugBack = document.getElementById('btn-pause-debug-back');
const pauseDebugPanel = document.getElementById('pause-debug-panel');
const pauseDebugBody = document.getElementById('pause-debug-body');
const btnPausePath = document.getElementById('btn-pause-path');
const btnGaragePath = document.getElementById('btn-garage-path');
const btnTitlePause = document.getElementById('btn-title-pause');
const pauseOptDifficulty = document.getElementById('pause-opt-difficulty');
const pauseOptSpeed = document.getElementById('pause-opt-speed');
const pauseOptNpcSpeed = document.getElementById('pause-opt-npc-speed');

// Title, HUD Power-Up & Control Mode DOM refs
const btnUsePowerup = document.getElementById('btn-use-powerup');
const hudControlModeBadge = document.getElementById('hud-control-mode-badge');
const hudControlModeIcon = document.getElementById('hud-control-mode-icon');
const hudControlModeText = document.getElementById('hud-control-mode-text');
const btnTitleCamera = document.getElementById('btn-title-camera');
const titleOptSpeed = document.getElementById('title-opt-speed');
const titleOptNpcSpeed = document.getElementById('title-opt-npc-speed');
const titleOptDifficulty = document.getElementById('title-opt-difficulty');
const titleDifficultyDesc = document.getElementById('title-difficulty-desc');
const titleModeGroup = document.getElementById('title-mode-group');
const btnTitlePreview = document.getElementById('btn-title-preview');
const btnTitleDebug = document.getElementById('btn-title-debug');
const titleModeDefault = document.getElementById('title-mode-default');
const titleVideoWrap = document.getElementById('title-video-wrap');
const titleCameraPreview = document.getElementById('title-camera-preview');
const titleVideoOverlay = document.getElementById('title-video-overlay');
const titleGestureHint = document.getElementById('title-gesture-hint');

// Corner Pause & Camera Guard DOM refs
const btnPauseCorner = document.getElementById('btn-pause-corner');
const btnDriverGuard = document.getElementById('btn-driver-guard');
const driverGuardLabel = document.getElementById('driver-guard-label');
const driverMiniPanel = document.getElementById('driver-mini-panel');
const driverVideo = document.getElementById('driver-video');
const driverVideoOverlay = document.getElementById('driver-video-overlay');
const driverCamOffBadge = document.getElementById('driver-cam-off-badge');
const driverMiniStatus = document.getElementById('driver-mini-status');
const driverMiniMetrics = document.getElementById('driver-mini-metrics');
const debugOverlay = document.getElementById('debug-overlay');
const debugOverlayBody = document.getElementById('debug-overlay-body');
const btnRecenterGesture = document.getElementById('btn-recenter-gesture');
const btnSwitchCamera = document.getElementById('btn-switch-camera');
const driverWarningBanner = document.getElementById('driver-warning-banner');
const driverCamNotice = document.getElementById('driver-cam-notice');
const systemHealthBanner = document.getElementById('system-health-banner');
const systemHealthText = document.getElementById('system-health-text');
const btnHealthPause = document.getElementById('btn-health-pause');
const btnHealthRefresh = document.getElementById('btn-health-refresh');
const btnHealthDismiss = document.getElementById('btn-health-dismiss');
const dialogCameraPreview = document.getElementById('dialog-camera-preview');
const dialogVideoOverlay = document.getElementById('dialog-video-overlay');
const dialogCameraPlaceholder = document.getElementById('dialog-camera-placeholder');
const driverSourceVal = document.getElementById('driver-source-val');
const dialogModeGroup = document.getElementById('dialog-mode-group');
const dialogGestureGuide = document.getElementById('dialog-gesture-guide');
const driverDialogError = document.getElementById('driver-dialog-error');
const btnDialogUseCam = document.getElementById('btn-dialog-use-cam');
const btnDriverYes = document.getElementById('btn-driver-yes');
const btnDriverNo = document.getElementById('btn-driver-no');
const continueModeGroup = document.getElementById('continue-mode-group');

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
let garageTabPageOpen = false;
let modeBeforeGarage = 'start';
let directionsOpen = false;
let modeBeforeDirections = 'start';
let driverDialogOpen = false;
let driverDialogAnswered = false;
let cameraContinueDialogOpen = false;
let calibrationOpen = false;
let calibrationAction = 'start'; // 'start' | 'resume' | 'pause'
let startRaceAfterDialog = false;
let selectedContinueMode = 'key';
let showTitlePreview = true;
let showTelemetryPanel = false;
let showDebugView = false;
let pauseDebugPageOpen = false;
let hidePipViews = false;

function toggleTelemetryView() {
  showTelemetryPanel = !showTelemetryPanel;
  syncDriverMiniPanel();
  syncPauseSettings();
  state.showToast(`TELEMETRY: ${showTelemetryPanel ? 'ON' : 'OFF'}`, showTelemetryPanel ? '#39ff88' : '#00f5ff', 1.1);
}

function formatDebugText(fpsVal) {
  const p = state.player;
  const tier = state.getSpeedTier();
  const modeLabel = driverMonitor.cameraActive ? driverMonitor.controlMode.toUpperCase() : 'KEY-ONLY';
  const throttleTxt = p && p.throttleState < 0 ? 'BRAKE' : p && p.throttleState > 0 ? 'GAS' : 'CRUISE';
  return [
    `STATE   : ${state.mode.toUpperCase()}`,
    `MODE    : ${modeLabel}`,
    `CAM     : ${driverMonitor.cameraActive ? 'ON' : 'OFF'} (${driverMonitor.vision.status})`,
    `RES     : ${canvas3d.width}x${canvas3d.height} (AR ${(window.innerWidth / Math.max(1, window.innerHeight)).toFixed(2)})`,
    `UI      : ${uiLayoutSummary}`,
    `FPS     : ${fpsVal} | CAM ${driverMonitor.gestureFps}`,
    `INFER   : ${driverMonitor.lastInferenceMs.toFixed(1)} ms`,
    `STEER   : ${p ? p.steerAngle.toFixed(2) : '0.00'} (lock=${Boolean(p && p.steerLockedStraight)})`,
    `HANDS   : ${driverMonitor.detectedHandCount} | LOOK=${driverMonitor.isLooking}`,
    `POS     : x=${p ? p.x.toFixed(2) : '0'} z=${p ? p.z.toFixed(1) : '0'}`,
    `SPEED   : ${p ? Math.round(p.speed * 3.6) : 0} km/h (${tier.label} · ${throttleTxt})`,
    `NPCS    : ${Array.isArray(state.rivals) ? state.rivals.length : 0} (${state.getNpcSpeedTier().label} ${state.getNpcSpeedTier().mult}x) | BBOX=${state.config.showNpcBoundingBoxes ? 'ON' : 'OFF'}`,
  ].join('\n');
}

function syncDebugPanels(fpsVal = currentFps) {
  if (debugOverlay) debugOverlay.classList.toggle('hidden', !showDebugView);
  if (btnDebugCorner) {
    btnDebugCorner.classList.toggle('active', showDebugView);
    btnDebugCorner.setAttribute('aria-pressed', String(showDebugView));
  }
  if (pauseDebugPanel) pauseDebugPanel.classList.toggle('hidden', !pauseDebugPageOpen);
  if (overlayPause) overlayPause.classList.toggle('is-debug-open', pauseDebugPageOpen);
  if ((showDebugView && debugOverlayBody) || (pauseDebugPageOpen && pauseDebugBody)) {
    const txt = formatDebugText(fpsVal);
    if (showDebugView && debugOverlayBody) debugOverlayBody.textContent = txt;
    if (pauseDebugPageOpen && pauseDebugBody) pauseDebugBody.textContent = txt;
  }
}

function openPauseDebugPage() {
  pauseDebugPageOpen = true;
  syncDebugPanels(currentFps);
}

function closePauseDebugPage() {
  pauseDebugPageOpen = false;
  syncDebugPanels(currentFps);
}

function toggleDebugView() {
  showDebugView = !showDebugView;
  syncDebugPanels(currentFps);
  syncControlModeUI();
  syncPauseSettings();
  state.showToast(`DEBUG VIEW: ${showDebugView ? 'ON' : 'OFF'}`, showDebugView ? '#39ff88' : '#00f5ff', 1.1);
}

function syncPathButton() {
  if (!btnPathToggle) return;
  const on = state.config.showProjectedPath !== false;
  btnPathToggle.textContent = on ? 'PATH: ON' : 'PATH: OFF';
  btnPathToggle.classList.toggle('active', on);
  btnPathToggle.setAttribute('aria-pressed', String(on));
}

function toggleProjectedPathView() {
  state.toggleProjectedPath();
  syncPathButton();
  syncPauseSettings();
  renderGarageOptions();
}

function syncSpeedTierUI() {
  const tier = state.getSpeedTier();
  if (hudSpeedTier) {
    hudSpeedTier.textContent = tier.label;
    hudSpeedTier.style.color = tier.color;
  }
  if (hudSpeedGearPill) {
    hudSpeedGearPill.textContent = tier.label;
    hudSpeedGearPill.style.color = tier.color;
    hudSpeedGearPill.style.borderColor = tier.color;
  }
  syncTitleRaceSetup();
}

function syncTitleRaceSetup() {
  if (titleOptSpeed) {
    titleOptSpeed.innerHTML = '';
    const activeTier = state.getSpeedTier().id;
    for (const id of SPEED_TIER_ORDER) {
      const t = SPEED_TIERS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${t.id === activeTier ? ' active' : ''}`;
      btn.textContent = t.label;
      btn.title = `${t.label} (${t.range})`;
      btn.addEventListener('click', () => {
        state.setSpeedTier(t.id, false);
        syncSpeedTierUI();
        syncPauseSettings();
        renderGarageOptions();
      });
      titleOptSpeed.appendChild(btn);
    }
  }
  if (titleOptNpcSpeed) {
    titleOptNpcSpeed.innerHTML = '';
    const activeNpc = state.getNpcSpeedTier().id;
    for (const id of NPC_SPEED_ORDER) {
      const n = NPC_SPEED_TIERS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${n.id === activeNpc ? ' active' : ''}`;
      btn.textContent = n.label;
      btn.title = n.desc;
      btn.addEventListener('click', () => {
        state.setNpcSpeedTier(n.id, false);
        syncTitleRaceSetup();
        syncPauseSettings();
        renderGarageOptions();
      });
      titleOptNpcSpeed.appendChild(btn);
    }
  }
  if (titleOptDifficulty) {
    titleOptDifficulty.innerHTML = '';
    const activeDiff = DIFFICULTY_LEVELS[state.config.difficulty] || DIFFICULTY_LEVELS.pro;
    const activeNpc = state.getNpcSpeedTier();
    for (const d of Object.values(DIFFICULTY_LEVELS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${d.id === activeDiff.id ? ' active' : ''}`;
      btn.textContent = d.label;
      btn.title = d.desc || d.label;
      btn.addEventListener('click', () => {
        state.saveConfig({ difficulty: d.id });
        syncTitleRaceSetup();
        syncPauseSettings();
        renderGarageOptions();
      });
      titleOptDifficulty.appendChild(btn);
    }
    if (titleDifficultyDesc) {
      titleDifficultyDesc.textContent = `NPC ${activeNpc.label} (${activeNpc.mult}x) · ${activeDiff.label}: ${activeDiff.desc}`;
    }
  }
}

function selectDirectionsTab(modeKey) {
  const target = modeKey === 'hand' || modeKey === 'head' ? modeKey : 'key';
  if (!overlayDirections) return;
  overlayDirections.querySelectorAll('[data-dir-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dirTab === target);
  });
  overlayDirections.querySelectorAll('.directions-pane').forEach((pane) => {
    pane.classList.toggle('active', pane.id === `dir-pane-${target}`);
  });
}

function openDirections(tabMode = null) {
  if (directionsOpen) return;
  modeBeforeDirections = state.mode;
  if (state.mode === 'playing') {
    state.mode = 'paused';
  }
  directionsOpen = true;
  const activeMode = tabMode || (driverMonitor.cameraActive ? driverMonitor.controlMode : 'key');
  selectDirectionsTab(activeMode);
  syncOverlays();
}

function closeDirections() {
  if (!directionsOpen) return;
  directionsOpen = false;
  if (modeBeforeDirections === 'playing') {
    state.mode = 'playing';
  }
  syncOverlays();
}

// Runtime health monitoring state (stuck vehicle / NPCs / broken power-ups)
let healthLastPlayerZ = null;
let playerStallTimer = 0;
let npcStallTimer = 0;
const lastNpcZMap = new Map();
let healthPlayerAlerted = false;
let healthNpcAlerted = false;
let healthPowerupAlerted = false;

function showHealthBanner(text, { severity = 'warn', showPause = false, showRefresh = true } = {}) {
  if (!systemHealthBanner || !systemHealthText) return;
  systemHealthText.textContent = text;
  systemHealthBanner.classList.toggle('is-critical', severity === 'critical');
  systemHealthBanner.classList.remove('hidden');
  if (btnHealthPause) btnHealthPause.classList.toggle('hidden', !showPause);
  if (btnHealthRefresh) btnHealthRefresh.classList.toggle('hidden', !showRefresh);
}

function hideHealthBanner() {
  if (systemHealthBanner) systemHealthBanner.classList.add('hidden');
}

function isCameraPermissionDenied(err) {
  return Boolean(
    err &&
      (err.name === 'NotAllowedError' ||
        err.name === 'PermissionDeniedError' ||
        /denied|permission/i.test(String(err.message || '')))
  );
}

function handleCameraPermissionFailure(err, { inDialog = false } = {}) {
  driverMonitor.stopCamera({ revertToKey: true });
  driverMonitor.enabled = false;
  driverMonitor.statusLabel = 'CAM OFF';
  const denied = isCameraPermissionDenied(err);
  const noticeText = denied
    ? 'CAMERA PERMISSION DENIED — CAMERA MODE DID NOT WORK. SWITCHED TO KEY MODE.'
    : 'CAMERA MODE DID NOT WORK. SWITCHED TO KEY MODE.';
  driverMonitor.cameraNotice = { text: noticeText, timer: 4.5 };
  if (inDialog && driverDialogError) {
    driverDialogError.textContent = noticeText;
    driverDialogError.classList.remove('hidden');
  }
  state.showToast('CAMERA MODE DID NOT WORK · KEY MODE', '#ff3355', 2.8);
  syncDriverMiniPanel();
  syncPauseSettings();
}

function safeTriggerItem() {
  if (state.mode !== 'playing') return;
  const p = state.player;
  if (!p || !Array.isArray(p.itemStack)) {
    if (!healthPowerupAlerted) {
      healthPowerupAlerted = true;
      showHealthBanner(
        'Power-ups appear broken. Pause to check or refresh the page after play.',
        { severity: 'warn', showPause: true, showRefresh: true }
      );
    }
    return;
  }
  const beforeLen = p.itemStack.length;
  if (beforeLen === 0) return;
  try {
    state.triggerItem();
  } catch {
    if (!healthPowerupAlerted) {
      healthPowerupAlerted = true;
      showHealthBanner(
        'Power-ups appear broken. Pause to check or refresh the page after play.',
        { severity: 'warn', showPause: true, showRefresh: true }
      );
    }
    return;
  }
  if (p.itemStack.length >= beforeLen && !healthPowerupAlerted) {
    healthPowerupAlerted = true;
    showHealthBanner(
      'Power-ups appear broken. Pause to check or refresh the page after play.',
      { severity: 'warn', showPause: true, showRefresh: true }
    );
  }
}

function canPauseGame() {
  if (typeof state.togglePause !== 'function') return false;
  const prevMode = state.mode;
  try {
    state.togglePause();
    const paused = state.mode === 'paused';
    if (paused) state.togglePause();
    else state.mode = prevMode;
    return paused;
  } catch {
    state.mode = prevMode;
    return false;
  }
}

function checkRuntimeHealth(dt) {
  const anyModal = garageOpen || directionsOpen || driverDialogOpen || cameraContinueDialogOpen || calibrationOpen;
  if (state.mode !== 'playing' || anyModal) {
    playerStallTimer = 0;
    npcStallTimer = 0;
    healthLastPlayerZ = state.player ? state.player.z : null;
    lastNpcZMap.clear();
    return;
  }

  const p = state.player;
  if (!p || !Number.isFinite(p.z)) {
    playerStallTimer += dt;
  } else if (healthLastPlayerZ === null || Math.abs(p.z - healthLastPlayerZ) > 0.25) {
    healthLastPlayerZ = p.z;
    playerStallTimer = 0;
    healthPlayerAlerted = false;
  } else {
    playerStallTimer += dt;
  }

  if (playerStallTimer >= 2.5 && !healthPlayerAlerted) {
    healthPlayerAlerted = true;
    if (canPauseGame()) {
      driverMonitor.setControlMode('key');
      syncDriverMiniPanel();
      syncPauseSettings();
      showHealthBanner(
        'Vehicle does not seem to be moving. Switched to Key mode — press P to pause right away or refresh.',
        { severity: 'warn', showPause: true, showRefresh: true }
      );
    } else {
      closeCalibrationOverlay();
      state.reset();
      state.mode = 'start';
      syncDriverMiniPanel();
      syncOverlays();
      showHealthBanner(
        'Vehicle does not appear to be moving. Please refresh the page to restart.',
        { severity: 'critical', showPause: false, showRefresh: true }
      );
      return;
    }
  }

  // NPC movement check (only when player is moving normally)
  if (playerStallTimer < 0.5 && Array.isArray(state.rivals) && state.rivals.length > 0) {
    let anyActiveNpc = false;
    let anyNpcMoved = false;
    for (const r of state.rivals) {
      if (!r || r.spunOut > 0) continue;
      anyActiveNpc = true;
      const prevZ = lastNpcZMap.get(r.id);
      if (prevZ === undefined || !Number.isFinite(r.z) || Math.abs(r.z - prevZ) > 0.25) {
        anyNpcMoved = true;
        lastNpcZMap.set(r.id, r.z);
      }
    }
    if (anyActiveNpc && !anyNpcMoved) {
      npcStallTimer += dt;
      if (npcStallTimer >= 3.0 && !healthNpcAlerted) {
        healthNpcAlerted = true;
        showHealthBanner(
          'NPCs do not seem to be moving. Pause to check or refresh the page after play.',
          { severity: 'warn', showPause: true, showRefresh: true }
        );
      }
    } else {
      npcStallTimer = 0;
      healthNpcAlerted = false;
    }
  }

  // Basic power-up stack integrity check
  if (p && !Array.isArray(p.itemStack) && !healthPowerupAlerted) {
    healthPowerupAlerted = true;
    showHealthBanner(
      'Power-ups appear broken. Pause to check or refresh the page after play.',
      { severity: 'warn', showPause: true, showRefresh: true }
    );
  }
}

const GESTURE_HINTS = {
  key: 'Key mode: A/D or ←/→ steer · Shift/Space drift · S/↓ brake · Q gas · 1-5 or −/+ gear · W/E item. All actions work as buttons too!',
  hand: 'Hand mode: Tilt/sweep hands to steer · UP = item · Release 1 grip = BBox · Push DOWN = pause · Use HUD buttons for speed/drift/tools.',
  head: 'Head mode: Turn head left/right to steer · UP = item · DOWN = BBox · BACK = pause · Use HUD buttons for speed/drift/tools.',
};

const CONTROL_MODE_META = {
  key: { icon: '⌨', label: 'KEY' },
  hand: { icon: '✋', label: 'HAND' },
  head: { icon: '🙂', label: 'HEAD' },
};

const input = {
  left: false,
  right: false,
  drift: false,
  brake: false,
  accel: false,
};

const buttonInput = {
  left: false,
  right: false,
  drift: false,
  brake: false,
  accel: false,
};

function syncControlModeUI() {
  const camOn = driverMonitor.cameraActive;
  const mode = camOn ? driverMonitor.controlMode : 'key';
  if (!camOn && driverMonitor.controlMode !== 'key') {
    driverMonitor.setControlMode('key');
  }

  // On-screen mode badge (always visible)
  const meta = CONTROL_MODE_META[mode] || CONTROL_MODE_META.key;
  if (hudControlModeIcon) hudControlModeIcon.textContent = meta.icon;
  if (hudControlModeText) hudControlModeText.textContent = meta.label;
  if (hudControlModeBadge) {
    hudControlModeBadge.classList.toggle('mode-hand', mode === 'hand');
    hudControlModeBadge.classList.toggle('mode-head', mode === 'head');
  }

  // Title screen camera & mode controls
  if (btnTitleCamera) {
    btnTitleCamera.textContent = camOn ? 'ON' : 'OFF';
    btnTitleCamera.classList.toggle('active', camOn);
  }
  if (titleModeGroup) {
    titleModeGroup.classList.toggle('hidden', !camOn);
    titleModeGroup.querySelectorAll('[data-title-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.titleMode === mode);
    });
  }
  if (titleModeDefault) {
    titleModeDefault.classList.toggle('hidden', camOn);
  }
  if (titleGestureHint) {
    titleGestureHint.textContent = GESTURE_HINTS[mode] || '';
    titleGestureHint.classList.toggle('hidden', !camOn);
  }
  if (titleVideoWrap && titleCameraPreview) {
    const showPreview = camOn && showTitlePreview;
    titleVideoWrap.classList.toggle('hidden', !showPreview);
    if (showPreview && driverMonitor.stream) {
      if (titleCameraPreview.srcObject !== driverMonitor.stream) {
        titleCameraPreview.srcObject = driverMonitor.stream;
        titleCameraPreview.play().catch(() => {});
      }
    } else if (!camOn) {
      titleCameraPreview.srcObject = null;
    }
  }
  if (btnTitlePreview) {
    btnTitlePreview.classList.toggle('hidden', !camOn);
    btnTitlePreview.textContent = showTitlePreview ? 'PREVIEW: ON' : 'PREVIEW: OFF';
    btnTitlePreview.classList.toggle('active', showTitlePreview);
  }
  if (btnTitleDebug) {
    btnTitleDebug.textContent = showDebugView ? 'DEBUG: ON' : 'DEBUG: OFF';
    btnTitleDebug.classList.toggle('active', showDebugView);
  }

  // Camera Setup dialog controls
  if (driverSourceVal) {
    driverSourceVal.textContent = camOn ? `LIVE CAMERA (${meta.label} MODE)` : 'OFF (KEY MODE)';
  }
  if (dialogCameraPlaceholder) dialogCameraPlaceholder.classList.toggle('hidden', camOn);
  if (dialogCameraPreview) {
    dialogCameraPreview.classList.toggle('hidden', !camOn);
    if (camOn && driverMonitor.stream && driverDialogOpen) {
      if (dialogCameraPreview.srcObject !== driverMonitor.stream) {
        dialogCameraPreview.srcObject = driverMonitor.stream;
        dialogCameraPreview.play().catch(() => {});
      }
    } else if (!camOn) {
      dialogCameraPreview.srcObject = null;
    }
  }
  if (btnDialogUseCam) {
    btnDialogUseCam.textContent = camOn ? 'TURN CAMERA OFF' : 'TURN CAMERA ON';
  }
  if (dialogModeGroup) {
    dialogModeGroup.querySelectorAll('[data-dialog-mode]').forEach((btn) => {
      const m = btn.dataset.dialogMode;
      const show = m === 'key' || camOn;
      btn.classList.toggle('hidden', !show);
      btn.classList.toggle('active', m === mode);
    });
  }
  if (dialogGestureGuide) {
    dialogGestureGuide.textContent = camOn
      ? GESTURE_HINTS[mode]
      : 'Turn camera on to unlock Hand and Head movement controls.';
  }

  // Continue / Restart dialog mode buttons
  if (continueModeGroup) {
    continueModeGroup.querySelectorAll('[data-continue-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.continueMode === selectedContinueMode);
    });
  }
}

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
  if (btnPauseBiome) {
    const b = state.getActiveBiome();
    btnPauseBiome.textContent = b.short;
  }
  const camOn = Boolean(driverMonitor.enabled && driverMonitor.cameraActive);
  if (btnPauseCamera) {
    btnPauseCamera.textContent = camOn ? 'ON' : 'OFF';
    btnPauseCamera.classList.toggle('active', camOn);
  }
  if (pauseOptControl) {
    pauseOptControl.innerHTML = '';
    const modes = camOn ? ['key', 'hand', 'head'] : ['key'];
    for (const m of modes) {
      const meta = CONTROL_MODE_META[m];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${driverMonitor.controlMode === m ? ' active' : ''}`;
      btn.textContent = `${meta.icon} ${meta.label}`;
      btn.addEventListener('click', () => {
        driverMonitor.setControlMode(m);
        syncControlModeUI();
        syncPauseSettings();
      });
      pauseOptControl.appendChild(btn);
    }
  }
  if (pauseRowCalibrate && btnPauseCalibrate) {
    const canCalibrate = camOn && (driverMonitor.controlMode === 'hand' || driverMonitor.controlMode === 'head');
    pauseRowCalibrate.classList.toggle('hidden', !canCalibrate);
    if (canCalibrate) {
      btnPauseCalibrate.textContent =
        driverMonitor.controlMode === 'hand' ? '✋ CALIBRATE HAND' : '🙂 CALIBRATE HEAD';
    }
  }
  if (pauseRowTelemetry && btnPauseTelemetry) {
    pauseRowTelemetry.classList.remove('hidden');
    btnPauseTelemetry.textContent = showTelemetryPanel ? 'ON' : 'OFF';
    btnPauseTelemetry.classList.toggle('active', showTelemetryPanel);
  }
  if (btnPauseDebug) {
    btnPauseDebug.textContent = showDebugView ? 'ON' : 'OFF';
    btnPauseDebug.classList.toggle('active', showDebugView);
  }
  syncDebugPanels(currentFps);
  if (btnPausePath) {
    const on = state.config.showProjectedPath !== false;
    btnPausePath.textContent = on ? 'ON' : 'OFF';
    btnPausePath.classList.toggle('active', on);
  }
  if (pauseOptSpeed) {
    pauseOptSpeed.innerHTML = '';
    const activeTier = state.getSpeedTier().id;
    for (const id of SPEED_TIER_ORDER) {
      const t = SPEED_TIERS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${t.id === activeTier ? ' active' : ''}`;
      btn.textContent = t.label;
      btn.title = `${t.label} (${t.range})`;
      btn.addEventListener('click', () => {
        state.setSpeedTier(t.id, true);
        syncSpeedTierUI();
        syncPauseSettings();
        renderGarageOptions();
      });
      pauseOptSpeed.appendChild(btn);
    }
  }
  if (pauseOptNpcSpeed) {
    pauseOptNpcSpeed.innerHTML = '';
    const activeNpc = state.getNpcSpeedTier().id;
    for (const id of NPC_SPEED_ORDER) {
      const n = NPC_SPEED_TIERS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${n.id === activeNpc ? ' active' : ''}`;
      btn.textContent = n.label;
      btn.title = n.desc;
      btn.addEventListener('click', () => {
        state.setNpcSpeedTier(n.id, true);
        syncTitleRaceSetup();
        syncPauseSettings();
        renderGarageOptions();
      });
      pauseOptNpcSpeed.appendChild(btn);
    }
  }
  if (pauseOptDifficulty) {
    pauseOptDifficulty.innerHTML = '';
    for (const d of Object.values(DIFFICULTY_LEVELS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${d.id === state.config.difficulty ? ' active' : ''}`;
      btn.textContent = d.label;
      btn.title = d.desc || d.label;
      btn.addEventListener('click', () => {
        state.saveConfig({ difficulty: d.id });
        syncTitleRaceSetup();
        syncPauseSettings();
        renderGarageOptions();
      });
      pauseOptDifficulty.appendChild(btn);
    }
  }
}

function syncOverlays() {
  overlayGarage.classList.toggle('overlay-visible', garageOpen);
  if (overlayDirections) {
    overlayDirections.classList.toggle('overlay-visible', !garageOpen && directionsOpen);
  }
  if (overlayDriverDialog) {
    overlayDriverDialog.classList.toggle('overlay-visible', !garageOpen && !directionsOpen && driverDialogOpen);
  }
  if (overlayCameraContinue) {
    overlayCameraContinue.classList.toggle(
      'overlay-visible',
      !garageOpen && !directionsOpen && !driverDialogOpen && !calibrationOpen && cameraContinueDialogOpen
    );
  }
  if (overlayCalibration) {
    overlayCalibration.classList.toggle('overlay-visible', !garageOpen && !directionsOpen && calibrationOpen);
  }
  const anyModal = garageOpen || directionsOpen || driverDialogOpen || cameraContinueDialogOpen || calibrationOpen;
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
  if (state.mode !== 'paused' && pauseDebugPageOpen) {
    closePauseDebugPage();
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

function openCalibrationOverlay(action = 'start') {
  calibrationAction = action;
  calibrationOpen = true;
  driverMonitor.beginCalibration();

  const isHand = driverMonitor.controlMode === 'hand';
  if (calibTitle) calibTitle.textContent = isHand ? 'HOLD HANDS STRAIGHT' : 'HOLD HEAD STRAIGHT';
  if (calibDesc) {
    calibDesc.textContent = isHand
      ? 'Show both hands level and at the same distance to lock straight-line steering before starting.'
      : 'Face the camera straight ahead with your head level to lock straight-line steering before starting.';
  }
  if (calibModeVal) calibModeVal.textContent = isHand ? '✋ HAND MODE' : '🙂 HEAD MODE';
  if (calibStatusText) {
    calibStatusText.textContent = driverMonitor.calibrationStatus;
    calibStatusText.classList.remove('is-straight');
  }
  if (calibPreviewFrame) calibPreviewFrame.classList.remove('is-straight');
  if (calibProgressFill) calibProgressFill.style.width = '0%';
  if (calibProgressPct) calibProgressPct.textContent = '0%';

  if (calibVideoPreview && driverMonitor.stream) {
    if (calibVideoPreview.srcObject !== driverMonitor.stream) {
      calibVideoPreview.srcObject = driverMonitor.stream;
    }
    calibVideoPreview.play().catch(() => {});
  }
  syncOverlays();
}

function closeCalibrationOverlay() {
  calibrationOpen = false;
  if (calibVideoPreview) calibVideoPreview.srcObject = null;
  driverMonitor.cancelCalibration();
  syncOverlays();
}

function startOrCalibrate(action = 'start') {
  if (driverMonitor.needsCalibration()) {
    openCalibrationOverlay(action);
    return;
  }
  if (action === 'resume') {
    driverMonitor.lastPauseReason = null;
    state.mode = 'playing';
  } else {
    state.startGame();
  }
  syncDriverMiniPanel();
  syncOverlays();
}

function requestContinueOrRestart() {
  if (driverMonitor.enabled) {
    selectedContinueMode = driverMonitor.controlMode || 'key';
    cameraContinueDialogOpen = true;
    syncControlModeUI();
    syncOverlays();
    return;
  }
  driverMonitor.lastPauseReason = null;
  driverMonitor.lastRoundEndReason = null;
  state.startGame();
  syncControlModeUI();
  syncOverlays();
}

function openDriverDialog({ startAfter = false } = {}) {
  startRaceAfterDialog = startAfter;
  if (state.mode === 'playing') {
    state.mode = 'paused';
  }
  driverDialogOpen = true;
  if (driverDialogError) {
    driverDialogError.textContent = '';
    driverDialogError.classList.add('hidden');
  }
  syncControlModeUI();
  syncOverlays();
}

function closeDriverDialog() {
  driverDialogOpen = false;
  if (!driverMonitor.enabled && driverMonitor.cameraActive) {
    driverMonitor.stopCamera({ revertToKey: true });
  }
  syncControlModeUI();
  syncOverlays();
}

function syncDriverMiniPanel() {
  if (!driverMiniPanel) return;
  const active = driverMonitor.enabled;
  const panelVisible = showTelemetryPanel;
  driverMiniPanel.classList.toggle('hidden', !panelVisible);

  if (btnTelemetryCorner) {
    btnTelemetryCorner.classList.toggle('active', panelVisible);
    btnTelemetryCorner.setAttribute('aria-pressed', String(panelVisible));
  }

  const handWarn =
    driverMonitor.cameraActive &&
    driverMonitor.controlMode === 'hand' &&
    (driverMonitor.detectedHandCount === 1 || driverMonitor.noHandsTimer > 0);
  const hasWarn = active && (!driverMonitor.isLooking || driverMonitor.unresponsiveTimer > 0 || handWarn);

  if (btnDriverGuard) {
    btnDriverGuard.classList.toggle('is-active', active && driverMonitor.cameraActive && driverMonitor.isLooking && !handWarn);
    btnDriverGuard.classList.toggle('is-warn', active && hasWarn);
    if (driverGuardLabel) {
      driverGuardLabel.textContent = active
        ? driverMonitor.cameraActive
          ? 'CAM ON'
          : 'CAM OFF'
        : 'CAMERA';
    }
  }

  syncControlModeUI();

  if (!panelVisible) return;

  if (driverVideo && driverMonitor.cameraActive && driverMonitor.stream) {
    if (driverVideo.srcObject !== driverMonitor.stream) {
      driverVideo.srcObject = driverMonitor.stream;
      driverVideo.play().catch(() => {});
    }
  }
  if (driverCamOffBadge) driverCamOffBadge.classList.toggle('hidden', driverMonitor.cameraActive);

  if (driverMiniStatus) {
    const tier = state.getSpeedTier();
    driverMiniStatus.textContent = driverMonitor.cameraActive
      ? driverMonitor.statusLabel
      : `TELEMETRY · ${tier.label}`;
    driverMiniStatus.classList.toggle('is-warn', hasWarn);
    driverMiniStatus.classList.toggle('is-idle', !driverMonitor.cameraActive);
  }
  if (driverMiniMetrics) {
    if (driverMonitor.cameraActive && driverMonitor.metricsLabel) {
      driverMiniMetrics.classList.remove('hidden');
      driverMiniMetrics.textContent = driverMonitor.metricsLabel;
    } else {
      const kmh = state.player ? Math.round(state.player.speed * 3.6) : 0;
      const laneTxt = state.pathPrediction && state.pathPrediction.currentLane
        ? `L${state.pathPrediction.currentLane}`
        : 'OFF';
      driverMiniMetrics.classList.remove('hidden');
      driverMiniMetrics.textContent = `${kmh} KM/H · ${laneTxt} · ${currentFps} FPS`;
    }
  }

  if (btnRecenterGesture) {
    btnRecenterGesture.classList.toggle(
      'hidden',
      !driverMonitor.cameraActive || driverMonitor.controlMode === 'key'
    );
  }
  if (btnSwitchCamera) {
    btnSwitchCamera.textContent = driverMonitor.cameraActive ? 'CAM OFF' : 'CAM ON';
  }
}

function openGarage() {
  if (garageOpen) return;
  modeBeforeGarage = state.mode;
  if (state.mode === 'playing') {
    state.mode = 'paused';
  }
  garageOpen = true;
  garageTabPageOpen = false;
  if (overlayGarage) overlayGarage.classList.remove('is-tab-open');
  renderGarageOptions();
  syncOverlays();
}

function closeGarage() {
  if (!garageOpen) return;
  garageOpen = false;
  garageTabPageOpen = false;
  if (overlayGarage) overlayGarage.classList.remove('is-tab-open');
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

  buildChipGroup('opt-speed-tier', Object.values(SPEED_TIERS), state.getSpeedTier().id, (id) => {
    state.setSpeedTier(id, false);
    syncSpeedTierUI();
    syncPauseSettings();
  });

  buildChipGroup('opt-npc-speed', Object.values(NPC_SPEED_TIERS), state.getNpcSpeedTier().id, (id) => {
    state.setNpcSpeedTier(id, false);
    syncTitleRaceSetup();
    syncPauseSettings();
  });

  buildChipGroup('opt-difficulty', Object.values(DIFFICULTY_LEVELS), state.config.difficulty, (id) => {
    state.saveConfig({ difficulty: id });
    syncTitleRaceSetup();
    syncPauseSettings();
  });

  buildChipGroup('opt-pip', Object.values(PIP_MODES), state.config.pipView, (id) =>
    state.saveConfig({ pipView: id })
  );

  if (btnGaragePath) {
    const on = state.config.showProjectedPath !== false;
    btnGaragePath.textContent = on ? 'ON' : 'OFF';
    btnGaragePath.classList.toggle('active', on);
  }

  renderEditionCards();
  renderAiPlaceholderGrid();
}

// Garage Tab Switching (supports full-dialog drill-down with Back button on small dialogs)
document.querySelectorAll('.garage-tab').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    const target = tabBtn.dataset.tab;
    document.querySelectorAll('.garage-tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
    document.querySelectorAll('.garage-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === `tab-${target}`);
    });
    const root = document.getElementById('game-root') || document.documentElement;
    if (root.classList.contains('ui-garage-drilldown') && overlayGarage) {
      garageTabPageOpen = true;
      overlayGarage.classList.add('is-tab-open');
      if (garageDrillTitle) garageDrillTitle.textContent = tabBtn.textContent.trim();
    }
  });
});

if (btnGarageBack) {
  btnGarageBack.addEventListener('click', () => {
    garageTabPageOpen = false;
    if (overlayGarage) overlayGarage.classList.remove('is-tab-open');
  });
}

const MAX_GAME_RENDER_LONG = 2560;
const MAX_GAME_RENDER_SHORT = 1440;
const REF_SCREEN_AREA = 1440 * 900; // Baseline PC fullscreen area (1.00x)
const MIN_FULL_HUD_AREA = 1200 * 700; // Below this area, HUD shrinks / reformats
let uiLayoutSummary = 'DESKTOP/LAND (1.00x)';
let hudMeasureRaf = 0;

function syncHudTopBottom() {
  const hudTop = document.getElementById('hud-top');
  if (!hudTop) return;
  const rect = hudTop.getBoundingClientRect();
  if (rect.bottom > 10) {
    document.documentElement.style.setProperty('--hud-top-bottom', `${Math.ceil(rect.bottom)}px`);
  }
}

function applyResponsiveHudLayout(w, h) {
  const root = document.getElementById('game-root') || document.documentElement;
  const area = w * h;
  const ar = w / Math.max(1, h);
  const minDim = Math.min(w, h);
  const isPortrait = h > w;
  const isTouch = Boolean(
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      navigator.maxTouchPoints > 0
  );
  const isFullscreen = Boolean(
    document.fullscreenElement ||
      (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches)
  );
  const screenMinDim =
    window.screen && window.screen.width && window.screen.height
      ? Math.min(window.screen.width, window.screen.height)
      : minDim;
  // Distinguish a real cellphone display from a touch device running freeform windows on a larger external screen / Google TV
  const isPhoneScreen = isTouch && screenMinDim <= 500 && minDim <= 480;
  const isExternalFreeform = isTouch && screenMinDim > 500 && minDim <= 480;

  // Screen-size & area-driven layout:
  // - Cellphone screen (isPhoneScreen): reformat HUD & tighten modals at readable 1.0x (no micro windows on phone)
  // - Larger-area monitor / Google TV / projector (area > REF_SCREEN_AREA and w >= 1200, h >= 700): desktop format, uncapped scale up
  // - Sufficient area & dimensions (constrainScale >= 1.0): exact original 1.00x HUD
  // - Insufficient area, width, or height (desktop window, external-screen freeform window, or tablet): shrink while readable, then reformat
  let tier = 'desktop';
  let reformat = false;
  let hudScale = 1.0;
  const widthFitScale = w / 1200;
  const heightFitScale = h / 700;
  const areaFitScale = Math.sqrt(area / MIN_FULL_HUD_AREA);
  const constrainScale = Math.min(areaFitScale, widthFitScale, heightFitScale);

  if (isPhoneScreen) {
    // Cellphone: keep readable 1.0x text and reformat HUD + tighten modals (distinct portrait vs landscape)
    tier = 'phone';
    reformat = true;
    hudScale = 1.0;
  } else if (area > REF_SCREEN_AREA && w >= 1200 && h >= 700) {
    // Larger-area monitor / Google TV / projector: scale up uncapped by area, keep desktop format unless narrow/portrait
    tier = 'large';
    hudScale = Math.sqrt(area / REF_SCREEN_AREA);
    reformat = isPortrait || ar < 1.15;
  } else if (constrainScale >= 1.0) {
    // Sufficient area, width, and height on any PC / large tablet / TV: keep exact original 1.00x HUD size
    tier = isTouch && screenMinDim <= 900 ? 'tablet' : 'desktop';
    hudScale = 1.0;
    reformat = isPortrait || ar < 1.25 || w * 0.5 < 660;
  } else {
    // Insufficient area, width (length), or height: shrink while readable, otherwise reformat
    if (isTouch && !isExternalFreeform) {
      // Tablet (e.g., 2017 Kindle Fire): shrink while readable, reformat otherwise (especially portrait)
      tier = 'tablet';
      const minReadable = 0.74;
      const fitsCenter = !isPortrait && (w * 0.5 - 12) / 720 >= minReadable;
      reformat = isPortrait || !fitsCenter || constrainScale < minReadable;
      hudScale = Math.max(minReadable, Math.min(0.98, constrainScale));
    } else {
      // Desktop / laptop / Google TV / external-screen freeform window
      tier = 'desktop';
      const minReadable = isFullscreen ? 0.76 : 0.78;
      const fitsCenter = !isPortrait && ar >= 1.25 && (w * 0.5 - 12) / 720 >= minReadable;
      reformat = !fitsCenter || constrainScale < minReadable;
      hudScale = Math.max(minReadable, Math.min(0.98, constrainScale));
    }
  }

  // Drop top HUD cleanly beneath the 25vh corner views whenever portrait or middle 50vw is too tight
  hidePipViews = tier === 'phone' || h < 480 || (reformat && w < 860);
  const topBelow = !hidePipViews && (isPortrait || (reformat && w * 0.5 < 500));
  const isNarrow = w < 960;
  const isShort = h < 680;
  const isVeryShort = h < 480;
  const garageDrilldown = tier === 'phone' || w < 720 || h < 500;
  const hideKeyHints = isTouch || tier === 'phone' || isPortrait || w < 1180;

  root.classList.toggle('ui-phone', tier === 'phone');
  root.classList.toggle('ui-tablet', tier === 'tablet');
  root.classList.toggle('ui-desktop', tier === 'desktop');
  root.classList.toggle('ui-large', tier === 'large');
  root.classList.toggle('ui-portrait', isPortrait);
  root.classList.toggle('ui-landscape', !isPortrait);
  root.classList.toggle('ui-touch', isTouch);
  root.classList.toggle('ui-pointer', !isTouch);
  root.classList.toggle('ui-fullscreen', isFullscreen);
  root.classList.toggle('ui-windowed', !isFullscreen);
  root.classList.toggle('ui-reformat', reformat);
  root.classList.toggle('ui-top-below', topBelow);
  root.classList.toggle('ui-hide-pip', hidePipViews);
  root.classList.toggle('ui-narrow', isNarrow);
  root.classList.toggle('ui-short', isShort);
  root.classList.toggle('ui-very-short', isVeryShort);
  root.classList.toggle('ui-garage-drilldown', garageDrilldown);
  if (!garageDrilldown && garageTabPageOpen) {
    garageTabPageOpen = false;
    if (overlayGarage) overlayGarage.classList.remove('is-tab-open');
  }
  root.classList.toggle('ui-hide-keyhints', hideKeyHints);

  document.documentElement.style.setProperty('--hud-scale', hudScale.toFixed(3));
  const areaStr = area >= 1_000_000 ? `${(area / 1_000_000).toFixed(2)}Mpx` : `${Math.round(area / 1000)}Kpx`;
  uiLayoutSummary = `${tier.toUpperCase()}${reformat ? '-REF' : ''}/${isPortrait ? 'PORT' : 'LAND'}${isFullscreen ? '/FS' : ''} ${areaStr} (${hudScale.toFixed(2)}x)`;

  if (hudMeasureRaf) cancelAnimationFrame(hudMeasureRaf);
  hudMeasureRaf = requestAnimationFrame(() => {
    hudMeasureRaf = 0;
    syncHudTopBottom();
  });
}

function handleResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const rawDpr = Math.min(window.devicePixelRatio || 1, 2);
  const maxW = w >= h ? MAX_GAME_RENDER_LONG : MAX_GAME_RENDER_SHORT;
  const maxH = w >= h ? MAX_GAME_RENDER_SHORT : MAX_GAME_RENDER_LONG;
  const resScale = Math.min(1, maxW / Math.max(1, w * rawDpr), maxH / Math.max(1, h * rawDpr));
  const effectiveDpr = rawDpr * resScale;

  renderer3d.resize(w, h, effectiveDpr);
  cornerViews.resize(w * 0.25, h * 0.25, effectiveDpr);
  driverMonitor.setViewportMetrics(w, h, effectiveDpr);
  document.documentElement.style.setProperty(
    '--screen-aspect',
    String(Math.max(0.45, Math.min(2.6, w / h)))
  );
  applyResponsiveHudLayout(w, h);
}

window.addEventListener('resize', handleResize);
document.addEventListener('fullscreenchange', handleResize);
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
    if (code === 'Escape' && garageTabPageOpen) {
      garageTabPageOpen = false;
      if (overlayGarage) overlayGarage.classList.remove('is-tab-open');
      return;
    }
    if (code === 'Escape' || code === 'Enter') {
      closeGarage();
    }
    return;
  }

  if (directionsOpen) {
    if (code === 'Escape' || e.key === '?') {
      closeDirections();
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

  if (calibrationOpen) {
    if (code === 'Escape') {
      closeCalibrationOverlay();
    }
    return;
  }

  if (e.key === '?' || code === 'F1') {
    e.preventDefault();
    openDirections();
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') {
    input.left = true;
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    input.right = true;
  } else if (code === 'ArrowDown' || code === 'KeyS') {
    input.brake = true;
  } else if (code === 'KeyQ') {
    input.accel = true;
  } else if ((code === 'Minus' || code === 'BracketLeft') && !e.repeat) {
    state.stepSpeedTier(-1);
    syncSpeedTierUI();
    syncPauseSettings();
  } else if ((code === 'Equal' || code === 'BracketRight') && !e.repeat) {
    state.stepSpeedTier(1);
    syncSpeedTierUI();
    syncPauseSettings();
  } else if (code >= 'Digit1' && code <= 'Digit5' && !e.repeat) {
    const idx = Number(code.slice(5)) - 1;
    if (SPEED_TIER_ORDER[idx]) {
      state.setSpeedTier(SPEED_TIER_ORDER[idx], true);
      syncSpeedTierUI();
      syncPauseSettings();
    }
  } else if (code === 'KeyT') {
    if (!e.repeat) toggleTelemetryView();
  } else if (code === 'KeyC') {
    if (!e.repeat) toggleDebugView();
  } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') {
    if (state.mode === 'start' && code === 'Space') {
      e.preventDefault();
      if (!driverDialogAnswered && !driverMonitor.cameraActive) {
        openDriverDialog({ startAfter: true });
      } else {
        startOrCalibrate('start');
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
  } else if (code === 'KeyE' || code === 'KeyF' || code === 'KeyW' || code === 'ArrowUp' || code === 'Enter') {
    if (state.mode === 'start' && code === 'Enter') {
      if (!driverDialogAnswered && !driverMonitor.cameraActive) {
        openDriverDialog({ startAfter: true });
      } else {
        startOrCalibrate('start');
      }
      return;
    }
    if (state.mode === 'playing') {
      safeTriggerItem();
    }
  } else if (code === 'KeyH') {
    if (!e.repeat) toggleProjectedPathView();
  } else if (code === 'KeyP' || code === 'Escape') {
    if (state.mode === 'paused' && pauseDebugPageOpen) {
      closePauseDebugPage();
      return;
    }
    if (state.mode === 'playing' || state.mode === 'paused') {
      if (state.mode === 'paused') driverMonitor.lastPauseReason = null;
      state.togglePause();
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
  else if (code === 'ArrowDown' || code === 'KeyS') input.brake = false;
  else if (code === 'KeyQ') input.accel = false;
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
  if (!driverDialogAnswered && !driverMonitor.cameraActive) {
    openDriverDialog({ startAfter: true });
    return;
  }
  startOrCalibrate('start');
});
document.getElementById('btn-resume').addEventListener('click', () => {
  driverMonitor.lastPauseReason = null;
  state.togglePause();
  syncOverlays();
});
document.getElementById('btn-restart-pause').addEventListener('click', () => {
  requestContinueOrRestart();
});
if (btnTitlePause) {
  btnTitlePause.addEventListener('click', () => {
    driverMonitor.lastPauseReason = null;
    driverMonitor.stopCamera({ revertToKey: true });
    driverMonitor.enabled = false;
    state.reset();
    state.mode = 'start';
    syncDriverMiniPanel();
    syncOverlays();
  });
}

// On-screen Power-Up Activate button & clickable item slot
if (btnUsePowerup) {
  btnUsePowerup.addEventListener('click', () => {
    if (state.mode === 'playing') {
      safeTriggerItem();
    }
  });
}
if (hudItemSlot) {
  hudItemSlot.addEventListener('click', () => {
    if (state.mode === 'playing') {
      safeTriggerItem();
    }
  });
}

if (btnHealthPause) {
  btnHealthPause.addEventListener('click', () => {
    if (state.mode === 'playing') {
      driverMonitor.lastPauseReason = 'PAUSED TO CHECK AN ISSUE.';
      state.mode = 'paused';
      syncOverlays();
    }
    hideHealthBanner();
  });
}
if (btnHealthRefresh) {
  btnHealthRefresh.addEventListener('click', () => {
    window.location.reload();
  });
}
if (btnHealthDismiss) {
  btnHealthDismiss.addEventListener('click', hideHealthBanner);
}

// Title screen Camera toggle + KEY / HAND / HEAD selector
if (btnTitleCamera) {
  btnTitleCamera.addEventListener('click', async () => {
    if (driverMonitor.cameraActive) {
      driverMonitor.stopCamera({ revertToKey: true });
      driverMonitor.enabled = false;
      syncDriverMiniPanel();
      return;
    }
    if (driverMiniPanel) driverMiniPanel.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: true });
      showTelemetryPanel = true;
      driverDialogAnswered = true;
      state.showToast('CAMERA ON · HAND/HEAD UNLOCKED', '#39ff88', 1.6);
    } catch (err) {
      handleCameraPermissionFailure(err);
    }
    syncDriverMiniPanel();
  });
}
if (titleModeGroup) {
  titleModeGroup.querySelectorAll('[data-title-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      driverMonitor.setControlMode(btn.dataset.titleMode);
      syncControlModeUI();
      syncPauseSettings();
    });
  });
}
if (btnTitlePreview) {
  btnTitlePreview.addEventListener('click', () => {
    showTitlePreview = !showTitlePreview;
    syncControlModeUI();
  });
}
if (btnTitleDebug) {
  btnTitleDebug.addEventListener('click', toggleDebugView);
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
if (btnPauseBiome) {
  btnPauseBiome.addEventListener('click', () => {
    state.cycleBiomeLive();
    syncPauseSettings();
    renderGarageOptions();
  });
}
if (btnPauseCamera) {
  btnPauseCamera.addEventListener('click', async () => {
    const camOn = Boolean(driverMonitor.enabled && driverMonitor.cameraActive);
    if (camOn) {
      driverMonitor.stopCamera({ revertToKey: true });
      driverMonitor.statusLabel = 'CAM OFF';
      syncDriverMiniPanel();
      syncPauseSettings();
      return;
    }
    if (driverMiniPanel) driverMiniPanel.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: !driverMonitor.storedProfile });
      state.showToast('CAMERA ON · HAND/HEAD UNLOCKED', '#39ff88', 1.4);
    } catch (err) {
      handleCameraPermissionFailure(err);
    }
    syncDriverMiniPanel();
    syncPauseSettings();
  });
}
if (btnPauseCalibrate) {
  btnPauseCalibrate.addEventListener('click', () => {
    if (driverMonitor.needsCalibration()) {
      openCalibrationOverlay('pause');
    }
  });
}
if (btnPauseTelemetry) {
  btnPauseTelemetry.addEventListener('click', toggleTelemetryView);
}
if (btnPauseDebug) {
  btnPauseDebug.addEventListener('click', toggleDebugView);
}
if (btnPauseDebugInfo) {
  btnPauseDebugInfo.addEventListener('click', openPauseDebugPage);
}
if (btnPauseDebugBack) {
  btnPauseDebugBack.addEventListener('click', closePauseDebugPage);
}
if (btnPausePath) {
  btnPausePath.addEventListener('click', toggleProjectedPathView);
}
if (btnGaragePath) {
  btnGaragePath.addEventListener('click', toggleProjectedPathView);
}
document.getElementById('btn-restart').addEventListener('click', () => {
  requestContinueOrRestart();
});

if (continueModeGroup) {
  continueModeGroup.querySelectorAll('[data-continue-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedContinueMode = btn.dataset.continueMode;
      syncControlModeUI();
    });
  });
}

if (btnCamKeepOn) {
  btnCamKeepOn.addEventListener('click', async () => {
    cameraContinueDialogOpen = false;
    driverMonitor.lastPauseReason = null;
    driverMonitor.lastRoundEndReason = null;
    if (driverMiniPanel) driverMiniPanel.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: !driverMonitor.storedProfile });
      driverMonitor.setControlMode(selectedContinueMode);
    } catch (err) {
      handleCameraPermissionFailure(err);
    }
    startOrCalibrate('start');
  });
}

if (btnCalibKeyMode) {
  btnCalibKeyMode.addEventListener('click', () => {
    const action = calibrationAction;
    driverMonitor.setControlMode('key');
    closeCalibrationOverlay();
    if (action === 'resume') {
      driverMonitor.lastPauseReason = null;
      state.mode = 'playing';
    } else if (action === 'pause') {
      syncPauseSettings();
    } else {
      state.startGame();
    }
    syncDriverMiniPanel();
    syncOverlays();
    state.showToast('SWITCHED TO KEY MODE', '#00f5ff', 1.4);
  });
}

if (btnCalibCancel) {
  btnCalibCancel.addEventListener('click', () => {
    closeCalibrationOverlay();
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
    driverMonitor.stopCamera({ revertToKey: true });
    driverMonitor.enabled = false;
    driverMonitor.statusLabel = 'CAM OFF';
    state.startGame();
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnPauseCorner) {
  btnPauseCorner.addEventListener('click', () => {
    if (state.mode === 'playing' || state.mode === 'paused') {
      if (state.mode === 'paused') driverMonitor.lastPauseReason = null;
      state.togglePause();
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

if (dialogModeGroup) {
  dialogModeGroup.querySelectorAll('[data-dialog-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      driverMonitor.setControlMode(btn.dataset.dialogMode);
      syncControlModeUI();
      syncPauseSettings();
    });
  });
}

if (btnDialogUseCam) {
  btnDialogUseCam.addEventListener('click', async () => {
    if (driverDialogError) driverDialogError.classList.add('hidden');
    if (driverMonitor.cameraActive) {
      driverMonitor.stopCamera({ revertToKey: true });
      syncControlModeUI();
      return;
    }
    if (dialogCameraPlaceholder) dialogCameraPlaceholder.classList.add('hidden');
    if (dialogCameraPreview) dialogCameraPreview.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(dialogCameraPreview, { enrollNow: false });
      syncControlModeUI();
    } catch (err) {
      if (dialogCameraPreview) dialogCameraPreview.classList.add('hidden');
      if (dialogCameraPlaceholder) dialogCameraPlaceholder.classList.remove('hidden');
      handleCameraPermissionFailure(err, { inDialog: true });
    }
  });
}

if (btnDriverYes) {
  btnDriverYes.addEventListener('click', async () => {
    driverDialogAnswered = true;
    sound.unlock();
    const chosenMode = driverMonitor.controlMode;
    if (driverMiniPanel) driverMiniPanel.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: true, reuseStream: true });
      showTelemetryPanel = true;
      driverMonitor.setControlMode(chosenMode);
      state.showToast(`CAMERA ON · ${CONTROL_MODE_META[driverMonitor.controlMode].label} MODE`, '#39ff88', 1.6);
    } catch (err) {
      handleCameraPermissionFailure(err, { inDialog: true });
      closeDriverDialog();
      if (startRaceAfterDialog || state.mode === 'start') {
        state.startGame();
      } else if (state.mode === 'paused') {
        driverMonitor.lastPauseReason = null;
        state.mode = 'playing';
      }
      syncDriverMiniPanel();
      syncOverlays();
      return;
    }

    closeDriverDialog();
    if (startRaceAfterDialog || state.mode === 'start') {
      startOrCalibrate('start');
    } else if (state.mode === 'paused') {
      startOrCalibrate('resume');
    }
  });
}

if (btnDriverNo) {
  btnDriverNo.addEventListener('click', () => {
    driverDialogAnswered = true;
    driverMonitor.stopCamera({ revertToKey: true });
    driverMonitor.enabled = false;
    closeDriverDialog();
    if (startRaceAfterDialog && state.mode === 'start') {
      state.startGame();
    }
    syncDriverMiniPanel();
    syncOverlays();
  });
}

if (btnRecenterGesture) {
  btnRecenterGesture.addEventListener('click', () => {
    driverMonitor.recenterBaseline();
    state.showToast('NEUTRAL POSE RECENTERED', '#00f5ff', 1.2);
  });
}

if (btnSwitchCamera) {
  btnSwitchCamera.addEventListener('click', async () => {
    if (driverMonitor.cameraActive) {
      driverMonitor.stopCamera({ revertToKey: true });
      driverMonitor.statusLabel = 'CAM OFF';
      syncDriverMiniPanel();
      return;
    }
    if (driverMiniPanel) driverMiniPanel.classList.remove('hidden');
    try {
      await driverMonitor.startCamera(driverVideo, { enrollNow: true });
      state.showToast('LIVE CAMERA ACTIVE', '#39ff88', 1.6);
      syncDriverMiniPanel();
    } catch (err) {
      handleCameraPermissionFailure(err);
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
  btnBboxToggle.setAttribute('aria-pressed', String(on));
}

btnMute.addEventListener('click', toggleMute);
if (btnBboxToggle) {
  btnBboxToggle.addEventListener('click', () => {
    state.toggleNpcBoundingBoxes();
    syncBboxButton();
  });
}

if (btnPathToggle) {
  btnPathToggle.addEventListener('click', toggleProjectedPathView);
}

if (btnDebugCorner) {
  btnDebugCorner.addEventListener('click', toggleDebugView);
}

if (btnTelemetryCorner) {
  btnTelemetryCorner.addEventListener('click', toggleTelemetryView);
}

if (btnDirectionsCorner) {
  btnDirectionsCorner.addEventListener('click', () => openDirections());
}
if (btnOpenDirections) {
  btnOpenDirections.addEventListener('click', () => openDirections());
}
if (btnDirectionsPause) {
  btnDirectionsPause.addEventListener('click', () => openDirections());
}
if (btnDirectionsClose) {
  btnDirectionsClose.addEventListener('click', closeDirections);
}
if (overlayDirections) {
  overlayDirections.querySelectorAll('[data-dir-tab]').forEach((btn) => {
    btn.addEventListener('click', () => selectDirectionsTab(btn.dataset.dirTab));
  });
}

if (btnSpeedDown) {
  btnSpeedDown.addEventListener('click', () => {
    state.stepSpeedTier(-1);
    syncSpeedTierUI();
    syncPauseSettings();
  });
}
if (btnSpeedUp) {
  btnSpeedUp.addEventListener('click', () => {
    state.stepSpeedTier(1);
    syncSpeedTierUI();
    syncPauseSettings();
  });
}

function clearButtonInputs() {
  buttonInput.left = false;
  buttonInput.right = false;
  buttonInput.drift = false;
  buttonInput.brake = false;
  buttonInput.accel = false;
  [btnActLeft, btnActRight, btnActDrift, btnActBrake, btnActGas].forEach((b) => {
    if (b) b.classList.remove('is-held');
  });
}

function bindHoldButton(btn, keyName) {
  if (!btn) return;
  const setHeld = (held) => {
    buttonInput[keyName] = held;
    btn.classList.toggle('is-held', held);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (typeof btn.setPointerCapture === 'function') {
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer capture is unavailable
      }
    }
    setHeld(true);
  });
  const release = () => setHeld(false);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

bindHoldButton(btnActLeft, 'left');
bindHoldButton(btnActRight, 'right');
bindHoldButton(btnActDrift, 'drift');
bindHoldButton(btnActBrake, 'brake');
bindHoldButton(btnActGas, 'accel');
window.addEventListener('blur', clearButtonInputs);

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
    if (btnUsePowerup) {
      btnUsePowerup.classList.add('has-item');
      btnUsePowerup.textContent = `${info.icon} USE ${info.name}`;
    }
    if (hudItemQueue) {
      const below = stack.slice(0, -1).reverse().slice(0, 4).map((id) => (ITEM_TYPES[id] ? ITEM_TYPES[id].icon : ''));
      hudItemQueue.textContent = below.join('');
    }
  } else {
    hudItemIcon.textContent = '—';
    hudItemName.textContent = 'EMPTY';
    hudItemName.style.color = '';
    hudItemSlot.classList.remove('has-item');
    if (btnUsePowerup) {
      btnUsePowerup.classList.remove('has-item');
      btnUsePowerup.textContent = '⚡ USE ITEM';
    }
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
  syncDebugPanels(fpsVal);
  if (driverWarningBanner) {
    const wb = driverMonitor.warningBanner;
    driverWarningBanner.classList.toggle('hidden', !wb.active);
    if (wb.active) {
      driverWarningBanner.textContent = wb.text;
      driverWarningBanner.classList.toggle('is-warn', wb.severity === 'warn');
    }
  }
  if (driverCamNotice) {
    const cn = driverMonitor.cameraNotice;
    const visible = Boolean(cn && cn.timer > 0);
    driverCamNotice.classList.toggle('hidden', !visible);
    if (visible) {
      driverCamNotice.textContent = cn.text;
    }
  }

  if (state.mode !== lastMode) {
    lastMode = state.mode;
    syncOverlays();
  }
}

let lastTime = performance.now();
lastHudUpdateMs = lastTime;

const effectiveInput = { left: false, right: false, drift: false, brake: false, accel: false, steerValue: null };

const gestureCallbacks = {
  onPowerUp: () => {
    if (state.mode === 'playing') safeTriggerItem();
  },
  onPause: (reason) => {
    if (state.mode === 'playing') {
      driverMonitor.lastPauseReason = reason || 'PAUSED BY GESTURE.';
      state.mode = 'paused';
      syncOverlays();
    }
  },
  onToggleBbox: () => {
    state.toggleNpcBoundingBoxes();
    syncBboxButton();
  },
};

function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  fpsFrameCount++;

  if (calibrationOpen) {
    const calib = driverMonitor.updateCalibration(dt);
    if (calibStatusText) {
      calibStatusText.textContent = calib.status;
      calibStatusText.classList.toggle('is-straight', calib.straight);
    }
    if (calibPreviewFrame) calibPreviewFrame.classList.toggle('is-straight', calib.straight);
    const pct = Math.round(calib.progress * 100);
    if (calibProgressFill) calibProgressFill.style.width = `${pct}%`;
    if (calibProgressPct) calibProgressPct.textContent = `${pct}%`;
    driverMonitor.drawTrackingOverlay(calibVideoOverlay);

    if (calib.done) {
      const action = calibrationAction;
      closeCalibrationOverlay();
      if (action === 'resume') {
        driverMonitor.lastPauseReason = null;
        state.mode = 'playing';
      } else if (action === 'pause') {
        syncPauseSettings();
      } else {
        state.startGame();
      }
      syncDriverMiniPanel();
      syncOverlays();
      state.showToast('CALIBRATED · STRAIGHT LOCKED', '#39ff88', 1.6);
    }
  } else {
    driverMonitor.update(dt, state, gestureCallbacks);
  }

  // Draw live MediaPipe hand/head tracking overlays on whichever preview is visible
  if (driverMonitor.cameraActive && !calibrationOpen) {
    if (driverMiniPanel && !driverMiniPanel.classList.contains('hidden')) {
      driverMonitor.drawTrackingOverlay(driverVideoOverlay);
    }
    if (state.mode === 'start' && !driverDialogOpen && titleVideoWrap && !titleVideoWrap.classList.contains('hidden')) {
      driverMonitor.drawTrackingOverlay(titleVideoOverlay);
    }
    if (driverDialogOpen && dialogCameraPreview && !dialogCameraPreview.classList.contains('hidden')) {
      driverMonitor.drawTrackingOverlay(dialogVideoOverlay);
    }
  }

  const manualButtonSteer = buttonInput.left || buttonInput.right;
  const useGestureSteer = driverMonitor.cameraActive && driverMonitor.controlMode !== 'key' && !manualButtonSteer;
  effectiveInput.left = useGestureSteer ? driverMonitor.gestureSteer.left : (input.left || buttonInput.left);
  effectiveInput.right = useGestureSteer ? driverMonitor.gestureSteer.right : (input.right || buttonInput.right);
  effectiveInput.steerValue = useGestureSteer ? driverMonitor.gestureSteer.value : null;
  effectiveInput.drift = input.drift || buttonInput.drift;
  effectiveInput.brake = input.brake || buttonInput.brake;
  effectiveInput.accel = input.accel || buttonInput.accel;

  state.update(dt, effectiveInput);
  checkRuntimeHealth(dt);
  pipeline.tickScroll(state);
  renderer3d.render(state);
  if (!hidePipViews) {
    cornerViews.render(state);
  }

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
syncPathButton();
syncSpeedTierUI();
syncOverlays();
updateHUD(60);
requestAnimationFrame(loop);
