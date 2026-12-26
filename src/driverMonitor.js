// Driver Presence, Local Physical Feature Enrollment, Camera Gesture Controls (Hand / Head),
// Hazard Alert Warnings, and 5s / 10s Escalation Controller.
// All video processing stays strictly on-device in browser memory & localStorage.

import { VisionTrackers } from './visionTrackers.js';

const PROFILE_STORAGE_KEY = 'neon_kart_driver_profile_v1';

/**
 * Extracts a compact, local-only physical feature signature from a <video> frame:
 * - 8x8 zero-mean unit-norm luminance grid (64 floats)
 * - 4x4 normalized RGB zone means (48 floats)
 * - lumNorm for signal presence check
 */
export function extractPhysicalFeatures(source, scratchCanvas) {
  const canvas = scratchCanvas || document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const sw = source.videoWidth || source.width || 0;
  const sh = source.videoHeight || source.height || 0;
  if (sw < 8 || sh < 8) return null;

  // Upper-center head/face zone so static room background does not mask turning away
  const cropW = Math.min(sw, sh * 0.82);
  const cropH = sh * 0.72;
  const sx = (sw - cropW) * 0.5;
  const sy = sh * 0.08;
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, 16, 16);

  const img = ctx.getImageData(0, 0, 16, 16).data;

  // 8x8 max-SNR luminance grid (2x2 blocks) — preserves contrast under pure red/blue/green/violet/IR light
  const lumGrid = new Array(64);
  let lumMean = 0;
  for (let by = 0; by < 8; by++) {
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((by * 2 + dy) * 16 + (bx * 2 + dx)) * 4;
          const r = img[i];
          const g = img[i + 1];
          const b = img[i + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          sum += Math.max(r, g, b) * 0.35 + luma * 0.65;
        }
      }
      const val = sum / (4 * 255);
      lumGrid[by * 8 + bx] = val;
      lumMean += val;
    }
  }
  lumMean /= 64;

  let lumNormSq = 0;
  for (let i = 0; i < 64; i++) {
    lumGrid[i] -= lumMean;
    lumNormSq += lumGrid[i] * lumGrid[i];
  }
  const lumNorm = Math.sqrt(lumNormSq) || 1;
  for (let i = 0; i < 64; i++) lumGrid[i] = Number((lumGrid[i] / lumNorm).toFixed(4));

  // 4x4 chromaticity-normalized RGB zone averages (each channel normalized by its patch mean)
  const rgbZones = new Array(48);
  let idx = 0;
  for (let zy = 0; zy < 4; zy++) {
    for (let zx = 0; zx < 4; zx++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 4; dx++) {
          const i = ((zy * 4 + dy) * 16 + (zx * 4 + dx)) * 4;
          r += img[i];
          g += img[i + 1];
          b += img[i + 2];
        }
      }
      const patchMean = Math.max(1, (r + g + b) / 3);
      rgbZones[idx++] = Number(Math.min(1, (r / patchMean) * 0.5).toFixed(4));
      rgbZones[idx++] = Number(Math.min(1, (g / patchMean) * 0.5).toFixed(4));
      rgbZones[idx++] = Number(Math.min(1, (b / patchMean) * 0.5).toFixed(4));
    }
  }

  return {
    lumGrid,
    rgbZones,
    lumNorm: Number(lumNorm.toFixed(4)),
  };
}

export function comparePhysicalFeatures(profileA, profileB) {
  if (!profileA || !profileB || !profileA.lumGrid || !profileB.lumGrid) return 0;

  let dot = 0;
  for (let i = 0; i < 64; i++) {
    dot += profileA.lumGrid[i] * profileB.lumGrid[i];
  }
  const lumSim = Math.max(0, Math.min(1, dot));

  let rgbDist = 0;
  for (let i = 0; i < 48; i++) {
    rgbDist += Math.abs(profileA.rgbZones[i] - profileB.rgbZones[i]);
  }
  const rgbSim = Math.max(0, 1 - (rgbDist / 48) * 3.0);

  // Heavily favor spectrum-invariant luminance structure over lighting color
  return Math.max(0, Math.min(1, lumSim * 0.88 + rgbSim * 0.12));
}

/**
 * Samples the user's actual head/face color (center-upper) and background corner color
 * from the current frame so head tracking works under any lighting or monitor glow.
 */
function sampleFaceAndBgColors(data, gw, gh) {
  let fr = 0, fg = 0, fb = 0, fc = 0;
  let br = 0, bg = 0, bb = 0, bc = 0;
  for (let y = 0; y < gh; y++) {
    const ny = y / (gh - 1);
    for (let x = 0; x < gw; x++) {
      const nx = x / (gw - 1);
      const i = (y * gw + x) * 4;
      if (nx >= 0.36 && nx <= 0.64 && ny >= 0.18 && ny <= 0.50) {
        fr += data[i]; fg += data[i + 1]; fb += data[i + 2]; fc++;
      } else if ((nx <= 0.14 || nx >= 0.86) && ny <= 0.36) {
        br += data[i]; bg += data[i + 1]; bb += data[i + 2]; bc++;
      }
    }
  }
  return {
    faceRgb: fc > 0 ? [fr / fc, fg / fc, fb / fc] : null,
    bgRgb: bc > 0 ? [br / bc, bg / bc, bb / bc] : null,
  };
}

/**
 * Hybrid adaptive color + foreground + motion tracker on a mirrored 48x36 frame:
 * - Head tracking uses enrolled face color + background separation + skin + motion
 *   so it works reliably under neon monitor glow, dim rooms, and any skin tone.
 * - Hand tracking distinguishes horizontal handlebar motion (vertical axis) from
 *   steering-wheel rotation (column axis 0°-45° from horizontal).
 */
function analyzeGestureFrame(videoEl, gestureCanvas, prevLuma, colorRef = null) {
  const gw = 48;
  const gh = 36;
  gestureCanvas.width = gw;
  gestureCanvas.height = gh;
  const ctx = gestureCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const sw = videoEl.videoWidth || 0;
  const sh = videoEl.videoHeight || 0;
  if (sw < 8 || sh < 8) return null;

  // Mirror horizontally so moving your head/hands left moves left on screen
  ctx.save();
  ctx.translate(gw, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, 0, 0, sw, sh, 0, 0, gw, gh);
  ctx.restore();

  const data = ctx.getImageData(0, 0, gw, gh).data;
  const totalPixels = gw * gh;
  const nextLuma = new Uint8Array(totalPixels);
  const sampledColors = colorRef ? colorRef : sampleFaceAndBgColors(data, gw, gh);
  const faceRgb = sampledColors.faceRgb;
  const bgRgb = sampledColors.bgRgb;

  let headSumX = 0;
  let headSumY = 0;
  let headWeight = 0;
  let headLeftLuma = 0;
  let headRightLuma = 0;
  let headLeftCount = 0;
  let headRightCount = 0;
  let torsoPresence = 0;
  let eyeBandMotion = 0;
  let eyeBandPixels = 0;

  // Left & right hand zones (covers both steering-wheel tilt and horizontal handlebar rotation)
  let leftSumX = 0;
  let leftSumY = 0;
  let leftWeight = 0;
  let rightSumX = 0;
  let rightSumY = 0;
  let rightWeight = 0;
  let leftUpperCount = 0;
  let rightUpperCount = 0;
  let lowerPushCount = 0;

  const bgIntensity = bgRgb
    ? Math.max(bgRgb[0], bgRgb[1], bgRgb[2]) * 0.4 +
      (0.299 * bgRgb[0] + 0.587 * bgRgb[1] + 0.114 * bgRgb[2]) * 0.6
    : null;

  for (let y = 0; y < gh; y++) {
    const ny = y / (gh - 1);
    for (let x = 0; x < gw; x++) {
      const nx = x / (gw - 1);
      const pIdx = y * gw + x;
      const i = pIdx * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      // Max-channel + luminance intensity works evenly across red/green/blue/violet/IR monochrome light
      const intensity = Math.max(r, g, b) * 0.4 + luma * 0.6;
      nextLuma[pIdx] = intensity;

      const motion = prevLuma ? Math.abs(intensity - prevLuma[pIdx]) : 0;
      const hasMotion = motion > 12;

      // Local spatial edge energy (spectrum-independent structure signal)
      let edgeEnergy = 0;
      if (x > 0) {
        edgeEnergy += Math.abs(intensity - nextLuma[pIdx - 1]);
      }
      if (y > 0) {
        edgeEnergy += Math.abs(intensity - nextLuma[pIdx - gw]);
      }
      const hasEdge = edgeEnergy > 24;

      // Broad YCbCr skin detector (optional boost, never a prerequisite)
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const isSkin = intensity > 28 && cb >= 70 && cb <= 138 && cr >= 125 && cr <= 185;

      // Adaptive face-color match & spectrum-invariant background separation
      let matchesFace = false;
      if (faceRgb) {
        const dFace = Math.abs(r - faceRgb[0]) + Math.abs(g - faceRgb[1]) + Math.abs(b - faceRgb[2]);
        matchesFace = dFace < 95;
      }
      let isForeground = false;
      if (bgRgb) {
        const dBgRgb = Math.abs(r - bgRgb[0]) + Math.abs(g - bgRgb[1]) + Math.abs(b - bgRgb[2]);
        const dBgInt = bgIntensity !== null ? Math.abs(intensity - bgIntensity) : 0;
        isForeground = dBgRgb > 54 || dBgInt > 24;
      }

      if (nx >= 0.10 && nx <= 0.90 && ny >= 0.02 && ny <= 0.78) {
        const headW =
          (isForeground ? 1.5 : 0) +
          (hasEdge ? 0.95 : 0) +
          (hasMotion ? 1.1 : 0) +
          (matchesFace ? 1.1 : 0) +
          (isSkin ? 0.65 : 0);
        if (headW >= 1.1) {
          headSumX += nx * headW;
          headSumY += ny * headW;
          headWeight += headW;
        }
      }

      // Upper-center intensity balance for in-place head turns (works at any angle/clothes/spectrum)
      if (nx >= 0.22 && nx <= 0.78 && ny >= 0.08 && ny <= 0.64) {
        if (nx < 0.5) {
          headLeftLuma += intensity;
          headLeftCount += 1;
        } else {
          headRightLuma += intensity;
          headRightCount += 1;
        }
      }
      // Eye-band rapid motion check (detects fast darting eye movements while head is steady)
      if (nx >= 0.30 && nx <= 0.70 && ny >= 0.20 && ny <= 0.40) {
        eyeBandMotion += motion;
        eyeBandPixels += 1;
      }
      // Typical clothes / torso foreground contrast in lower-center
      if (nx >= 0.20 && nx <= 0.80 && ny >= 0.55 && ny <= 0.96 && (isForeground || hasEdge || hasMotion || intensity > 26)) {
        torsoPresence += 1;
      }

      // Spectrum-invariant hand weight: background diff + edge energy + motion (+ optional color/skin boost)
      const handW =
        (isForeground ? 1.15 : 0) +
        (hasEdge ? 0.75 : 0) +
        (hasMotion ? 1.5 : 0) +
        (matchesFace ? 0.45 : 0) +
        (isSkin ? 0.4 : 0);
      if (handW <= 0 || ny < 0.12) continue;

      if (nx < 0.48) {
        leftSumX += nx * handW;
        leftSumY += ny * handW;
        leftWeight += handW;
        if (ny < 0.36) leftUpperCount += handW;
      } else if (nx > 0.52) {
        rightSumX += nx * handW;
        rightSumY += ny * handW;
        rightWeight += handW;
        if (ny < 0.36) rightUpperCount += handW;
      }

      if (ny > 0.72) {
        lowerPushCount += handW;
      }
    }
  }

  const leftAvgLuma = headLeftCount > 0 ? headLeftLuma / headLeftCount : 0;
  const rightAvgLuma = headRightCount > 0 ? headRightLuma / headRightCount : 0;
  const headTurnBias = (rightAvgLuma - leftAvgLuma) / 255;
  const eyeBandFlux = eyeBandPixels > 0 ? eyeBandMotion / (eyeBandPixels * 255) : 0;

  return {
    nextLuma,
    sampledColors,
    headX: headWeight > 6 ? headSumX / headWeight : null,
    headY: headWeight > 6 ? headSumY / headWeight : null,
    headArea: headWeight / (totalPixels * 2.0),
    headTurnBias,
    eyeBandFlux,
    humanDetected: headWeight >= 14 || (headWeight >= 6 && torsoPresence >= 35),
    leftX: leftWeight > 6 ? leftSumX / leftWeight : null,
    leftY: leftWeight > 6 ? leftSumY / leftWeight : null,
    rightX: rightWeight > 6 ? rightSumX / rightWeight : null,
    rightY: rightWeight > 6 ? rightSumY / rightWeight : null,
    leftWeight,
    rightWeight,
    bothHandsUp: leftUpperCount >= 9 && rightUpperCount >= 9,
    handsPushedDown:
      lowerPushCount >= 22 &&
      leftWeight > 6 &&
      rightWeight > 6 &&
      leftSumY / leftWeight > 0.62 &&
      rightSumY / rightWeight > 0.62,
  };
}

/**
 * Renders a 5-second looping example animation at the live display frame rate
 * showing either HAND (wheel/handlebar) or HEAD gesture cues.
 */
export function renderGestureDemo(canvas, mode, timeSec, fps = 60) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const t = ((timeSec % 5.0) + 5.0) % 5.0; // 5-second loop
  const cx = w * 0.5;
  const cy = h * 0.52;

  ctx.clearRect(0, 0, w, h);

  // Dark synthwave stage
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#09041d');
  bg.addColorStop(1, '#04020d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(0, 245, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1, 1, w - 2, h - 2);

  let label = '';
  let accent = '#00f5ff';

  if (mode === 'hand') {
    let angle = 0;
    let yOff = 0;
    let pushL = 0;
    let pushR = 0;
    if (t < 1.4) {
      const p = Math.sin((t / 1.4) * Math.PI);
      angle = -0.55 * p;
      pushR = 5 * p;
      label = 'ROTATE / PUSH LEFT → STEER LEFT';
      accent = '#00f5ff';
    } else if (t < 2.8) {
      const p = Math.sin(((t - 1.4) / 1.4) * Math.PI);
      angle = 0.55 * p;
      pushL = 5 * p;
      label = 'ROTATE / PUSH RIGHT → STEER RIGHT';
      accent = '#00f5ff';
    } else if (t < 3.9) {
      const p = Math.sin(((t - 2.8) / 1.1) * Math.PI);
      yOff = -28 * p;
      label = 'BOTH HANDS UP → ⚡ POWER-UP';
      accent = '#ffd43b';
    } else {
      const p = Math.sin(((t - 3.9) / 1.1) * Math.PI);
      yOff = 24 * p;
      label = 'PUSH HANDS DOWN → ⏸ PAUSE';
      accent = '#ff2bd6';
    }

    ctx.save();
    ctx.translate(cx, cy + yOff);
    ctx.rotate(angle);

    // Steering wheel / handlebar axis ring + bar
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.lineTo(42, 0);
    ctx.stroke();

    // Left & Right hands (gripping wheel or handlebar)
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-40, 0, 9 + pushL * 0.4, 0, Math.PI * 2);
    ctx.arc(40, 0, 9 + pushR * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // HEAD mode 5-second cycle
    let headDx = 0;
    let headDy = 0;
    let headScale = 1.0;
    let gazeX = 0;

    if (t < 1.15) {
      const p = Math.sin((t / 1.15) * Math.PI);
      headDx = -16 * p;
      gazeX = -6 * p;
      label = 'TURN HEAD LEFT → STEER LEFT';
      accent = '#00f5ff';
    } else if (t < 2.3) {
      const p = Math.sin(((t - 1.15) / 1.15) * Math.PI);
      headDx = 16 * p;
      gazeX = 6 * p;
      label = 'TURN HEAD RIGHT → STEER RIGHT';
      accent = '#00f5ff';
    } else if (t < 3.2) {
      const p = Math.sin(((t - 2.3) / 0.9) * Math.PI);
      headDy = -16 * p;
      label = 'CHIN / HEAD UP → ⚡ POWER-UP';
      accent = '#ffd43b';
    } else if (t < 4.1) {
      const p = Math.sin(((t - 3.2) / 0.9) * Math.PI);
      headScale = 1.0 - 0.28 * p;
      label = 'LEAN HEAD BACK → ⏸ PAUSE';
      accent = '#ff2bd6';
    } else {
      const p = Math.sin(((t - 4.1) / 0.9) * Math.PI);
      headDy = 16 * p;
      label = 'NOD HEAD DOWN → ☐ TOGGLE BOXES';
      accent = '#39ff88';
    }

    ctx.save();
    ctx.translate(cx + headDx, cy + headDy);
    ctx.scale(headScale, headScale);

    // Stylized head & shoulders silhouette
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(0, 245, 255, 0.12)';
    ctx.beginPath();
    ctx.ellipse(0, -2, 22, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes showing yaw direction
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-8 + gazeX, -5, 3, 0, Math.PI * 2);
    ctx.arc(8 + gazeX, -5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Chin/nose direction indicator
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gazeX, -1);
    ctx.lineTo(gazeX, 8);
    ctx.stroke();
    ctx.restore();
  }

  // Header & live FPS + 5s progress bar
  ctx.fillStyle = accent;
  ctx.font = '700 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, 16);

  ctx.fillStyle = 'rgba(215, 228, 255, 0.65)';
  ctx.font = '700 9px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${t.toFixed(1)}s / 5.0s`, 8, h - 10);
  ctx.textAlign = 'right';
  ctx.fillText(`${fps} FPS`, w - 8, h - 10);

  // 5-second progress track
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(8, h - 5, w - 16, 3);
  ctx.fillStyle = accent;
  ctx.fillRect(8, h - 5, ((w - 16) * t) / 5.0, 3);
}

function createAxisPulse() {
  return { phase: 'neutral', fired: false, lockTimer: 0, lockDir: null, age: 0 };
}

/**
 * Tracks both strong peak excursions AND back-and-forth return-to-neutral pulses
 * on a signed axis (e.g., UP -> neutral, DOWN -> neutral). After firing or returning
 * from one direction, locks out the opposite direction briefly so returning to the
 * starting position never triggers the opposite action.
 */
function stepAxisPulse(pulse, val, dt, cfg) {
  const {
    negEnter,
    negPeak,
    negReturn,
    posEnter,
    posPeak,
    posReturn,
    lockSec = 0.55,
    maxPulseSec = 1.6,
  } = cfg;

  if (pulse.lockTimer > 0) {
    pulse.lockTimer = Math.max(0, pulse.lockTimer - dt);
    if (pulse.lockTimer === 0) pulse.lockDir = null;
  }

  if (pulse.phase === 'neutral') {
    if (val <= negEnter && pulse.lockDir !== 'neg') {
      pulse.phase = 'neg';
      pulse.fired = false;
      pulse.age = 0;
      if (val <= negPeak) {
        pulse.fired = true;
        pulse.lockDir = 'pos';
        pulse.lockTimer = lockSec;
        return 'neg';
      }
    } else if (val >= posEnter && pulse.lockDir !== 'pos') {
      pulse.phase = 'pos';
      pulse.fired = false;
      pulse.age = 0;
      if (val >= posPeak) {
        pulse.fired = true;
        pulse.lockDir = 'neg';
        pulse.lockTimer = lockSec;
        return 'pos';
      }
    }
    return null;
  }

  pulse.age += dt;

  if (pulse.phase === 'neg') {
    if (!pulse.fired && val <= negPeak) {
      pulse.fired = true;
      pulse.lockDir = 'pos';
      pulse.lockTimer = lockSec;
      return 'neg';
    }
    if (val >= negReturn) {
      const shouldFire = !pulse.fired && pulse.age <= maxPulseSec;
      pulse.phase = 'neutral';
      pulse.fired = false;
      pulse.age = 0;
      pulse.lockDir = 'pos';
      pulse.lockTimer = lockSec;
      return shouldFire ? 'neg' : null;
    }
    if (pulse.age > maxPulseSec) {
      pulse.phase = 'neutral';
      pulse.fired = false;
      pulse.age = 0;
    }
    return null;
  }

  // pulse.phase === 'pos'
  if (!pulse.fired && val >= posPeak) {
    pulse.fired = true;
    pulse.lockDir = 'neg';
    pulse.lockTimer = lockSec;
    return 'pos';
  }
  if (val <= posReturn) {
    const shouldFire = !pulse.fired && pulse.age <= maxPulseSec;
    pulse.phase = 'neutral';
    pulse.fired = false;
    pulse.age = 0;
    pulse.lockDir = 'neg';
    pulse.lockTimer = lockSec;
    return shouldFire ? 'pos' : null;
  }
  if (pulse.age > maxPulseSec) {
    pulse.phase = 'neutral';
    pulse.fired = false;
    pulse.age = 0;
  }
  return null;
}

export class DriverMonitor {
  constructor(sound) {
    this.sound = sound;
    this.scratchCanvas = document.createElement('canvas');
    this.gestureCanvas = document.createElement('canvas');
    this.vision = new VisionTrackers();
    this.lastTrackOverlay = null;
    this.barYawDeg = 0;
    this.screenWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    this.screenHeight = typeof window !== 'undefined' ? window.innerHeight : 720;
    this.screenAspect = this.screenWidth / Math.max(1, this.screenHeight);
    this.screenDpr = 1;

    this.enabled = false;
    this.cameraActive = false;
    this.controlMode = 'key'; // 'key' | 'hand' | 'head'
    this.stream = null;
    this.videoEl = null;

    this.storedProfile = this.loadProfile();

    // Live telemetry
    this.matchScore = 1.0;
    this.isLooking = true;
    this.sampleAccum = 0;
    this.lastVideoTime = -1;
    this.gestureFps = 0;
    this.gestureFrameCount = 0;
    this.gestureFpsAccum = 0;
    this.maxTelemetryFrames = 30;
    this.frameDtSamples = [];
    this.fbInferenceSamples = [];
    this.lastInferenceMs = 0;
    this.lastTelemetryTextMs = 0;
    this.lastBgFaceCheckMs = 0;
    this.lastBgFaceEngaged = true;

    // Gesture calibration & live outputs
    this.gestureBaseline = null;
    this.colorRef = null;
    this.prevGestureLuma = null;
    this.smoothedHandSteer = 0;
    this.smoothedHeadSteer = 0;
    this.regripHoldTimer = 0;
    this.hadTwoHands = false;
    this.oneHandHoldTimer = 0;
    this.headBackHold = 0;
    this.handVertPulse = createAxisPulse();
    this.headVertPulse = createAxisPulse();
    this.headBackPulse = { active: false, hold: 0, age: 0 };
    this.lastHumanDetected = true;
    this.gestureSteer = { left: false, right: false, value: 0 };
    this.gestureCooldowns = { powerup: 0, pause: 0, bbox: 0 };
    this.lastGestureLabel = '';
    this.detectedHandCount = 0;
    this.noHandsTimer = 0;

    // Straight-pose start calibration state
    this.calibrating = false;
    this.calibrationHoldSec = 0.8;
    this.calibrationProgress = 0;
    this.calibrationIsStraight = false;
    this.calibrationStatus = '';
    this.calibrationSamples = [];
    this.calibratedMode = null;

    // Warning & 5s / 10s timeout state
    this.unresponsiveTimer = 0;
    this.consecutiveTimeouts = 0; // 1 => camera off & revert to key; 2 => post-10s check -> pause or gameover
    this.postTenSecActive = false;
    this.postTenSecTimer = 0;
    this.tenSecCollisionBaseline = -1;
    this.warningBanner = { active: false, text: '', severity: 'warn', hazard: null };
    this.cameraNotice = { text: '', timer: 0 };
    this.lastBeepTime = -10;
    this.statusLabel = 'CAM OFF';
    this.metricsLabel = '';
    this.lastPauseReason = null;
    this.lastRoundEndReason = null;
  }

  loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  saveProfile(features) {
    const profile = {
      version: 1,
      source: 'camera',
      enrolledAt: new Date().toISOString(),
      features,
    };
    this.storedProfile = profile;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota error
    }
    return profile;
  }

  setViewportMetrics(width, height, dpr = 1) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
    this.screenWidth = width;
    this.screenHeight = height;
    this.screenAspect = width / Math.max(1, height);
    this.screenDpr = Math.max(1, Math.min(2, dpr || 1));
    this.vision.setScreenAspect(this.screenAspect);
  }

  syncOverlayCanvas(canvas) {
    if (!canvas) return;
    const cssW = canvas.clientWidth || canvas.width || 160;
    const cssH = canvas.clientHeight || canvas.height || 120;
    if (cssW <= 0 || cssH <= 0) return;
    const rawW = cssW * this.screenDpr;
    const rawH = cssH * this.screenDpr;
    const longEdge = Math.max(rawW, rawH);
    const scale = longEdge > 640 ? 640 / longEdge : longEdge < 64 ? 64 / Math.max(1, longEdge) : 1;
    const targetW = Math.max(1, Math.round(rawW * scale));
    const targetH = Math.max(1, Math.round(rawH * scale));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  recordFrameDt(dt) {
    if (dt <= 0) return;
    this.frameDtSamples.push(dt);
    if (this.frameDtSamples.length > this.maxTelemetryFrames) {
      this.frameDtSamples.shift();
    }
    let dtSum = 0;
    for (let i = 0; i < this.frameDtSamples.length; i++) {
      dtSum += this.frameDtSamples[i];
    }
    if (dtSum > 0) {
      this.gestureFps = Math.round(this.frameDtSamples.length / dtSum);
    }
  }

  recordFallbackInference(ms) {
    this.fbInferenceSamples.push(ms);
    if (this.fbInferenceSamples.length > this.maxTelemetryFrames) {
      this.fbInferenceSamples.shift();
    }
    let sum = 0;
    for (let i = 0; i < this.fbInferenceSamples.length; i++) {
      sum += this.fbInferenceSamples[i];
    }
    this.lastInferenceMs = sum / this.fbInferenceSamples.length;
  }

  recenterBaseline() {
    this.gestureBaseline = null;
    this.smoothedHandSteer = 0;
    this.smoothedHeadSteer = 0;
    this.headBackHold = 0;
    this.handVertPulse = createAxisPulse();
    this.headVertPulse = createAxisPulse();
    this.headBackPulse = { active: false, hold: 0, age: 0 };
    this.regripHoldTimer = 0;
    this.hadTwoHands = false;
    this.oneHandHoldTimer = 0;
    this.barYawDeg = 0;
    this.lastGestureLabel = '';
    this.lastTrackOverlay = null;
    this.gestureSteer.left = false;
    this.gestureSteer.right = false;
    this.gestureSteer.value = 0;
    this.detectedHandCount = 0;
    this.noHandsTimer = 0;
    this.frameDtSamples = [];
    this.fbInferenceSamples = [];
    this.lastTelemetryTextMs = 0;
    this.metricsLabel = '';
    this.lastBgFaceCheckMs = 0;
    this.lastBgFaceEngaged = true;
  }

  needsCalibration() {
    return this.cameraActive && (this.controlMode === 'hand' || this.controlMode === 'head');
  }

  beginCalibration() {
    this.calibrating = true;
    this.calibrationProgress = 0;
    this.calibrationIsStraight = false;
    this.calibrationSamples = [];
    this.calibrationStatus =
      this.controlMode === 'hand'
        ? 'Show both hands level & straight ahead'
        : 'Look straight ahead with your head level';
    this.smoothedHandSteer = 0;
    this.smoothedHeadSteer = 0;
    this.gestureSteer.left = false;
    this.gestureSteer.right = false;
    this.gestureSteer.value = 0;
    this.detectedHandCount = 0;
    this.noHandsTimer = 0;
    this.frameDtSamples = [];
    this.fbInferenceSamples = [];
    this.lastTelemetryTextMs = 0;
    this.metricsLabel = '';
    this.lastBgFaceCheckMs = 0;
    this.lastBgFaceEngaged = true;
  }

  cancelCalibration() {
    this.calibrating = false;
    this.calibrationProgress = 0;
    this.calibrationIsStraight = false;
    this.calibrationSamples = [];
    this.calibrationStatus = '';
  }

  /**
   * Evaluates whether the player's hands or head are currently straight/level,
   * accumulates samples while straight, and locks the averaged neutral baseline
   * after holding straight for `calibrationHoldSec`.
   */
  updateCalibration(dt) {
    if (!this.calibrating || !this.cameraActive || this.controlMode === 'key') {
      return { done: true, straight: true, progress: 1, status: '' };
    }
    if (!this.videoEl || this.videoEl.readyState < 2) {
      this.calibrationIsStraight = false;
      this.calibrationStatus = 'Waiting for camera feed...';
      return { done: false, straight: false, progress: this.calibrationProgress, status: this.calibrationStatus };
    }

    const clampedDt = Math.min(Math.max(dt || 0.016, 0.001), 0.08);
    let straight = false;
    let status = '';
    let sample = null;

    if (this.vision.status === 'ready') {
      const nowMs = performance.now();

      if (this.controlMode === 'hand') {
        const res = this.vision.detectHands(this.videoEl, nowMs);
        const left = res && res.left;
        const right = res && res.right;
        this.lastTrackOverlay = {
          kind: 'hand',
          left: left || null,
          right: right || null,
          modeLabel: 'CALIB',
          steer: 0,
        };

        if (!left && !right) {
          status = 'Show both hands in the camera view';
        } else if (!left || !right) {
          status = 'Show both hands — only 1 hand detected';
        } else {
          const aspectScale = res.aspectScale || 1;
          const rawSpanX = right.mx - left.mx;
          const dy = right.my - left.my;
          const barDepth = (left.palmSpan - right.palmSpan) / Math.max(0.04, left.palmSpan + right.palmSpan);
          const zDiff = right.mz - left.mz;
          const wheelAngle = Math.atan2(dy, Math.max(0.06, rawSpanX * aspectScale));
          const angleDeg = (wheelAngle * 180) / Math.PI;
          const absAngleDeg = Math.abs(angleDeg);

          if (rawSpanX < 0.14) {
            status = 'Spread both hands slightly wider';
          } else if (absAngleDeg > 12) {
            status =
              dy > 0
                ? 'Level your hands (raise right hand slightly)'
                : 'Level your hands (raise left hand slightly)';
          } else if (Math.abs(barDepth) > 0.18 || Math.abs(zDiff) > 0.14) {
            status = 'Hold both hands at the same distance';
          } else {
            straight = true;
            status = 'Hands straight! Hold steady...';
            sample = {
              kind: 'mlHand',
              spanX: Math.max(0.14, rawSpanX),
              dy,
              wheelAngle,
              barDepth,
              zDiff,
              midX: (left.mx + right.mx) * 0.5,
              avgY: (left.my + right.my) * 0.5,
            };
          }
        }
      } else {
        const face = this.vision.detectFace(this.videoEl, nowMs);
        this.lastTrackOverlay = {
          kind: 'head',
          face: face && face.detected ? face : null,
          steer: 0,
        };

        if (!face || !face.detected) {
          status = 'Center your face in the camera view';
        } else if (Math.abs(face.yawProxy) > 0.12) {
          status = face.yawProxy > 0 ? 'Turn your head slightly left' : 'Turn your head slightly right';
        } else if (Math.abs(face.rollProxy) > 0.12) {
          status = face.rollProxy > 0 ? 'Level your head (tilt slightly left)' : 'Level your head (tilt slightly right)';
        } else {
          straight = true;
          status = 'Head straight! Hold steady...';
          sample = {
            kind: 'mlHead',
            yawProxy: face.yawProxy,
            rollProxy: face.rollProxy,
            pitchProxy: face.pitchProxy,
            faceScale: face.faceScale,
          };
        }
      }
    } else {
      // Pixel-heuristic fallback calibration when ML models are loading or offline
      const snap = analyzeGestureFrame(this.videoEl, this.gestureCanvas, this.prevGestureLuma, this.colorRef);
      if (snap) {
        if (!this.colorRef && snap.sampledColors) this.colorRef = snap.sampledColors;
        this.prevGestureLuma = snap.nextLuma;

        if (this.controlMode === 'hand') {
          const hasBoth = snap.leftY !== null && snap.rightY !== null;
          this.lastTrackOverlay = {
            kind: 'hand',
            left: snap.leftX !== null && snap.leftY !== null ? { mx: snap.leftX, my: snap.leftY } : null,
            right: snap.rightX !== null && snap.rightY !== null ? { mx: snap.rightX, my: snap.rightY } : null,
            modeLabel: 'CALIB',
            steer: 0,
          };
          if (!hasBoth) {
            status = 'Show both hands in the camera view';
          } else {
            const dy = snap.leftY - snap.rightY;
            const totalW = snap.leftWeight + snap.rightWeight;
            const bal = totalW > 12 ? (snap.leftWeight - snap.rightWeight) / totalW : 0;
            if (Math.abs(dy) > 0.1) {
              status = 'Level your hands horizontally';
            } else if (Math.abs(bal) > 0.3) {
              status = 'Hold both hands evenly';
            } else {
              straight = true;
              status = 'Hands straight! Hold steady...';
              sample = {
                kind: 'fbHand',
                handTilt: dy,
                handSizeBal: bal,
                handsMidX: (snap.leftX + snap.rightX) * 0.5,
                handAvgY: (snap.leftY + snap.rightY) * 0.5,
              };
            }
          }
        } else {
          this.lastTrackOverlay = {
            kind: 'head',
            face:
              snap.headX !== null && snap.headY !== null
                ? { detected: true, noseX: snap.headX, noseY: snap.headY }
                : null,
            steer: 0,
          };
          if (!snap.humanDetected || snap.headX === null) {
            status = 'Center your face in the camera view';
          } else if (Math.abs(snap.headX - 0.5) > 0.16) {
            status = snap.headX > 0.5 ? 'Move head slightly left' : 'Move head slightly right';
          } else if (Math.abs(snap.headTurnBias || 0) > 0.12) {
            status = 'Look straight at the camera';
          } else {
            straight = true;
            status = 'Head straight! Hold steady...';
            sample = {
              kind: 'fbHead',
              headX: snap.headX,
              headY: snap.headY ?? 0.45,
              headArea: Math.max(0.03, snap.headArea),
              headTurnBias: snap.headTurnBias || 0,
            };
          }
        }
      } else {
        status = 'Waiting for camera frame...';
      }
    }

    this.calibrationIsStraight = straight;
    this.calibrationStatus = status;

    if (straight && sample) {
      this.calibrationSamples.push(sample);
      this.calibrationProgress = Math.min(1, this.calibrationProgress + clampedDt / this.calibrationHoldSec);
    } else {
      this.calibrationProgress = Math.max(0, this.calibrationProgress - clampedDt * 1.4);
      if (this.calibrationProgress <= 0) {
        this.calibrationSamples = [];
      }
    }

    if (this.calibrationProgress >= 1 && this.calibrationSamples.length > 0) {
      const avg = (key) => {
        let sum = 0;
        for (const s of this.calibrationSamples) sum += s[key] || 0;
        return sum / this.calibrationSamples.length;
      };
      const kind = this.calibrationSamples[0].kind;
      if (kind === 'mlHand') {
        this.gestureBaseline = {
          ...(this.gestureBaseline || {}),
          mlHand: {
            spanX: Math.max(0.14, avg('spanX')),
            dy: avg('dy'),
            wheelAngle: avg('wheelAngle'),
            barDepth: avg('barDepth'),
            zDiff: avg('zDiff'),
            midX: avg('midX'),
            avgY: avg('avgY'),
          },
        };
      } else if (kind === 'mlHead') {
        this.gestureBaseline = {
          ...(this.gestureBaseline || {}),
          mlHead: {
            yawProxy: avg('yawProxy'),
            rollProxy: avg('rollProxy'),
            pitchProxy: avg('pitchProxy'),
            faceScale: Math.max(0.02, avg('faceScale')),
          },
        };
      } else if (kind === 'fbHand') {
        this.gestureBaseline = {
          ...(this.gestureBaseline || {}),
          handTilt: avg('handTilt'),
          handSizeBal: avg('handSizeBal'),
          handsMidX: avg('handsMidX'),
          handAvgY: avg('handAvgY'),
        };
      } else if (kind === 'fbHead') {
        this.gestureBaseline = {
          ...(this.gestureBaseline || {}),
          headX: avg('headX'),
          headY: avg('headY'),
          headArea: Math.max(0.03, avg('headArea')),
          headTurnBias: avg('headTurnBias'),
        };
      }

      this.smoothedHandSteer = 0;
      this.smoothedHeadSteer = 0;
      this.gestureSteer.left = false;
      this.gestureSteer.right = false;
      this.gestureSteer.value = 0;
      this.barYawDeg = 0;
      this.calibratedMode = this.controlMode;
      this.calibrating = false;
      this.calibrationProgress = 1;
      this.calibrationIsStraight = true;
      this.calibrationStatus = 'Straight pose locked!';
      this.calibrationSamples = [];
      return { done: true, straight: true, progress: 1, status: this.calibrationStatus };
    }

    return {
      done: false,
      straight,
      progress: this.calibrationProgress,
      status: this.calibrationStatus,
    };
  }

  setControlMode(mode) {
    if (!this.cameraActive && mode !== 'key') {
      this.controlMode = 'key';
      this.recenterBaseline();
      return 'key';
    }
    if (mode === 'hand' || mode === 'head' || mode === 'key') {
      this.controlMode = mode;
      this.recenterBaseline();
      // Recalibrate neutral gesture baseline & face/background color reference for pixel fallback
      if (this.cameraActive && this.videoEl && this.videoEl.readyState >= 2 && this.vision.status !== 'ready') {
        const snap = analyzeGestureFrame(this.videoEl, this.gestureCanvas, null, null);
        if (snap) {
          this.colorRef = snap.sampledColors;
          this.prevGestureLuma = snap.nextLuma;
          const totalW = snap.leftWeight + snap.rightWeight;
          this.gestureBaseline = {
            headX: snap.headX ?? 0.5,
            headY: snap.headY ?? 0.45,
            headArea: Math.max(0.03, snap.headArea),
            headTurnBias: snap.headTurnBias || 0,
            handTilt: snap.leftY !== null && snap.rightY !== null ? snap.leftY - snap.rightY : 0,
            handSizeBal: totalW > 12 ? (snap.leftWeight - snap.rightWeight) / totalW : 0,
            handsMidX: snap.leftX !== null && snap.rightX !== null ? (snap.leftX + snap.rightX) * 0.5 : 0.5,
          };
        }
      }
    }
    return this.controlMode;
  }

  /**
   * Wait until a <video> element has decoded at least one frame (readyState >= 2 && videoWidth > 0).
   */
  waitForVideoFrame(videoEl, timeoutMs = 1500) {
    if (!videoEl) return Promise.resolve(false);
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        videoEl.removeEventListener('loadeddata', onReady);
        videoEl.removeEventListener('canplay', onReady);
        clearTimeout(timer);
        resolve(ok);
      };
      const onReady = () => {
        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) done(true);
      };
      const timer = setTimeout(() => done(videoEl.readyState >= 2 && videoEl.videoWidth > 0), timeoutMs);
      videoEl.addEventListener('loadeddata', onReady);
      videoEl.addEventListener('canplay', onReady);
    });
  }

  /**
   * Request webcam access (or reuse an already-live stream), attach to video element,
   * and optionally enroll live features + gesture baseline once a frame is decoded.
   */
  async startCamera(videoEl, { enrollNow = false, reuseStream = true } = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera API not supported in this browser.');
    }

    const prevVideoEl = this.videoEl;
    const targetVideoEl = videoEl || this.videoEl;

    if (prevVideoEl && prevVideoEl !== targetVideoEl) {
      prevVideoEl.srcObject = null;
    }
    this.videoEl = targetVideoEl;

    const hasLiveTrack =
      reuseStream &&
      this.stream &&
      this.stream.getVideoTracks().some((t) => t.readyState === 'live');

    let stream = hasLiveTrack ? this.stream : null;
    if (!stream) {
      this.stopCamera();
      this.videoEl = targetVideoEl;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 320 },
            height: { ideal: 240 },
            frameRate: { ideal: 120, min: 30 },
          },
          audio: false,
        });
      } catch (err) {
        if (err && err.name === 'OverconstrainedError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw err;
        }
      }
      this.stream = stream;
      const [track] = stream.getVideoTracks();
      if (track && typeof track.applyConstraints === 'function') {
        track
          .applyConstraints({
            advanced: [{ whiteBalanceMode: 'continuous', exposureMode: 'continuous' }],
          })
          .catch(() => {});
      }
    }

    if (this.videoEl) {
      if (this.videoEl.srcObject !== stream) {
        this.videoEl.srcObject = stream;
      }
      await this.videoEl.play().catch(() => {});
    }

    this.cameraActive = true;
    this.enabled = true;
    this.isLooking = true;
    this.unresponsiveTimer = 0;
    this.consecutiveTimeouts = 0;
    this.postTenSecActive = false;
    this.postTenSecTimer = 0;
    this.statusLabel = this.vision.status === 'loading' ? 'LOADING AI TRACKER...' : 'LIVE CAM ACTIVE';

    // Non-blocking ML landmarker load; once ready, recalibrate neutral baseline cleanly
    this.vision.ensureLoaded().then((ok) => {
      if (ok && this.cameraActive) {
        this.recenterBaseline();
      }
    });

    if (enrollNow && this.videoEl) {
      await this.waitForVideoFrame(this.videoEl);
      const features = extractPhysicalFeatures(this.videoEl, this.scratchCanvas);
      if (features) {
        this.saveProfile(features);
      }
      const snap = analyzeGestureFrame(this.videoEl, this.gestureCanvas, null, null);
      if (snap) {
        this.colorRef = snap.sampledColors;
        this.prevGestureLuma = snap.nextLuma;
        const totalW = snap.leftWeight + snap.rightWeight;
        this.gestureBaseline = {
          headX: snap.headX ?? 0.5,
          headY: snap.headY ?? 0.45,
          headArea: Math.max(0.03, snap.headArea),
          headTurnBias: snap.headTurnBias || 0,
          handTilt: snap.leftY !== null && snap.rightY !== null ? snap.leftY - snap.rightY : 0,
          handSizeBal: totalW > 12 ? (snap.leftWeight - snap.rightWeight) / totalW : 0,
          handsMidX: snap.leftX !== null && snap.rightX !== null ? (snap.leftX + snap.rightX) * 0.5 : 0.5,
        };
      }
    }
    return true;
  }

  stopCamera({ revertToKey = true } = {}) {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    this.cameraActive = false;
    this.gestureSteer.left = false;
    this.gestureSteer.right = false;
    if (revertToKey) {
      this.controlMode = 'key';
    }
  }

  detectUpcomingHazard(state) {
    const p = state.player;
    let closest = null;

    for (const b of state.barriers) {
      if (b.destroyed) continue;
      const relZ = b.z - p.z;
      if (relZ > 4 && relZ < 76) {
        const dx = Math.abs(b.x - p.x);
        if (dx < 0.68) {
          if (!closest || relZ < closest.dist) {
            closest = { kind: 'BARRIER', name: 'NEON BARRIER', dist: relZ, dx };
          }
        }
      }
    }

    for (const r of state.rivals) {
      if (r.spunOut > 0) continue;
      const relZ = r.z - p.z;
      if (relZ > 4 && relZ < 72) {
        const dx = Math.abs(r.x - p.x);
        if (dx < 0.68) {
          if (!closest || relZ < closest.dist) {
            closest = { kind: 'CAR', name: r.name || 'RIVAL CAR', dist: relZ, dx };
          }
        }
      }
    }

    return closest;
  }

  drawTrackingOverlay(canvas) {
    if (!canvas) return;
    this.syncOverlayCanvas(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const minDim = Math.min(w, h);
    ctx.clearRect(0, 0, w, h);

    if (!this.cameraActive) return;

    if (this.vision.status === 'loading') {
      const barH = Math.max(18, Math.round(minDim * 0.16));
      const fontSize = Math.max(9, Math.round(minDim * 0.085));
      ctx.fillStyle = 'rgba(5, 2, 18, 0.72)';
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = '#00f5ff';
      ctx.font = `bold ${fontSize}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOADING AI TRACKER...', w * 0.5, h - barH * 0.5);
      ctx.textBaseline = 'alphabetic';
      return;
    }

    const ov = this.lastTrackOverlay;
    if (!ov) return;

    // Exact object-fit: cover mapping from normalized mirrored video coords to overlay canvas pixels
    const vw = (this.videoEl && this.videoEl.videoWidth) || w;
    const vh = (this.videoEl && this.videoEl.videoHeight) || h;
    const coverScale = Math.max(w / Math.max(1, vw), h / Math.max(1, vh));
    const offX = (w - vw * coverScale) * 0.5;
    const offY = (h - vh * coverScale) * 0.5;
    const mapX = (mx) => mx * vw * coverScale + offX;
    const mapY = (my) => my * vh * coverScale + offY;

    // Draw subtle straight-alignment guide when calibrating
    if (this.calibrating) {
      const guideColor = this.calibrationIsStraight ? '#39ff88' : 'rgba(255, 212, 59, 0.72)';
      ctx.save();
      ctx.strokeStyle = guideColor;
      ctx.lineWidth = Math.max(1.5, minDim * 0.012);
      ctx.setLineDash([Math.max(4, minDim * 0.03), Math.max(4, minDim * 0.03)]);
      if (ov.kind === 'hand') {
        ctx.beginPath();
        ctx.moveTo(w * 0.08, h * 0.5);
        ctx.lineTo(w * 0.92, h * 0.5);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h * 0.12);
        ctx.lineTo(w * 0.5, h * 0.88);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w * 0.16, h * 0.44);
        ctx.lineTo(w * 0.84, h * 0.44);
        ctx.stroke();
      }
      ctx.restore();
    }

    const barH = Math.max(3, Math.round(h * 0.03));
    const barY = h - barH - Math.max(2, Math.round(h * 0.02));

    if (ov.kind === 'hand') {
      const { left, right, modeLabel, steer } = ov;
      const color = this.calibrating
        ? this.calibrationIsStraight
          ? '#39ff88'
          : '#ffd43b'
        : modeLabel === 'HANDLEBAR'
        ? '#39ff88'
        : '#00f5ff';
      if (left && right) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, minDim * 0.02);
        ctx.beginPath();
        ctx.moveTo(mapX(left.mx), mapY(left.my));
        ctx.lineTo(mapX(right.mx), mapY(right.my));
        ctx.stroke();
      }
      const r = Math.max(4, minDim * 0.065);
      const lmDotR = Math.max(1.5, minDim * 0.015);
      for (const hPt of [left, right]) {
        if (!hPt) continue;
        // Draw all 21 hand landmarks when available
        if (Array.isArray(hPt.landmarks) && hPt.landmarks.length >= 21) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          for (let i = 0; i < hPt.landmarks.length; i++) {
            const pt = hPt.landmarks[i];
            ctx.beginPath();
            ctx.arc(mapX(pt.mx), mapY(pt.my), lmDotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(mapX(hPt.mx), mapY(hPt.my), r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.25, minDim * 0.01);
        ctx.stroke();
      }
      if (modeLabel) {
        const fontSize = Math.max(9, Math.round(minDim * 0.11));
        const label = modeLabel === 'CALIB' ? 'CALIB' : modeLabel === 'HANDLEBAR' ? 'BAR' : 'WHEEL';
        ctx.font = `bold ${fontSize}px ui-monospace, monospace`;
        const padX = Math.max(4, Math.round(minDim * 0.04));
        const boxH = Math.round(fontSize * 1.45);
        const boxW = Math.min(w - 4, Math.ceil(ctx.measureText(label).width) + padX * 2);
        ctx.fillStyle = 'rgba(5, 2, 18, 0.72)';
        ctx.fillRect(2, 2, boxW, boxH);
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 2 + padX, 2 + boxH * 0.5);
        ctx.textBaseline = 'alphabetic';
      }
      // Small steer gauge at bottom
      const mid = w * 0.5;
      const span = w * 0.42;
      const frac = Math.max(-1, Math.min(1, (steer || 0) / 1.45));
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(mid - span, barY, span * 2, barH);
      ctx.fillStyle = color;
      if (frac >= 0) ctx.fillRect(mid, barY, span * frac, barH);
      else ctx.fillRect(mid + span * frac, barY, -span * frac, barH);
    } else if (ov.kind === 'head') {
      const { face, steer } = ov;
      const headColor = this.calibrating
        ? this.calibrationIsStraight
          ? '#39ff88'
          : '#ffd43b'
        : '#ff2bd6';
      if (face && face.detected) {
        // Position-free head indicator: follows your head anywhere in frame
        const nx = mapX(face.noseX);
        const ny = mapY(face.noseY);
        const radius = Math.max(7, minDim * 0.11);
        ctx.strokeStyle = headColor;
        ctx.lineWidth = Math.max(1.8, minDim * 0.016);
        ctx.beginPath();
        ctx.arc(nx, ny, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = this.calibrating && this.calibrationIsStraight ? '#39ff88' : '#00f5ff';
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(2.5, minDim * 0.024), 0, Math.PI * 2);
        ctx.fill();
      }
      const mid = w * 0.5;
      const span = w * 0.42;
      const frac = Math.max(-1, Math.min(1, (steer || 0) / 1.45));
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(mid - span, barY, span * 2, barH);
      ctx.fillStyle = headColor;
      if (frac >= 0) ctx.fillRect(mid, barY, span * frac, barH);
      else ctx.fillRect(mid + span * frac, barY, -span * frac, barH);
    }
  }

  /**
   * Processes every newly decoded camera frame using MediaPipe 3D ML landmarks
   * (with automatic fallback to pixel heuristics if offline/blocked).
   */
  updateGestures(dt, state, callbacks = {}, { allowActions = true } = {}) {
    for (const k of Object.keys(this.gestureCooldowns)) {
      if (this.gestureCooldowns[k] > 0) {
        this.gestureCooldowns[k] = Math.max(0, this.gestureCooldowns[k] - dt);
      }
    }

    if (!this.cameraActive || this.controlMode === 'key' || !this.videoEl || this.videoEl.readyState < 2) {
      this.gestureSteer.left = false;
      this.gestureSteer.right = false;
      this.gestureSteer.value = 0;
      this.barYawDeg = 0;
      this.detectedHandCount = 0;
      this.lastTrackOverlay = null;
      return;
    }

    // Smooth FPS over a sliding window of at most 30 frames
    this.recordFrameDt(dt);

    const canTrigger = allowActions && state.mode === 'playing';

    // === Primary Path: MediaPipe 3D ML Landmarks ===
    if (this.vision.status === 'ready') {
      const nowMs = performance.now();

      if (this.controlMode === 'hand') {
        const res = this.vision.detectHands(this.videoEl, nowMs);
        this.lastInferenceMs = this.vision.avgHandInferenceMs;
        if (!res) return;
        const { left, right } = res;

        if (left && right) {
          this.detectedHandCount = 2;
          this.regripHoldTimer = 0.35;
          this.hadTwoHands = true;
          this.oneHandHoldTimer = 0;
          const aspectScale = res.aspectScale || 1;
          const rawSpanX = right.mx - left.mx;
          const dy = right.my - left.my;
          const barDepth = (left.palmSpan - right.palmSpan) / Math.max(0.04, left.palmSpan + right.palmSpan);
          const zDiff = right.mz - left.mz;
          const midX = (left.mx + right.mx) * 0.5;
          const avgY = (left.my + right.my) * 0.5;

          if (!this.gestureBaseline || !this.gestureBaseline.mlHand) {
            this.gestureBaseline = {
              ...(this.gestureBaseline || {}),
              mlHand: {
                spanX: Math.max(0.14, rawSpanX),
                dy,
                wheelAngle: Math.atan2(dy, Math.max(0.08, rawSpanX * aspectScale)),
                barDepth,
                zDiff,
                midX,
                avgY,
              },
            };
          }
          const base = this.gestureBaseline.mlHand;
          const dyDelta = dy - base.dy;
          const depthVec = (barDepth - base.barDepth) * 2.4 + (zDiff - base.zDiff) * 2.8;
          // Compare vertical roll against horizontal depth so steering wheels (8°..90° roll)
          // are always recognized as WHEEL, while level horizontal turns (0°..90° yaw) are BAR.
          const isWheel = Math.abs(dyDelta) > 0.032 && Math.abs(dyDelta) >= Math.abs(depthVec) * 0.40;

          let steerSignal;
          if (isWheel) {
            const wheelAngle = Math.atan2(dy, Math.max(0.06, rawSpanX * aspectScale));
            steerSignal = (wheelAngle - base.wheelAngle) * 3.8;
            this.barYawDeg = 0;
            this.lastGestureLabel = 'WHEEL';
          } else {
            // Full ±90° (-π/2 .. +π/2) horizontal handlebar yaw angle from X-Z vector (position-free)
            const barYaw = Math.atan2(depthVec * 1.25, Math.max(0.015, rawSpanX * aspectScale));
            this.barYawDeg = Math.round((barYaw * 180) / Math.PI);
            const normYaw = barYaw / (Math.PI * 0.5); // -1.0 at -90°, +1.0 at +90°
            steerSignal = normYaw * 1.45;
            this.lastGestureLabel = 'HANDLEBAR';
          }

          steerSignal = Math.max(-1.45, Math.min(1.45, steerSignal));
          this.smoothedHandSteer += (steerSignal - this.smoothedHandSteer) * 0.88;

          // Slowly adapt neutral hand height so UP/DOWN works from any hand position in frame
          const handVert = avgY - base.avgY;
          if (Math.abs(handVert) < 0.035) {
            base.avgY += (avgY - base.avgY) * Math.min(0.1, dt * 0.55);
          }

          if (canTrigger) {
            const handPulse = stepAxisPulse(this.handVertPulse, handVert, dt, {
              negEnter: -0.045,
              negPeak: -0.08,
              negReturn: -0.018,
              posEnter: 0.045,
              posPeak: 0.08,
              posReturn: 0.018,
              lockSec: 0.5,
            });
            if (handPulse === 'neg' && this.gestureCooldowns.powerup <= 0) {
              this.gestureCooldowns.powerup = 0.75;
              if (callbacks.onPowerUp) callbacks.onPowerUp();
            } else if (handPulse === 'pos' && this.gestureCooldowns.pause <= 0) {
              this.gestureCooldowns.pause = 1.6;
              if (callbacks.onPause) callbacks.onPause('PAUSED BY HAND GESTURE (PUSH DOWN).');
            }
          }
        } else if (left || right) {
          this.detectedHandCount = 1;
          // Removing one hand grip toggles NPC bounding boxes immediately
          if (this.hadTwoHands && canTrigger && this.gestureCooldowns.bbox <= 0) {
            this.hadTwoHands = false;
            this.oneHandHoldTimer = 0;
            this.gestureCooldowns.bbox = 0.55;
            this.lastGestureLabel = 'RE-GRIP · TOGGLE BOXES';
            if (callbacks.onToggleBbox) callbacks.onToggleBbox();
          }
          if (this.regripHoldTimer > 0) {
            this.regripHoldTimer = Math.max(0, this.regripHoldTimer - dt);
          } else {
            this.smoothedHandSteer *= 0.72;
          }
        } else {
          this.detectedHandCount = 0;
          // If user pushed hands down out of the bottom of the frame mid-pulse, still trigger Pause
          if (
            canTrigger &&
            this.handVertPulse.phase === 'pos' &&
            !this.handVertPulse.fired &&
            this.gestureCooldowns.pause <= 0
          ) {
            this.handVertPulse = createAxisPulse();
            this.gestureCooldowns.pause = 1.6;
            if (callbacks.onPause) callbacks.onPause('PAUSED BY HAND GESTURE (PUSH DOWN).');
          }
          if (this.regripHoldTimer > 0) {
            this.regripHoldTimer = Math.max(0, this.regripHoldTimer - dt);
          } else {
            this.hadTwoHands = false;
            this.oneHandHoldTimer = 0;
            this.smoothedHandSteer *= 0.72;
          }
        }

        const deadzone = 0.05;
        const val = Math.abs(this.smoothedHandSteer) < deadzone ? 0 : this.smoothedHandSteer;
        this.gestureSteer.value = val;
        this.gestureSteer.left = val < -deadzone;
        this.gestureSteer.right = val > deadzone;
        this.lastTrackOverlay = {
          kind: 'hand',
          left,
          right,
          modeLabel: this.lastGestureLabel,
          steer: this.gestureSteer.value,
        };
        return;
      }

      if (this.controlMode === 'head') {
        const face = this.vision.detectFace(this.videoEl, nowMs);
        this.lastInferenceMs = this.vision.avgFaceInferenceMs;
        if (!face) return;

        if (face.detected) {
          this.lastHumanDetected = true;
          if (!this.gestureBaseline || !this.gestureBaseline.mlHead) {
            this.gestureBaseline = {
              ...(this.gestureBaseline || {}),
              mlHead: {
                yawProxy: face.yawProxy,
                rollProxy: face.rollProxy,
                pitchProxy: face.pitchProxy,
                faceScale: face.faceScale,
              },
            };
          }
          const base = this.gestureBaseline.mlHead;
          const dYaw = face.yawProxy - base.yawProxy;
          const dRoll = face.rollProxy - base.rollProxy;
          const dPitch = face.pitchProxy - base.pitchProxy;
          const scaleRatio = face.faceScale / base.faceScale;

          // Position-free head steering: purely orientation (yaw + roll), works anywhere in frame
          const rawHeadSteer = Math.max(-1.45, Math.min(1.45, dYaw * 6.0 + dRoll * 4.2));
          this.smoothedHeadSteer += (rawHeadSteer - this.smoothedHeadSteer) * 0.88;

          const deadzone = 0.055;
          const val = Math.abs(this.smoothedHeadSteer) < deadzone ? 0 : this.smoothedHeadSteer;
          this.gestureSteer.value = val;
          this.gestureSteer.left = val < -deadzone;
          this.gestureSteer.right = val > deadzone;

          // Continuously adapt neutral orientation, pitch, and scale when resting
          const adapt = Math.min(0.1, dt * 0.45);
          if (val === 0) {
            base.yawProxy += (face.yawProxy - base.yawProxy) * adapt;
            base.rollProxy += (face.rollProxy - base.rollProxy) * adapt;
          }
          if (Math.abs(dPitch) < 0.05) {
            base.pitchProxy += (face.pitchProxy - base.pitchProxy) * adapt;
          }
          if (Math.abs(scaleRatio - 1) < 0.06 && !this.headBackPulse.active) {
            base.faceScale += (face.faceScale - base.faceScale) * adapt;
          }

          if (canTrigger) {
            const headPulse = stepAxisPulse(this.headVertPulse, dPitch, dt, {
              negEnter: -0.075,
              negPeak: -0.14,
              negReturn: -0.03,
              posEnter: 0.065,
              posPeak: 0.12,
              posReturn: 0.025,
              lockSec: 0.5,
            });
            if (headPulse === 'neg' && this.gestureCooldowns.powerup <= 0) {
              this.gestureCooldowns.powerup = 0.75;
              this.lastGestureLabel = 'HEAD UP · POWER-UP';
              if (callbacks.onPowerUp) callbacks.onPowerUp();
            } else if (headPulse === 'pos' && this.gestureCooldowns.bbox <= 0) {
              this.gestureCooldowns.bbox = 0.75;
              this.lastGestureLabel = 'HEAD DOWN · TOGGLE BOXES';
              if (callbacks.onToggleBbox) callbacks.onToggleBbox();
            }

            if (scaleRatio < 0.87) {
              this.headBackPulse.active = true;
              this.headBackPulse.hold += dt;
              this.headBackPulse.age += dt;
              if (scaleRatio < 0.84 && this.headBackPulse.hold >= 0.22 && this.gestureCooldowns.pause <= 0) {
                this.headBackPulse = { active: false, hold: 0, age: 0 };
                this.gestureCooldowns.pause = 1.6;
                this.lastGestureLabel = 'HEAD BACK · PAUSE';
                if (callbacks.onPause) callbacks.onPause('PAUSED BY HEAD GESTURE (MOVE BACK).');
              }
            } else if (this.headBackPulse.active && scaleRatio > 0.91) {
              const withinPulse = this.headBackPulse.age <= 1.6;
              this.headBackPulse = { active: false, hold: 0, age: 0 };
              if (withinPulse && this.gestureCooldowns.pause <= 0) {
                this.gestureCooldowns.pause = 1.6;
                this.lastGestureLabel = 'HEAD BACK · PAUSE';
                if (callbacks.onPause) callbacks.onPause('PAUSED BY HEAD GESTURE (MOVE BACK).');
              }
            } else if (this.headBackPulse.active) {
              this.headBackPulse.age += dt;
              if (this.headBackPulse.age > 1.6) {
                this.headBackPulse = { active: false, hold: 0, age: 0 };
              }
            }
          }
          this.lastTrackOverlay = { kind: 'head', face, steer: this.gestureSteer.value };
        } else {
          this.lastHumanDetected = false;
          this.lastTrackOverlay = { kind: 'head', face: null, steer: 0 };
        }
        return;
      }
    }

    // === Fallback Path: Pixel Heuristics (used only while loading or if CDN/offline) ===
    const fbInferStartMs = performance.now();
    const snap = analyzeGestureFrame(this.videoEl, this.gestureCanvas, this.prevGestureLuma, this.colorRef);
    this.recordFallbackInference(performance.now() - fbInferStartMs);
    if (!snap) return;
    if (!this.colorRef && snap.sampledColors) this.colorRef = snap.sampledColors;
    this.prevGestureLuma = snap.nextLuma;

    if (!this.gestureBaseline) {
      const totalW = snap.leftWeight + snap.rightWeight;
      this.gestureBaseline = {
        headX: snap.headX ?? 0.5,
        headY: snap.headY ?? 0.45,
        headArea: Math.max(0.03, snap.headArea),
        headTurnBias: snap.headTurnBias || 0,
        handTilt: snap.leftY !== null && snap.rightY !== null ? snap.leftY - snap.rightY : 0,
        handSizeBal: totalW > 12 ? (snap.leftWeight - snap.rightWeight) / totalW : 0,
        handsMidX: snap.leftX !== null && snap.rightX !== null ? (snap.leftX + snap.rightX) * 0.5 : 0.5,
      };
    }

    if (this.controlMode === 'hand') {
      // Exact 3D-to-2D steering kinematics:
      // - Handlebar (vertical steering axis): hands move in the HORIZONTAL plane (leftY ≈ rightY),
      //   so steering comes from horizontal grip sweep (midShift) + push-pull depth (sizeBal).
      // - Steering Wheel (column axis 0°..45° from horizontal, perpendicular to screen to 45° tilt):
      //   hands rotate vertically around the wheel center (|tiltDelta| > 0.035), so steering comes
      //   primarily from vertical tilt (leftY - rightY).
      const hasBothHands = snap.leftY !== null && snap.rightY !== null;
      let steerSignal = 0;

      if (hasBothHands) {
        this.detectedHandCount = 2;
        this.regripHoldTimer = 0.35;
        this.hadTwoHands = true;
        this.oneHandHoldTimer = 0;
        const tiltDelta = (snap.leftY - snap.rightY) - (this.gestureBaseline.handTilt || 0);
        const totalW = snap.leftWeight + snap.rightWeight;
        const sizeBal =
          totalW > 14
            ? (snap.leftWeight - snap.rightWeight) / totalW - (this.gestureBaseline.handSizeBal || 0)
            : 0;
        const rawSpanX = snap.leftX !== null && snap.rightX !== null ? snap.rightX - snap.leftX : 0.4;
        const midShift =
          snap.leftX !== null && snap.rightX !== null
            ? (snap.leftX + snap.rightX) * 0.5 - (this.gestureBaseline.handsMidX || 0.5)
            : 0;

        if (Math.abs(tiltDelta) > 0.032 && Math.abs(tiltDelta) >= Math.abs(sizeBal) * 0.25) {
          // Steering wheel mode (column 0°..45° from horizontal -> vertical rotation dominates)
          steerSignal = -tiltDelta * 7.5;
          this.barYawDeg = 0;
          this.lastGestureLabel = 'WHEEL';
        } else {
          // Handlebar mode (vertical axis -> full ±90° horizontal plane yaw, position-free)
          const barYaw = Math.atan2(sizeBal * 2.8, Math.max(0.02, rawSpanX));
          this.barYawDeg = Math.round((barYaw * 180) / Math.PI);
          steerSignal = (barYaw / (Math.PI * 0.5)) * 1.45;
          this.lastGestureLabel = 'HANDLEBAR';
        }

        steerSignal = Math.max(-1.45, Math.min(1.45, steerSignal));
        this.smoothedHandSteer += (steerSignal - this.smoothedHandSteer) * 0.88;
      } else if (snap.leftY !== null || snap.rightY !== null) {
        this.detectedHandCount = 1;
        if (this.hadTwoHands && canTrigger && this.gestureCooldowns.bbox <= 0) {
          this.hadTwoHands = false;
          this.oneHandHoldTimer = 0;
          this.gestureCooldowns.bbox = 0.55;
          this.lastGestureLabel = 'RE-GRIP · TOGGLE BOXES';
          if (callbacks.onToggleBbox) callbacks.onToggleBbox();
        }
        if (this.regripHoldTimer > 0) {
          this.regripHoldTimer = Math.max(0, this.regripHoldTimer - dt);
        } else {
          this.smoothedHandSteer *= 0.72;
        }
      } else {
        this.detectedHandCount = 0;
        if (
          canTrigger &&
          this.handVertPulse.phase === 'pos' &&
          !this.handVertPulse.fired &&
          this.gestureCooldowns.pause <= 0
        ) {
          this.handVertPulse = createAxisPulse();
          this.gestureCooldowns.pause = 1.6;
          this.lastGestureLabel = 'HANDS DOWN · PAUSE';
          if (callbacks.onPause) callbacks.onPause('PAUSED BY HAND GESTURE (PUSH DOWN).');
        }
        if (this.regripHoldTimer > 0) {
          this.regripHoldTimer = Math.max(0, this.regripHoldTimer - dt);
        } else {
          this.hadTwoHands = false;
          this.oneHandHoldTimer = 0;
          this.smoothedHandSteer *= 0.72;
        }
      }

      const deadzone = 0.08;
      const val = Math.abs(this.smoothedHandSteer) < deadzone ? 0 : this.smoothedHandSteer;
      this.gestureSteer.value = val;
      this.gestureSteer.left = val < -deadzone;
      this.gestureSteer.right = val > deadzone;
      this.lastTrackOverlay = {
        kind: 'hand',
        left: snap.leftX !== null && snap.leftY !== null ? { mx: snap.leftX, my: snap.leftY } : null,
        right: snap.rightX !== null && snap.rightY !== null ? { mx: snap.rightX, my: snap.rightY } : null,
        modeLabel: this.lastGestureLabel,
        steer: this.gestureSteer.value,
      };

      if (canTrigger) {
        if (hasBothHands) {
          const avgY = (snap.leftY + snap.rightY) * 0.5;
          if (typeof this.gestureBaseline.handAvgY !== 'number') {
            this.gestureBaseline.handAvgY = avgY;
          }
          let handVert = avgY - this.gestureBaseline.handAvgY;
          if (snap.bothHandsUp) handVert = Math.min(handVert, -0.09);
          if (snap.handsPushedDown) handVert = Math.max(handVert, 0.16);
          const handPulse = stepAxisPulse(this.handVertPulse, handVert, dt, {
            negEnter: -0.045,
            negPeak: -0.08,
            negReturn: -0.018,
            posEnter: 0.045,
            posPeak: 0.08,
            posReturn: 0.018,
            lockSec: 0.5,
          });
          if (handPulse === 'neg' && this.gestureCooldowns.powerup <= 0) {
            this.gestureCooldowns.powerup = 0.75;
            this.lastGestureLabel = 'HANDS UP · POWER-UP';
            if (callbacks.onPowerUp) callbacks.onPowerUp();
          } else if (handPulse === 'pos' && this.gestureCooldowns.pause <= 0) {
            this.gestureCooldowns.pause = 1.6;
            this.lastGestureLabel = 'HANDS DOWN · PAUSE';
            if (callbacks.onPause) callbacks.onPause('PAUSED BY HAND GESTURE (PUSH DOWN).');
          }
        } else if (snap.bothHandsUp && this.gestureCooldowns.powerup <= 0) {
          this.gestureCooldowns.powerup = 0.75;
          this.lastGestureLabel = 'HANDS UP · POWER-UP';
          if (callbacks.onPowerUp) callbacks.onPowerUp();
        } else if (snap.handsPushedDown && this.gestureCooldowns.pause <= 0) {
          this.gestureCooldowns.pause = 1.6;
          this.lastGestureLabel = 'HANDS DOWN · PAUSE';
          if (callbacks.onPause) callbacks.onPause('PAUSED BY HAND GESTURE (PUSH DOWN).');
        }
      }
    } else if (this.controlMode === 'head' && this.gestureBaseline) {
      this.lastHumanDetected = snap.humanDetected;

      // High-FPS proportional head steering (60-120+ FPS)
      const dx = snap.headX !== null ? snap.headX - this.gestureBaseline.headX : 0;
      const turnDelta = (snap.headTurnBias || 0) - (this.gestureBaseline.headTurnBias || 0);
      const rawHeadSteer = Math.max(-1.45, Math.min(1.45, dx * 8.5 + turnDelta * 3.0));
      this.smoothedHeadSteer += (rawHeadSteer - this.smoothedHeadSteer) * 0.84;

      const deadzone = 0.09;
      const val = Math.abs(this.smoothedHeadSteer) < deadzone ? 0 : this.smoothedHeadSteer;
      this.gestureSteer.value = val;
      this.gestureSteer.left = val < -deadzone;
      this.gestureSteer.right = val > deadzone;
      this.lastTrackOverlay = {
        kind: 'head',
        face:
          snap.headX !== null && snap.headY !== null
            ? {
                detected: true,
                noseX: snap.headX,
                noseY: snap.headY,
                faceBox: {
                  minX: Math.max(0, snap.headX - 0.14),
                  maxX: Math.min(1, snap.headX + 0.14),
                  minY: Math.max(0, snap.headY - 0.18),
                  maxY: Math.min(1, snap.headY + 0.18),
                },
              }
            : null,
        steer: this.gestureSteer.value,
      };

      if (canTrigger && snap.headY !== null) {
        const dy = snap.headY - this.gestureBaseline.headY;
        const areaRatio = snap.headArea / this.gestureBaseline.headArea;

        const headPulse = stepAxisPulse(this.headVertPulse, dy * 1.35, dt, {
          negEnter: -0.04,
          negPeak: -0.072,
          negReturn: -0.015,
          posEnter: 0.038,
          posPeak: 0.068,
          posReturn: 0.015,
          lockSec: 0.5,
        });
        if (headPulse === 'neg' && this.gestureCooldowns.powerup <= 0) {
          this.gestureCooldowns.powerup = 0.75;
          this.lastGestureLabel = 'HEAD UP · POWER-UP';
          if (callbacks.onPowerUp) callbacks.onPowerUp();
        } else if (headPulse === 'pos' && this.gestureCooldowns.bbox <= 0) {
          this.gestureCooldowns.bbox = 0.75;
          this.lastGestureLabel = 'HEAD DOWN · TOGGLE BOXES';
          if (callbacks.onToggleBbox) callbacks.onToggleBbox();
        }

        if (areaRatio < 0.87 && snap.headArea > 0.006) {
          this.headBackPulse.active = true;
          this.headBackPulse.hold += dt;
          this.headBackPulse.age += dt;
          if (areaRatio < 0.82 && this.headBackPulse.hold >= 0.22 && this.gestureCooldowns.pause <= 0) {
            this.headBackPulse = { active: false, hold: 0, age: 0 };
            this.gestureCooldowns.pause = 1.6;
            this.lastGestureLabel = 'HEAD BACK · PAUSE';
            if (callbacks.onPause) callbacks.onPause('PAUSED BY HEAD GESTURE (MOVE BACK).');
          }
        } else if (this.headBackPulse.active && areaRatio > 0.91) {
          const withinPulse = this.headBackPulse.age <= 1.6;
          this.headBackPulse = { active: false, hold: 0, age: 0 };
          if (withinPulse && this.gestureCooldowns.pause <= 0) {
            this.gestureCooldowns.pause = 1.6;
            this.lastGestureLabel = 'HEAD BACK · PAUSE';
            if (callbacks.onPause) callbacks.onPause('PAUSED BY HEAD GESTURE (MOVE BACK).');
          }
        } else if (this.headBackPulse.active) {
          this.headBackPulse.age += dt;
          if (this.headBackPulse.age > 1.6) {
            this.headBackPulse = { active: false, hold: 0, age: 0 };
          }
        }
      }
    }
  }

  updateMetricsLabel(state) {
    if (!this.cameraActive) {
      this.metricsLabel = '';
      return;
    }
    const nowMs = performance.now();
    if (nowMs - this.lastTelemetryTextMs < 100 && this.metricsLabel) {
      return;
    }
    this.lastTelemetryTextMs = nowMs;
    const steerVal =
      this.controlMode === 'key'
        ? (state && state.player ? state.player.steerAngle : 0)
        : this.gestureSteer.value;
    const dir = steerVal < -0.05 ? '←' : steerVal > 0.05 ? '→' : '●';
    this.metricsLabel = `${dir} (${steerVal.toFixed(2)}x) · ${this.gestureFps} FPS · ${this.lastInferenceMs.toFixed(1)}ms`;
  }

  update(dt, state, callbacks = {}) {
    const clampedDt = Math.min(dt, 0.05);

    if (this.cameraNotice.timer > 0) {
      this.cameraNotice.timer = Math.max(0, this.cameraNotice.timer - clampedDt);
    }

    if (state.mode !== 'playing') {
      this.warningBanner.active = false;
      this.noHandsTimer = 0;
      // Keep live tracking overlays and telemetry measurements updated while camera is on
      if (this.enabled && this.cameraActive) {
        if (this.controlMode !== 'key') {
          this.updateGestures(clampedDt, state, callbacks, { allowActions: false });
        } else {
          this.gestureSteer.left = false;
          this.gestureSteer.right = false;
          if (this.videoEl && this.videoEl.readyState >= 2) {
            this.recordFrameDt(clampedDt);
            if (this.vision.status === 'ready') {
              this.vision.detectFace(this.videoEl, performance.now());
              this.lastInferenceMs = this.vision.avgFaceInferenceMs;
            } else {
              const t0 = performance.now();
              extractPhysicalFeatures(this.videoEl, this.scratchCanvas);
              this.recordFallbackInference(performance.now() - t0);
            }
          }
        }
        this.updateMetricsLabel(state);
      } else {
        this.gestureSteer.left = false;
        this.gestureSteer.right = false;
        this.metricsLabel = '';
      }
      if (this.vision.status === 'loading' && this.cameraActive) {
        this.statusLabel = 'LOADING AI TRACKER...';
      }
      return;
    }

    if (!this.enabled) {
      this.warningBanner.active = false;
      this.unresponsiveTimer = 0;
      this.consecutiveTimeouts = 0;
      this.noHandsTimer = 0;
      this.detectedHandCount = 0;
      this.statusLabel = 'CAM OFF';
      return;
    }

    // Uniform FPS across all body actions: run gestures and engagement check on the same frame rate
    this.updateGestures(clampedDt, state, callbacks, { allowActions: true });

    if (this.cameraActive && this.videoEl && this.videoEl.readyState >= 2) {
      if (this.controlMode === 'key') {
        this.recordFrameDt(clampedDt);
      }
      if (this.vision.status === 'ready') {
        const nowMs = performance.now();
        let engaged = this.lastBgFaceEngaged;
        if (this.controlMode === 'head' && this.lastTrackOverlay && this.lastTrackOverlay.kind === 'head') {
          const face = this.lastTrackOverlay.face;
          engaged = Boolean(face && face.detected && Math.abs(face.yawProxy) < 0.55);
          this.lastBgFaceEngaged = engaged;
        } else if (this.controlMode === 'hand') {
          // Throttle background FaceLandmarker check in Hand mode (~5 Hz) to avoid running
          // both ML models on every webcam frame and hurting Hand-mode FPS.
          if (nowMs - this.lastBgFaceCheckMs >= 200) {
            this.lastBgFaceCheckMs = nowMs;
            const face = this.vision.detectFace(this.videoEl, nowMs);
            engaged = Boolean(face && face.detected && Math.abs(face.yawProxy) < 0.55);
            this.lastBgFaceEngaged = engaged;
          }
        } else {
          const face = this.vision.detectFace(this.videoEl, nowMs);
          if (this.controlMode === 'key') {
            this.lastInferenceMs = this.vision.avgFaceInferenceMs;
          }
          engaged = Boolean(face && face.detected && Math.abs(face.yawProxy) < 0.55);
          this.lastBgFaceEngaged = engaged;
        }
        this.lastHumanDetected = engaged;
        this.isLooking = engaged;
        this.matchScore = engaged ? 1.0 : 0.0;
      } else {
        const engageStartMs = performance.now();
        const current = extractPhysicalFeatures(this.videoEl, this.scratchCanvas);
        if (current && this.storedProfile && this.storedProfile.features) {
          this.matchScore = comparePhysicalFeatures(this.storedProfile.features, current);
          const hasSignal = current.lumNorm > 0.05;
          this.isLooking = hasSignal && this.matchScore >= 0.58;
        }
        if (this.controlMode === 'key') {
          this.recordFallbackInference(performance.now() - engageStartMs);
        }
      }
    }

    const notLooking = this.cameraActive && !this.isLooking;
    const awaitingAfterCamOff = !this.cameraActive && this.consecutiveTimeouts === 1;

    // 1. Camera Alert Warning: trigger while eyes are off camera AND
    //    either a barrier/car approaches, kart goes off-road, or kart just collided.
    const isOffRoad = Boolean(state.player && state.player.isOffRoad);
    const recentlyCollided = Boolean(
      state.player &&
      state.player.lastCollisionTime >= 0 &&
      state.time - state.player.lastCollisionTime < 1.8
    );
    const hazard = notLooking ? this.detectUpcomingHazard(state) : null;
    if (hazard || (notLooking && (isOffRoad || recentlyCollided))) {
      let alertText;
      let severity = 'warn';
      if (hazard && isOffRoad) {
        const label = hazard.kind === 'BARRIER' ? 'BARRIER' : `CAR (${hazard.name})`;
        alertText = `⚠ OFF-ROAD & ${label} AHEAD (${Math.round(hazard.dist)}m) — EYES OFF CAMERA!`;
        severity = 'critical';
      } else if (recentlyCollided && isOffRoad) {
        alertText = '⚠ COLLISION & OFF-ROAD — EYES OFF CAMERA!';
        severity = 'critical';
      } else if (recentlyCollided) {
        alertText = '⚠ COLLISION — EYES OFF CAMERA!';
        severity = 'critical';
      } else if (hazard) {
        const label = hazard.kind === 'BARRIER' ? 'BARRIER' : `CAR (${hazard.name})`;
        alertText = `⚠ ${label} AHEAD (${Math.round(hazard.dist)}m) — EYES OFF CAMERA!`;
        severity = hazard.dist < 32 ? 'critical' : 'warn';
      } else {
        alertText = '⚠ OFF-ROAD — EYES OFF CAMERA!';
        severity = 'critical';
      }
      this.warningBanner = { active: true, text: alertText, severity, hazard };
      if (state.time - this.lastBeepTime >= 0.85) {
        this.lastBeepTime = state.time;
        if (this.sound && typeof this.sound.playWarning === 'function') {
          this.sound.playWarning(severity === 'critical');
        }
      }
    } else {
      this.warningBanner.active = false;
    }

    // 1b. Hand-mode hand visibility check:
    //     - 1 hand missing -> warning banner & beep
    //     - 0 hands visible -> escalating warning + 5s countdown, then switch to KEY mode (no pause)
    const inHandMode = this.cameraActive && this.controlMode === 'hand';
    if (!inHandMode || this.detectedHandCount === 2) {
      this.noHandsTimer = 0;
    } else if (this.detectedHandCount === 1) {
      this.noHandsTimer = 0;
      if (!this.warningBanner.active) {
        this.warningBanner = {
          active: true,
          text: '⚠ ONLY 1 HAND RECOGNIZED — SHOW BOTH HANDS!',
          severity: 'warn',
          hazard: null,
        };
      }
      if (state.time - this.lastBeepTime >= 0.85) {
        this.lastBeepTime = state.time;
        if (this.sound && typeof this.sound.playWarning === 'function') {
          this.sound.playWarning(false);
        }
      }
    } else if (this.detectedHandCount === 0) {
      this.noHandsTimer += clampedDt;
      const remaining = Math.max(0, 5.0 - this.noHandsTimer);
      const severity = remaining < 2.0 ? 'critical' : 'warn';
      if (!this.warningBanner.active || severity === 'critical') {
        this.warningBanner = {
          active: true,
          text: `⚠ NO HANDS VISIBLE — SWITCHING TO KEY MODE IN ${remaining.toFixed(1)}s`,
          severity,
          hazard: null,
        };
      }
      if (state.time - this.lastBeepTime >= 0.85) {
        this.lastBeepTime = state.time;
        if (this.sound && typeof this.sound.playWarning === 'function') {
          this.sound.playWarning(severity === 'critical');
        }
      }
      if (this.noHandsTimer >= 5.0 && state.mode === 'playing') {
        this.noHandsTimer = 0;
        this.setControlMode('key');
        this.warningBanner.active = false;
        this.statusLabel = 'NO HANDS · KEY MODE';
        state.showToast('NO HANDS (5s) · SWITCHED TO KEY MODE', '#ffd43b', 2.4);
      }
    }

    // 2. Five-second camera-only non-response escalation:
    //    5s  -> turn camera off & revert control mode back to KEY
    //    10s -> post-10s check: collision or off-road => Game Over; otherwise => Pause
    if (this.postTenSecActive) {
      this.postTenSecTimer += clampedDt;
      const collidedAfterTen =
        state.player && state.player.lastCollisionTime > this.tenSecCollisionBaseline;
      const hazardAfterTen = collidedAfterTen || isOffRoad;

      if (hazardAfterTen) {
        this.postTenSecActive = false;
        this.postTenSecTimer = 0;
        this.warningBanner.active = false;
        const reasonText = collidedAfterTen
          ? 'ROUND STOPPED: Collided right after 10 seconds of no camera response.'
          : 'ROUND STOPPED: Went off-road right after 10 seconds of no camera response.';
        this.lastRoundEndReason = reasonText;
        this.statusLabel = collidedAfterTen ? 'ROUND STOPPED (COLLISION)' : 'ROUND STOPPED (OFF-ROAD)';
        const finalScore = Math.floor(state.score);
        if (finalScore > state.bestScore) {
          state.bestScore = finalScore;
          try {
            localStorage.setItem('neon_kart_infinity_best', String(state.bestScore));
          } catch {
            // ignore
          }
        }
        state.mode = 'gameover';
        state.showToast(
          collidedAfterTen
            ? 'GAME OVER: COLLIDED AFTER 10s NO RESPONSE'
            : 'GAME OVER: OFF-ROAD AFTER 10s NO RESPONSE',
          '#ff3355',
          2.8
        );
      } else if (this.postTenSecTimer >= 1.5) {
        this.postTenSecActive = false;
        this.postTenSecTimer = 0;
        this.warningBanner.active = false;
        this.lastPauseReason = 'AUTO-PAUSED: Camera detected no response for 10 seconds.';
        this.statusLabel = 'AUTO-PAUSED (10s)';
        state.mode = 'paused';
        state.showToast('GAME PAUSED: 10s NO RESPONSE', '#ffd43b', 2.4);
      } else {
        const checkRem = Math.max(0, 1.5 - this.postTenSecTimer);
        this.statusLabel = `10s ELAPSED · CHECKING (${checkRem.toFixed(1)}s)`;
        this.warningBanner = {
          active: true,
          text: `⚠ 10s NO RESPONSE — CHECKING (${checkRem.toFixed(1)}s)`,
          severity: 'critical',
          hazard: null,
        };
      }
      return;
    }

    const unresponsive = notLooking || awaitingAfterCamOff;
    if (unresponsive) {
      this.unresponsiveTimer += clampedDt;
      const remaining = Math.max(0, 5.0 - this.unresponsiveTimer);

      if (this.consecutiveTimeouts === 0) {
        this.statusLabel = `NO FACE MATCH (${Math.round(this.matchScore * 100)}%) · CAM OFF IN ${remaining.toFixed(1)}s`;
        if (!this.warningBanner.active) {
          this.warningBanner = {
            active: true,
            text: `⚠ NO ENGAGEMENT — CAM OFF IN ${remaining.toFixed(1)}s`,
            severity: remaining < 2.0 ? 'critical' : 'warn',
            hazard: null,
          };
        }
      } else {
        this.statusLabel = `NO CAMERA RESPONSE · CHECK IN ${remaining.toFixed(1)}s`;
        if (!this.warningBanner.active) {
          this.warningBanner = {
            active: true,
            text: `⚠ NO CAMERA RESPONSE — CHECK IN ${remaining.toFixed(1)}s`,
            severity: remaining < 2.0 ? 'critical' : 'warn',
            hazard: null,
          };
        }
      }

      if (this.unresponsiveTimer >= 5.0) {
        this.unresponsiveTimer = 0;
        this.consecutiveTimeouts += 1;

        if (this.consecutiveTimeouts === 1) {
          // 1st consecutive 5s timeout: turn camera off and revert control mode to KEY (toast only)
          this.stopCamera({ revertToKey: true });
          this.isLooking = false;
          this.warningBanner.active = false;
          this.statusLabel = 'CAM OFF · KEY MODE (1/2)';
          state.showToast('CAMERA OFF (5s NO RESPONSE) · SWITCHED TO KEY MODE', '#ffd43b', 2.4);
        } else {
          // 2nd consecutive 5s timeout (10s total): pause unless player collides or goes off-road right after 10s
          this.stopCamera({ revertToKey: true });
          this.isLooking = false;
          this.warningBanner.active = false;
          this.postTenSecActive = true;
          this.postTenSecTimer = 0;
          this.tenSecCollisionBaseline = state.player ? state.player.lastCollisionTime : -1;
          this.statusLabel = '10s ELAPSED · CHECKING';
        }
      }
      this.updateMetricsLabel(state);
    } else if (this.cameraActive && this.isLooking) {
      this.unresponsiveTimer = 0;
      this.consecutiveTimeouts = 0;
      this.postTenSecActive = false;
      this.postTenSecTimer = 0;
      const tag = this.vision.status === 'ready' ? 'ML' : 'FB';
      if (this.vision.status === 'loading') {
        this.statusLabel = 'LOADING AI TRACKER...';
      } else if (this.controlMode === 'head') {
        this.statusLabel = `HEAD[${tag}]`;
      } else if (this.controlMode === 'hand') {
        if (this.detectedHandCount === 0 && this.noHandsTimer > 0) {
          this.statusLabel = `NO HANDS · KEY IN ${Math.max(0, 5.0 - this.noHandsTimer).toFixed(1)}s`;
        } else if (this.detectedHandCount === 1) {
          this.statusLabel = '1 HAND MISSING · SHOW BOTH';
        } else {
          const kind = this.lastGestureLabel === 'HANDLEBAR' ? `BAR ${this.barYawDeg}°` : 'WHEEL';
          this.statusLabel = `${kind}[${tag}]`;
        }
      } else {
        this.statusLabel = `KEY[${tag}] MATCH ${Math.round(this.matchScore * 100)}%`;
      }
      this.updateMetricsLabel(state);
    } else if (!this.cameraActive) {
      this.unresponsiveTimer = 0;
      this.statusLabel = 'CAM OFF';
      this.metricsLabel = '';
    }
  }
}
