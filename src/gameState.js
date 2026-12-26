// Shared Neon Go-Kart Infinite Racing Simulation Engine
// Features competitive named NPC pack with AI racing & slipstream drafting,
// dynamic neon biomes, and customizable kart chassis/livery/trail/difficulty.
//
// All racers (local player, AI NPCs, future remote players) share one vehicle shape and
// interact through src/vehicleInteractions.js, so online opponents can be added later by
// feeding network snapshots into state.net (MultiplayerBridge) with no gameplay changes.

import {
  CONTROLLERS,
  MultiplayerBridge,
  applyVehicleEffect,
  computeProximity,
  createOpponentVehicle,
  isLocal,
  isVehicleDisabled,
} from './vehicleInteractions.js';

export const ROAD_HALF_WIDTH = 6.5; // Total road width = 13.0m
export const LANES = [-0.72, -0.24, 0.24, 0.72];
export const LANE_LINES = [-1.0, -0.5, 0.0, 0.5, 1.0];

// Returns 0..3 for the 4 marked lanes on the highway ([-1,-0.5], [-0.5,0], [0,0.5], [0.5,1]),
// or null when off-road / unpaved (|normX| > 1.0).
export function detectLaneIndex(normX) {
  if (normX < -1.0 || normX > 1.0) return null;
  if (normX < -0.5) return 0;
  if (normX < 0.0) return 1;
  if (normX < 0.5) return 2;
  return 3;
}

export const ITEM_TYPES = {
  // w: [weight when leading, weight when at the back of the pack]
  TURBO: { id: 'TURBO', name: 'NITRO', icon: '⚡', color: '#00f5ff', duration: 2.8, kind: 'boost', w: [10, 16] },
  SHIELD: { id: 'SHIELD', name: 'AEGIS', icon: '🛡️', color: '#39ff88', duration: 0, kind: 'defense', w: [14, 8] },
  PLASMA: { id: 'PLASMA', name: 'PLASMA', icon: '☄️', color: '#ff2bd6', duration: 0, kind: 'attack', w: [12, 12] },
  MAGNET: { id: 'MAGNET', name: 'MAGNET', icon: '🧲', color: '#ffd43b', duration: 6.5, kind: 'utility', w: [12, 6] },
  PHASE: { id: 'PHASE', name: 'GHOST', icon: '👻', color: '#ad57ff', duration: 4.5, kind: 'defense', w: [8, 10] },
  OVERCLOCK: { id: 'OVERCLOCK', name: '2X SCORE', icon: '💎', color: '#ff8f14', duration: 7.0, kind: 'utility', w: [10, 5] },
  TRIPLE: { id: 'TRIPLE', name: 'TRI-SHOT', icon: '🎯', color: '#ff4fa3', duration: 0, kind: 'attack', w: [3, 12] },
  MINE: { id: 'MINE', name: 'PULSE MINE', icon: '💣', color: '#ff3355', duration: 0, kind: 'trap', w: [14, 6] },
  SHOCKWAVE: { id: 'SHOCKWAVE', name: 'SHOCKWAVE', icon: '💥', color: '#73f2ff', duration: 0, kind: 'attack', w: [4, 10] },
  EMP: { id: 'EMP', name: 'EMP BURST', icon: '📡', color: '#b87aff', duration: 3.2, kind: 'attack', w: [1, 9] },
  WARP: { id: 'WARP', name: 'WARP JUMP', icon: '🌀', color: '#00ffd0', duration: 0, kind: 'boost', w: [1, 10] },
  REPAIR: { id: 'REPAIR', name: 'REPAIR KIT', icon: '🔧', color: '#39ff88', duration: 0, kind: 'utility', w: [4, 10] },
};

export const SHOCKWAVE_RADIUS_M = 20;
export const EMP_RANGE_M = 160;
export const WARP_DISTANCE_M = 45;

// Position-weighted item roll (racers further back get stronger catch-up items)
export function rollItemForRank(rank, totalRacers) {
  const t = totalRacers > 1 ? Math.min(1, Math.max(0, (rank - 1) / (totalRacers - 1))) : 0;
  const entries = Object.values(ITEM_TYPES).map((it) => ({ id: it.id, w: it.w[0] + (it.w[1] - it.w[0]) * t }));
  const total = entries.reduce((s, e) => s + e.w, 0);
  let roll = Math.random() * total;
  for (const e of entries) {
    roll -= e.w;
    if (roll <= 0) return e.id;
  }
  return entries[entries.length - 1].id;
}

// Fixed preset bounding-box dimensions for default NPC shapes
export const DEFAULT_NPC_BOUNDS = {
  interceptor: { w: 2.2, h: 1.75, l: 3.2, yOffset: 0.875, color: [0.22, 1.0, 0.53] },
  drifter: { w: 2.45, h: 1.75, l: 3.2, yOffset: 0.875, color: [0.22, 1.0, 0.53] },
  apex: { w: 2.05, h: 1.8, l: 3.9, yOffset: 0.9, color: [0.22, 1.0, 0.53] },
  cyberTruck: { w: 2.75, h: 2.35, l: 4.5, yOffset: 1.18, color: [0.22, 1.0, 0.53] },
  semiRig: { w: 2.95, h: 3.2, l: 6.8, yOffset: 1.6, color: [0.22, 1.0, 0.53] },
  cyberBus: { w: 2.8, h: 2.85, l: 5.8, yOffset: 1.42, color: [0.22, 1.0, 0.53] },
  motoBike: { w: 1.15, h: 1.45, l: 2.5, yOffset: 0.72, color: [0.22, 1.0, 0.53] },
  trikeMech: { w: 2.65, h: 1.65, l: 3.4, yOffset: 0.82, color: [0.22, 1.0, 0.53] },
  hoverPod: { w: 2.3, h: 1.45, l: 3.6, yOffset: 0.92, color: [0.22, 1.0, 0.53] },
  microBuggy: { w: 1.85, h: 1.65, l: 2.55, yOffset: 0.82, color: [0.22, 1.0, 0.53] },
  outrunner: { w: 1.15, h: 1.15, l: 2.9, yOffset: 0.2, color: [0.0, 0.96, 1.0] },
  drone: { w: 2.4, h: 0.95, l: 1.35, yOffset: 0.05, color: [1.0, 0.85, 0.22] },
  skyCruiser: { w: 2.8, h: 1.1, l: 6.2, yOffset: 0.0, color: [1.0, 0.28, 0.86] },
};

// In-place array compaction to despawn physical elements with zero per-frame array allocations
// and explicit reference clearing so GC can immediately reclaim despawned objects.
function compactInPlace(arr, keepFn) {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    const item = arr[read];
    if (keepFn(item)) {
      if (write !== read) arr[write] = item;
      write++;
    } else if (item && typeof item === 'object') {
      // Clear any nested references before releasing slot
      item.palette = null;
      item.color = null;
    }
  }
  arr.length = write;
}

const MAX_PARTICLES = 240;
const MAX_PROJECTILES = 48;
const MAX_MINES = 36;
const MAX_OUTBOUND_EVENTS = 128;

/**
 * Returns bounding box dimensions for an NPC vehicle:
 * - Default shapes use the exact preset dimensions in DEFAULT_NPC_BOUNDS.
 * - AI-generated NPCs compute their box size dynamically from aiParts / meshVertices / aiScale.
 */
export function getNpcBoundingBox(entity) {
  if (entity && entity.isAiGenerated) {
    if (Array.isArray(entity.meshVertices) && entity.meshVertices.length >= 3) {
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (const v of entity.meshVertices) {
        if (v[0] < minX) minX = v[0];
        if (v[1] < minY) minY = v[1];
        if (v[2] < minZ) minZ = v[2];
        if (v[0] > maxX) maxX = v[0];
        if (v[1] > maxY) maxY = v[1];
        if (v[2] > maxZ) maxZ = v[2];
      }
      return {
        w: Math.max(0.6, maxX - minX + 0.3),
        h: Math.max(0.6, maxY - minY + 0.25),
        l: Math.max(0.8, maxZ - minZ + 0.35),
        yOffset: (minY + maxY) * 0.5,
        color: entity.bboxColor || [1.0, 0.84, 0.2],
        computed: true,
      };
    }
    if (Array.isArray(entity.aiParts) && entity.aiParts.length > 0) {
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (const part of entity.aiParts) {
        const [px = 0, py = 0, pz = 0] = part.pos || [];
        const [sx = 1, sy = 1, sz = 1] = part.size || [];
        minX = Math.min(minX, px - sx * 0.5);
        maxX = Math.max(maxX, px + sx * 0.5);
        minY = Math.min(minY, py - sy * 0.5);
        maxY = Math.max(maxY, py + sy * 0.5);
        minZ = Math.min(minZ, pz - sz * 0.5);
        maxZ = Math.max(maxZ, pz + sz * 0.5);
      }
      return {
        w: Math.max(0.6, maxX - minX + 0.28),
        h: Math.max(0.6, maxY - minY + 0.24),
        l: Math.max(0.8, maxZ - minZ + 0.32),
        yOffset: (minY + maxY) * 0.5,
        color: entity.bboxColor || [1.0, 0.84, 0.2],
        computed: true,
      };
    }
    const baseKey = entity.kind || entity.chassis || 'interceptor';
    const base = DEFAULT_NPC_BOUNDS[baseKey] || DEFAULT_NPC_BOUNDS.interceptor;
    const sc = entity.aiScale || [1, 1, 1];
    return {
      w: base.w * sc[0],
      h: base.h * sc[1],
      l: base.l * sc[2],
      yOffset: base.yOffset * sc[1],
      color: entity.bboxColor || [1.0, 0.84, 0.2],
      computed: true,
    };
  }

  const key = (entity && (entity.kind || entity.chassis)) || 'interceptor';
  return { ...(DEFAULT_NPC_BOUNDS[key] || DEFAULT_NPC_BOUNDS.interceptor), computed: false };
}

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
  chill: {
    id: 'chill',
    label: 'CHILL',
    barrierMult: 0.42,
    scoreMult: 0.65,
    npcItemRate: 0.25,
    maxHearts: 5,
    brakeCheckMult: 0.4,
    desc: 'Sparse barriers · calm AI items · 5 shields (0.65x score)',
  },
  cruise: {
    id: 'cruise',
    label: 'CRUISE',
    barrierMult: 0.68,
    scoreMult: 0.85,
    npcItemRate: 0.55,
    maxHearts: 4,
    brakeCheckMult: 0.7,
    desc: 'Light hazards · moderate AI items · 4 shields (0.85x score)',
  },
  pro: {
    id: 'pro',
    label: 'PRO',
    barrierMult: 1.0,
    scoreMult: 1.0,
    npcItemRate: 1.0,
    maxHearts: 3,
    brakeCheckMult: 1.0,
    desc: 'Balanced barriers & AI attacks · 3 shields (1.0x score)',
  },
  rival: {
    id: 'rival',
    label: 'RIVAL',
    barrierMult: 1.25,
    scoreMult: 1.25,
    npcItemRate: 1.35,
    maxHearts: 3,
    brakeCheckMult: 1.25,
    desc: 'Denser hazards · active AI attacks · 3 shields (1.25x score)',
  },
  hyper: {
    id: 'hyper',
    label: 'HYPER',
    barrierMult: 1.52,
    scoreMult: 1.6,
    npcItemRate: 1.8,
    maxHearts: 2,
    brakeCheckMult: 1.55,
    desc: 'Heavy barriers · aggressive AI · 2 shields (1.6x score)',
  },
  insane: {
    id: 'insane',
    label: 'INSANE',
    barrierMult: 1.85,
    scoreMult: 2.1,
    npcItemRate: 2.4,
    maxHearts: 2,
    brakeCheckMult: 1.9,
    desc: 'Max hazards · relentless AI · 2 shields (2.1x score)',
  },
};

// Independent NPC Speed Spectrum (6 levels matching the full difficulty scale)
export const NPC_SPEED_TIERS = {
  slow: { id: 'slow', label: 'SLOW', mult: 0.45, color: '#39ff88', desc: '0.45x NPC speed' },
  cruise: { id: 'cruise', label: 'CRUISE', mult: 0.72, color: '#00f5ff', desc: '0.72x NPC speed' },
  normal: { id: 'normal', label: 'NORMAL', mult: 1.0, color: '#73f2ff', desc: '1.0x NPC speed' },
  fast: { id: 'fast', label: 'FAST', mult: 1.28, color: '#ffd43b', desc: '1.28x NPC speed' },
  hyper: { id: 'hyper', label: 'HYPER', mult: 1.56, color: '#ff7b00', desc: '1.56x NPC speed' },
  insane: { id: 'insane', label: 'INSANE', mult: 1.85, color: '#ff2bd6', desc: '1.85x NPC speed' },
};
export const NPC_SPEED_ORDER = ['slow', 'cruise', 'normal', 'fast', 'hyper', 'insane'];

// Wide User Driving Speed Spectrum (5 selectable gears + live Brake / Gas throttle)
export const SPEED_TIERS = {
  eco: { id: 'eco', index: 0, label: 'G1 ECO', short: 'G1', mult: 0.45, color: '#39ff88', range: '75–145 KM/H' },
  cruise: { id: 'cruise', index: 1, label: 'G2 CRUISE', short: 'G2', mult: 0.72, color: '#00f5ff', range: '130–240 KM/H' },
  race: { id: 'race', index: 2, label: 'G3 RACE', short: 'G3', mult: 1.0, color: '#73f2ff', range: '180–360 KM/H' },
  turbo: { id: 'turbo', index: 3, label: 'G4 SPORT', short: 'G4', mult: 1.32, color: '#ffd43b', range: '240–475 KM/H' },
  hyper: { id: 'hyper', index: 4, label: 'G5 HYPER', short: 'G5', mult: 1.65, color: '#ff2bd6', range: '300–600 KM/H' },
};
export const SPEED_TIER_ORDER = ['eco', 'cruise', 'race', 'turbo', 'hyper'];

export const PIP_MODES = {
  standard: { id: 'standard', label: 'STANDARD', aheadV: 105, aheadH: 125 },
  wide: { id: 'wide', label: 'TACTICAL WIDE', aheadV: 165, aheadH: 190 },
};

// Diverse Competitive NPC Roster with a wide 4x+ speed spectrum (slow heavy haulers to jet-speedsters)
const NPC_ROSTER = [
  { name: 'TITAN', chassis: 'semiRig', body: [1.0, 0.42, 0.08], hex: '#ff6b14', style: 'blocker', skill: 0.42, waveAmp: 0.08, waveFreq: 0.35 },
  { name: 'METRO-9', chassis: 'cyberBus', body: [0.0, 0.86, 1.0], hex: '#00dbff', style: 'brakeChecker', skill: 0.56, waveAmp: 0.14, waveFreq: 0.5 },
  { name: 'SLUG-7', chassis: 'cyberTruck', body: [1.0, 0.25, 0.35], hex: '#ff4059', style: 'brakeChecker', skill: 0.72, waveAmp: 0.16, waveFreq: 0.6 },
  { name: 'GLITCH', chassis: 'microBuggy', body: [1.0, 0.84, 0.2], hex: '#ffd633', style: 'erratic', skill: 0.90, waveAmp: 0.26, waveFreq: 1.1 },
  { name: 'ORION', chassis: 'trikeMech', body: [0.0, 0.95, 0.82], hex: '#00f2d1', style: 'drifter', skill: 1.05, waveAmp: 0.12, waveFreq: 0.55 },
  { name: 'KRUSHER', chassis: 'trikeMech', body: [0.68, 0.34, 1.0], hex: '#ad57ff', style: 'hunter', skill: 1.22, waveAmp: 0.14, waveFreq: 0.65 },
  { name: 'NOVA', chassis: 'hoverPod', body: [0.22, 1.0, 0.53], hex: '#39ff88', style: 'drifter', skill: 1.40, waveAmp: 0.16, waveFreq: 0.7 },
  { name: 'CHAOS', chassis: 'motoBike', body: [1.0, 0.32, 0.82], hex: '#ff52d1', style: 'erratic', skill: 1.58, waveAmp: 0.24, waveFreq: 1.25 },
  { name: 'BLADE', chassis: 'motoBike', body: [1.0, 0.16, 0.62], hex: '#ff299e', style: 'speedster', skill: 1.75, waveAmp: 0.14, waveFreq: 0.8 },
];

const DEFAULT_CONFIG = {
  chassis: 'interceptor',
  color: 'cyan',
  trail: 'match',
  edition: 'none',
  biomeMode: 'auto',
  landscapeDetail: 'ultra',
  difficulty: 'pro',
  speedTier: 'race',
  npcSpeed: 'normal',
  pipView: 'standard',
  showNpcBoundingBoxes: false,
  showProjectedPath: true,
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
    // Unique per client so remote peers can address this player
    this.localPlayerId = `p-${Math.random().toString(36).slice(2, 10)}`;
    this.outboundEvents = [];
    this.net = new MultiplayerBridge(this);
    this.reset();
  }

  /** Every racer on the track, including the local player (same shape for all). */
  getAllVehicles() {
    return [this.player, ...this.rivals];
  }

  saveConfig(patch) {
    this.config = { ...this.config, ...patch };
    try {
      localStorage.setItem('neon_kart_infinity_config', JSON.stringify(this.config));
    } catch {
      // ignore storage quota issues
    }
    if (patch && patch.difficulty && this.player) {
      const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;
      const targetMax = diffCfg.maxHearts || 3;
      this.player.maxHearts = targetMax;
      if (this.mode === 'start') {
        this.player.hearts = targetMax;
      } else {
        this.player.hearts = Math.min(this.player.hearts, targetMax);
      }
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

  toggleProjectedPath() {
    const next = !(this.config.showProjectedPath !== false);
    this.saveConfig({ showProjectedPath: next });
    this.showToast(next ? 'PROJECTED PATH: ON' : 'PROJECTED PATH: OFF', next ? '#39ff88' : '#00f5ff', 1.15);
  }

  getSpeedTier() {
    return SPEED_TIERS[this.config.speedTier] || SPEED_TIERS.race;
  }

  getNpcSpeedTier() {
    return NPC_SPEED_TIERS[this.config.npcSpeed] || NPC_SPEED_TIERS.normal;
  }

  setNpcSpeedTier(id, announce = true) {
    if (!NPC_SPEED_TIERS[id]) return;
    this.saveConfig({ npcSpeed: id });
    const tier = NPC_SPEED_TIERS[id];
    if (announce) {
      this.showToast(`NPC SPEED: ${tier.label} (${tier.desc})`, tier.color, 1.25);
    }
  }

  setSpeedTier(id, announce = true) {
    if (!SPEED_TIERS[id]) return;
    this.saveConfig({ speedTier: id });
    const tier = SPEED_TIERS[id];
    if (announce) {
      this.showToast(`SPEED: ${tier.label} (${tier.range})`, tier.color, 1.25);
    }
  }

  stepSpeedTier(delta) {
    const cur = this.getSpeedTier();
    const curIdx = SPEED_TIER_ORDER.indexOf(cur.id);
    const nextIdx = Math.max(0, Math.min(SPEED_TIER_ORDER.length - 1, curIdx + delta));
    if (nextIdx === curIdx) {
      this.showToast(
        delta > 0 ? `MAX GEAR: ${cur.label}` : `MIN GEAR: ${cur.label}`,
        cur.color,
        0.9
      );
      return;
    }
    this.setSpeedTier(SPEED_TIER_ORDER[nextIdx], true);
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
    this.pathPrediction = {
      currentLane: 2,
      predictedLane: 2,
      surfaceMode: 'MARKED',
      activeLineIndices: [2, 3],
      lineHeat: [0, 0, 1, 1, 0],
      points: [],
      laneShift: false,
    };

    // Player kart state (shares the vehicle shape used by NPCs and remote racers)
    this.player = {
      id: this.localPlayerId,
      name: 'YOU',
      controller: CONTROLLERS.LOCAL,
      slowTimer: 0,
      slowFactor: 1,
      z: 0,
      x: 0,
      vx: 0,
      y: 0,
      vy: 0,
      speed: 48 * this.getSpeedTier().mult,
      throttleState: 0, // -1 braking, 0 cruise, 1 accelerating
      steerAngle: 0,
      steerLockedStraight: false,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      driftAngle: 0,
      boostTimer: 0,
      boostPower: 0,
      turboRamTimer: 0,
      magnetTimer: 0,
      phaseTimer: 0,
      overclockTimer: 0,
      shieldActive: false,
      invulnTimer: 0,
      lastCollisionTime: -1,
      hearts: (DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro).maxHearts || 3,
      maxHearts: (DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro).maxHearts || 3,
      itemStack: [], // LIFO stack: collected power-ups stay until activated; top activates first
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
    this.mines = [];
    this.activeFx = [];
    this.particles = [];
    this.outboundEvents = [];
    this.proximity = { nearest: null, ahead: null, behind: null, all: [] };

    this.nextSpawnZ = 42;
    this.entityIdCounter = 1;

    // Keep ambient background traffic minimal & calm with varied speeds
    for (let i = 0; i < 2; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.ambientNpcs.push({
        id: this.entityIdCounter++,
        kind: 'outrunner',
        side,
        x: side * 2.15,
        y: 0.45,
        z: 40 + i * 95,
        speedOffset: i === 0 ? -14 : 26,
        phase: i * 1.8,
        color: side < 0 ? [0.0, 0.95, 1.0] : [1.0, 0.25, 0.85],
        hex: side < 0 ? '#00f5ff' : '#ff40d9',
      });
    }

    // Initialize the persistent competitive NPC racers staggered on the starting grid
    NPC_ROSTER.forEach((npc, idx) => {
      const laneX = LANES[idx % LANES.length];
      // Place ahead and slightly behind/alongside at start
      const startZ = (idx - 2) * 18 + 18;
      const rival = createOpponentVehicle({
        id: this.entityIdCounter++,
        name: npc.name,
        controller: CONTROLLERS.AI,
        chassis: npc.chassis,
        style: npc.style,
        skill: npc.skill,
        x: laneX,
        z: startZ,
        speed: 48 * npc.skill,
        palette: { body: npc.body, hex: npc.hex },
        rank: idx + 1,
      });
      rival.speedWaveAmp = npc.waveAmp ?? 0.12;
      rival.speedWaveFreq = npc.waveFreq ?? 0.6;
      this.rivals.push(rival);
    });

    this.updateRankings();
    this.updatePathPrediction();
    this.updateProximity();
    this.spawnAhead(260);
  }

  updateProximity() {
    const playerLen = getNpcBoundingBox({ chassis: this.config.chassis }).l;
    this.proximity = computeProximity(this.player, this.rivals, ROAD_HALF_WIDTH, playerLen, getNpcBoundingBox);
    // Also evaluate braking-distance zones for ambient NPC vehicles
    computeProximity(this.player, this.ambientNpcs, ROAD_HALF_WIDTH, playerLen, getNpcBoundingBox);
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
    if (!p.itemStack || p.itemStack.length === 0) return;
    const item = p.itemStack.pop();
    this.useItem(p, item);
  }

  /**
   * Uses an item for ANY vehicle (local player, AI NPC, or remote racer) with identical rules.
   * Local item uses are queued in outboundEvents so peers can replay them via MultiplayerBridge.
   */
  useItem(owner, itemId, opts = {}) {
    const info = ITEM_TYPES[itemId];
    if (!owner || !info) return;
    const local = isLocal(owner);
    const p = this.player;

    if (local && !opts.fromNetwork && this.net.enabled) {
      this.outboundEvents.push({ type: 'item', ownerId: owner.id, item: itemId, x: owner.x, z: owner.z, speed: owner.speed, t: this.time });
    }

    const others = this.getAllVehicles().filter((v) => v !== owner);

    switch (itemId) {
      case 'TURBO':
        owner.boostTimer = Math.max(owner.boostTimer, info.duration);
        if (local) {
          p.boostPower = Math.max(p.boostPower, 46);
          p.turboRamTimer = info.duration;
          this.sound.playBoost(3);
          this.showToast('NITRO SURGE!', info.color);
          this.burstParticles(p.x, p.y + 0.5, p.z, 18, [0.0, 0.96, 1.0]);
        }
        break;

      case 'SHIELD':
        owner.shieldActive = true;
        if (local) {
          this.sound.playShieldBlock();
          this.showToast('NEON AEGIS ACTIVE', info.color);
        }
        break;

      case 'PLASMA':
        this.spawnProjectile(owner, 0, 1.0);
        if (local) {
          this.sound.playPlasmaFire();
          this.showToast('PLASMA SHELL FIRED!', info.color);
        }
        break;

      case 'TRIPLE':
        for (const off of [-0.38, 0, 0.38]) this.spawnProjectile(owner, off, 0.55);
        if (local) {
          this.sound.playPlasmaFire();
          this.showToast('TRI-SHOT VOLLEY!', info.color);
        }
        break;

      case 'MAGNET':
        if (local) {
          p.magnetTimer = info.duration;
          this.sound.playItemPickup();
          this.showToast('COIN MAGNET ONLINE', info.color);
        }
        break;

      case 'PHASE':
        owner.phaseTimer = info.duration;
        if (local) {
          this.sound.playShieldBlock();
          this.showToast('GHOST PHASE ACTIVE', info.color);
        }
        break;

      case 'OVERCLOCK':
        if (local) {
          p.overclockTimer = info.duration;
          p.boostTimer = Math.max(p.boostTimer, 1.2);
          p.boostPower = Math.max(p.boostPower, 18);
          this.sound.playItemPickup();
          this.showToast('2X OVERCLOCK ONLINE!', info.color);
        }
        break;

      case 'MINE':
        if (this.mines.length >= MAX_MINES) this.mines.shift();
        this.mines.push({
          id: this.entityIdCounter++,
          ownerId: owner.id,
          ownerName: owner.name,
          x: owner.x,
          z: owner.z - 4.5,
          armTimer: 0.6,
          life: 30,
        });
        if (local) {
          this.sound.playItemPickup();
          this.showToast('PULSE MINE DROPPED', info.color, 0.9);
        }
        break;

      case 'SHOCKWAVE': {
        let hits = 0;
        for (const v of others) {
          if (isVehicleDisabled(v)) continue;
          const dist = Math.hypot((v.x - owner.x) * ROAD_HALF_WIDTH, v.z - owner.z);
          if (dist <= SHOCKWAVE_RADIUS_M) {
            const landed = applyVehicleEffect(this, v, { type: 'spinout', duration: 1.8, reason: `${owner.name} SHOCKWAVE!`, sourceId: owner.id });
            if (landed) hits++;
          }
        }
        this.burstParticles(owner.x, 0.6, owner.z, 36, [0.45, 0.95, 1.0]);
        this.activeFx.push({ kind: 'shockwave', x: owner.x, z: owner.z, age: 0, maxAge: 0.55, color: [0.45, 0.95, 1.0] });
        if (local) {
          this.sound.playZap();
          if (hits > 0) {
            this.addScore(300 * hits);
            this.bumpCombo(0.3 * hits);
          }
          this.showToast(hits > 0 ? `SHOCKWAVE x${hits}! +${300 * hits}` : 'SHOCKWAVE (NO TARGETS)', info.color);
        }
        break;
      }

      case 'EMP': {
        let hits = 0;
        for (const v of others) {
          const gap = v.z - owner.z;
          if (gap > 0 && gap < EMP_RANGE_M) {
            const landed = applyVehicleEffect(this, v, { type: 'slow', duration: info.duration, factor: 0.65, reason: `${owner.name} EMP SLOWED YOU!`, sourceId: owner.id });
            if (landed) {
              hits++;
              this.burstParticles(v.x, 1.4, v.z, 10, [0.72, 0.48, 1.0]);
            }
          }
        }
        this.activeFx.push({ kind: 'emp', x: owner.x, z: owner.z, age: 0, maxAge: 0.7, color: [0.72, 0.48, 1.0] });
        if (local) {
          this.sound.playZap();
          if (hits > 0) this.addScore(200 * hits);
          this.showToast(hits > 0 ? `EMP HIT ${hits} AHEAD! +${200 * hits}` : 'EMP BURST (NO TARGETS)', info.color);
        }
        break;
      }

      case 'WARP':
        this.activeFx.push({ kind: 'warp', x: owner.x, z: owner.z + WARP_DISTANCE_M, age: 0, maxAge: 0.5, color: [0.0, 1.0, 0.82] });
        owner.z += WARP_DISTANCE_M;
        this.burstParticles(owner.x, 0.8, owner.z, 22, [0.0, 1.0, 0.82]);
        if (local) {
          p.invulnTimer = Math.max(p.invulnTimer, 1.0);
          this.sound.playBoost(3);
          this.showToast(`WARP JUMP +${WARP_DISTANCE_M}m!`, info.color);
        }
        break;

      case 'REPAIR':
        this.activeFx.push({ kind: 'repair', x: owner.x, z: owner.z, age: 0, maxAge: 0.65, color: [0.22, 1.0, 0.53] });
        if (local) {
          if (p.hearts < p.maxHearts) {
            p.hearts += 1;
            this.showToast('REPAIR KIT: +1 SHIELD CELL', info.color);
          } else {
            this.addScore(300);
            this.showToast('FULLY REPAIRED: +300', info.color);
          }
          this.sound.playShieldBlock();
        } else {
          owner.spunOut = 0;
          owner.slowTimer = 0;
        }
        break;

      default:
        break;
    }
  }

  spawnProjectile(owner, laneOffset = 0, homing = 1.0) {
    if (this.projectiles.length >= MAX_PROJECTILES) this.projectiles.shift();
    const local = isLocal(owner);
    this.projectiles.push({
      id: this.entityIdCounter++,
      ownerId: owner.id,
      ownerName: owner.name,
      x: Math.max(-0.92, Math.min(0.92, owner.x + laneOffset)),
      z: owner.z + 3.2,
      speed: owner.speed + 98,
      life: 2.6,
      homing,
      color: local ? [1.0, 0.2, 0.9] : (owner.palette ? owner.palette.body : [1.0, 0.55, 0.1]),
      hex: local ? '#ff2bd6' : (owner.palette ? owner.palette.hex : '#ff8f14'),
    });
  }

  getActivePowerUps() {
    const p = this.player;
    const list = [];
    if (p.boostTimer > 0) {
      list.push({ id: 'TURBO', label: p.turboRamTimer > 0 ? 'NITRO RAM' : 'BOOST', icon: '⚡', color: '#00f5ff', pct: Math.min(1, p.boostTimer / 2.8), time: p.boostTimer });
    }
    if (p.shieldActive) {
      list.push({ id: 'SHIELD', label: 'AEGIS', icon: '🛡️', color: '#39ff88', pct: 1, time: null });
    }
    if (p.magnetTimer > 0) {
      list.push({ id: 'MAGNET', label: 'MAGNET', icon: '🧲', color: '#ffd43b', pct: Math.min(1, p.magnetTimer / ITEM_TYPES.MAGNET.duration), time: p.magnetTimer });
    }
    if (p.phaseTimer > 0) {
      list.push({ id: 'PHASE', label: 'GHOST', icon: '👻', color: '#ad57ff', pct: Math.min(1, p.phaseTimer / ITEM_TYPES.PHASE.duration), time: p.phaseTimer });
    }
    if (p.overclockTimer > 0) {
      list.push({ id: 'OVERCLOCK', label: '2X SCORE', icon: '💎', color: '#ff8f14', pct: Math.min(1, p.overclockTimer / ITEM_TYPES.OVERCLOCK.duration), time: p.overclockTimer });
    }
    if (p.isDrafting) {
      list.push({ id: 'DRAFT', label: 'SLIPSTREAM', icon: '💨', color: '#73f2ff', pct: Math.min(1, p.draftCharge / 1.15), time: null });
    }
    if (p.slowTimer > 0) {
      list.push({ id: 'SLOW', label: 'EMP SLOWED', icon: '📡', color: '#b87aff', pct: Math.min(1, p.slowTimer / ITEM_TYPES.EMP.duration), time: p.slowTimer });
    }
    return list;
  }

  burstParticles(x, y, z, count, colorRgb) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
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
            itemType: rollItemForRank(this.playerRank, this.totalRacers),
            collected: false,
          });
        }
      }

      // 4. Neon Barriers (scaled by difficulty, always leaving at least 1 open lane)
      const barrierChance = Math.min(0.96, (0.52 + difficulty * 0.3) * diffCfg.barrierMult);
      if (Math.random() < barrierChance) {
        let numBarriers = Math.random() < (0.34 + difficulty * 0.35) * diffCfg.barrierMult ? 2 : 1;
        if (diffCfg.barrierMult >= 1.5 && Math.random() < 0.22 * (diffCfg.barrierMult - 1.2)) {
          numBarriers = 3;
        }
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
      if (!entry.isPlayer) {
        const lIdx = detectLaneIndex(entry.ref.x);
        entry.ref.lane = lIdx === null ? null : lIdx + 1;
      }
    });
    this.updatePathPrediction();
  }

  // Predicts the player vehicle's forward trajectory and detects current/target lanes
  // based on lateral velocity, drift bias, steering angle, and upcoming road curvature.
  updatePathPrediction() {
    const p = this.player;
    const currentLaneIdx = detectLaneIndex(p.x);
    const points = [];
    const steps = 16;
    const horizonMeters = 64;
    const dtStep = (horizonMeters / Math.max(20, p.speed)) / steps;

    let simX = p.x;
    let simVx = p.vx;
    let simZ = p.z;
    const lineHeat = [0, 0, 0, 0, 0];

    for (let s = 0; s <= steps; s++) {
      const relZ = (s / steps) * horizonMeters;
      points.push({ relZ, normX: simX });

      // Heat up any marked road line close to the predicted path
      for (let i = 0; i < LANE_LINES.length; i++) {
        const dist = Math.abs(simX - LANE_LINES[i]);
        if (dist < 0.36) {
          const proximity = 1 - dist / 0.36;
          lineHeat[i] = Math.max(lineHeat[i], proximity);
        }
      }

      if (s < steps) {
        const curve = trackCurveAt(simZ);
        const driftBias = p.driftDir * 0.42;
        const steerLead = p.steerAngle * 0.72;
        const curvePull = p.steerLockedStraight ? 0 : curve * (p.speed / 135) * 0.34;
        const desiredVx = steerLead + driftBias - curvePull;
        // Blend current velocity smoothly toward projected steering/drift vector
        simVx += (desiredVx - simVx) * Math.min(1, dtStep * 3.0);
        simX = Math.max(-2.2, Math.min(2.2, simX + simVx * dtStep));
        simZ += horizonMeters / steps;
      }
    }

    // Highlight current lane's boundary lines only when on the marked paved road
    if (currentLaneIdx !== null) {
      lineHeat[currentLaneIdx] = Math.max(lineHeat[currentLaneIdx], 0.75);
      lineHeat[currentLaneIdx + 1] = Math.max(lineHeat[currentLaneIdx + 1], 0.75);
    }

    const lookaheadSample = points[Math.min(points.length - 1, 8)]; // ~32m ahead
    const predictedLaneIdx = detectLaneIndex(lookaheadSample.normX);
    const activeLineIndices = [];
    for (let i = 0; i < LANE_LINES.length; i++) {
      if (lineHeat[i] >= 0.4) activeLineIndices.push(i);
    }

    const isOffRoad = currentLaneIdx === null;
    const surfaceMode = isOffRoad ? 'OFF-ROAD' : Math.abs(p.x) > 0.88 ? 'EDGE' : 'MARKED';

    this.pathPrediction = {
      currentLane: currentLaneIdx === null ? null : currentLaneIdx + 1,
      predictedLane: predictedLaneIdx === null ? null : predictedLaneIdx + 1,
      surfaceMode,
      isOffRoad,
      activeLineIndices,
      lineHeat,
      points,
      laneShift: !isOffRoad && predictedLaneIdx !== null && currentLaneIdx !== predictedLaneIdx,
    };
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
      this.rivals.forEach((r, idx) => {
        r.z += 30 * clampedDt;
        r.speed = 30;
        r.x += (Math.sin(this.time * 0.8 + idx) * 0.65 - r.x) * clampedDt;
      });
      this.player.speed = 30;
      this.updateAmbientNpcs(clampedDt, 30);
      this.updatePathPrediction();
      this.updateProximity();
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
    if (p.phaseTimer > 0) p.phaseTimer = Math.max(0, p.phaseTimer - clampedDt);
    if (p.overclockTimer > 0) p.overclockTimer = Math.max(0, p.overclockTimer - clampedDt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - clampedDt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - clampedDt);
    if (p.shakeTimer > 0) p.shakeTimer = Math.max(0, p.shakeTimer - clampedDt);

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) {
        this.combo = 1.0;
      }
    }

    // Steering input (supports binary keyboard OR high-speed analog hand/head steering)
    const hasAnalog = typeof input.steerValue === 'number';
    const steerInput = hasAnalog
      ? Math.max(-1.45, Math.min(1.45, input.steerValue))
      : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const isStraightGesture = hasAnalog && steerInput === 0 && !input.drift;
    const steerSnap = hasAnalog ? 20 : 12;
    if (isStraightGesture) {
      p.steerAngle = 0;
    } else {
      p.steerAngle += (steerInput - p.steerAngle) * Math.min(1, clampedDt * steerSnap);
    }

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
        const steerSign = Math.abs(steerInput) > 0.12 ? Math.sign(steerInput) : 0;
        const leanFactor = (steerSign === p.driftDir ? 1.35 : steerSign === 0 ? 0.85 : 0.45) * chassis.driftMult;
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
    // When hands/head are straight (neutral camera steering), keep the vehicle moving straight
    // without lateral drift caused by road curvature.
    p.steerLockedStraight = hasAnalog && steerInput === 0 && p.driftDir === 0;
    const curvePull = p.steerLockedStraight ? 0 : curve * (p.speed / 120) * 0.42;
    const targetVx = (steerInput * steerAuthority + driftBias) - curvePull;
    const lateralResponse = hasAnalog ? 16 : 10;
    p.vx += (targetVx - p.vx) * Math.min(1, clampedDt * lateralResponse);
    if (p.steerLockedStraight && Math.abs(p.vx) < 0.015) {
      p.vx = 0;
    }
    p.x += p.vx * clampedDt;

    // Player is free to drive off-road onto the unpaved neon shoulders (soft outer boundary at ±2.25)
    if (p.x < -2.25) {
      p.x = -2.25;
      p.vx = Math.max(0, p.vx * -0.2);
    } else if (p.x > 2.25) {
      p.x = 2.25;
      p.vx = Math.min(0, p.vx * -0.2);
    }
    p.isOffRoad = Math.abs(p.x) > 1.04;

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

    // Forward speed progression across a wide user speed spectrum (G1 ECO -> G5 HYPER + Brake/Gas)
    const speedTier = this.getSpeedTier();
    const distanceTierSpeed = Math.min(44, this.distance * 0.011);
    const coinBonus = Math.min(10, this.coins * 0.28);
    const trackBaseCruise = 50 + distanceTierSpeed + coinBonus;
    const baseCruise = trackBaseCruise * chassis.speedMult * speedTier.mult;
    const isBraking = Boolean(input.brake);
    const isAccelerating = !isBraking && Boolean(input.accel);
    p.throttleState = isBraking ? -1 : isAccelerating ? 1 : 0;

    const throttleMult = isBraking ? 0.34 : isAccelerating ? 1.26 : 1.0;
    const activeBoost = p.boostTimer > 0 ? p.boostPower * (0.75 + 0.35 * speedTier.mult) : 0;
    const driftDrag = p.driftDir !== 0 && p.boostTimer <= 0 ? -3.2 * speedTier.mult : 0;
    const draftBonus = p.isDrafting ? 8.5 * Math.max(0.7, speedTier.mult) : 0;
    const slowMult = p.slowTimer > 0 ? p.slowFactor : 1;
    // Slight unpaved off-road drag unless boosting
    const offRoadMult = p.isOffRoad && p.boostTimer <= 0 ? 0.84 : 1.0;
    const rawTarget = (baseCruise * throttleMult + activeBoost + driftDrag + draftBonus) * slowMult * offRoadMult;
    const targetSpeed = Math.max(10, rawTarget);
    const speedAccelRate = p.boostTimer > 0 ? 7.5 : isBraking ? 7.0 : isAccelerating ? 5.4 : 3.2;
    p.speed += (targetSpeed - p.speed) * Math.min(1, clampedDt * speedAccelRate);

    const dz = p.speed * clampedDt;
    p.z += dz;
    this.distance = Math.floor(p.z);
    // Position bonus: holding 1st place earns extra score!
    const posBonus = this.playerRank === 1 ? 1.25 : this.playerRank <= 3 ? 1.1 : 1.0;
    this.score += dz * 1.4 * this.combo * diffCfg.scoreMult * posBonus;
    p.wheelSpin += dz * 0.55;

    this.updateActiveBiome(true);

    const speedRatio = Math.min(1, Math.max(0, (p.speed - 12) / 145));
    this.sound.updateContinuous(speedRatio, p.driftDir !== 0, p.driftTier, true);

    this.updateCoins(clampedDt);
    this.updateBoostPads();
    this.updateRamps();
    this.updateItemBoxes();
    this.updateProjectiles(clampedDt);
    this.updateMines(clampedDt);
    // Blend track cruise with user speed tier so slow/fast NPCs span a wide spectrum around the player
    const npcRefCruise = trackBaseCruise * (0.55 + 0.45 * speedTier.mult);
    this.updateRivals(clampedDt, npcRefCruise);
    this.updateAmbientNpcs(clampedDt, p.speed);
    this.updateBarriers();
    this.updateParticles(clampedDt);
    this.updateActiveFx(clampedDt);
    this.net.pruneStale();
    this.updateRankings();
    this.updateProximity();

    this.spawnAhead(p.z + 275);
    this.pruneBehind(p.z - 55);
  }

  addScore(points) {
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;
    const ocMult = this.player.overclockTimer > 0 ? 2.0 : 1.0;
    this.score += points * this.combo * diffCfg.scoreMult * ocMult;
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

      if (Math.abs(dz) < 3.6 && Math.abs(dx) < 0.28 && p.y < 3.2) {
        c.collected = true;
        const tokenValue = p.overclockTimer > 0 ? 2 : 1;
        this.coins += tokenValue;
        this.addScore(50);
        this.sound.playCoin();
        this.burstParticles(c.x, 0.8, c.z, 7, [1.0, 0.86, 0.18]);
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
      if (Math.abs(box.z - p.z) < 3.6 && Math.abs(box.x - p.x) < 0.30 && p.y < 3.4) {
        box.collected = true;
        const chosen = box.itemType || rollItemForRank(this.playerRank, this.totalRacers);
        this.sound.playItemPickup();
        this.burstParticles(box.x, 1.15, box.z, 14, [0.0, 0.88, 1.0]);
        // Push onto LIFO power-up stack so every collected item stays until activated
        p.itemStack.push(chosen);
        this.addScore(100);
        const depth = p.itemStack.length;
        this.showToast(`STACKED [${depth}]: ${ITEM_TYPES[chosen].name}`, ITEM_TYPES[chosen].color, 1.15);
      }
    }
  }

  updateProjectiles(dt) {
    const allVehicles = this.getAllVehicles();
    for (const proj of this.projectiles) {
      proj.life -= dt;
      proj.z += proj.speed * dt;
      const homing = proj.homing ?? 1.0;

      let targetX = proj.x;
      let bestDist = 75;
      for (const b of this.barriers) {
        if (!b.destroyed && b.z > proj.z && b.z - proj.z < bestDist) {
          bestDist = b.z - proj.z;
          targetX = b.x;
        }
      }
      for (const v of allVehicles) {
        if (v.id === proj.ownerId || isVehicleDisabled(v)) continue;
        if (v.z > proj.z && v.z - proj.z < bestDist) {
          bestDist = v.z - proj.z;
          targetX = v.x;
        }
      }
      proj.x += (targetX - proj.x) * Math.min(1, dt * 6 * homing);

      for (const b of this.barriers) {
        if (!b.destroyed && Math.abs(b.z - proj.z) < 4.5 && Math.abs(b.x - proj.x) < 0.35) {
          b.destroyed = true;
          proj.life = 0;
          if (proj.ownerId === this.player.id) {
            this.addScore(350);
            this.bumpCombo(0.35);
            this.sound.playZap();
            this.showToast('BARRIER VAPORIZED! +350', '#ff2bd6');
          }
          this.burstParticles(b.x, 1.0, b.z, 20, proj.color || [1.0, 0.17, 0.84]);
          break;
        }
      }

      if (proj.life <= 0) continue;

      for (const v of allVehicles) {
        if (v.id === proj.ownerId || isVehicleDisabled(v)) continue;
        if (Math.abs(v.z - proj.z) < 4.5 && Math.abs(v.x - proj.x) < 0.3) {
          const landed = applyVehicleEffect(this, v, {
            type: 'spinout',
            duration: 2.0,
            reason: `ZAPPED BY ${proj.ownerName || 'RIVAL'}!`,
            sourceId: proj.ownerId,
          });
          proj.life = 0;
          this.burstParticles(v.x, 0.9, v.z, 22, proj.color || [1.0, 0.17, 0.84]);
          if (proj.ownerId === this.player.id && landed) {
            this.addScore(450);
            this.bumpCombo(0.45);
            this.sound.playZap();
            this.showToast(`${v.name} KO! +450`, '#ff2bd6');
          }
          break;
        }
      }
    }
    compactInPlace(this.projectiles, (pr) => pr.life > 0);
  }

  updateMines(dt) {
    const allVehicles = this.getAllVehicles();
    for (const m of this.mines) {
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer = Math.max(0, m.armTimer - dt);
      if (m.life <= 0) continue;

      for (const v of allVehicles) {
        if (isVehicleDisabled(v)) continue;
        if (v.id === m.ownerId && m.armTimer > 0) continue;
        if (Math.abs(v.z - m.z) < 3.2 && Math.abs(v.x - m.x) < 0.28 && (v.y || 0) < 1.5) {
          const landed = applyVehicleEffect(this, v, {
            type: 'spinout',
            duration: 1.9,
            reason: `HIT ${m.ownerName || 'RIVAL'}'S MINE!`,
            sourceId: m.ownerId,
          });
          m.life = 0;
          this.burstParticles(m.x, 0.7, m.z, 20, [1.0, 0.2, 0.33]);
          if (m.ownerId === this.player.id && !isLocal(v) && landed) {
            this.addScore(350);
            this.bumpCombo(0.35);
            this.sound.playZap();
            this.showToast(`${v.name} HIT YOUR MINE! +350`, '#ff3355');
          }
          break;
        }
      }
    }
    compactInPlace(this.mines, (m) => m.life > 0);
  }

  updateRivals(dt, playerBaseCruise) {
    const p = this.player;
    const diffCfg = DIFFICULTY_LEVELS[this.config.difficulty] || DIFFICULTY_LEVELS.pro;
    const npcSpeedMult = this.getNpcSpeedTier().mult;
    let draftingNow = false;

    for (const r of this.rivals) {
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
      if (r.phaseTimer > 0) r.phaseTimer = Math.max(0, r.phaseTimer - dt);
      if (r.slowTimer > 0) r.slowTimer = Math.max(0, r.slowTimer - dt);

      // 1. Movement Controller: Remote players interpolate snapshots; AI NPCs steer locally.
      if (r.controller === CONTROLLERS.REMOTE && r.net) {
        const prevX = r.x;
        const dtSince = Math.min(0.4, Math.max(0, this.time - r.net.receivedAt));
        const predZ = r.net.z + r.net.speed * dtSince;
        r.z += (predZ - r.z) * Math.min(1, dt * 10);
        r.x += (r.net.x - r.x) * Math.min(1, dt * 10);
        r.vx = (r.x - prevX) / Math.max(0.001, dt);
        r.speed = r.net.speed;
        r.driftAngle += (r.net.driftAngle - r.driftAngle) * Math.min(1, dt * 10);
        if (r.spunOut > 0) r.spunOut = Math.max(0, r.spunOut - dt);
      } else if (r.spunOut > 0) {
        r.spunOut = Math.max(0, r.spunOut - dt);
        r.speed *= 0.94;
        r.z += r.speed * dt;
        r.vx = 0;
        continue;
      } else {
        const relZ = r.z - p.z;
        // Preserve full wide NPC speed spectrum with only very light far-range rubber-banding
        let rubberBand = 1.0;
        if (relZ < -70) rubberBand = 1.14;
        else if (relZ > 190) rubberBand = 0.90;

        // Smooth dynamic cruising wave so each NPC varies speed naturally over time
        const waveAmp = r.speedWaveAmp ?? 0.12;
        const waveFreq = r.speedWaveFreq ?? 0.6;
        const speedWave = 1.0 + Math.sin(this.time * waveFreq + r.id * 1.73) * waveAmp;

        const npcBoost = r.boostTimer > 0 ? 28 * npcSpeedMult : 0;
        const slowMult = r.slowTimer > 0 ? (r.slowFactor || 0.68) : 1.0;

        // Bad driver behavior: brake-checkers randomly slam brakes when ahead of player!
        if (r.brakeTimer > 0) {
          r.brakeTimer = Math.max(0, r.brakeTimer - dt);
        } else if (
          r.style === 'brakeChecker' &&
          relZ > 8 &&
          relZ < 45 &&
          Math.random() < dt * 0.42 * (diffCfg.brakeCheckMult || 1.0)
        ) {
          r.brakeTimer = 1.45;
        }
        const brakeMult = r.brakeTimer > 0 ? 0.48 : 1.0;
        r.brakingNow = r.brakeTimer > 0;

        const desiredSpeed = Math.max(
          10,
          (playerBaseCruise * r.skill * speedWave * npcSpeedMult * rubberBand + npcBoost) * slowMult * brakeMult
        );
        r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * (r.brakingNow ? 6.5 : 2.6));
        r.z += r.speed * dt;

        // Keep highway lively across extreme player speed gears (G1 ECO vs G5 HYPER)
        if (r.z - p.z < -95) {
          r.z = p.z + 170 + Math.random() * 55;
        } else if (r.z - p.z > 250) {
          r.z = p.z - 28 - Math.random() * 18;
        }

        // Smart AI steering: bad drivers ('erratic') swerve unpredictably & drift across lanes!
        r.laneTimer -= dt;
        let hazardInLane = false;
        if (r.style !== 'erratic' || Math.random() < 0.55) {
          for (const b of this.barriers) {
            if (!b.destroyed && b.z > r.z && b.z - r.z < 38 && Math.abs(b.x - r.targetX) < 0.34) {
              hazardInLane = true;
              break;
            }
          }
          if (!hazardInLane) {
            for (const m of this.mines) {
              if (m.z > r.z && m.z - r.z < 34 && Math.abs(m.x - r.targetX) < 0.32) {
                hazardInLane = true;
                break;
              }
            }
          }
        }

        if (hazardInLane) {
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
          if (r.style === 'erratic') {
            // Bad drivers swerve unpredictably and can veer off-road onto the shoulders!
            r.laneTimer = 0.7 + Math.random() * 1.1;
            r.targetX = (Math.random() - 0.5) * 3.3;
          } else if (r.style === 'brakeChecker') {
            // Brake-checkers can also drift onto the shoulder occasionally
            r.laneTimer = 1.5 + Math.random() * 1.8;
            r.targetX = Math.random() < 0.28 ? (Math.random() < 0.5 ? -1.45 : 1.45) : LANES[Math.floor(Math.random() * LANES.length)];
          } else if (r.style === 'blocker' && relZ > 4 && relZ < 28) {
            r.laneTimer = 1.4 + Math.random() * 1.6;
            r.targetX = Math.max(-1.0, Math.min(1.0, p.x + (Math.random() - 0.5) * 0.25));
          } else {
            r.laneTimer = 1.6 + Math.random() * 2.2;
            r.targetX = LANES[Math.floor(Math.random() * LANES.length)];
          }
        }

        // AI NPCs occasionally use items through the exact same useItem() pipeline
        r.itemCooldown -= dt * (diffCfg.npcItemRate || 1.0);
        if (r.itemCooldown <= 0 && Math.abs(relZ) < 65) {
          r.itemCooldown = 10 + Math.random() * 10;
          const npcItems = relZ > 6 ? ['MINE', 'SHIELD', 'TURBO'] : ['PLASMA', 'TURBO', 'SHIELD', 'EMP'];
          const pick = npcItems[Math.floor(Math.random() * npcItems.length)];
          this.useItem(r, pick);
        }

        const prevX = r.x;
        r.x += (r.targetX - r.x) * Math.min(1, dt * 3.8);
        r.vx = (r.x - prevX) / Math.max(0.001, dt);
        const curveHere = trackCurveAt(r.z);
        const targetYaw = Math.max(-0.36, Math.min(0.36, r.vx * 0.22 + (Math.abs(curveHere) > 0.55 ? Math.sign(curveHere) * 0.22 : 0)));
        r.driftAngle += (targetYaw - r.driftAngle) * Math.min(1, dt * 8);
      }

      // 2. Shared World & Vehicle Interactions (IDENTICAL for AI NPCs and remote players!)
      const relZ = r.z - p.z;
      if (relZ > 8) r.nearMissed = false;

      for (const pad of this.boostPads) {
        if (Math.abs(pad.z - r.z) < 4.0 && Math.abs(pad.x - r.x) < 0.3) {
          r.boostTimer = Math.max(r.boostTimer, 1.1);
        }
      }

      // Slipstream Drafting behind any opponent vehicle
      const dx = Math.abs(r.x - p.x);
      if (relZ > 5.5 && relZ < 26 && dx < 0.26 && p.y < 1.0) {
        draftingNow = true;
      }

      // Vehicle-to-Vehicle Collision (shared rules)
      if (Math.abs(relZ) < 3.4 && dx < 0.21 && p.y < 1.5 && r.phaseTimer <= 0) {
        if (p.phaseTimer > 0) {
          // Ghost cleanly through vehicle
        } else if (p.turboRamTimer > 0) {
          const landed = applyVehicleEffect(this, r, { type: 'spinout', duration: 2.2, reason: 'NITRO SMASHED!', sourceId: p.id });
          if (landed) {
            this.addScore(400);
            this.bumpCombo(0.4);
            this.sound.playZap();
            this.burstParticles(r.x, 0.9, r.z, 20, [0.0, 0.96, 1.0]);
            this.showToast(`NITRO SMASHED ${r.name}! +400`, '#00f5ff');
          }
        } else {
          applyVehicleEffect(this, r, { type: 'spinout', duration: 1.4, reason: 'COLLISION', sourceId: p.id });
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
      npc.speed = refSpeed + npc.speedOffset;
      npc.z += npc.speed * dt;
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
        if (p.phaseTimer > 0) {
          // Ghost cleanly through barrier
        } else if (p.turboRamTimer > 0) {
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
    if (p.invulnTimer > 0 || p.phaseTimer > 0) return;

    p.lastCollisionTime = this.time;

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

  updateActiveFx(dt) {
    for (const fx of this.activeFx) {
      fx.age += dt;
    }
    compactInPlace(this.activeFx, (fx) => fx.age < fx.maxAge);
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
    compactInPlace(this.particles, (pt) => pt.life > 0);
  }

  pruneBehind(minZ) {
    compactInPlace(this.coinsList, (e) => !e.collected && e.z > minZ);
    compactInPlace(this.boostPads, (e) => e.z > minZ);
    compactInPlace(this.ramps, (e) => e.z > minZ);
    compactInPlace(this.itemBoxes, (e) => !e.collected && e.z > minZ);
    compactInPlace(this.barriers, (e) => !e.destroyed && e.z > minZ);
    compactInPlace(this.mines, (m) => m.life > 0 && m.z > minZ);
    if (this.outboundEvents.length > MAX_OUTBOUND_EVENTS) {
      this.outboundEvents.splice(0, this.outboundEvents.length - MAX_OUTBOUND_EVENTS);
    }
  }
}
