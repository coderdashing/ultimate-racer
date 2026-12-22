// Driver Presence, Physical Feature Enrollment, Random Bust Test Renderer,
// Hazard Warning & 5-Second Consecutive Inattention / Auto-Pause Controller.
// All biometric/feature vectors stay strictly local in browser memory & localStorage.

const PROFILE_STORAGE_KEY = 'neon_kart_driver_profile_v1';

const SKIN_TONES = [
  ['#f5cfb6', '#d8a484', '#a87458'],
  ['#e8b896', '#c68e68', '#966141'],
  ['#c98c63', '#a36843', '#734429'],
  ['#8d5738', '#6b3e24', '#482615'],
  ['#f2d6c9', '#d2ab9b', '#9e7565'],
  ['#d7a278', '#b27b52', '#815232'],
];

const HAIR_COLORS = [
  '#1a1626',
  '#3b2314',
  '#7a4924',
  '#d4a24c',
  '#b8324a',
  '#00d4e8',
  '#b938ff',
  '#d8e2f0',
];

const JACKET_COLORS = [
  ['#00f5ff', '#09384a'],
  ['#ff2bd6', '#4a0c40'],
  ['#39ff88', '#0c4028'],
  ['#ffd43b', '#4d3a08'],
  ['#ff5e3a', '#4a180d'],
  ['#9b5cff', '#2b134f'],
];

const EYE_COLORS = ['#2be4ff', '#5cff8d', '#ffbd3b', '#6d4c3d', '#3e6bb5', '#ff52c8'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateRandomBustSpec(seed = Math.floor(Math.random() * 1e9)) {
  const r = mulberry32(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  return {
    seed,
    skin: pick(SKIN_TONES),
    hairColor: pick(HAIR_COLORS),
    jacket: pick(JACKET_COLORS),
    eyeColor: pick(EYE_COLORS),
    hairStyle: Math.floor(r() * 5), // 0: swept, 1: bob, 2: curly/afro, 3: mohawk, 4: cyber-helmet
    jawWidth: 0.88 + r() * 0.24,
    headHeight: 0.92 + r() * 0.16,
    hasGlasses: r() < 0.42,
    glassesStyle: r() < 0.5 ? 'visor' : 'round',
    hasHeadset: r() < 0.45,
    browTilt: (r() - 0.5) * 6,
    smile: 0.3 + r() * 0.7,
    bgHue: Math.floor(r() * 360),
  };
}

/**
 * Renders a stylized 3D-shaded synthwave bust onto a 2D canvas.
 * Supports optional yaw/lookAway animation so the test mode can simulate looking away.
 */
export function renderBustToCanvas(canvas, spec, opts = {}) {
  if (!canvas || !spec) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const time = opts.time || 0;
  const lookAway = Boolean(opts.lookAway);
  const scanline = opts.scanline !== false;

  ctx.clearRect(0, 0, w, h);

  // Studio synthwave backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, `hsla(${spec.bgHue}, 65%, 24%, 1)`);
  bg.addColorStop(0.65, '#0b0620');
  bg.addColorStop(1, '#04020d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle perspective grid behind bust
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.12)';
  ctx.lineWidth = 1;
  for (let y = Math.floor(h * 0.62); y < h; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const cx = w * 0.5;
  const cy = h * 0.45;
  const scale = Math.min(w, h) / 220;
  const breath = Math.sin(time * 2.2) * 1.4 * scale;
  const gazeOffsetX = lookAway ? 26 * scale : Math.sin(time * 1.1) * 2.5 * scale;
  const gazeOffsetY = lookAway ? 5 * scale : Math.cos(time * 0.9) * 1.2 * scale;

  ctx.save();
  ctx.translate(cx, cy + breath);

  // Pedestal glow / shoulders (racing suit)
  const [jacketAccent, jacketDark] = spec.jacket;
  const shGrad = ctx.createLinearGradient(-72 * scale, 40 * scale, 72 * scale, 118 * scale);
  shGrad.addColorStop(0, jacketDark);
  shGrad.addColorStop(0.5, '#13162b');
  shGrad.addColorStop(1, jacketDark);

  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.moveTo(-78 * scale, 122 * scale);
  ctx.quadraticCurveTo(-72 * scale, 64 * scale, -24 * scale, 52 * scale);
  ctx.lineTo(24 * scale, 52 * scale);
  ctx.quadraticCurveTo(72 * scale, 64 * scale, 78 * scale, 122 * scale);
  ctx.closePath();
  ctx.fill();

  // Neon racing stripes on shoulders
  ctx.strokeStyle = jacketAccent;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(-54 * scale, 118 * scale);
  ctx.quadraticCurveTo(-48 * scale, 74 * scale, -18 * scale, 58 * scale);
  ctx.moveTo(54 * scale, 118 * scale);
  ctx.quadraticCurveTo(48 * scale, 74 * scale, 18 * scale, 58 * scale);
  ctx.stroke();

  // High collar
  ctx.fillStyle = '#0c0d1f';
  ctx.strokeStyle = jacketAccent;
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(-25 * scale, 54 * scale);
  ctx.lineTo(-16 * scale, 74 * scale);
  ctx.lineTo(16 * scale, 74 * scale);
  ctx.lineTo(25 * scale, 54 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck
  const [skinHi, skinMid, skinShadow] = spec.skin;
  const neckGrad = ctx.createLinearGradient(-14 * scale, 26 * scale, 14 * scale, 60 * scale);
  neckGrad.addColorStop(0, skinMid);
  neckGrad.addColorStop(0.5, skinHi);
  neckGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.roundRect(-14 * scale, 28 * scale, 28 * scale, 34 * scale, 8 * scale);
  ctx.fill();

  // Subtle neck shadow under chin
  ctx.fillStyle = 'rgba(10, 4, 24, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 38 * scale, 16 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head group (slight shift when looking away)
  ctx.save();
  ctx.translate(gazeOffsetX * 0.25, gazeOffsetY * 0.2);

  const rx = 40 * spec.jawWidth * scale;
  const ry = 49 * spec.headHeight * scale;

  // Back hair layer (for bob / curly styles)
  if (spec.hairStyle === 1 || spec.hairStyle === 2) {
    ctx.fillStyle = spec.hairColor;
    ctx.beginPath();
    if (spec.hairStyle === 1) {
      ctx.ellipse(0, -2 * scale, rx * 1.24, ry * 1.12, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, -14 * scale, rx * 1.38, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Ears
  ctx.fillStyle = skinMid;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.98, -2 * scale, 7 * scale, 12 * scale, -0.1, 0, Math.PI * 2);
  ctx.ellipse(rx * 0.98, -2 * scale, 7 * scale, 12 * scale, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Head / face sculpted shading
  const headGrad = ctx.createRadialGradient(-rx * 0.32, -ry * 0.3, 6 * scale, 0, 0, ry * 1.2);
  headGrad.addColorStop(0, skinHi);
  headGrad.addColorStop(0.62, skinMid);
  headGrad.addColorStop(1, skinShadow);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, -4 * scale, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rim light on face edge (synthwave cyan/magenta bounce)
  ctx.strokeStyle = 'rgba(0, 245, 255, 0.38)';
  ctx.lineWidth = 1.8 * scale;
  ctx.beginPath();
  ctx.arc(0, -4 * scale, rx * 0.98, Math.PI * 0.7, Math.PI * 1.35);
  ctx.stroke();

  // Facial features (shifted by gazeOffsetX to simulate turning head/looking away)
  const fx = gazeOffsetX * 0.55;
  const fy = gazeOffsetY * 0.5;
  const eyeY = -10 * scale + fy;
  const eyeSpacing = 16 * scale;

  // Eyebrows
  ctx.strokeStyle = spec.hairColor;
  ctx.lineWidth = 3.2 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx - eyeSpacing - 9 * scale, eyeY - 10 * scale - spec.browTilt * 0.3 * scale);
  ctx.lineTo(fx - eyeSpacing + 7 * scale, eyeY - 12 * scale + spec.browTilt * 0.3 * scale);
  ctx.moveTo(fx + eyeSpacing - 7 * scale, eyeY - 12 * scale + spec.browTilt * 0.3 * scale);
  ctx.lineTo(fx + eyeSpacing + 9 * scale, eyeY - 10 * scale - spec.browTilt * 0.3 * scale);
  ctx.stroke();

  // Eyes (sclera + iris + pupil)
  const eyeScaleX = lookAway ? 0.65 : 1;
  for (const side of [-1, 1]) {
    const ex = fx + side * eyeSpacing;
    ctx.fillStyle = '#f5f8ff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 8 * scale * eyeScaleX, 4.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spec.eyeColor;
    ctx.beginPath();
    ctx.arc(ex + (lookAway ? 3.5 * scale : 0), eyeY, 3.6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#080614';
    ctx.beginPath();
    ctx.arc(ex + (lookAway ? 4.2 * scale : 0), eyeY, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 1 * scale, eyeY - 1.2 * scale, 0.9 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.strokeStyle = skinShadow;
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(fx, eyeY + 3 * scale);
  ctx.lineTo(fx + (lookAway ? 4 * scale : -1.5 * scale), eyeY + 18 * scale);
  ctx.lineTo(fx + 3 * scale, eyeY + 20 * scale);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = '#7c3642';
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(fx - 12 * scale, eyeY + 30 * scale);
  ctx.quadraticCurveTo(fx, eyeY + (30 + spec.smile * 7) * scale, fx + 12 * scale, eyeY + 30 * scale);
  ctx.stroke();

  // Optional Cyber Glasses / Visor
  if (spec.hasGlasses) {
    if (spec.glassesStyle === 'visor') {
      const vGrad = ctx.createLinearGradient(fx - 32 * scale, eyeY - 8 * scale, fx + 32 * scale, eyeY + 8 * scale);
      vGrad.addColorStop(0, 'rgba(0, 245, 255, 0.42)');
      vGrad.addColorStop(0.5, 'rgba(255, 43, 214, 0.35)');
      vGrad.addColorStop(1, 'rgba(0, 245, 255, 0.42)');
      ctx.fillStyle = vGrad;
      ctx.strokeStyle = jacketAccent;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.roundRect(fx - 30 * scale, eyeY - 8 * scale, 60 * scale, 16 * scale, 6 * scale);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = jacketAccent;
      ctx.lineWidth = 2 * scale;
      ctx.fillStyle = 'rgba(0, 245, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(fx - eyeSpacing, eyeY, 11 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx + eyeSpacing, eyeY, 11 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx - eyeSpacing + 11 * scale, eyeY);
      ctx.lineTo(fx + eyeSpacing - 11 * scale, eyeY);
      ctx.stroke();
    }
  }

  // Front Hair / Helmet
  ctx.fillStyle = spec.hairColor;
  if (spec.hairStyle === 0) {
    // Swept style
    ctx.beginPath();
    ctx.moveTo(-rx * 1.02, -14 * scale);
    ctx.quadraticCurveTo(-rx * 0.9, -ry * 1.18, 0, -ry * 1.12);
    ctx.quadraticCurveTo(rx * 1.02, -ry * 1.14, rx * 1.02, -12 * scale);
    ctx.quadraticCurveTo(rx * 0.35, -36 * scale, -rx * 0.98, -24 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (spec.hairStyle === 1) {
    // Sleek bob bangs
    ctx.beginPath();
    ctx.moveTo(-rx * 1.06, -6 * scale);
    ctx.quadraticCurveTo(-rx * 0.8, -ry * 1.18, 0, -ry * 1.14);
    ctx.quadraticCurveTo(rx * 0.9, -ry * 1.18, rx * 1.06, -6 * scale);
    ctx.quadraticCurveTo(0, -34 * scale, -rx * 1.06, -6 * scale);
    ctx.fill();
  } else if (spec.hairStyle === 2) {
    // Curly crown
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(i * 12 * scale, -ry * 0.85 + Math.abs(i) * 4 * scale, 14 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.hairStyle === 3) {
    // Neon Mohawk
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -ry * 0.82);
    ctx.lineTo(-16 * scale, -ry * 1.38);
    ctx.lineTo(0, -ry * 1.48);
    ctx.lineTo(16 * scale, -ry * 1.36);
    ctx.lineTo(12 * scale, -ry * 0.82);
    ctx.closePath();
    ctx.fill();
  } else {
    // Open-face racing helmet
    ctx.fillStyle = jacketDark;
    ctx.strokeStyle = jacketAccent;
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.arc(0, -10 * scale, rx * 1.12, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(rx * 1.05, -24 * scale, 0, -34 * scale);
    ctx.quadraticCurveTo(-rx * 1.05, -24 * scale, -rx * 1.12, -10 * scale);
    ctx.fill();
    ctx.stroke();
  }

  // Optional Racing Headset
  if (spec.hasHeadset) {
    ctx.fillStyle = '#14182b';
    ctx.strokeStyle = jacketAccent;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.roundRect(-rx * 1.12, -14 * scale, 9 * scale, 22 * scale, 4 * scale);
    ctx.roundRect(rx * 1.03, -14 * scale, 9 * scale, 22 * scale, 4 * scale);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore(); // end head group
  ctx.restore(); // end bust transform

  // Biometric target reticle & scanline overlay
  if (scanline) {
    const sy = ((time * 55) % (h + 24)) - 12;
    const scanGrad = ctx.createLinearGradient(0, sy - 10, 0, sy + 10);
    scanGrad.addColorStop(0, 'rgba(0, 245, 255, 0)');
    scanGrad.addColorStop(0.5, lookAway ? 'rgba(255, 51, 85, 0.45)' : 'rgba(0, 245, 255, 0.4)');
    scanGrad.addColorStop(1, 'rgba(0, 245, 255, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, sy - 10, w, 20);

    // Corner face-tracking brackets
    const bCol = lookAway ? '#ff3355' : '#39ff88';
    ctx.strokeStyle = bCol;
    ctx.lineWidth = 2;
    const bx = w * 0.22;
    const by = h * 0.14;
    const bw = w * 0.56;
    const bh = h * 0.62;
    const arm = 14;
    ctx.beginPath();
    ctx.moveTo(bx, by + arm); ctx.lineTo(bx, by); ctx.lineTo(bx + arm, by);
    ctx.moveTo(bx + bw - arm, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + arm);
    ctx.moveTo(bx, by + bh - arm); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + arm, by + bh);
    ctx.moveTo(bx + bw - arm, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - arm);
    ctx.stroke();
  }
}

/**
 * Extracts a compact, local-only physical feature signature from a Canvas or Video frame:
 * - 8x8 normalized luminance grid (64 floats)
 * - 4x4 normalized RGB zone means (48 floats)
 * - eyeBandContrast & centerEnergy for facing/presence estimation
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

  // Use a wide crop calibrated for modern desktop/laptop cameras so users facing
  // anywhere around the screen (up to ~1 monitor diagonal away) remain framed.
  const cropW = Math.min(sw, sh * 1.15);
  const cropH = sh;
  const sx = (sw - cropW) * 0.5;
  const sy = 0;
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, 16, 16);

  const img = ctx.getImageData(0, 0, 16, 16).data;

  // 8x8 luminance grid (2x2 blocks)
  const lumGrid = new Array(64);
  let lumMean = 0;
  for (let by = 0; by < 8; by++) {
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((by * 2 + dy) * 16 + (bx * 2 + dx)) * 4;
          sum += img[i] * 0.299 + img[i + 1] * 0.587 + img[i + 2] * 0.114;
        }
      }
      const val = sum / (4 * 255);
      lumGrid[by * 8 + bx] = val;
      lumMean += val;
    }
  }
  lumMean /= 64;

  // Zero-mean unit-norm luminance vector
  let lumNormSq = 0;
  for (let i = 0; i < 64; i++) {
    lumGrid[i] -= lumMean;
    lumNormSq += lumGrid[i] * lumGrid[i];
  }
  const lumNorm = Math.sqrt(lumNormSq) || 1;
  for (let i = 0; i < 64; i++) lumGrid[i] = Number((lumGrid[i] / lumNorm).toFixed(4));

  // 4x4 RGB zone averages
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
      rgbZones[idx++] = Number((r / (16 * 255)).toFixed(4));
      rgbZones[idx++] = Number((g / (16 * 255)).toFixed(4));
      rgbZones[idx++] = Number((b / (16 * 255)).toFixed(4));
    }
  }

  // Horizontal symmetry & eye-band contrast (rows 2..4 of 8x8 grid)
  let symDiff = 0;
  let eyeContrast = 0;
  for (let y = 2; y <= 4; y++) {
    for (let x = 0; x < 4; x++) {
      symDiff += Math.abs(lumGrid[y * 8 + x] - lumGrid[y * 8 + (7 - x)]);
    }
    for (let x = 1; x < 7; x++) {
      eyeContrast += Math.abs(lumGrid[y * 8 + x] - lumGrid[y * 8 + x - 1]);
    }
  }

  return {
    lumGrid,
    rgbZones,
    lumNorm: Number(lumNorm.toFixed(4)),
    symmetry: Number(Math.max(0, 1 - symDiff / 2.2).toFixed(3)),
    eyeContrast: Number(eyeContrast.toFixed(3)),
  };
}

export function comparePhysicalFeatures(profileA, profileB) {
  if (!profileA || !profileB || !profileA.lumGrid || !profileB.lumGrid) return 0;

  let dot = 0;
  for (let i = 0; i < 64; i++) {
    dot += profileA.lumGrid[i] * profileB.lumGrid[i];
  }
  const lumSim = Math.max(0, (dot + 1) * 0.5); // 0..1

  let rgbDist = 0;
  for (let i = 0; i < 48; i++) {
    rgbDist += Math.abs(profileA.rgbZones[i] - profileB.rgbZones[i]);
  }
  const rgbSim = Math.max(0, 1 - (rgbDist / 48) * 1.9);

  return Math.max(0, Math.min(1, lumSim * 0.68 + rgbSim * 0.32));
}

export class DriverMonitor {
  constructor(sound) {
    this.sound = sound;
    this.scratchCanvas = document.createElement('canvas');

    this.enabled = false;
    this.mode = 'bust'; // 'bust' | 'camera'
    this.cameraActive = false;
    this.stream = null;
    this.videoEl = null;

    this.bustSpec = generateRandomBustSpec();
    this.simulatedLookAway = false;
    this.storedProfile = this.loadProfile();

    // Live telemetry
    this.matchScore = 1.0;
    this.isLooking = true;
    this.stoppedPlaying = false;
    this.lastInputTime = 0;
    this.sampleAccum = 0;

    // Warning & 5-second consecutive timeout state
    this.unresponsiveTimer = 0;
    this.consecutiveTimeouts = 0; // 1 => camera turned off (5s); 2 => post-10s collision check -> pause or gameover
    this.postTenSecActive = false;
    this.postTenSecTimer = 0;
    this.tenSecCollisionBaseline = -1;
    this.warningBanner = { active: false, text: '', severity: 'warn', hazard: null };
    this.lastBeepTime = -10;
    this.statusLabel = 'STANDBY';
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

  saveProfile(features, source) {
    const profile = {
      version: 1,
      source,
      enrolledAt: new Date().toISOString(),
      bustSeed: source === 'bust' ? this.bustSpec.seed : null,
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

  randomizeBust() {
    this.bustSpec = generateRandomBustSpec();
    return this.bustSpec;
  }

  /**
   * Enroll from the currently displayed bust canvas (test mode) and enable monitoring.
   */
  enrollFromBust(bustCanvas) {
    renderBustToCanvas(bustCanvas, this.bustSpec, { time: 0, lookAway: false, scanline: false });
    const features = extractPhysicalFeatures(bustCanvas, this.scratchCanvas);
    if (features) {
      this.saveProfile(features, 'bust');
    }
    this.stopCamera();
    this.mode = 'bust';
    this.enabled = true;
    this.cameraActive = true; // virtual test feed active
    this.simulatedLookAway = false;
    this.isLooking = true;
    this.matchScore = 1.0;
    this.unresponsiveTimer = 0;
    this.consecutiveTimeouts = 0;
    this.lastPauseReason = null;
    this.statusLabel = 'TEST BUST ACTIVE';
    return this.storedProfile;
  }

  /**
   * Request webcam access, attach to video element, and optionally enroll live features.
   */
  async startCamera(videoEl, { enrollNow = false } = {}) {
    this.videoEl = videoEl || this.videoEl;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera API not supported in this browser.');
    }
    this.stopCamera();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
      audio: false,
    });
    this.stream = stream;
    if (this.videoEl) {
      this.videoEl.srcObject = stream;
      await this.videoEl.play().catch(() => {});
    }
    this.mode = 'camera';
    this.cameraActive = true;
    this.enabled = true;
    this.unresponsiveTimer = 0;
    this.statusLabel = 'LIVE CAM ACTIVE';

    if (enrollNow && this.videoEl) {
      // Wait briefly for first decoded video frame
      await new Promise((res) => setTimeout(res, 180));
      const features = extractPhysicalFeatures(this.videoEl, this.scratchCanvas);
      if (features) {
        this.saveProfile(features, 'camera');
      }
    }
    return true;
  }

  stopCamera() {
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
  }

  notifyPlayerInput(simTime) {
    this.lastInputTime = simTime;
  }

  setSimulatedLookAway(away) {
    this.simulatedLookAway = Boolean(away);
    if (!away && this.mode === 'bust' && this.cameraActive) {
      this.isLooking = true;
      this.unresponsiveTimer = 0;
      this.consecutiveTimeouts = 0;
    }
  }

  detectUpcomingHazard(state) {
    const p = state.player;
    let closest = null;

    // Check neon barriers ahead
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

    // Check rival cars ahead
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

  update(dt, state, input, miniBustCanvas) {
    const clampedDt = Math.min(dt, 0.05);

    // Keep mini bust canvas animated when in bust mode
    if (miniBustCanvas && this.mode === 'bust' && this.cameraActive) {
      renderBustToCanvas(miniBustCanvas, this.bustSpec, {
        time: state.time,
        lookAway: this.simulatedLookAway,
        scanline: true,
      });
    }

    if (state.mode !== 'playing') {
      this.warningBanner.active = false;
      return;
    }

    // Engagement sequence is driven strictly by the camera (or explicit bust test toggle).
    // If Driver Guard is disabled (skipped), never emit warnings or auto-pause.
    if (!this.enabled) {
      this.warningBanner.active = false;
      this.unresponsiveTimer = 0;
      this.consecutiveTimeouts = 0;
      this.statusLabel = 'DISABLED';
      return;
    }

    // Sample physical features & attention every 0.25s
    this.sampleAccum += clampedDt;
    if (this.cameraActive && this.sampleAccum >= 0.25) {
      this.sampleAccum = 0;
      if (this.mode === 'bust') {
        if (this.simulatedLookAway) {
          this.matchScore = 0.42;
          this.isLooking = false;
        } else {
          this.matchScore = 0.96;
          this.isLooking = true;
        }
      } else if (this.mode === 'camera' && this.videoEl && this.videoEl.readyState >= 2) {
        const current = extractPhysicalFeatures(this.videoEl, this.scratchCanvas);
        if (current && this.storedProfile && this.storedProfile.features) {
          this.matchScore = comparePhysicalFeatures(this.storedProfile.features, current);
          // Relaxed for typical desktop/laptop viewing (facing toward the screen, up to ~1 monitor diagonal away)
          const hasSignal = current.lumNorm > 0.05;
          this.isLooking = hasSignal && this.matchScore >= 0.50;
        }
      }
    }

    // Determine camera-only attention state (keyboard/steering idle is ignored)
    const notLooking = this.cameraActive && !this.isLooking;
    const awaitingAfterCamOff = !this.cameraActive && this.consecutiveTimeouts === 1;

    // 1. Camera Alert Warning: trigger while the camera sees the driver is not looking AND
    //    either a barrier/car approaches, the kart goes off-road, OR the kart just collided.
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
      this.warningBanner = {
        active: true,
        text: alertText,
        severity,
        hazard,
      };
      if (state.time - this.lastBeepTime >= 0.85) {
        this.lastBeepTime = state.time;
        if (this.sound && typeof this.sound.playWarning === 'function') {
          this.sound.playWarning(severity === 'critical');
        }
      }
    } else {
      this.warningBanner.active = false;
    }

    // 2. Five-second camera-only non-response escalation:
    //    1st 5s (5s total)  -> turn camera off (consecutiveTimeouts = 1)
    //    2nd 5s (10s total) -> check for collision OR off-road right after 10th second:
    //                          - collided or off-road -> Game Over
    //                          - otherwise            -> Pause
    if (this.postTenSecActive) {
      this.postTenSecTimer += clampedDt;
      const collidedAfterTen =
        state.player && state.player.lastCollisionTime > this.tenSecCollisionBaseline;
      const hazardAfterTen = collidedAfterTen || isOffRoad;

      if (hazardAfterTen) {
        this.postTenSecActive = false;
        this.postTenSecTimer = 0;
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
            // ignore storage quota errors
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
        this.lastPauseReason = 'AUTO-PAUSED: Camera detected no response for 10 seconds.';
        this.statusLabel = 'AUTO-PAUSED (10s)';
        state.mode = 'paused';
        state.showToast('GAME PAUSED: 10s NO RESPONSE', '#ffd43b', 2.4);
      } else {
        this.statusLabel = `10s ELAPSED · CHECKING (${(1.5 - this.postTenSecTimer).toFixed(1)}s)`;
      }
      return;
    }

    const unresponsive = notLooking || awaitingAfterCamOff;
    if (unresponsive) {
      this.unresponsiveTimer += clampedDt;
      const remaining = Math.max(0, 5.0 - this.unresponsiveTimer);

      if (this.consecutiveTimeouts === 0) {
        this.statusLabel = `NO FACE MATCH · CAM OFF IN ${remaining.toFixed(1)}s`;
      } else {
        this.statusLabel = `NO CAMERA RESPONSE · CHECK IN ${remaining.toFixed(1)}s`;
      }

      if (this.unresponsiveTimer >= 5.0) {
        this.unresponsiveTimer = 0;
        this.consecutiveTimeouts += 1;

        if (this.consecutiveTimeouts === 1) {
          // 1st consecutive 5s timeout: turn camera off (game keeps running even off-road or on collision)
          this.stopCamera();
          this.isLooking = false;
          this.statusLabel = 'CAM OFF (5s NO MATCH · 1/2)';
          state.showToast('CAMERA TURNED OFF (5s NO RESPONSE)', '#ffd43b', 2.4);
        } else {
          // 2nd consecutive 5s timeout (10s total): pause unless player collides again right after 10s
          this.stopCamera();
          this.isLooking = false;
          this.postTenSecActive = true;
          this.postTenSecTimer = 0;
          this.tenSecCollisionBaseline = state.player ? state.player.lastCollisionTime : -1;
          this.statusLabel = '10s ELAPSED · CHECKING COLLISION';
        }
      }
    } else if (this.cameraActive && this.isLooking) {
      // Camera sees the enrolled driver again -> reset timers & strikes
      this.unresponsiveTimer = 0;
      this.consecutiveTimeouts = 0;
      this.postTenSecActive = false;
      this.postTenSecTimer = 0;
      this.statusLabel =
        this.mode === 'bust'
          ? `BUST MATCH ${Math.round(this.matchScore * 100)}%`
          : `DRIVER MATCH ${Math.round(this.matchScore * 100)}%`;
    } else if (!this.cameraActive) {
      this.unresponsiveTimer = 0;
      this.statusLabel = 'CAM OFF';
    }
  }
}
