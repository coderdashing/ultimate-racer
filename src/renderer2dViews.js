// Synchronized Top-Left (Vertically Scrolling) & Top-Right (Horizontally Scrolling) 2D Views
// Reflects active Neon Biome, custom kart chassis/livery, tactical scanner zoom, and NPC pack ranks.

import { ITEM_TYPES, PIP_MODES, trackCurveAt } from './gameState.js';

export class CornerScrollingViews {
  constructor(verticalCanvas, horizontalCanvas) {
    this.vCanvas = verticalCanvas;
    this.hCanvas = horizontalCanvas;
    this.vCtx = verticalCanvas.getContext('2d');
    this.hCtx = horizontalCanvas.getContext('2d');
    this.vWidth = 1;
    this.vHeight = 1;
    this.hWidth = 1;
    this.hHeight = 1;
    this.dpr = 1;
  }

  resize(pipWidth, pipHeight, dpr) {
    this.dpr = dpr;
    this.vWidth = Math.max(1, Math.floor(pipWidth));
    this.vHeight = Math.max(1, Math.floor(pipHeight));
    this.hWidth = this.vWidth;
    this.hHeight = this.vHeight;

    this.vCanvas.width = Math.max(1, Math.floor(this.vWidth * dpr));
    this.vCanvas.height = Math.max(1, Math.floor(this.vHeight * dpr));
    this.hCanvas.width = Math.max(1, Math.floor(this.hWidth * dpr));
    this.hCanvas.height = Math.max(1, Math.floor(this.hHeight * dpr));
  }

  render(state) {
    const biome = state.getActiveBiome();
    const pipCfg = PIP_MODES[state.config.pipView] || PIP_MODES.standard;
    this.renderVertical(state, biome, pipCfg.aheadV);
    this.renderHorizontal(state, biome, pipCfg.aheadH);
  }

  // =========================================================================
  // TOP-LEFT: VERTICALLY SCROLLING VIEW (Kart drives UP, world scrolls DOWN)
  // =========================================================================
  renderVertical(state, biome, aheadMeters) {
    const ctx = this.vCtx;
    const w = this.vWidth;
    const h = this.vHeight;
    const p = state.player;
    const playerHex = state.getPlayerColor().hex;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = biome.pipBg;
    ctx.fillRect(0, 0, w, h);

    const behindMeters = 28;
    const totalMeters = aheadMeters + behindMeters;
    const playerScreenY = h * (aheadMeters / totalMeters);

    const roadHalfW = Math.min(w * 0.22, h * 0.36);
    const centerXBase = w * 0.5;

    const curveAt = (relZ) => {
      const c = trackCurveAt(p.z + relZ * 0.5);
      return c * Math.pow(Math.max(0, relZ) / aheadMeters, 1.45) * (w * 0.14);
    };
    const toScreen = (relZ, normX) => {
      const sy = playerScreenY - (relZ / totalMeters) * h;
      const sx = centerXBase + curveAt(relZ) + normX * roadHalfW;
      return [sx, sy];
    };

    // Scrolling biome cyber-grid
    const gridSpacingM = 14;
    const gridOffset = p.z % gridSpacingM;
    ctx.strokeStyle = biome.pipGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let rz = -behindMeters - gridOffset; rz <= aheadMeters + gridSpacingM; rz += gridSpacingM) {
      const sy = playerScreenY - (rz / totalMeters) * h;
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    for (let gx = 0; gx <= w; gx += Math.max(18, w / 10)) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    ctx.stroke();

    // Road ribbon
    const steps = 22;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [lx, ly] = toScreen(rz, -1);
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    for (let i = steps; i >= 0; i--) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [rx, ry] = toScreen(rz, 1);
      ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fillStyle = biome.pipRoad;
    ctx.fill();

    // Biome neon road borders
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = biome.pipCurbL;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [lx, ly] = toScreen(rz, -1);
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    ctx.strokeStyle = biome.pipCurbR;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [rx, ry] = toScreen(rz, 1);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Scrolling dashed lane dividers (lines near current/predicted path shift color!)
    const dashM = 10;
    const dashShift = p.z % dashM;
    const laneLines = [-0.5, 0, 0.5];
    const pred = state.config.showProjectedPath !== false ? state.pathPrediction : null;
    const heatArr = pred ? pred.lineHeat : [0, 0, 0, 0, 0];
    const pathHiHex = pred && pred.isOffRoad ? '#88a8cc' : pred && pred.laneShift ? '#ffd43b' : '#39ff88';

    for (let l = 0; l < laneLines.length; l++) {
      const hot = heatArr[l + 1] >= 0.45;
      ctx.lineWidth = hot ? 2.1 : 1.2;
      ctx.strokeStyle = hot ? pathHiHex : (l === 1 ? biome.pipCurbR + '88' : biome.pipCurbL + '66');
      ctx.beginPath();
      for (let rz = -behindMeters - dashShift; rz < aheadMeters; rz += dashM) {
        const [x0, y0] = toScreen(rz, laneLines[l]);
        const [x1, y1] = toScreen(rz + (hot && rz > -4 && rz < 64 ? dashM * 0.88 : dashM * 0.48), laneLines[l]);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }

    // Predicted forward vehicle path curve
    if (pred && pred.points.length > 1) {
      ctx.save();
      ctx.strokeStyle = pathHiHex;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      pred.points.forEach((pt, idx) => {
        const [px, py] = toScreen(pt.relZ, pt.normX);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const last = pred.points[pred.points.length - 1];
      const [ex, ey] = toScreen(last.relZ, last.normX);
      ctx.fillStyle = pathHiHex;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Boost Pads
    for (const pad of state.boostPads) {
      const rz = pad.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, pad.x);
      const pw = pad.width * roadHalfW * 0.9;
      const ph = (pad.length / totalMeters) * h;
      ctx.fillStyle = 'rgba(57, 255, 136, 0.72)';
      ctx.fillRect(sx - pw * 0.5, sy - ph * 0.5, pw, ph);
    }

    // Jump Ramps
    for (const ramp of state.ramps) {
      const rz = ramp.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, ramp.x);
      const rw = ramp.width * roadHalfW;
      const rh = (ramp.length / totalMeters) * h;
      ctx.fillStyle = 'rgba(255, 43, 214, 0.8)';
      ctx.fillRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);
    }

    // Coins
    ctx.fillStyle = '#ffd43b';
    for (const c of state.coinsList) {
      if (c.collected) continue;
      const rz = c.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, c.x);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distinct Power-Up Cubes (color-coded by item type!)
    for (const box of state.itemBoxes) {
      if (box.collected) continue;
      const rz = box.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, box.x);
      const info = ITEM_TYPES[box.itemType] || ITEM_TYPES.TURBO;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.time * 3 + box.id);
      ctx.fillStyle = info.color;
      ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
      ctx.restore();
    }

    // Laser Barriers
    for (const b of state.barriers) {
      if (b.destroyed) continue;
      const rz = b.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, b.x);
      const bw = b.width * roadHalfW * 1.15;
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(sx - bw * 0.5, sy - 3, bw, 6);
      ctx.fillStyle = '#ff99aa';
      ctx.fillRect(sx - bw * 0.45, sy - 1, bw * 0.9, 2);
    }

    // Plasma Projectiles & Pulse Mines
    for (const proj of state.projectiles) {
      const rz = proj.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, proj.x);
      ctx.fillStyle = proj.hex || '#ff2bd6';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const m of state.mines) {
      const rz = m.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, m.x);
      ctx.fillStyle = '#ff3355';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Off-Road Outrunner NPCs cruising alongside the highway
    for (const npc of state.ambientNpcs) {
      if (npc.kind !== 'outrunner') continue;
      const rz = npc.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, npc.x);
      ctx.fillStyle = npc.hex + 'aa';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx - 3, sy + 4);
      ctx.lineTo(sx + 3, sy + 4);
      ctx.closePath();
      ctx.fill();
      if (state.config.showNpcBoundingBoxes) {
        ctx.strokeStyle = npc.brakingZone === 'critical' ? '#ff2244' : npc.brakingZone === 'caution' ? '#ffd43b' : '#00f5ff';
        ctx.lineWidth = npc.brakingZone === 'critical' ? 1.6 : 1;
        ctx.strokeRect(sx - 5.5, sy - 7, 11, 13);
      }
    }

    // Competitive NPC Karts + Rank Badges
    ctx.font = 'bold 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    for (const r of state.rivals) {
      const rz = r.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, r.x);
      const ang = -Math.PI * 0.5 + (r.spunOut > 0 ? r.spunOut * 10 : r.driftAngle * 0.9);
      this.drawMiniKart(ctx, sx, sy, ang, r.chassis, r.palette.hex, r.boostTimer > 0, false, 0.86);
      if (state.config.showNpcBoundingBoxes) {
        ctx.strokeStyle = r.brakingZone === 'critical' ? '#ff2244' : r.brakingZone === 'caution' ? '#ffd43b' : '#39ff88';
        ctx.lineWidth = r.brakingZone === 'critical' ? 1.8 : 1.2;
        ctx.strokeRect(sx - 8, sy - 10, 16, 20);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`#${r.rank}`, sx, sy - 12);
    }

    // Player Kart
    const [px, py] = toScreen(0, p.x);
    const airScale = 1 + p.y * 0.08;
    this.drawMiniKart(
      ctx, px, py,
      -Math.PI * 0.5 + p.driftAngle * 0.9,
      state.config.chassis,
      playerHex,
      p.boostTimer > 0 || p.isDrafting,
      p.shieldActive,
      airScale
    );

    ctx.restore();
  }

  // =========================================================================
  // TOP-RIGHT: HORIZONTALLY SCROLLING VIEW (Kart drives RIGHT, world scrolls LEFT)
  // =========================================================================
  renderHorizontal(state, biome, aheadMeters) {
    const ctx = this.hCtx;
    const w = this.hWidth;
    const h = this.hHeight;
    const p = state.player;
    const playerHex = state.getPlayerColor().hex;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = biome.pipBg;
    ctx.fillRect(0, 0, w, h);

    const behindMeters = 28;
    const totalMeters = aheadMeters + behindMeters;
    const playerScreenX = w * (behindMeters / totalMeters);

    const roadHalfH = h * 0.22;
    const centerYBase = h * 0.5;

    const curveAt = (relZ) => {
      const c = trackCurveAt(p.z + relZ * 0.5);
      return c * Math.pow(Math.max(0, relZ) / aheadMeters, 1.45) * (h * 0.16);
    };
    const toScreen = (relZ, normX) => {
      const sx = playerScreenX + (relZ / totalMeters) * w;
      const sy = centerYBase + curveAt(relZ) + normX * roadHalfH;
      return [sx, sy];
    };

    // Scrolling biome cyber-grid
    const gridSpacingM = 14;
    const gridOffset = p.z % gridSpacingM;
    ctx.strokeStyle = biome.pipGrid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let rz = -behindMeters - gridOffset; rz <= aheadMeters + gridSpacingM; rz += gridSpacingM) {
      const sx = playerScreenX + (rz / totalMeters) * w;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let gy = 0; gy <= h; gy += Math.max(16, h / 8)) {
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    // Horizontal road ribbon
    const steps = 22;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [tx, ty] = toScreen(rz, -1);
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    for (let i = steps; i >= 0; i--) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [bx, by] = toScreen(rz, 1);
      ctx.lineTo(bx, by);
    }
    ctx.closePath();
    ctx.fillStyle = biome.pipRoad;
    ctx.fill();

    // Top & Bottom neon borders
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = biome.pipCurbL;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [tx, ty] = toScreen(rz, -1);
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();

    ctx.strokeStyle = biome.pipCurbR;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const rz = -behindMeters + (i / steps) * totalMeters;
      const [bx, by] = toScreen(rz, 1);
      if (i === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();

    // Scrolling dashed lane dividers (lines near current/predicted path shift color!)
    const dashM = 10;
    const dashShift = p.z % dashM;
    const laneLines = [-0.5, 0, 0.5];
    const pred = state.config.showProjectedPath !== false ? state.pathPrediction : null;
    const heatArr = pred ? pred.lineHeat : [0, 0, 0, 0, 0];
    const pathHiHex = pred && pred.isOffRoad ? '#88a8cc' : pred && pred.laneShift ? '#ffd43b' : '#39ff88';

    for (let l = 0; l < laneLines.length; l++) {
      const hot = heatArr[l + 1] >= 0.45;
      ctx.lineWidth = hot ? 2.1 : 1.2;
      ctx.strokeStyle = hot ? pathHiHex : (l === 1 ? biome.pipCurbR + '88' : biome.pipCurbL + '66');
      ctx.beginPath();
      for (let rz = -behindMeters - dashShift; rz < aheadMeters; rz += dashM) {
        const [x0, y0] = toScreen(rz, laneLines[l]);
        const [x1, y1] = toScreen(rz + (hot && rz > -4 && rz < 64 ? dashM * 0.88 : dashM * 0.48), laneLines[l]);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }

    // Predicted forward vehicle path curve
    if (pred && pred.points.length > 1) {
      ctx.save();
      ctx.strokeStyle = pathHiHex;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      pred.points.forEach((pt, idx) => {
        const [px, py] = toScreen(pt.relZ, pt.normX);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      const last = pred.points[pred.points.length - 1];
      const [ex, ey] = toScreen(last.relZ, last.normX);
      ctx.fillStyle = pathHiHex;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Boost Pads
    for (const pad of state.boostPads) {
      const rz = pad.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, pad.x);
      const pw = (pad.length / totalMeters) * w;
      const ph = pad.width * roadHalfH * 0.9;
      ctx.fillStyle = 'rgba(57, 255, 136, 0.72)';
      ctx.fillRect(sx - pw * 0.5, sy - ph * 0.5, pw, ph);
    }

    // Jump Ramps
    for (const ramp of state.ramps) {
      const rz = ramp.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, ramp.x);
      const rw = (ramp.length / totalMeters) * w;
      const rh = ramp.width * roadHalfH;
      ctx.fillStyle = 'rgba(255, 43, 214, 0.8)';
      ctx.fillRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);
    }

    // Coins
    ctx.fillStyle = '#ffd43b';
    for (const c of state.coinsList) {
      if (c.collected) continue;
      const rz = c.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, c.x);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distinct Power-Up Cubes (color-coded by item type!)
    for (const box of state.itemBoxes) {
      if (box.collected) continue;
      const rz = box.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, box.x);
      const info = ITEM_TYPES[box.itemType] || ITEM_TYPES.TURBO;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.time * 3 + box.id);
      ctx.fillStyle = info.color;
      ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
      ctx.restore();
    }

    // Laser Barriers
    for (const b of state.barriers) {
      if (b.destroyed) continue;
      const rz = b.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, b.x);
      const bh = b.width * roadHalfH * 1.15;
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(sx - 3, sy - bh * 0.5, 6, bh);
      ctx.fillStyle = '#ff99aa';
      ctx.fillRect(sx - 1, sy - bh * 0.45, 2, bh * 0.9);
    }

    // Plasma Projectiles & Pulse Mines
    for (const proj of state.projectiles) {
      const rz = proj.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, proj.x);
      ctx.fillStyle = proj.hex || '#ff2bd6';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const m of state.mines) {
      const rz = m.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, m.x);
      ctx.fillStyle = '#ff3355';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Off-Road Outrunner NPCs cruising alongside the highway
    for (const npc of state.ambientNpcs) {
      if (npc.kind !== 'outrunner') continue;
      const rz = npc.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, npc.x);
      ctx.fillStyle = npc.hex + 'aa';
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy);
      ctx.lineTo(sx - 4, sy - 3);
      ctx.lineTo(sx - 4, sy + 3);
      ctx.closePath();
      ctx.fill();
      if (state.config.showNpcBoundingBoxes) {
        ctx.strokeStyle = npc.brakingZone === 'critical' ? '#ff2244' : npc.brakingZone === 'caution' ? '#ffd43b' : '#00f5ff';
        ctx.lineWidth = npc.brakingZone === 'critical' ? 1.6 : 1;
        ctx.strokeRect(sx - 6, sy - 5.5, 13, 11);
      }
    }

    // Competitive NPC Karts + Rank Badges
    ctx.font = 'bold 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    for (const r of state.rivals) {
      const rz = r.z - p.z;
      if (rz < -behindMeters || rz > aheadMeters) continue;
      const [sx, sy] = toScreen(rz, r.x);
      const ang = r.spunOut > 0 ? r.spunOut * 10 : r.driftAngle * 0.9;
      this.drawMiniKart(ctx, sx, sy, ang, r.chassis, r.palette.hex, r.boostTimer > 0, false, 0.86);
      if (state.config.showNpcBoundingBoxes) {
        ctx.strokeStyle = r.brakingZone === 'critical' ? '#ff2244' : r.brakingZone === 'caution' ? '#ffd43b' : '#39ff88';
        ctx.lineWidth = r.brakingZone === 'critical' ? 1.8 : 1.2;
        ctx.strokeRect(sx - 10, sy - 8, 20, 16);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`#${r.rank}`, sx, sy - 11);
    }

    // Player Kart
    const [px, py] = toScreen(0, p.x);
    const airScale = 1 + p.y * 0.08;
    this.drawMiniKart(
      ctx, px, py,
      p.driftAngle * 0.9,
      state.config.chassis,
      playerHex,
      p.boostTimer > 0 || p.isDrafting,
      p.shieldActive,
      airScale
    );

    ctx.restore();
  }

  drawMiniKart(ctx, x, y, angle, chassisId, color, isBoosting, hasShield, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    const isDrifter = chassisId === 'drifter';
    const isApex = chassisId === 'apex';
    const isTruck = chassisId === 'cyberTruck';
    const isSemi = chassisId === 'semiRig';
    const isBus = chassisId === 'cyberBus';
    const isBike = chassisId === 'motoBike';
    const isTrike = chassisId === 'trikeMech';
    const isHover = chassisId === 'hoverPod';
    const isBuggy = chassisId === 'microBuggy';
    const halfW = isSemi || isBus ? 7.0 : isTruck ? 6.6 : isTrike ? 6.4 : isDrifter ? 6.0 : isBike ? 2.4 : isBuggy ? 4.2 : isApex ? 4.4 : 5.0;
    const noseX = isSemi ? 14.8 : isBus ? 13.5 : isTruck ? 11.8 : isApex ? 11.2 : isBike ? 7.8 : isBuggy ? 7.2 : 9.0;
    const tailX = isSemi ? -13.5 : isBus ? -12.0 : isTruck ? -9.2 : isBike ? -7.2 : isBuggy ? -5.8 : -7;

    if (isBoosting) {
      ctx.fillStyle = '#ff2bd6';
      ctx.beginPath();
      ctx.moveTo(tailX, -3);
      ctx.lineTo(tailX - 10 - Math.random() * 5, 0);
      ctx.lineTo(tailX, 3);
      ctx.closePath();
      ctx.fill();
    }

    // Wheels / hover nacelles
    if (isHover) {
      ctx.fillStyle = color;
      ctx.fillRect(-5, -halfW - 2.2, 12, 2.5);
      ctx.fillRect(-5, halfW - 0.3, 12, 2.5);
    } else if (!isBike) {
      ctx.fillStyle = '#090915';
      if (isTrike) {
        ctx.fillRect(noseX - 4, -1.6, 4.5, 3.2);
      } else {
        ctx.fillRect(2, -halfW - 1.8, 4, 2.2);
        ctx.fillRect(2, halfW - 0.4, 4, 2.2);
      }
      ctx.fillRect(tailX + 1, -halfW - 2.0, 4.5, 2.4);
      ctx.fillRect(tailX + 1, halfW - 0.4, 4.5, 2.4);
    }

    // Chassis silhouette
    ctx.fillStyle = color;
    ctx.beginPath();
    if (isSemi) {
      ctx.rect(tailX, -halfW, 17, halfW * 2);
      ctx.rect(tailX + 18.5, -halfW * 0.85, noseX - (tailX + 18.5), halfW * 1.7);
    } else if (isBus || isTruck) {
      ctx.rect(tailX, -halfW, noseX - tailX, halfW * 2);
    } else if (isTrike) {
      ctx.moveTo(noseX, 0);
      ctx.lineTo(tailX, -halfW);
      ctx.lineTo(tailX, halfW);
      ctx.closePath();
    } else {
      ctx.moveTo(noseX, 0);
      ctx.lineTo(4, -halfW);
      ctx.lineTo(tailX, -halfW);
      ctx.lineTo(tailX, halfW);
      ctx.lineTo(4, halfW);
      ctx.closePath();
    }
    ctx.fill();

    // Driver helmet
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (hasShield) {
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
