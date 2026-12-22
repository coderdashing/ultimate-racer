// Shared Neon Go-Kart Infinite Racing Simulation Engine
// Features competitive named NPC pack with AI racing & slipstream drafting,
// dynamic neon biomes, and customizable kart chassis/livery/trail/difficulty.

export const ROAD_HALF_WIDTH = 6.5; // Total road width = 13.0m
export const LANES = [-0.72, -0.24, 0.24, 0.72];

export const ITEM_TYPES = {
  TURBO: { id: 'TURBO', name: 'NITRO', icon: '⚡', color: '#00f5ff' },
  SHIELD: { id: 'SHIELD', name: 'AEGIS', icon: '🛡️', color: '#39ff88' },
  PLASMA: { id: 'PLASMA', name: 'PLASMA', icon: '☄️', color: '#ff2bd6' },
  MAGNET: { id: 'MAGNET', name: 'MAGNET', icon: '🧲', color: '#ffd43b' },
};

const ITEM_KEYS = Object.keys(ITEM_TYPES);

// Customizable Kart Chassis Models
export const CHASSIS_MODELS = {
  interceptor: { id: 'interceptor', label: 'INTERCEPTOR', speedMult: 1.0, driftMult: 1.0, steerMult: 1.0 },
  drifter: { id: 'drifter', label: 'DRIFTER-X', speedMult: 0.98, driftMult: 1.28, steerMult: 1.1 },
  apex: { id: 'apex', label: 'APEX GT', speedMult: 1.06, driftMult: 0.94, steerMult: 0.98 },
};

// Customizable Neon Livery Colors
export const KART_COLORS = {
  cyan: { id: 'cyan', label: 'Cyber Cyan', rgb: [0.0, 0.95, 1.0], hex: '#00f5ff' },
  magenta: { id: 'magenta', label: 'Hot Magenta', rgb: [1.0, 0.17, 0.84], hex: '#ff2bd6' },
  lime: { id: 'lime', label: 'Acid Lime', rgb: [0.22, 1.0, 0.53], hex: '#39ff88' },
  gold: { id: 'gold', label: 'Solar Gold', rgb: [1.0, 0.83, 0.23], hex: '#ffd43b' },
  crimson: { id: 'crimson', label: 'Laser Red', rgb: [1.0, 0.2, 0.33], hex: '#ff3355' },
  violet: { id: 'violet', label: 'Ultraviolet', rgb: [0.68, 0.34, 1.0], hex: '#ad57ff' },
};

// Customizable Exhaust & Underglow Trails
export const TRAIL_STYLES = {
  match: { id: 'match', label: 'MATCH PAINT' },
  rainbow: { id: 'rainbow', label: 'PRISM RAINBOW' },
  plasma: { id: 'plasma', label: 'PLASMA FIRE' },
  ice: { id: 'ice', label: 'ICE PULSE' },
  supernova: { id: 'supernova', label: 'SUPERNOVA GOLD' },
};

// Limited Edition Collector Trim & Aero Packs
export const LIMITED_EDITIONS = {
  none: {
    id: 'none',
    label: 'STANDARD',
    tag: 'BASE',
    desc: 'Factory-spec neon kart frame with standard rear wing and side trim.',
    accentHex: '#00f5ff',
  },
  founder: {
    id: 'founder',
    label: "FOUNDER'S GOLD",
    tag: '001/100',
    desc: 'Collector gold crest, crown halo beacon, twin gold rear fins, and warm specular trim.',
    accentHex: '#ffd43b',
  },
  holo: {
    id: 'holo',
    label: 'HOLO-PRISM 01',
    tag: 'LTD ED',
    desc: 'Phase-shifting iridescent body trim, pulsing prismatic wing tips, and aurora underglow.',
    accentHex: '#ff2bd6',
  },
  stealth: {
    id: 'stealth',
    label: 'MIDNIGHT STEALTH',
    tag: 'PROTO',
    desc: 'Matte obsidian carbon shell with razor laser-red edge accents and twin blade spoilers.',
    accentHex: '#ff3355',
  },
  overdrive: {
    id: 'overdrive',
    label: 'OVERDRIVE APEX',
    tag: 'ULTRA',
    desc: 'Wide energy-wing aero kit, glowing dual reactor pods, and high-voltage trim rails.',
    accentHex: '#39ff88',
  },
};

// Landscape Scenery Detail Density
export const LANDSCAPE_DETAILS = {
  minimal: { id: 'minimal', label: 'MINIMAL' },
  standard: { id: 'standard', label: 'STANDARD' },
  ultra: { id: 'ultra', label: 'ULTRA DETAIL' },
};

// Dynamic Neon Biomes (cycle every 500m in Auto mode, or lockable in Garage)
export const BIOMES = {
  sunset: {
    id: 'sunset',
    name: 'CYBER SUNSET',
    short: 'SUNSET',
    skyTop: [0.02, 0.01, 0.09],
    skyMid: [0.11, 0.03, 0.24],
    skyHor: [0.34, 0.05, 0.38],
    sunTop: [1.0, 0.86, 0.22],
    sunBot: [1.0, 0.12, 0.55],
    fog: [0.11, 0.03, 0.22],
    roadA: [0.07, 0.05, 0.16],
    roadB: [0.09, 0.06, 0.20],
    groundA: [0.16, 0.04, 0.32],
    groundB: [0.05, 0.015, 0.13],
    curbL: [0.0, 0.96, 1.0],
    curbR: [1.0, 0.18, 0.84],
    laneMid: [0.95, 0.25, 0.85],
    laneSide: [0.0, 0.78, 0.92],
    archA: [0.0, 0.85, 1.0],
    archB: [1.0, 0.16, 0.82],
    pipBg: '#070316',
    pipGrid: 'rgba(140, 45, 230, 0.24)',
    pipRoad: '#120c2c',
    pipCurbL: '#00f5ff',
    pipCurbR: '#ff2bd6',
  },
  toxic: {
    id: 'toxic',
    name: 'TOXIC OVERDRIVE',
    short: 'TOXIC',
    skyTop: [0.01, 0.06, 0.05],
    skyMid: [0.03, 0.16, 0.12],
    skyHor: [0.10, 0.34, 0.14],
    sunTop: [0.85, 1.0, 0.2],
    sunBot: [0.08, 0.92, 0.45],
    fog: [0.03, 0.14, 0.10],
    roadA: [0.04, 0.11, 0.09],
    roadB: [0.06, 0.14, 0.11],
    groundA: [0.06, 0.24, 0.14],
    groundB: [0.02, 0.08, 0.05],
    curbL: [0.22, 1.0, 0.53],
    curbR: [0.95, 1.0, 0.18],
    laneMid: [0.95, 1.0, 0.22],
    laneSide: [0.2, 0.92, 0.52],
    archA: [0.22, 1.0, 0.53],
    archB: [0.92, 1.0, 0.15],
    pipBg: '#03110c',
    pipGrid: 'rgba(57, 255, 136, 0.22)',
    pipRoad: '#091f17',
    pipCurbL: '#39ff88',
    pipCurbR: '#e8ff33',
  },
  solar: {
    id: 'solar',
    name: 'SOLAR FLARE',
    short: 'SOLAR',
    skyTop: [0.08, 0.01, 0.04],
    skyMid: [0.24, 0.04, 0.08],
    skyHor: [0.46, 0.14, 0.06],
    sunTop: [1.0, 0.95, 0.4],
    sunBot: [1.0, 0.22, 0.08],
    fog: [0.20, 0.05, 0.07],
    roadA: [0.14, 0.05, 0.07],
    roadB: [0.18, 0.07, 0.09],
    groundA: [0.32, 0.09, 0.05],
    groundB: [0.11, 0.03, 0.03],
    curbL: [1.0, 0.52, 0.08],
    curbR: [1.0, 0.16, 0.28],
    laneMid: [1.0, 0.82, 0.22],
    laneSide: [1.0, 0.45, 0.12],
    archA: [1.0, 0.55, 0.1],
    archB: [1.0, 0.18, 0.3],
    pipBg: '#160408',
    pipGrid: 'rgba(255, 110, 30, 0.24)',
    pipRoad: '#250b10',
    pipCurbL: '#ff8814',
    pipCurbR: '#ff2b4a',
  },
  arctic: {
    id: 'arctic',
    name: 'ARCTIC PRISM',
    short: 'ARCTIC',
    skyTop: [0.01, 0.03, 0.11],
    skyMid: [0.04, 0.12, 0.28],
    skyHor: [0.12, 0.32, 0.48],
    sunTop: [0.92, 0.99, 1.0],
    sunBot: [0.18, 0.72, 1.0],
    fog: [0.05, 0.13, 0.26],
    roadA: [0.05, 0.09, 0.18],
    roadB: [0.07, 0.12, 0.23],
    groundA: [0.08, 0.22, 0.38],
    groundB: [0.02, 0.07, 0.16],
    curbL: [0.45, 0.95, 1.0],
    curbR: [0.68, 0.42, 1.0],
    laneMid: [0.85, 0.97, 1.0],
    laneSide: [0.35, 0.82, 1.0],
    archA: [0.45, 0.95, 1.0],
    archB: [0.7, 0.45, 1.0],
    pipBg: '#030b1a',
    pipGrid: 'rgba(90, 210, 255, 0.22)',
    pipRoad: '#0a1830',
    pipCurbL: '#73f2ff',
    pipCurbR: '#ad6bff',
  },
  orbital: {
    id: 'orbital',
    name: 'ORBITAL VOID',
    short: 'ORBITAL',
    skyTop: [0.005, 0.005, 0.025],
    skyMid: [0.02, 0.015, 0.07],
    skyHor: [0.08, 0.04, 0.18],
    sunTop: [0.95, 0.96, 1.0],
    sunBot: [0.45, 0.25, 1.0],
    fog: [0.02, 0.015, 0.06],
    roadA: [0.04, 0.04, 0.11],
    roadB: [0.06, 0.05, 0.15],
    groundA: [0.02, 0.02, 0.06],
    groundB: [0.005, 0.005, 0.02],
    curbL: [0.72, 0.48, 1.0],
    curbR: [0.0, 0.95, 1.0],
    laneMid: [1.0, 0.95, 1.0],
    laneSide: [0.55, 0.42, 1.0],
    archA: [0.72, 0.48, 1.0],
    archB: [0.0, 0.95, 1.0],
    pipBg: '#02020a',
    pipGrid: 'rgba(130, 110, 255, 0.2)',
    pipRoad: '#09091e',
    pipCurbL: '#b87aff',
    pipCurbR: '#00f5ff',
  },
};

export const BIOME_ORDER = ['sunset', 'toxic', 'solar', 'arctic', 'orbital'];

export const DIFFICULTY_LEVELS = {
  cruise: { id: 'cruise', label: 'CRUISE', npcPace: 0.93, barrierMult: 0.78, scoreMult: 0.85 },
  pro: { id: 'pro', label: 'PRO', npcPace: 1.0, barrierMult: 1.0, scoreMult: 1.0 },
  hyper: { id: 'hyper', label: 'HYPER', npcPace: 1.07, barrierMult: 1.28, scoreMult: 1.35 },
};

export const PIP_MODES = {
  standard: { id: 'standard', label: 'STANDARD', aheadV: 105, aheadH: 125 },
  wide: { id: 'wide', label: 'TACTICAL WIDE', aheadV: 165, aheadH: 190 },
};

// Named Competitive NPC Roster (7 AI racers competing with the player for 1st–8th!)
const NPC_ROSTER = [
  { name: 'VEX-01', chassis: 'apex', body: [1.0, 0.18, 0.55], hex: '#ff2e8c', style: 'speedster', skill: 1.03 },
  { name: 'NOVA', chassis: 'drifter', body: [0.22, 1.0, 0.53], hex: '#39ff88', style: 'drifter', skill: 1.01 },
  { name: 'KAIRO', chassis: 'interceptor', body: [1.0, 0.56, 0.08], hex: '#ff8f14', style: 'hunter', skill: 0.99 },
  { name: 'LYRA', chassis: 'apex', body: [0.68, 0.34, 1.0], hex: '#ad57ff', style: 'speedster', skill: 1.02 },
  { name: 'ZED-9', chassis: 'drifter', body: [1.0, 0.84, 0.2], hex: '#ffd633', style: 'blocker', skill: 0.97 },
  { name: 'PULSE', chassis: 'interceptor', body: [1.0, 0.25, 0.35], hex: '#ff4059', style: 'hunter', skill: 0.98 },
  { name: 'ORION', chassis: 'drifter', body: [0.42, 0.78, 1.0], hex: '#6bc7ff', style: 'drifter', skill: 0.96 },
];

const DEFAULT_CONFIG = {
  chassis: 'interceptor',
  color: 'cyan',
  trail: 'match',
  edition: 'none',
  biomeMode: 'auto',
  landscapeDetail: 'ultra',
  difficulty: 'pro',
  pipView: 'standard',
  showNpcBoundingBoxes: false,
};

function loadConfig() {
  try {
    const raw = localStorage.getItem('neon_kart_infinity_config');
    if (!raw) return { ...DEFAULT_CONFIG };
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

// Smooth procedural infinite road curvature (dx/dz rate)
export function trackCurveAt(z) {
  const s = z * 0.0055;
  const intensity = Math.min(1.35, 0.65 + z * 0.00012);
  return (
    (Math.sin(s) * 0.55 +
      Math.sin(s * 0.43 + 1.3) * 0.45 +
      Math.cos(s * 1.37 - 0.7) * 0.22) *
    intensity
  );
}

// Smooth procedural infinite road elevation (meters)
export function trackElevationAt(z) {
  const s = z * 0.008;
  return Math.sin(s) * 2.2 + Math.sin(s * 0.41 + 2.1) * 1.8;
}

export class GameState {
  constructor(sound) {
    this.sound = sound;
    this.bestScore = Number(localStorage.getItem('neon_kart_infinity_best') || 0);
    this.config = loadConfig();
    this.mode = 'start'; // 'start' | 'playing' | 'paused' | 'gameover'
    this.toast = { text: '', color: '#00f5ff', timer: 0 };
    this.reset();
  }

  saveConfig(patch) {
    this.config = { ...this.config, ...patch };
    try {
      localStorage.setItem('neon_kart_infinity_config', JSON.stringify(this.config));
    } catch {
      // ignore storage quota issues
    }
    this.updateActiveBiome(false);
  }

  getActiveBiome() {
    if (this.config.biomeMode !== 'auto' && BIOMES[this.config.biomeMode]) {
      return BIOMES[this.config.biomeMode];
    }
    const idx = Math.floor(this.distance / 500) % BIOME_ORDER.length;
    return BIOMES[BIOME_ORDER[idx]];
  }

  cycleBiomeLive() {
    const curId = this.getActiveBiome().id;
    const nextIdx = (BIOME_ORDER.indexOf(curId) + 1) % BIOME_ORDER.length;
    const nextId = BIOME_ORDER[nextIdx];
    this.saveConfig({ biomeMode: nextId });
    const b = BIOMES[nextId];
    this.showToast(`ENVIRONMENT: ${b.name}`, b.pipCurbL, 1.5);
  }

  toggleNpcBoundingBoxes() {
    const next = !this.config.showNpcBoundingBoxes;
    this.saveConfig({ showNpcBoundingBoxes: next });
    this.showToast(next ? 'NPC BOUNDING BOXES: ON' : 'NPC BOUNDING BOXES: OFF', next ? '#39ff88' : '#00f5ff', 1.15);
  }

  getPlayerColor() {
    return KART_COLORS[this.config.color] || KART_COLORS.cyan;
  }

  getTrailColor(time, isBoosting, driftTier) {
    if (this.config.trail === 'supernova') {
      const pulse = 0.75 + 0.25 * Math.sin(time * 10.0);
      return [1.0, 0.78 * pulse, 0.18 * pulse];
    }
    if (this.config.trail === 'rainbow') {
      const r = 0.55 + 0.45 * Math.sin(time * 7.0);
      const g = 0.55 + 0.45 * Math.sin(time * 7.0 + 2.09);
      const b = 0.55 + 0.45 * Math.sin(time * 7.0 + 4.18);
      return [r, g, b];
    }
    if (this.config.trail === 'plasma') {
      return isBoosting ? [1.0, 0.85, 0.2] : [1.0, 0.28, 0.08];
    }
    if (this.config.trail === 'ice') {
      return isBoosting ? [0.85, 0.98, 1.0] : [0.2, 0.82, 1.0];
    }
    // 'match'
    if (isBoosting) return [0.0, 0.96, 1.0];
    if (driftTier === 3) return [1.0, 0.17, 0.84];
    if (driftTier === 2) return [1.0, 0.5, 0.0];
    return this.getPlayerColor().rgb;
  }

  reset() {
    this.time = 0;
    this.score = 0;
    this.distance = 0;
    this.coins = 0;
    this.combo = 1.0;
    this.comboTimer = 0;
    this.playerRank = 5;
    this.totalRacers = NPC_ROSTER.length + 1;
    this.lastBiomeId = this.getActiveBiome().id;

    // Player kart state
    this.player = {
      z: 0,
      x: 0,
      vx: 0,
      y: 0,
      vy: 0,
      speed: 48,
      steerAngle: 0,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      driftAngle: 0,
      boostTimer: 0,
      boostPower: 0,
      turboRamTimer: 0,
      magnetTimer: 0,
      shieldActive: false,
      invulnTimer: 0,
      hearts: 3,
      maxHearts: 3,
      heldItem: null,
      wheelSpin: 0,
      airborne: false,
      trickReady: false,
      shakeTimer: 0,
      shakeAmp: 0,
      draftCharge: 0,
      isDrafting: false,
    };

    // World entities
    this.coinsList = [];
    this.boostPads = [];
    this.ramps = [];
    this.itemBoxes = [];
    this.barriers = [];
    this.rivals = [];
    this.ambientNpcs = [];
    this.projectiles = [];
    this.particles = [];

    this.nextSpawnZ = 42;
    this.entityIdCounter = 1;

    // Spawn ambient NPCs everywhere: off-road hover-bikers, overhead camera drones, and sky-cruisers
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.ambientNpcs.push({
        id: this.entityIdCounter++,
        kind: 'outrunner',
        side,
        x: side * (1.45 + (i % 3) * 0.45),
        y: 0.45,
        z: 15 + i * 36,
        speedOffset: 4 + (i % 3) * 6,
        phase: i * 1.4,
        color: side < 0 ? [0.0, 0.95, 1.0] : [1.0, 0.25, 0.85],
        hex: side < 0 ? '#00f5ff' : '#ff40d9',
      });
    }
    for (let i = 0; i < 4; i++) {
      this.ambientNpcs.push({
        id: this.entityIdCounter++,
        kind: 'drone',
        side: i % 2 === 0 ? -1 : 1,
        x: (i % 2 === 0 ? -1 : 1) * 1.15,
        y: 4.4 + (i % 2) * 1.6,
        z: 22 + i * 48,
        speedOffset: 10 + i * 3,
        phase: i * 2.1,
        color: [1.0, 0.84, 0.22],
        hex: '#ffd638',
      });
    }
    for (let i = 0; i < 4; i++) {
      this.ambientNpcs.push({
        id: this.entityIdCounter++,
        kind: 'skyCruiser',
        side: i % 2 === 0 ? -1 : 1,
        x: (i - 1.5) * 1.6,
        y: 12.5 + (i % 3) * 2.4,
        z: 40 + i * 55,
        speedOffset: 38 + i * 8,
        phase: i * 1.7,
        color: i % 2 === 0 ? [0.45, 0.95, 1.0] : [1.0, 0.2, 0.65],
        hex: i % 2 === 0 ? '#73f2ff' : '#ff33a6',
      });
    }

    // Initialize the 7 persistent competitive NPC racers staggered on the starting grid
    NPC_ROSTER.forEach((npc, idx) => {
      const laneX = LANES[idx % LANES.length];
      // Place 4 ahead and 3 slightly behind/alongside at start
      const startZ = (idx - 2) * 16 + 18;
      this.rivals.push({
        id: this.entityIdCounter++,
        name: npc.name,
        chassis: npc.chassis,
        style: npc.style,
        skill: npc.skill,
        x: laneX,
        targetX: laneX,
        z: startZ,
        speed: 46 + idx * 1.4,
        driftAngle: 0,
        boostTimer: 0,
        palette: { body: npc.body, hex: npc.hex },
        laneTimer: 1.2 + Math.random() * 2.0,
        spunOut: 0,
        nearMissed: false,
        rank: idx + 1,
      });
    });

    this.updateRankings();
    this.spawnAhead(260);
  }

  updateActiveBiome(announce = true) {
    const b = this.getActiveBiome();
    if (b.id !== this.lastBiomeId) {
      this.lastBiomeId = b.id;
      if (announce && this.mode === 'playing') {
        this.showToast(`ENTERING ${b.name}`, b.pipCurbL, 1.8);
      }
    }
  }

  showToast(text, color = '#00f5ff', duration = 1.25) {
    this.toast.text = text;
    this.toast.color = color;
    this.toast.timer = duration;
  }

  startGame() {
    this.reset();
    this.mode = 'playing';
    this.sound.unlock();
    this.showToast('3.. 2.. 1.. GO! BEAT THE PACK', '#00f5ff', 1.5);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
    }
  }

  triggerItem() {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (!p.heldItem) return;

    const item = p.heldItem;
    p.heldItem = null;

    if (item === 'TURBO') {
      p.boostTimer = Math.max(p.boostTimer, 2.8);
      p.boostPower = Math.max(p.boostPower, 46);
      p.turboRamTimer = 2.8;
      this.sound.playBoost(3);
      this.showToast('NITRO SURGE!', ITEM_TYPES.TURBO.color);
      this.burstParticles(p.x, p.y + 0.5, p.z, 18, [0.0, 0.96, 1.0]);
    } else if (item === 'SHIELD') {
      p.shieldActive = true;
      this.sound.playShieldBlock();
      this.showToast('NEON AEGIS ACTIVE', ITEM_TYPES.SHIELD.color);
    } else if (item === 'PLASMA') {
      this.projectiles.push({
        id: this.entityIdCounter++,
        x: p.x,
        z: p.z + 3.2,
        speed: p.speed + 98,
        life: 2.6,
      });
      this.sound.playPlasmaFire();
      this.showToast('PLASMA SHELL FIRED!', ITEM_TYPES.PLASMA.color);
    } else if (item === 'MAGNET') {
      p.magnetTimer = 6.5;
      this.sound.playItemPickup();
      this.showToast('COIN MAGNET ONLINE', ITEM_TYPES.MAGNET.color);
    }
  }

  burstParticles(x, y, z, count, colorRgb) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 2.2,
        vy: Math.random() * 6 + 1.5,
        vz: (Math.random() - 0.5) * 18,
        color: colorRgb,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        size: 0.25 + Math.random() * 0.35,
      });
    }
  }

  spawnAhead(horizonZ) {
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;

    while (this.nextSpawnZ < horizonZ) {
      const z = this.nextSpawnZ;
      const difficulty = Math.min(1, z / 2200);
      const roll = Math.random();

      // 1. Coin arc along a racing line
      if (Math.random() < 0.74) {
        const lane = LANES[Math.floor(Math.random() * LANES.length)];
        const count = 4 + Math.floor(Math.random() * 3);
        const curveBias = Math.sign(trackCurveAt(z)) * 0.12;
        for (let i = 0; i < count; i++) {
          const cx = Math.max(-0.82, Math.min(0.82, lane + curveBias * (i / count)));
          this.coinsList.push({
            id: this.entityIdCounter++,
            x: cx,
            z: z + i * 5.2,
            collected: false,
          });
        }
      }

      // 2. Boost pad or Jump Ramp
      if (roll < 0.26) {
        const lane = LANES[Math.floor(Math.random() * LANES.length)];
        this.boostPads.push({
          id: this.entityIdCounter++,
          x: lane,
          z: z + 4,
          width: 0.34,
          length: 9,
          used: false,
        });
      } else if (roll < 0.39) {
        const lane = LANES[1 + Math.floor(Math.random() * 2)];
        this.ramps.push({
          id: this.entityIdCounter++,
          x: lane,
          z: z + 6,
          width: 0.42,
          length: 8.5,
          used: false,
        });
      }

      // 3. Item Box row
      if (Math.random() < 0.36) {
        const boxCount = Math.random() < 0.5 ? 2 : 3;
        const usedLanes = new Set();
        while (usedLanes.size < boxCount) {
          usedLanes.add(LANES[Math.floor(Math.random() * LANES.length)]);
        }
        for (const lx of usedLanes) {
          this.itemBoxes.push({
            id: this.entityIdCounter++,
            x: lx,
            z: z + 14,
            collected: false,
          });
        }
      }

      // 4. Neon Barriers (scaled by difficulty, always leaving open lanes)
      const barrierChance = Math.min(0.92, (0.52 + difficulty * 0.3) * diffCfg.barrierMult);
      if (Math.random() < barrierChance) {
        const numBarriers = Math.random() < (0.34 + difficulty * 0.35) * diffCfg.barrierMult ? 2 : 1;
        const shuffled = [...LANES].sort(() => Math.random() - 0.5);
        for (let b = 0; b < numBarriers; b++) {
          this.barriers.push({
            id: this.entityIdCounter++,
            x: shuffled[b],
            z: z + 24,
            width: 0.34,
            destroyed: false,
            nearMissed: false,
          });
        }
      }

      const spacing = Math.max(25, 40 - difficulty * 13);
      this.nextSpawnZ += spacing;
    }
  }

  updateRankings() {
    const p = this.player;
    const all = [{ isPlayer: true, z: p.z }, ...this.rivals.map((r) => ({ isPlayer: false, ref: r, z: r.z }))];
    all.sort((a, b) => b.z - a.z);
    all.forEach((entry, idx) => {
      if (entry.isPlayer) {
        this.playerRank = idx + 1;
      } else {
        entry.ref.rank = idx + 1;
      }
    });
  }

  update(dt, input) {
    const clampedDt = Math.min(dt, 0.05);

    if (this.toast.timer > 0) {
      this.toast.timer = Math.max(0, this.toast.timer - clampedDt);
    }

    // Attract-mode gentle cruise on start screen (NPCs cruise along too!)
    if (this.mode === 'start') {
      this.time += clampedDt;
      this.player.z += 30 * clampedDt;
      this.player.x = Math.sin(this.time * 0.65) * 0.35;
      this.player.wheelSpin += 30 * clampedDt * 0.5;
      for (const r of this.rivals) {
        r.z += 30 * clampedDt;
        r.x += (Math.sin(this.time * 0.8 + r.id) * 0.65 - r.x) * clampedDt;
      }
      this.updateAmbientNpcs(clampedDt, 30);
      this.spawnAhead(this.player.z + 260);
      this.pruneBehind(this.player.z - 45);
      this.sound.updateContinuous(0, false, 0, false);
      return;
    }

    if (this.mode !== 'playing') {
      this.sound.updateContinuous(0, false, 0, false);
      return;
    }

    this.time += clampedDt;
    const p = this.player;
    const chassis = CHASSIS_MODELS[this.config.chassis] || CHASSIS_MODELS.interceptor;
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;

    // Timers
    if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - clampedDt);
    if (p.turboRamTimer > 0) p.turboRamTimer = Math.max(0, p.turboRamTimer - clampedDt);
    if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - clampedDt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - clampedDt);
    if (p.shakeTimer > 0) p.shakeTimer = Math.max(0, p.shakeTimer - clampedDt);

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) {
        this.combo = 1.0;
      }
    }

    // Steering input
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.steerAngle += (steerInput - p.steerAngle) * Math.min(1, clampedDt * 12);

    // Go-Kart Drifting & 3-Tier Mini-Turbo
    const wantsDrift = input.drift && !p.airborne;
    if (wantsDrift) {
      if (p.driftDir === 0 && Math.abs(steerInput) > 0.1) {
        p.driftDir = Math.sign(steerInput);
        p.driftCharge = 0;
        p.driftTier = 0;
        if (p.y <= 0.01) {
          p.vy = 3.4;
        }
      }
      if (p.driftDir !== 0) {
        const leanFactor = (steerInput === p.driftDir ? 1.35 : steerInput === 0 ? 0.85 : 0.45) * chassis.driftMult;
        p.driftCharge += clampedDt * leanFactor;

        const prevTier = p.driftTier;
        if (p.driftCharge >= 2.0) p.driftTier = 3;
        else if (p.driftCharge >= 1.2) p.driftTier = 2;
        else if (p.driftCharge >= 0.5) p.driftTier = 1;

        if (p.driftTier > prevTier) {
          const tierColor =
            p.driftTier === 3 ? [1.0, 0.17, 0.84] : p.driftTier === 2 ? [1.0, 0.48, 0.0] : [0.0, 0.96, 1.0];
          this.burstParticles(p.x, p.y + 0.25, p.z - 1.2, 10, tierColor);
        }

        if (Math.random() < 0.65) {
          const col =
            p.driftTier === 3
              ? [1.0, 0.17, 0.84]
              : p.driftTier === 2
              ? [1.0, 0.48, 0.0]
              : p.driftTier === 1
              ? [0.0, 0.96, 1.0]
              : [0.8, 0.9, 1.0];
          this.particles.push({
            x: p.x - p.driftDir * 0.12,
            y: p.y + 0.15,
            z: p.z - 1.3,
            vx: -p.driftDir * (0.4 + Math.random() * 0.5),
            vy: 1.5 + Math.random() * 2.5,
            vz: -6 - Math.random() * 8,
            color: col,
            life: 0.28,
            maxLife: 0.28,
            size: 0.22,
          });
        }
      }
    } else if (p.driftDir !== 0) {
      if (p.driftTier > 0) {
        const durations = [0, 0.9, 1.45, 2.15];
        const powers = [0, 22, 32, 44];
        const labels = ['', 'MINI-TURBO!', 'SUPER MINI-TURBO!', 'ULTRA DRIFT BOOST!'];
        const colors = ['', '#00f5ff', '#ff7b00', '#ff2bd6'];
        p.boostTimer = Math.max(p.boostTimer, durations[p.driftTier]);
        p.boostPower = Math.max(p.boostPower, powers[p.driftTier]);
        this.addScore(180 * p.driftTier);
        this.bumpCombo(0.25 * p.driftTier);
        this.sound.playBoost(p.driftTier);
        this.showToast(labels[p.driftTier], colors[p.driftTier]);
      }
      p.driftDir = 0;
      p.driftCharge = 0;
      p.driftTier = 0;
    }

    const targetDriftAngle = p.driftDir !== 0 ? p.driftDir * 0.34 + steerInput * 0.12 : steerInput * 0.14;
    p.driftAngle += (targetDriftAngle - p.driftAngle) * Math.min(1, clampedDt * 11);

    const curve = trackCurveAt(p.z);
    const steerAuthority = (p.driftDir !== 0 ? 1.85 : 1.55) * chassis.steerMult;
    const driftBias = p.driftDir * 0.52;
    const targetVx = (steerInput * steerAuthority + driftBias) - curve * (p.speed / 120) * 0.42;
    p.vx += (targetVx - p.vx) * Math.min(1, clampedDt * 10);
    p.x += p.vx * clampedDt;

    if (p.x < -0.94) {
      p.x = -0.94;
      p.vx = Math.max(0, p.vx * -0.2);
    } else if (p.x > 0.94) {
      p.x = 0.94;
      p.vx = Math.min(0, p.vx * -0.2);
    }

    // Vertical physics
    if (p.y > 0 || p.vy > 0) {
      p.y += p.vy * clampedDt;
      p.vy -= 26 * clampedDt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        if (p.airborne && p.trickReady) {
          p.boostTimer = Math.max(p.boostTimer, 1.0);
          p.boostPower = Math.max(p.boostPower, 24);
          this.addScore(250);
          this.bumpCombo(0.3);
          this.sound.playBoost(2);
          this.showToast('AIR TRICK BOOST! +250', '#ff2bd6');
        }
        p.airborne = false;
        p.trickReady = false;
      }
    }

    // Forward speed progression
    const distanceTierSpeed = Math.min(40, this.distance * 0.011);
    const coinBonus = Math.min(10, this.coins * 0.28);
    const baseCruise = (50 + distanceTierSpeed + coinBonus) * chassis.speedMult;
    const activeBoost = p.boostTimer > 0 ? p.boostPower : 0;
    const driftDrag = p.driftDir !== 0 && p.boostTimer <= 0 ? -3.2 : 0;
    const draftBonus = p.isDrafting ? 7.5 : 0;
    const targetSpeed = baseCruise + activeBoost + driftDrag + draftBonus;
    p.speed += (targetSpeed - p.speed) * Math.min(1, clampedDt * (p.boostTimer > 0 ? 7.5 : 3.2));

    const dz = p.speed * clampedDt;
    p.z += dz;
    this.distance = Math.floor(p.z);
    // Position bonus: holding 1st place earns extra score!
    const posBonus = this.playerRank === 1 ? 1.25 : this.playerRank <= 3 ? 1.1 : 1.0;
    this.score += dz * 1.4 * this.combo * diffCfg.scoreMult * posBonus;
    p.wheelSpin += dz * 0.55;

    this.updateActiveBiome(true);

    const speedRatio = Math.min(1, Math.max(0, (p.speed - 40) / 85));
    this.sound.updateContinuous(speedRatio, p.driftDir !== 0, p.driftTier, true);

    this.updateCoins(clampedDt);
    this.updateBoostPads();
    this.updateRamps();
    this.updateItemBoxes();
    this.updateProjectiles(clampedDt);
    this.updateRivals(clampedDt, baseCruise);
    this.updateAmbientNpcs(clampedDt, p.speed);
    this.updateBarriers();
    this.updateParticles(clampedDt);
    this.updateRankings();

    this.spawnAhead(p.z + 275);
    this.pruneBehind(p.z - 55);
  }

  addScore(points) {
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;
    this.score += points * this.combo * diffCfg.scoreMult;
  }

  bumpCombo(amount) {
    this.combo = Math.min(5.0, +(this.combo + amount).toFixed(2));
    this.comboTimer = 4.5;
  }

  updateCoins(dt) {
    const p = this.player;
    for (const c of this.coinsList) {
      if (c.collected) continue;
      const dz = c.z - p.z;
      const dx = c.x - p.x;

      if (p.magnetTimer > 0 && dz > -3 && dz < 34) {
        c.x += (p.x - c.x) * Math.min(1, dt * 10);
        c.z += (p.z - c.z) * Math.min(1, dt * 6);
      }

      if (Math.abs(dz) < 3.0 && Math.abs(dx) < 0.22 && p.y < 2.2) {
        c.collected = true;
        this.coins += 1;
        this.addScore(45);
        this.sound.playCoin();
        this.burstParticles(c.x, 0.8, c.z, 6, [1.0, 0.83, 0.23]);
      }
    }
  }

  updateBoostPads() {
    const p = this.player;
    if (p.y > 0.6) return;
    for (const pad of this.boostPads) {
      if (pad.used) continue;
      if (Math.abs(pad.z - p.z) < 4.5 && Math.abs(pad.x - p.x) < pad.width * 0.72) {
        pad.used = true;
        p.boostTimer = Math.max(p.boostTimer, 1.35);
        p.boostPower = Math.max(p.boostPower, 34);
        this.addScore(120);
        this.bumpCombo(0.2);
        this.sound.playBoost(2);
        this.showToast('BOOST PAD!', '#39ff88', 0.9);
      }
    }
  }

  updateRamps() {
    const p = this.player;
    if (p.y > 0.8) return;
    for (const ramp of this.ramps) {
      if (ramp.used) continue;
      if (Math.abs(ramp.z - p.z) < 4.2 && Math.abs(ramp.x - p.x) < ramp.width * 0.7) {
        ramp.used = true;
        p.vy = 13.5;
        p.airborne = true;
        p.trickReady = true;
        this.sound.playJump();
        this.showToast('AIRTIME!', '#ff2bd6', 0.9);
      }
    }
  }

  updateItemBoxes() {
    const p = this.player;
    for (const box of this.itemBoxes) {
      if (box.collected) continue;
      if (Math.abs(box.z - p.z) < 3.2 && Math.abs(box.x - p.x) < 0.25 && p.y < 2.5) {
        box.collected = true;
        const chosen = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
        p.heldItem = chosen;
        this.addScore(100);
        this.sound.playItemPickup();
        this.burstParticles(box.x, 1.1, box.z, 12, [0.0, 0.96, 1.0]);
        this.showToast(`ITEM: ${ITEM_TYPES[chosen].name}`, ITEM_TYPES[chosen].color, 1.15);
      }
    }
  }

  updateProjectiles(dt) {
    for (const proj of this.projectiles) {
      proj.life -= dt;
      proj.z += proj.speed * dt;

      let targetX = proj.x;
      let bestDist = 75;
      for (const b of this.barriers) {
        if (!b.destroyed && b.z > proj.z && b.z - proj.z < bestDist) {
          bestDist = b.z - proj.z;
          targetX = b.x;
        }
      }
      for (const r of this.rivals) {
        if (r.spunOut <= 0 && r.z > proj.z && r.z - proj.z < bestDist) {
          bestDist = r.z - proj.z;
          targetX = r.x;
        }
      }
      proj.x += (targetX - proj.x) * Math.min(1, dt * 6);

      for (const b of this.barriers) {
        if (!b.destroyed && Math.abs(b.z - proj.z) < 4.5 && Math.abs(b.x - proj.x) < 0.35) {
          b.destroyed = true;
          proj.life = 0;
          this.addScore(350);
          this.bumpCombo(0.35);
          this.sound.playZap();
          this.burstParticles(b.x, 1.0, b.z, 20, [1.0, 0.17, 0.84]);
          this.showToast('BARRIER VAPORIZED! +350', '#ff2bd6');
          break;
        }
      }

      if (proj.life <= 0) continue;

      for (const r of this.rivals) {
        if (r.spunOut <= 0 && Math.abs(r.z - proj.z) < 4.5 && Math.abs(r.x - proj.x) < 0.3) {
          r.spunOut = 2.0;
          proj.life = 0;
          this.addScore(450);
          this.bumpCombo(0.45);
          this.sound.playZap();
          this.burstParticles(r.x, 0.9, r.z, 22, [1.0, 0.17, 0.84]);
          this.showToast(`${r.name} KO! +450`, '#ff2bd6');
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0);
  }

  updateRivals(dt, playerBaseCruise) {
    const p = this.player;
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;
    let draftingNow = false;

    for (const r of this.rivals) {
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);

      if (r.spunOut > 0) {
        r.spunOut -= dt;
        r.speed *= 0.94;
        r.z += r.speed * dt;
        continue;
      }

      const relZ = r.z - p.z;

      // Competitive rubber-banding keeps the 7-NPC pack racing tightly around the player
      let rubberBand = 1.0;
      if (relZ < -26) {
        rubberBand = 1.24; // Catch up from behind to challenge the player!
      } else if (relZ > 115) {
        rubberBand = 0.86; // Don't vanish infinitely far ahead
      } else if (relZ > 65) {
        rubberBand = 0.94;
      }

      const npcBoost = r.boostTimer > 0 ? 22 : 0;
      const desiredSpeed = playerBaseCruise * r.skill * diffCfg.npcPace * rubberBand + npcBoost;
      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 2.8);
      r.z += r.speed * dt;

      // Reset overtake flag if rival pulls ahead again
      if (relZ > 8) r.nearMissed = false;

      // Smart AI steering: 1) Dodge barriers ahead, 2) Seek boost pads, 3) Competitive lane weave
      r.laneTimer -= dt;
      let hazardInLane = false;
      for (const b of this.barriers) {
        if (!b.destroyed && b.z > r.z && b.z - r.z < 38 && Math.abs(b.x - r.targetX) < 0.34) {
          hazardInLane = true;
          break;
        }
      }

      if (hazardInLane) {
        // Pick the clearest lane
        let bestLane = r.targetX;
        let maxClear = -1;
        for (const lx of LANES) {
          let blocked = false;
          for (const b of this.barriers) {
            if (!b.destroyed && b.z > r.z && b.z - r.z < 42 && Math.abs(b.x - lx) < 0.34) {
              blocked = true;
              break;
            }
          }
          const score = (blocked ? 0 : 10) - Math.abs(lx - r.x);
          if (score > maxClear) {
            maxClear = score;
            bestLane = lx;
          }
        }
        r.targetX = bestLane;
        r.laneTimer = 1.0;
      } else if (r.laneTimer <= 0) {
        r.laneTimer = 1.6 + Math.random() * 2.2;
        if (r.style === 'blocker' && relZ > 4 && relZ < 28) {
          // Blocker subtly mirrors player lane to defend position
          r.targetX = Math.max(-0.8, Math.min(0.8, p.x + (Math.random() - 0.5) * 0.25));
        } else {
          r.targetX = LANES[Math.floor(Math.random() * LANES.length)];
        }
      }

      // NPCs hit boost pads too!
      for (const pad of this.boostPads) {
        if (Math.abs(pad.z - r.z) < 4.0 && Math.abs(pad.x - r.x) < 0.3) {
          r.boostTimer = Math.max(r.boostTimer, 1.1);
        }
      }

      const prevX = r.x;
      r.x += (r.targetX - r.x) * Math.min(1, dt * 3.8);
      const latVel = (r.x - prevX) / Math.max(0.001, dt);
      const curveHere = trackCurveAt(r.z);
      const targetYaw = Math.max(-0.36, Math.min(0.36, latVel * 0.22 + (Math.abs(curveHere) > 0.55 ? Math.sign(curveHere) * 0.22 : 0)));
      r.driftAngle += (targetYaw - r.driftAngle) * Math.min(1, dt * 8);

      // Slipstream Drafting behind NPC!
      const dx = Math.abs(r.x - p.x);
      if (relZ > 5.5 && relZ < 26 && dx < 0.26 && p.y < 1.0) {
        draftingNow = true;
      }

      // Collision with player
      if (Math.abs(relZ) < 3.4 && dx < 0.21 && p.y < 1.5) {
        if (p.turboRamTimer > 0) {
          r.spunOut = 2.2;
          this.addScore(400);
          this.bumpCombo(0.4);
          this.sound.playZap();
          this.burstParticles(r.x, 0.9, r.z, 20, [0.0, 0.96, 1.0]);
          this.showToast(`NITRO SMASHED ${r.name}! +400`, '#00f5ff');
        } else {
          r.spunOut = 1.4;
          this.handlePlayerHit(`BUMPED ${r.name}`);
        }
      } else if (!r.nearMissed && relZ < -1.5 && relZ > -8 && dx < 0.5 && p.y < 1.8) {
        r.nearMissed = true;
        this.addScore(180);
        this.bumpCombo(0.25);
        this.sound.playNearMiss();
        this.showToast(`PASSED ${r.name}! +180`, r.palette.hex, 0.9);
      }
    }

    // Slipstream charge -> burst!
    p.isDrafting = draftingNow;
    if (draftingNow) {
      p.draftCharge += dt;
      if (p.draftCharge >= 1.15) {
        p.draftCharge = 0;
        p.boostTimer = Math.max(p.boostTimer, 1.15);
        p.boostPower = Math.max(p.boostPower, 28);
        this.addScore(250);
        this.bumpCombo(0.3);
        this.sound.playBoost(2);
        this.showToast('SLIPSTREAM SURGE! +250', '#00f5ff', 1.0);
      }
    } else {
      p.draftCharge = Math.max(0, p.draftCharge - dt * 1.4);
    }
  }

  updateAmbientNpcs(dt, refSpeed) {
    const p = this.player;
    for (const npc of this.ambientNpcs) {
      npc.z += (refSpeed + npc.speedOffset) * dt;
      if (npc.kind === 'outrunner') {
        npc.x = npc.side * (1.52 + 0.35 * Math.sin(this.time * 1.4 + npc.phase));
        npc.y = 0.45 + 0.16 * Math.sin(this.time * 5 + npc.phase);
      } else if (npc.kind === 'drone') {
        npc.x = Math.sin(this.time * 0.9 + npc.phase) * 1.35;
        npc.y = 4.6 + Math.sin(this.time * 2.4 + npc.phase) * 1.1;
      } else if (npc.kind === 'skyCruiser') {
        npc.x = Math.sin(this.time * 0.35 + npc.phase) * 2.4;
      }

      // Wrap ambient NPCs smoothly around the active camera window
      if (npc.z - p.z > 235) {
        npc.z = p.z - 18 - Math.random() * 14;
      } else if (npc.z - p.z < -30) {
        npc.z = p.z + 185 + Math.random() * 40;
      }
    }
  }

  updateBarriers() {
    const p = this.player;
    for (const b of this.barriers) {
      if (b.destroyed) continue;
      const dz = b.z - p.z;
      const dx = Math.abs(b.x - p.x);

      if (Math.abs(dz) < 2.4 && dx < b.width * 0.62 && p.y < 1.8) {
        if (p.turboRamTimer > 0) {
          b.destroyed = true;
          this.addScore(300);
          this.bumpCombo(0.3);
          this.sound.playZap();
          this.burstParticles(b.x, 1.0, b.z, 18, [0.0, 0.96, 1.0]);
          this.showToast('BARRIER SMASHED! +300', '#00f5ff');
        } else {
          b.destroyed = true;
          this.handlePlayerHit('LASER BARRIER HIT');
        }
      } else if (!b.nearMissed && dz < -1.5 && dz > -8 && dx < b.width * 1.15 && p.y < 2.2) {
        b.nearMissed = true;
        this.addScore(150);
        this.bumpCombo(0.2);
        this.sound.playNearMiss();
        this.showToast('NEAR MISS! +150', '#ffd43b', 0.85);
      }
    }
  }

  handlePlayerHit(reason) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    if (p.shieldActive) {
      p.shieldActive = false;
      p.invulnTimer = 1.2;
      p.shakeTimer = 0.25;
      p.shakeAmp = 0.25;
      this.sound.playShieldBlock();
      this.burstParticles(p.x, p.y + 0.8, p.z, 16, [0.22, 1.0, 0.53]);
      this.showToast('SHIELD ABSORBED!', '#39ff88');
      return;
    }

    p.hearts -= 1;
    p.invulnTimer = 1.6;
    p.speed = Math.max(32, p.speed * 0.62);
    p.driftDir = 0;
    p.driftCharge = 0;
    p.driftTier = 0;
    p.shakeTimer = 0.42;
    p.shakeAmp = 0.45;
    this.combo = 1.0;
    this.comboTimer = 0;
    this.sound.playHit();
    this.burstParticles(p.x, p.y + 0.8, p.z, 24, [1.0, 0.2, 0.33]);

    if (p.hearts <= 0) {
      this.mode = 'gameover';
      const finalScore = Math.floor(this.score);
      if (finalScore > this.bestScore) {
        this.bestScore = finalScore;
        localStorage.setItem('neon_kart_infinity_best', String(finalScore));
      }
    } else {
      this.showToast(reason, '#ff3355', 1.1);
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy -= 14 * dt;
      pt.z += pt.vz * dt;
      if (pt.y < 0) pt.y = 0;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  pruneBehind(minZ) {
    this.coinsList = this.coinsList.filter((e) => !e.collected && e.z > minZ);
    this.boostPads = this.boostPads.filter((e) => e.z > minZ);
    this.ramps = this.ramps.filter((e) => e.z > minZ);
    this.itemBoxes = this.itemBoxes.filter((e) => !e.collected && e.z > minZ);
    this.barriers = this.barriers.filter((e) => !e.destroyed && e.z > minZ);
  }
}
