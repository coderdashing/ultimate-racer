// Controller-agnostic vehicle model & interaction layer.
//
// Every racer on the track (the local player, AI NPCs, and future remote/online players)
// shares one vehicle shape and goes through the SAME interaction code paths:
//   - collisions, overtakes and slipstream
//   - projectile / mine / shockwave / EMP hits via applyVehicleEffect()
//   - item usage via GameState.useItem(owner, itemId)
//   - proximity (distance / speed / closing speed / time-to-contact)
//
// The only difference between an AI NPC and a remote player is the `controller` field:
//   'local'  -> driven by keyboard input on this machine
//   'ai'     -> driven by the local AI in GameState.updateRivals()
//   'remote' -> driven by network snapshots (see MultiplayerBridge below)
//
// Adding online multiplayer later only requires wiring a transport (WebSocket/WebRTC) to
// MultiplayerBridge.upsertRemote() / receive() / drainOutbound().

export const CONTROLLERS = {
  LOCAL: 'local',
  AI: 'ai',
  REMOTE: 'remote',
};

const DEFAULT_PALETTE = { body: [0.85, 0.85, 1.0], hex: '#d9d9ff' };

/**
 * Normalizes any opponent (AI or remote) into the shared vehicle shape.
 */
export function createOpponentVehicle(props) {
  return {
    id: props.id,
    name: props.name || 'RACER',
    controller: props.controller || CONTROLLERS.AI,
    chassis: props.chassis || 'interceptor',
    edition: props.edition || 'none',
    style: props.style || 'speedster',
    skill: props.skill ?? 1.0,
    palette: props.palette || DEFAULT_PALETTE,
    x: props.x ?? 0,
    vx: 0,
    targetX: props.x ?? 0,
    z: props.z ?? 0,
    y: 0,
    speed: props.speed ?? 46,
    driftAngle: 0,
    boostTimer: 0,
    spunOut: 0,
    slowTimer: 0,
    shieldActive: false,
    phaseTimer: 0,
    laneTimer: 1.2 + Math.random() * 2.0,
    itemCooldown: 8 + Math.random() * 8,
    nearMissed: false,
    rank: props.rank ?? 1,
    lane: 1,
    // Optional AI-generated geometry (bounding boxes are computed from these)
    isAiGenerated: Boolean(props.isAiGenerated),
    aiParts: props.aiParts,
    meshVertices: props.meshVertices,
    aiScale: props.aiScale,
    // Remote networking state
    net: null,
  };
}

export function isLocal(v) {
  return v && v.controller === CONTROLLERS.LOCAL;
}

export function isVehicleDisabled(v) {
  return !isLocal(v) && v.spunOut > 0;
}

/**
 * Applies a gameplay effect to ANY vehicle using identical rules.
 * effect: { type: 'spinout' | 'slow', duration, factor?, reason?, sourceId? }
 * Returns true if the effect landed (not blocked by shield/phase).
 */
export function applyVehicleEffect(state, target, effect) {
  if (!target) return false;

  // Local player: route through the player's damage / debuff handling
  if (isLocal(target)) {
    if (effect.type === 'spinout') {
      const before = target.hearts + (target.shieldActive ? 1 : 0);
      state.handlePlayerHit(effect.reason || 'HIT');
      return target.hearts + (target.shieldActive ? 1 : 0) < before;
    }
    if (effect.type === 'slow') {
      if (target.phaseTimer > 0) return false;
      if (target.shieldActive) {
        target.shieldActive = false;
        state.showToast('SHIELD BLOCKED EMP!', '#39ff88', 1.0);
        return false;
      }
      target.slowTimer = Math.max(target.slowTimer || 0, effect.duration);
      target.slowFactor = effect.factor ?? 0.68;
      state.showToast(effect.reason || 'EMP SLOWED!', '#ad57ff', 1.1);
      return true;
    }
    return false;
  }

  // Opponents (AI or remote) share the same defensive rules
  if (target.phaseTimer > 0) return false;
  if (target.shieldActive) {
    target.shieldActive = false;
    return false;
  }

  if (effect.type === 'spinout') {
    target.spunOut = Math.max(target.spunOut, effect.duration ?? 1.8);
  } else if (effect.type === 'slow') {
    target.slowTimer = Math.max(target.slowTimer, effect.duration ?? 3);
    target.slowFactor = effect.factor ?? 0.68;
  }

  // Remote vehicles are authoritative on their owner's machine: notify them.
  // We also applied a local prediction above so the hit is visible immediately.
  if (target.controller === CONTROLLERS.REMOTE) {
    state.outboundEvents.push({
      type: 'effect',
      targetId: target.id,
      effect: { ...effect },
      t: state.time,
    });
  }
  return true;
}

/**
 * Computes distance, speed, closing speed, and physics-based braking distance
 * from the local player to every opponent vehicle.
 *
 * Braking distance depends on:
 *   - player vehicle length (playerLength)
 *   - target vehicle length (via getBounds(v).l, supporting preset & AI-generated boxes)
 *   - player speed and relative closing speed
 *
 * Braking zones:
 *   'critical' -> bumper-to-bumper gap <= brakingDistance (RED bounding box)
 *   'caution'  -> bumper-to-bumper gap <= 1.65 * brakingDistance (AMBER bounding box)
 *   'safe'     -> beyond caution margin (default bounding box color)
 */
export function computeProximity(player, vehicles, roadHalfWidth = 6.5, playerLength = 3.2, getBounds = null) {
  const entries = [];
  const pVx = (player.vx || 0) * roadHalfWidth;
  const reactionTime = 0.25; // seconds
  const brakeDecel = 36.0;   // m/s^2 arcade kart max braking deceleration

  for (const v of vehicles) {
    const dz = v.z - player.z;
    const dx = (v.x - player.x) * roadHalfWidth;
    const dy = (v.y || 0) - (player.y || 0);
    const distance = Math.hypot(dx, dy, dz);

    const targetLength = getBounds ? getBounds(v).l : 3.2;
    const combinedHalfLen = (playerLength + targetLength) * 0.5;
    const bumperGap = Math.max(0, distance - combinedHalfLen);

    const dvz = v.speed - player.speed;
    const dvx = (v.vx || 0) * roadHalfWidth - pVx;
    // Positive closing speed => gap is shrinking
    const closing = distance > 0.001 ? -(dz * dvz + dx * dvx) / distance : 0;
    const ttc = closing > 0.5 ? bumperGap / closing : null;

    // Effective speed for braking distance: combines closing speed & baseline following speed
    const effSpeed = Math.max(Math.max(0, closing), player.speed * 0.28);
    const brakingDistance = combinedHalfLen + effSpeed * reactionTime + (effSpeed * effSpeed) / (2 * brakeDecel);

    // Check lateral corridor proximity so vehicles far off-lane don't false-trigger critical red
    const sameCorridor = Math.abs(dx) < 4.8;
    let brakingZone = 'safe';
    if (sameCorridor && bumperGap <= brakingDistance) {
      brakingZone = 'critical';
    } else if (bumperGap <= brakingDistance * 1.65) {
      brakingZone = 'caution';
    }

    // Store directly on the vehicle so both 3D & 2D bounding-box renderers stay in sync
    v.brakingZone = brakingZone;
    v.brakingDistance = brakingDistance;
    v.bumperGap = bumperGap;

    let direction = 'ALONGSIDE';
    if (dz > 2.5) direction = 'AHEAD';
    else if (dz < -2.5) direction = 'BEHIND';

    entries.push({
      vehicle: v,
      id: v.id,
      name: v.name,
      hex: v.palette ? v.palette.hex : '#ffffff',
      controller: v.controller,
      distance,
      bumperGap,
      brakingDistance,
      brakingZone,
      dz,
      dx,
      speedKmh: v.speed * 3.6,
      relSpeedKmh: dvz * 3.6,
      closingKmh: closing * 3.6,
      ttc,
      direction,
    });
  }

  let nearest = null;
  let ahead = null;
  let behind = null;
  for (const e of entries) {
    if (!nearest || e.distance < nearest.distance) nearest = e;
    if (e.dz >= 0 && (!ahead || e.dz < ahead.dz)) ahead = e;
    if (e.dz < 0 && (!behind || e.dz > behind.dz)) behind = e;
  }
  return { nearest, ahead, behind, all: entries };
}

/**
 * Network bridge for future online play. Remote players become opponents in
 * state.rivals with controller 'remote' and automatically receive the same
 * collisions, projectile hits, rankings, bounding boxes, proximity and rendering as NPCs.
 */
export class MultiplayerBridge {
  constructor(state) {
    this.state = state;
    this.enabled = false;
    this.staleTimeout = 5; // seconds without snapshots before a remote racer is removed
  }

  /** Create or update a remote racer from a network snapshot. */
  upsertRemote(snapshot) {
    const s = this.state;
    if (!snapshot || snapshot.id === undefined || snapshot.id === 'local') return null;
    this.enabled = true;
    let v = s.rivals.find((r) => r.id === snapshot.id);
    if (!v) {
      v = createOpponentVehicle({ ...snapshot, controller: CONTROLLERS.REMOTE });
      s.rivals.push(v);
    }
    v.name = snapshot.name ?? v.name;
    v.chassis = snapshot.chassis ?? v.chassis;
    v.edition = snapshot.edition ?? v.edition;
    if (snapshot.palette) v.palette = snapshot.palette;
    v.shieldActive = Boolean(snapshot.shieldActive);
    v.phaseTimer = snapshot.phaseTimer ?? 0;
    v.boostTimer = snapshot.boostTimer ?? 0;
    v.net = {
      x: snapshot.x ?? v.x,
      z: snapshot.z ?? v.z,
      speed: snapshot.speed ?? v.speed,
      driftAngle: snapshot.driftAngle ?? 0,
      receivedAt: s.time,
    };
    return v;
  }

  removeRemote(id) {
    this.state.rivals = this.state.rivals.filter((r) => r.id !== id);
  }

  pruneStale() {
    const s = this.state;
    s.rivals = s.rivals.filter(
      (r) => r.controller !== CONTROLLERS.REMOTE || !r.net || s.time - r.net.receivedAt < this.staleTimeout
    );
  }

  /** Snapshot of the local player to broadcast to peers. */
  getLocalSnapshot() {
    const s = this.state;
    const p = s.player;
    const color = s.getPlayerColor();
    return {
      id: s.localPlayerId,
      name: p.name,
      chassis: s.config.chassis,
      edition: s.config.edition,
      palette: { body: color.rgb, hex: color.hex },
      x: p.x,
      z: p.z,
      speed: p.speed,
      driftAngle: p.driftAngle,
      boostTimer: p.boostTimer,
      shieldActive: p.shieldActive,
      phaseTimer: p.phaseTimer,
      t: s.time,
    };
  }

  /** Drain events (item uses & effects on remote racers) to send over the network. */
  drainOutbound() {
    const out = this.state.outboundEvents;
    this.state.outboundEvents = [];
    return out;
  }

  /** Handle an event received from a peer. */
  receive(event) {
    const s = this.state;
    if (!event) return;
    if (event.type === 'item') {
      // A remote racer used an item: replay it locally through the exact same logic as NPCs.
      const owner = s.rivals.find((r) => r.id === event.ownerId);
      if (owner) s.useItem(owner, event.item, { fromNetwork: true });
    } else if (event.type === 'effect') {
      const isForMe = event.targetId === s.localPlayerId || event.targetId === 'local';
      const target = isForMe ? s.player : s.rivals.find((r) => r.id === event.targetId);
      if (target) applyVehicleEffect(s, target, event.effect);
    }
  }
}
