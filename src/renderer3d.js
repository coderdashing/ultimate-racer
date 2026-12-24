// Custom WebGL2 3D Neon Infinite Go-Kart Renderer
// Features dynamic neon biomes, roadside skyline monoliths & floating beacons,
// 3 distinct 3D go-kart chassis models, custom liveries/trails, and slipstream visuals.

import { ROAD_HALF_WIDTH, getNpcBoundingBox, trackCurveAt, trackElevationAt } from './gameState.js';

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4LookAt(eye, target, up) {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function mat4Transform(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
  const cx = Math.cos(rx), sxr = Math.sin(rx);
  const cy = Math.cos(ry), syr = Math.sin(ry);
  const cz = Math.cos(rz), szr = Math.sin(rz);

  const m00 = (cy * cz + syr * sxr * szr) * sx;
  const m01 = (cx * szr) * sx;
  const m02 = (-syr * cz + cy * sxr * szr) * sx;

  const m10 = (-cy * szr + syr * sxr * cz) * sy;
  const m11 = (cx * cz) * sy;
  const m12 = (syr * szr + cy * sxr * cz) * sy;

  const m20 = (syr * cx) * sz;
  const m21 = (-sxr) * sz;
  const m22 = (cy * cx) * sz;

  return new Float32Array([
    m00, m01, m02, 0,
    m10, m11, m12, 0,
    m20, m21, m22, 0,
    tx, ty, tz, 1,
  ]);
}

function createCubeGeometry() {
  const faces = [
    { n: [0, 0, 1], v: [[-0.5,-0.5,0.5],[0.5,-0.5,0.5],[0.5,0.5,0.5],[-0.5,0.5,0.5]] },
    { n: [0, 0, -1], v: [[0.5,-0.5,-0.5],[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5],[0.5,0.5,-0.5]] },
    { n: [1, 0, 0], v: [[0.5,-0.5,0.5],[0.5,-0.5,-0.5],[0.5,0.5,-0.5],[0.5,0.5,0.5]] },
    { n: [-1, 0, 0], v: [[-0.5,-0.5,-0.5],[-0.5,-0.5,0.5],[-0.5,0.5,0.5],[-0.5,0.5,-0.5]] },
    { n: [0, 1, 0], v: [[-0.5,0.5,0.5],[0.5,0.5,0.5],[0.5,0.5,-0.5],[-0.5,0.5,-0.5]] },
    { n: [0, -1, 0], v: [[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,-0.5,0.5],[-0.5,-0.5,0.5]] },
  ];
  const data = [];
  for (const f of faces) {
    const idx = [0, 1, 2, 0, 2, 3];
    for (const i of idx) {
      data.push(...f.v[i], ...f.n);
    }
  }
  return new Float32Array(data);
}

function createDiscGeometry(segments = 20) {
  const data = [];
  const r = 0.5;
  const hz = 0.12;
  const pushTri = (a, b, c, n) => {
    data.push(...a, ...n, ...b, ...n, ...c, ...n);
  };
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r;
    // Front cap (+Z)
    pushTri([0, 0, hz], [x0, y0, hz], [x1, y1, hz], [0, 0, 1]);
    // Back cap (-Z)
    pushTri([0, 0, -hz], [x1, y1, -hz], [x0, y0, -hz], [0, 0, -1]);
    // Rim edge
    const nx = Math.cos((a0 + a1) * 0.5), ny = Math.sin((a0 + a1) * 0.5);
    pushTri([x0, y0, hz], [x0, y0, -hz], [x1, y1, -hz], [nx, ny, 0]);
    pushTri([x0, y0, hz], [x1, y1, -hz], [x1, y1, hz], [nx, ny, 0]);
  }
  return new Float32Array(data);
}

function createWireCubeGeometry() {
  const edges = [
    // Bottom ring
    [[-0.5,-0.5,-0.5],[0.5,-0.5,-0.5]],
    [[0.5,-0.5,-0.5],[0.5,-0.5,0.5]],
    [[0.5,-0.5,0.5],[-0.5,-0.5,0.5]],
    [[-0.5,-0.5,0.5],[-0.5,-0.5,-0.5]],
    // Top ring
    [[-0.5,0.5,-0.5],[0.5,0.5,-0.5]],
    [[0.5,0.5,-0.5],[0.5,0.5,0.5]],
    [[0.5,0.5,0.5],[-0.5,0.5,0.5]],
    [[-0.5,0.5,0.5],[-0.5,0.5,-0.5]],
    // Vertical pillars
    [[-0.5,-0.5,-0.5],[-0.5,0.5,-0.5]],
    [[0.5,-0.5,-0.5],[0.5,0.5,-0.5]],
    [[0.5,-0.5,0.5],[0.5,0.5,0.5]],
    [[-0.5,-0.5,0.5],[-0.5,0.5,0.5]],
  ];
  const data = [];
  for (const [a, b] of edges) {
    data.push(...a, 0, 1, 0, ...b, 0, 1, 0);
  }
  return new Float32Array(data);
}

function createRampGeometry() {
  const verts = [];
  const pushTri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    verts.push(...a, nx, ny, nz, ...b, nx, ny, nz, ...c, nx, ny, nz);
  };
  const fl = [-0.5, 0, 0.5], fr = [0.5, 0, 0.5];
  const bl = [-0.5, 0, -0.5], br = [0.5, 0, -0.5];
  const tl = [-0.5, 1, -0.5], tr = [0.5, 1, -0.5];
  pushTri(fl, fr, tr);
  pushTri(fl, tr, tl);
  pushTri(bl, tl, tr);
  pushTri(bl, tr, br);
  pushTri(fl, tl, bl);
  pushTri(fr, br, tr);
  return new Float32Array(verts);
}

const SKY_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uCurve;
uniform float uAspect;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyHor;
uniform vec3 uSunTop;
uniform vec3 uSunBot;
uniform vec3 uAccent;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 uv = vUv;
  float h = clamp((uv.y - 0.36) / 0.64, 0.0, 1.0);
  vec3 col = mix(uSkyHor, uSkyMid, smoothstep(0.0, 0.35, h));
  col = mix(col, uSkyTop, smoothstep(0.28, 1.0, h));

  if (uv.y < 0.38) {
    col = mix(uSkyTop * 1.4, uSkyHor * 0.65, smoothstep(0.1, 0.38, uv.y));
  }

  // Stars
  if (uv.y > 0.44) {
    vec2 grid = floor(uv * vec2(160.0, 90.0));
    float rnd = hash(grid);
    if (rnd > 0.991) {
      float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + rnd * 100.0);
      col += vec3(0.75, 0.94, 1.0) * twinkle * smoothstep(0.44, 0.62, uv.y);
    }
  }

  // Retro neon sun
  vec2 sunCenter = vec2(0.5 - uCurve * 0.08, 0.52);
  vec2 p = uv - sunCenter;
  p.x *= uAspect;
  float dist = length(p);
  float sunRadius = 0.16;

  col += uSunBot * exp(-dist * 5.2) * 0.55;
  col += uAccent * exp(-abs(uv.y - 0.42) * 18.0) * 0.28;

  if (dist < sunRadius && uv.y > 0.41) {
    float sunGrad = clamp((p.y + sunRadius) / (2.0 * sunRadius), 0.0, 1.0);
    vec3 sunCol = mix(uSunBot, uSunTop, sunGrad);
    float stripe = sin((uv.y - 0.41) * 175.0);
    float cut = smoothstep(0.41, 0.52, uv.y);
    if (stripe > -0.25 + cut * 0.95) {
      col = sunCol;
    }
  }

  // Distant wireframe mountain ridge
  float mx = uv.x * 11.0 + uCurve * 1.4;
  float mHeight = 0.41 + (sin(mx) * 0.025 + sin(mx * 2.3 + 1.1) * 0.018 + abs(cos(mx * 0.7)) * 0.025);
  if (uv.y < mHeight && uv.y > 0.36) {
    col = mix(uSkyTop * 1.5, uSkyMid * 1.2, (uv.y - 0.36) / 0.08);
    if (abs(uv.y - mHeight) < 0.003) {
      col += uAccent * 0.95;
    }
  }

  fragColor = vec4(col, 1.0);
}
`;

const MESH_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;

uniform mat4 uViewProj;
uniform mat4 uModel;

out vec3 vNormal;
out vec3 vWorldPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  gl_Position = uViewProj * wp;
}
`;

const MESH_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vWorldPos;

uniform vec3 uColor;
uniform vec3 uEmissive;
uniform vec3 uFogColor;
uniform float uAlpha;
uniform float uFogStart;
uniform float uFogEnd;

out vec4 fragColor;

void main() {
  vec3 lightDir = normalize(vec3(0.35, 0.85, 0.45));
  float diff = max(dot(normalize(vNormal), lightDir), 0.0);
  vec3 base = uColor * (0.34 + 0.66 * diff) + uEmissive;

  float dist = length(vWorldPos);
  float fog = clamp((dist - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);
  vec3 finalCol = mix(base, uFogColor, fog * fog);

  fragColor = vec4(finalCol, uAlpha);
}
`;

const TRACK_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;

uniform mat4 uViewProj;

out vec3 vColor;
out float vDist;

void main() {
  vColor = aColor;
  vDist = length(aPos);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const TRACK_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vDist;

uniform vec3 uFogColor;

out vec4 fragColor;

void main() {
  float fog = clamp((vDist - 85.0) / 145.0, 0.0, 1.0);
  fragColor = vec4(mix(vColor, uFogColor, fog * fog), 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s));
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog));
  }
  return prog;
}

export class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) {
      throw new Error('WebGL2 is required to run Neon Kart Infinity.');
    }
    this.gl = gl;

    this.skyProg = createProgram(gl, SKY_VS, SKY_FS);
    this.meshProg = createProgram(gl, MESH_VS, MESH_FS);
    this.trackProg = createProgram(gl, TRACK_VS, TRACK_FS);

    this.skyVao = gl.createVertexArray();
    gl.bindVertexArray(this.skyVao);
    const skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const cubeData = createCubeGeometry();
    this.cubeCount = cubeData.length / 6;
    this.cubeVao = this.createMeshVao(cubeData);

    const wireCubeData = createWireCubeGeometry();
    this.wireCubeCount = wireCubeData.length / 6;
    this.wireCubeVao = this.createMeshVao(wireCubeData);

    const discData = createDiscGeometry(20);
    this.discCount = discData.length / 6;
    this.discVao = this.createMeshVao(discData);

    const rampData = createRampGeometry();
    this.rampCount = rampData.length / 6;
    this.rampVao = this.createMeshVao(rampData);

    this.trackVao = gl.createVertexArray();
    gl.bindVertexArray(this.trackVao);
    this.trackBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.trackBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);

    gl.bindVertexArray(null);

    this.skyLoc = {
      uTime: gl.getUniformLocation(this.skyProg, 'uTime'),
      uCurve: gl.getUniformLocation(this.skyProg, 'uCurve'),
      uAspect: gl.getUniformLocation(this.skyProg, 'uAspect'),
      uSkyTop: gl.getUniformLocation(this.skyProg, 'uSkyTop'),
      uSkyMid: gl.getUniformLocation(this.skyProg, 'uSkyMid'),
      uSkyHor: gl.getUniformLocation(this.skyProg, 'uSkyHor'),
      uSunTop: gl.getUniformLocation(this.skyProg, 'uSunTop'),
      uSunBot: gl.getUniformLocation(this.skyProg, 'uSunBot'),
      uAccent: gl.getUniformLocation(this.skyProg, 'uAccent'),
    };
    this.meshLoc = {
      uViewProj: gl.getUniformLocation(this.meshProg, 'uViewProj'),
      uModel: gl.getUniformLocation(this.meshProg, 'uModel'),
      uColor: gl.getUniformLocation(this.meshProg, 'uColor'),
      uEmissive: gl.getUniformLocation(this.meshProg, 'uEmissive'),
      uFogColor: gl.getUniformLocation(this.meshProg, 'uFogColor'),
      uAlpha: gl.getUniformLocation(this.meshProg, 'uAlpha'),
      uFogStart: gl.getUniformLocation(this.meshProg, 'uFogStart'),
      uFogEnd: gl.getUniformLocation(this.meshProg, 'uFogEnd'),
    };
    this.trackLoc = {
      uViewProj: gl.getUniformLocation(this.trackProg, 'uViewProj'),
      uFogColor: gl.getUniformLocation(this.trackProg, 'uFogColor'),
    };

    this.segCount = 78;
    this.segStep = 3.0;
    this.splineX = new Float32Array(this.segCount + 1);
    this.splineY = new Float32Array(this.segCount + 1);
    this.splineZ = new Float32Array(this.segCount + 1);
    this.trackVerts = new Float32Array(this.segCount * 6 * 6 * 12);

    // Pre-allocate GPU buffer once to avoid per-frame WebGL buffer reallocation leaks
    gl.bindBuffer(gl.ARRAY_BUFFER, this.trackBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.trackVerts.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.smoothFov = 62;
    this.smoothCamX = 0;
  }

  createMeshVao(data) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    return vao;
  }

  resize(width, height, dpr) {
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  sampleTrackPos(relZ, normX, heightOffset = 0) {
    const fIdx = Math.max(0, Math.min(this.segCount - 0.001, relZ / this.segStep));
    const i0 = Math.floor(fIdx);
    const t = fIdx - i0;
    const cx = this.splineX[i0] + (this.splineX[i0 + 1] - this.splineX[i0]) * t;
    const cy = this.splineY[i0] + (this.splineY[i0 + 1] - this.splineY[i0]) * t;
    const cz = -(relZ);
    return [cx + normX * ROAD_HALF_WIDTH, cy + heightOffset, cz];
  }

  render(state) {
    const gl = this.gl;
    const p = state.player;
    const biome = state.getActiveBiome();
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);

    const baseZ = p.z;
    const baseElev = trackElevationAt(baseZ);
    let accumX = 0;
    let dx = 0;
    for (let i = 0; i <= this.segCount; i++) {
      const worldZ = baseZ + i * this.segStep;
      const curve = trackCurveAt(worldZ);
      dx += curve * 0.032;
      accumX += dx * this.segStep * 0.14;
      this.splineX[i] = accumX;
      this.splineY[i] = trackElevationAt(worldZ) - baseElev;
      this.splineZ[i] = -i * this.segStep;
    }

    const targetFov = 62 + Math.min(20, (p.speed - 45) * 0.22) + (p.boostTimer > 0 ? 10 : 0) + (p.isDrafting ? 4 : 0);
    this.smoothFov += (targetFov - this.smoothFov) * 0.12;
    const playerWorldX = p.x * ROAD_HALF_WIDTH;
    this.smoothCamX += (playerWorldX * 0.82 - this.smoothCamX) * 0.16;

    let shakeX = 0, shakeY = 0;
    if (p.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * p.shakeAmp;
      shakeY = (Math.random() - 0.5) * p.shakeAmp;
    }

    const camEye = [this.smoothCamX + shakeX, 4.3 + p.y * 0.32 + shakeY, 8.6];
    const lookAhead = this.sampleTrackPos(28, p.x * 0.45, 1.3);
    const view = mat4LookAt(camEye, lookAhead, [0, 1, 0]);
    const proj = mat4Perspective((this.smoothFov * Math.PI) / 180, aspect, 0.2, 260);
    const viewProj = mat4Multiply(proj, view);

    gl.clearColor(biome.skyTop[0], biome.skyTop[1], biome.skyTop[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 1. Biome-themed Synthwave Sky + Sun backdrop
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.skyProg);
    gl.uniform1f(this.skyLoc.uTime, state.time);
    gl.uniform1f(this.skyLoc.uCurve, trackCurveAt(p.z));
    gl.uniform1f(this.skyLoc.uAspect, aspect);
    gl.uniform3fv(this.skyLoc.uSkyTop, biome.skyTop);
    gl.uniform3fv(this.skyLoc.uSkyMid, biome.skyMid);
    gl.uniform3fv(this.skyLoc.uSkyHor, biome.skyHor);
    gl.uniform3fv(this.skyLoc.uSunTop, biome.sunTop);
    gl.uniform3fv(this.skyLoc.uSunBot, biome.sunBot);
    gl.uniform3fv(this.skyLoc.uAccent, biome.curbL);
    gl.bindVertexArray(this.skyVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 2. Dynamic Biome Neon Track + Cyber Grid Ground
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.renderTrack(state, biome, viewProj);

    // 3. 3D Scenery & Gameplay Entities
    gl.useProgram(this.meshProg);
    gl.uniformMatrix4fv(this.meshLoc.uViewProj, false, viewProj);
    gl.uniform3fv(this.meshLoc.uFogColor, biome.fog);
    gl.uniform1f(this.meshLoc.uFogStart, 85.0);
    gl.uniform1f(this.meshLoc.uFogEnd, 225.0);
    gl.uniform1f(this.meshLoc.uAlpha, 1.0);

    gl.bindVertexArray(this.cubeVao);
    this.renderScenery(state, biome);

    // Boost Pads
    for (const pad of state.boostPads) {
      const rz = pad.z - p.z;
      if (rz < -8 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), pad.x, 0.06);
      const pulse = 0.72 + 0.28 * Math.sin(state.time * 12 + pad.id);
      this.drawCube(
        mat4Transform(pos[0], pos[1], pos[2], 0, 0, 0, pad.width * ROAD_HALF_WIDTH * 1.4, 0.09, pad.length * 0.85),
        [0.1, 0.9, 0.5],
        [0.05, 0.95 * pulse, 0.65 * pulse]
      );
    }

    // Jump Ramps
    gl.bindVertexArray(this.rampVao);
    for (const ramp of state.ramps) {
      const rz = ramp.z - p.z;
      if (rz < -8 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), ramp.x, 0.04);
      this.drawCurrentMesh(
        this.rampCount,
        mat4Transform(pos[0], pos[1], pos[2], 0, 0, 0, ramp.width * ROAD_HALF_WIDTH * 1.5, 1.25, ramp.length * 0.75),
        [1.0, 0.2, 0.78],
        [0.75, 0.1, 0.58]
      );
    }

    gl.bindVertexArray(this.cubeVao);

    // Yellow Disc Tokens (real 3D spinning cylindrical coins/discs)
    gl.bindVertexArray(this.discVao);
    for (const c of state.coinsList) {
      if (c.collected) continue;
      const rz = c.z - p.z;
      if (rz < -4 || rz > 210) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), c.x, 0.88 + Math.sin(state.time * 5 + c.id) * 0.14);
      const spin = state.time * 3.8 + c.id;
      this.drawCurrentMesh(
        this.discCount,
        mat4Transform(pos[0], pos[1], pos[2], 0, spin, 0, 1.05, 1.05, 1.05),
        [1.0, 0.85, 0.14],
        [0.92, 0.66, 0.05]
      );
    }

    // Distinct 3D Power-Up Cubes (each of the 12 power-ups has its own color + 3D inner emblem!)
    gl.bindVertexArray(this.cubeVao);
    for (const box of state.itemBoxes) {
      if (box.collected) continue;
      const rz = box.z - p.z;
      if (rz < -4 || rz > 215) continue;
      const bob = 1.25 + Math.sin(state.time * 4.5 + box.id) * 0.22;
      const pos = this.sampleTrackPos(Math.max(0, rz), box.x, bob);
      this.renderPowerUpPickup(pos, box.itemType || 'TURBO', state.time + box.id * 0.37);
    }

    // Laser Barriers
    for (const b of state.barriers) {
      if (b.destroyed) continue;
      const rz = b.z - p.z;
      if (rz < -6 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), b.x, 0);
      const w = b.width * ROAD_HALF_WIDTH * 1.5;
      this.drawCube(mat4Transform(pos[0] - w * 0.45, pos[1] + 0.95, pos[2], 0, 0, 0, 0.34, 1.9, 0.45), [0.3, 0.08, 0.16], [0.9, 0.1, 0.25]);
      this.drawCube(mat4Transform(pos[0] + w * 0.45, pos[1] + 0.95, pos[2], 0, 0, 0, 0.34, 1.9, 0.45), [0.3, 0.08, 0.16], [0.9, 0.1, 0.25]);
      this.drawCube(mat4Transform(pos[0], pos[1] + 1.3, pos[2], 0, 0, 0, w, 0.24, 0.22), [1.0, 0.15, 0.3], [1.0, 0.18, 0.34]);
      this.drawCube(mat4Transform(pos[0], pos[1] + 0.65, pos[2], 0, 0, 0, w, 0.18, 0.18), [1.0, 0.3, 0.15], [1.0, 0.32, 0.12]);
    }

    // Plasma & Tri-Shot Projectiles (owner-colored)
    for (const proj of state.projectiles) {
      const rz = proj.z - p.z;
      if (rz < -4 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), proj.x, 0.9);
      const pCol = proj.color || [1.0, 0.2, 0.9];
      this.drawCube(
        mat4Transform(pos[0], pos[1], pos[2], state.time * 8, state.time * 10, 0, 1.0, 1.0, 1.4),
        pCol,
        pCol
      );
    }

    // Dropped Pulse Mines (pulsing crimson warning beacons on the road)
    for (const m of state.mines) {
      const rz = m.z - p.z;
      if (rz < -6 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), m.x, 0.35);
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 14 + m.id);
      this.drawCube(
        mat4Transform(pos[0], pos[1], pos[2], 0, state.time * 3, 0, 1.25, 0.45, 1.25),
        [0.2, 0.04, 0.08],
        [1.0 * pulse, 0.14 * pulse, 0.25 * pulse]
      );
      this.drawCube(
        mat4Transform(pos[0], pos[1] + 0.32, pos[2], 0, -state.time * 4, 0, 0.55, 0.35, 0.55),
        [1.0, 0.85, 0.2],
        [1.0, 0.3 * pulse, 0.2]
      );
    }

    // Competitive NPC Go-Karts (with their own chassis models & boost flames!)
    for (const r of state.rivals) {
      const rz = r.z - p.z;
      if (rz < -8 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), r.x, 0);
      const yaw = r.spunOut > 0 ? r.spunOut * 11 : -r.driftAngle;
      this.renderKart(
        pos[0], pos[1], pos[2],
        yaw, 0,
        r.chassis,
        r.palette.body,
        r.boostTimer > 0 ? [0.0, 1.0, 0.85] : r.palette.body,
        r.boostTimer > 0,
        state.time,
        r.edition || 'none',
        Boolean(r.brakingNow)
      );
    }

    // Ambient NPCs Everywhere (Off-Road Outrunners, Hover Drones, Overhead Sky-Cruisers)
    this.renderAmbientNpcs(state);

    // 3D Predicted Path Chevrons projecting forward (fades/softens when off-road/unpaved)
    if (
      state.config.showProjectedPath !== false &&
      state.pathPrediction &&
      state.pathPrediction.points.length > 1
    ) {
      const pred = state.pathPrediction;
      const pCol = pred.isOffRoad
        ? [0.55, 0.72, 0.9]
        : pred.laneShift
        ? [1.0, 0.84, 0.18]
        : [0.22, 1.0, 0.65];
      for (let i = 1; i < pred.points.length; i++) {
        const pt = pred.points[i];
        if (pt.relZ < 3.5) continue;
        const pos = this.sampleTrackPos(pt.relZ, pt.normX, 0.1);
        const fade = (1 - i / pred.points.length) * (pred.isOffRoad ? 0.55 : 1.0);
        const sz = 0.28 + fade * 0.24;
        this.drawCube(
          mat4Transform(pos[0], pos[1], pos[2], 0, Math.PI * 0.25, 0, sz, 0.08, sz * 1.45),
          pCol,
          [pCol[0] * (0.45 + 0.55 * fade), pCol[1] * (0.45 + 0.55 * fade), pCol[2] * (0.45 + 0.55 * fade)]
        );
      }
    }

    // Optional NPC Vehicle 3D Wireframe Bounding Boxes (toggle with B or bottom-left button)
    if (state.config.showNpcBoundingBoxes) {
      this.renderNpcBoundingBoxes(state);
      gl.bindVertexArray(this.cubeVao);
    }

    // Player Go-Kart (custom chassis, livery, trail FX)
    const invulnBlink = p.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0;
    if (!invulnBlink) {
      const kartPitch = p.airborne ? Math.max(-0.35, Math.min(0.4, p.vy * 0.035)) : 0;
      const paintRgb = state.getPlayerColor().rgb;
      const trailRgb = state.getTrailColor(state.time, p.boostTimer > 0, p.driftTier);
      const isGhost = p.phaseTimer > 0;
      if (isGhost) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(this.meshLoc.uAlpha, 0.45);
      }

      this.renderKart(
        playerWorldX, p.y, 0,
        -p.driftAngle, kartPitch,
        state.config.chassis,
        isGhost ? [0.68, 0.34, 1.0] : paintRgb,
        isGhost ? [0.78, 0.45, 1.0] : trailRgb,
        p.boostTimer > 0,
        state.time,
        state.config.edition || 'none'
      );

      if (isGhost) {
        gl.uniform1f(this.meshLoc.uAlpha, 1.0);
        gl.disable(gl.BLEND);
      }

      // Slipstream draft streaks around player kart
      if (p.isDrafting) {
        for (let s = -1; s <= 1; s += 2) {
          const zShift = -((state.time * 32 + (s > 0 ? 3 : 0)) % 6);
          this.drawCube(
            mat4Transform(playerWorldX + s * 1.35, p.y + 0.75, zShift, 0, 0, 0, 0.08, 0.08, 3.4),
            [0.6, 0.98, 1.0],
            [0.5, 0.95, 1.0]
          );
        }
      }

      // Translucent Shield Aura
      if (p.shieldActive) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.uniform1f(this.meshLoc.uAlpha, 0.28);
        this.drawCube(
          mat4Transform(playerWorldX, p.y + 0.95, 0, state.time * 1.5, state.time * 2.2, 0, 2.7, 2.1, 3.6),
          [0.2, 1.0, 0.55],
          [0.15, 0.95, 0.65]
        );
        gl.uniform1f(this.meshLoc.uAlpha, 1.0);
        gl.disable(gl.BLEND);
      }

      // Orbiting Gold Magnet Ring when Coin Magnet is active
      if (p.magnetTimer > 0) {
        for (let k = 0; k < 4; k++) {
          const a = state.time * 5.5 + k * (Math.PI * 0.5);
          this.drawCube(
            mat4Transform(playerWorldX + Math.cos(a) * 1.85, p.y + 0.9, Math.sin(a) * 1.85, 0, a, 0, 0.35, 0.14, 0.7),
            [1.0, 0.84, 0.18],
            [1.0, 0.84, 0.22]
          );
        }
      }

      // Twin Rotating Orange Crystals when 2X Overclock is active
      if (p.overclockTimer > 0) {
        for (const s of [-1, 1]) {
          this.drawCube(
            mat4Transform(playerWorldX + s * 1.55, p.y + 1.35 + Math.sin(state.time * 6 + s) * 0.18, 0.2, state.time * 4, state.time * 5, Math.PI * 0.25, 0.38, 0.55, 0.38),
            [1.0, 0.56, 0.08],
            [1.0, 0.62, 0.12]
          );
        }
      }
    }

    // Active Power-Up World FX (Shockwave ring, EMP sweep, Warp ring, Repair cross)
    this.renderActiveFx(state);

    // 3D Spark & Explosion Particles
    for (const pt of state.particles) {
      const rz = pt.z - p.z;
      if (rz < -8 || rz > 180) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), pt.x, pt.y);
      const scale = pt.size * Math.max(0.15, pt.life / pt.maxLife);
      this.drawCube(
        mat4Transform(pos[0], pos[1], pos[2], state.time * 6, state.time * 5, 0, scale, scale, scale),
        pt.color,
        pt.color
      );
    }
  }

  renderTrack(state, biome, viewProj) {
    const gl = this.gl;
    const p = state.player;
    const verts = this.trackVerts;
    let ptr = 0;

    const pushQuad = (a, b, c, d, col) => {
      const pts = [a, b, c, a, c, d];
      for (const pt of pts) {
        verts[ptr++] = pt[0];
        verts[ptr++] = pt[1];
        verts[ptr++] = pt[2];
        verts[ptr++] = col[0];
        verts[ptr++] = col[1];
        verts[ptr++] = col[2];
      }
    };

    const stripeOffset = Math.floor(p.z / this.segStep);

    for (let i = 0; i < this.segCount; i++) {
      const x0 = this.splineX[i], y0 = this.splineY[i], z0 = this.splineZ[i];
      const x1 = this.splineX[i + 1], y1 = this.splineY[i + 1], z1 = this.splineZ[i + 1];
      const segIdx = stripeOffset + i;
      const alt = segIdx % 2 === 0;
      const gridPulse = segIdx % 4 === 0;

      const groundCol = gridPulse ? biome.groundA : biome.groundB;
      pushQuad(
        [x0 - 58, y0 - 0.18, z0], [x0 - ROAD_HALF_WIDTH, y0 - 0.08, z0],
        [x1 - ROAD_HALF_WIDTH, y1 - 0.08, z1], [x1 - 58, y1 - 0.18, z1],
        groundCol
      );
      pushQuad(
        [x0 + ROAD_HALF_WIDTH, y0 - 0.08, z0], [x0 + 58, y0 - 0.18, z0],
        [x1 + 58, y1 - 0.18, z1], [x1 + ROAD_HALF_WIDTH, y1 - 0.08, z1],
        groundCol
      );

      const roadCol = alt ? biome.roadA : biome.roadB;
      pushQuad(
        [x0 - ROAD_HALF_WIDTH, y0, z0], [x0 + ROAD_HALF_WIDTH, y0, z0],
        [x1 + ROAD_HALF_WIDTH, y1, z1], [x1 - ROAD_HALF_WIDTH, y1, z1],
        roadCol
      );

      const leftBase = alt ? biome.curbL : [biome.curbL[0] * 0.55, biome.curbL[1] * 0.55, biome.curbL[2] * 0.55];
      const rightBase = alt ? biome.curbR : [biome.curbR[0] * 0.55, biome.curbR[1] * 0.55, biome.curbR[2] * 0.55];

      // Change color of road lines near the current/predicted path within lookahead (~64m)
      const relZ = i * this.segStep;
      const heatArr = state.pathPrediction ? state.pathPrediction.lineHeat : [0, 0, 0, 0, 0];
      const distFade = relZ < 66 ? 1 - relZ / 66 : 0;
      const hiColor = state.pathPrediction && state.pathPrediction.laneShift
        ? [1.0, 0.88, 0.2]   // Golden amber when predicting a lane shift
        : [0.32, 1.0, 0.72]; // Electric lime-cyan when holding lane
      const blendCol = (base, heat) => {
        const t = Math.min(1, heat * distFade * 1.15);
        if (t <= 0.01) return base;
        return [
          base[0] + (hiColor[0] - base[0]) * t,
          base[1] + (hiColor[1] - base[1]) * t,
          base[2] + (hiColor[2] - base[2]) * t,
        ];
      };

      const leftEdge = blendCol(leftBase, heatArr[0]);
      const rightEdge = blendCol(rightBase, heatArr[4]);
      const curbW = 0.45;
      pushQuad(
        [x0 - ROAD_HALF_WIDTH - curbW, y0 + 0.08, z0], [x0 - ROAD_HALF_WIDTH, y0 + 0.08, z0],
        [x1 - ROAD_HALF_WIDTH, y1 + 0.08, z1], [x1 - ROAD_HALF_WIDTH - curbW, y1 + 0.08, z1],
        leftEdge
      );
      pushQuad(
        [x0 + ROAD_HALF_WIDTH, y0 + 0.08, z0], [x0 + ROAD_HALF_WIDTH + curbW, y0 + 0.08, z0],
        [x1 + ROAD_HALF_WIDTH + curbW, y1 + 0.08, z1], [x1 + ROAD_HALF_WIDTH, y1 + 0.08, z1],
        rightEdge
      );

      // Lane dividers (solid near highlighted path so active lane reads unmistakably!)
      const laneXs = [-ROAD_HALF_WIDTH * 0.5, 0, ROAD_HALF_WIDTH * 0.5];
      for (let l = 0; l < laneXs.length; l++) {
        const heat = heatArr[l + 1] * distFade;
        if (!alt && heat < 0.35) continue;
        const lx = laneXs[l];
        const baseLCol = l === 1 ? biome.laneMid : biome.laneSide;
        const lCol = blendCol(baseLCol, heatArr[l + 1]);
        const halfThick = 0.09 + heat * 0.07;
        pushQuad(
          [x0 + lx - halfThick, y0 + 0.025, z0], [x0 + lx + halfThick, y0 + 0.025, z0],
          [x1 + lx + halfThick, y1 + 0.025, z1], [x1 + lx - halfThick, y1 + 0.025, z1],
          lCol
        );
      }
    }

    gl.useProgram(this.trackProg);
    gl.uniformMatrix4fv(this.trackLoc.uViewProj, false, viewProj);
    gl.uniform3fv(this.trackLoc.uFogColor, biome.fog);
    gl.bindVertexArray(this.trackVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.trackBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, ptr));
    gl.drawArrays(gl.TRIANGLES, 0, ptr / 6);
  }

  renderScenery(state, biome) {
    const p = state.player;
    const baseDark = [0.06, 0.04, 0.14];
    const bid = biome.id;
    const detail = state.config.landscapeDetail || 'ultra';
    const isStd = detail === 'standard' || detail === 'ultra';
    const isUltra = detail === 'ultra';

    // 1. Environment-specific Overhead Gates / Arches every 36m
    const archSpacing = 36;
    const firstArch = Math.ceil(p.z / archSpacing) * archSpacing;
    for (let az = firstArch; az < p.z + 225; az += archSpacing) {
      const rz = az - p.z;
      const pos = this.sampleTrackPos(rz, 0, 0);
      const idx = Math.round(az / archSpacing);
      const em = idx % 2 === 0 ? biome.archA : biome.archB;
      const halfSpan = ROAD_HALF_WIDTH + 1.4;
      const h = 7.6;

      if (bid === 'orbital') {
        const rot = state.time * 0.45 + idx * 0.6;
        const rad = ROAD_HALF_WIDTH + 3.2;
        for (let k = 0; k < 4; k++) {
          const a = rot + k * (Math.PI * 0.5);
          const ox = pos[0] + Math.cos(a) * rad;
          const oy = pos[1] + 4.0 + Math.sin(a) * rad * 0.72;
          this.drawCube(mat4Transform(ox, oy, pos[2], 0, 0, a, 0.45, 7.2, 0.45), baseDark, em);
        }
      } else if (bid === 'solar') {
        this.drawCube(mat4Transform(pos[0] - halfSpan - 0.6, pos[1] + 5.2, pos[2], 0, 0, -0.18, 0.9, 10.5, 0.9), baseDark, em);
        this.drawCube(mat4Transform(pos[0] + halfSpan + 0.6, pos[1] + 5.2, pos[2], 0, 0, 0.18, 0.9, 10.5, 0.9), baseDark, em);
        this.drawCube(mat4Transform(pos[0] - halfSpan - 1.5, pos[1] + 10.4, pos[2], 0, state.time * 2, Math.PI * 0.25, 1.1, 1.1, 1.1), em, em);
        this.drawCube(mat4Transform(pos[0] + halfSpan + 1.5, pos[1] + 10.4, pos[2], 0, -state.time * 2, Math.PI * 0.25, 1.1, 1.1, 1.1), em, em);
      } else if (bid === 'arctic') {
        this.drawCube(mat4Transform(pos[0] - halfSpan, pos[1] + 4.4, pos[2], 0, 0, 0.14, 0.55, 8.8, 0.55), baseDark, em);
        this.drawCube(mat4Transform(pos[0] + halfSpan, pos[1] + 4.4, pos[2], 0, 0, -0.14, 0.55, 8.8, 0.55), baseDark, em);
        this.drawCube(mat4Transform(pos[0], pos[1] + 8.6, pos[2], 0, 0, 0, halfSpan * 1.75, 0.35, 0.45), em, em);
      } else {
        this.drawCube(mat4Transform(pos[0] - halfSpan, pos[1] + h * 0.5, pos[2], 0, 0, 0, 0.52, h, 0.58), baseDark, em);
        this.drawCube(mat4Transform(pos[0] + halfSpan, pos[1] + h * 0.5, pos[2], 0, 0, 0, 0.52, h, 0.58), baseDark, em);
        this.drawCube(mat4Transform(pos[0], pos[1] + h, pos[2], 0, 0, 0, halfSpan * 2 + 0.55, 0.44, 0.58), baseDark, em);
        this.drawCube(mat4Transform(pos[0] - halfSpan, pos[1] + h, pos[2], 0, 0, 0, 0.9, 0.9, 0.9), em, em);
        this.drawCube(mat4Transform(pos[0] + halfSpan, pos[1] + h, pos[2], 0, 0, 0, 0.9, 0.9, 0.9), em, em);
      }

      // Ultra detail: Overhead truss beacons & glowing cross-braces
      if (isUltra && bid !== 'orbital' && bid !== 'solar') {
        this.drawCube(mat4Transform(pos[0], pos[1] + h + 0.95, pos[2], 0, 0, 0, halfSpan * 1.6, 0.16, 0.25), em, em);
        this.drawCube(mat4Transform(pos[0] - 4.0, pos[1] + h + 0.5, pos[2], 0, 0, 0.55, 0.16, 1.1, 0.2), em, em);
        this.drawCube(mat4Transform(pos[0] + 4.0, pos[1] + h + 0.5, pos[2], 0, 0, -0.55, 0.16, 1.1, 0.2), em, em);
      }
    }

    // 2. Roadside Neon Guardrails & Holographic Street Lamps (Standard & Ultra)
    if (isStd) {
      const lampSpacing = isUltra ? 18 : 30;
      const firstLamp = Math.ceil(p.z / lampSpacing) * lampSpacing;
      for (let lz = firstLamp; lz < p.z + 215; lz += lampSpacing) {
        const rz = lz - p.z;
        const pos = this.sampleTrackPos(rz, 0, 0);
        const idx = Math.round(lz / lampSpacing);
        const lampCol = idx % 2 === 0 ? biome.curbL : biome.curbR;

        for (const side of [-1, 1]) {
          // Low guardrail stanchion post
          const gx = pos[0] + side * (ROAD_HALF_WIDTH + 0.85);
          this.drawCube(mat4Transform(gx, pos[1] + 0.45, pos[2], 0, 0, 0, 0.16, 0.9, 0.18), baseDark, lampCol);
          if (isUltra) {
            this.drawCube(mat4Transform(gx, pos[1] + 0.82, pos[2], 0, 0, 0, 0.2, 0.16, 4.8), lampCol, lampCol);
          }

          // Cantilevered holographic street lamp
          if (idx % 2 === 0 || isUltra) {
            const px = pos[0] + side * (ROAD_HALF_WIDTH + 2.15);
            this.drawCube(mat4Transform(px, pos[1] + 2.35, pos[2], 0, 0, 0, 0.16, 4.7, 0.16), baseDark, [lampCol[0] * 0.4, lampCol[1] * 0.4, lampCol[2] * 0.4]);
            this.drawCube(mat4Transform(px - side * 0.85, pos[1] + 4.65, pos[2], 0, 0, 0, 1.8, 0.14, 0.34), lampCol, lampCol);
          }
        }
      }
    }

    // 3. Roadside Environment Props every 22m (richer biome-specific landmarks)
    if (isStd) {
      const propSpacing = 22;
      const firstProp = Math.ceil(p.z / propSpacing) * propSpacing;
      for (let pz = firstProp; pz < p.z + 220; pz += propSpacing) {
        const rz = pz - p.z;
        const idx = Math.round(pz / propSpacing);
        const pos = this.sampleTrackPos(rz, 0, 0);

        for (const side of [-1, 1]) {
          const seed = Math.abs(Math.sin(idx * 12.9898 + side * 78.233));
          const towerDist = ROAD_HALF_WIDTH + 6.5 + seed * 14;
          const towerH = 6 + seed * 18;
          const tx = pos[0] + side * towerDist;
          const stripeCol = (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? biome.archA : biome.archB;

          if (bid === 'orbital') {
            const sy = pos[1] + 2.0 + seed * 12;
            this.drawCube(mat4Transform(tx, sy, pos[2], state.time * 0.8 + idx, state.time * 1.1, 0, 2.2, 2.2, 2.2), baseDark, stripeCol);
            this.drawCube(mat4Transform(tx, sy, pos[2], 0, state.time * 1.1, 0, 5.2, 0.14, 0.9), stripeCol, stripeCol);
          } else if (bid === 'toxic') {
            const ty = pos[1] + towerH * 0.5 - 0.5;
            this.drawCube(mat4Transform(tx, ty, pos[2], 0, 0, 0, 2.8, towerH, 2.8), [0.04, 0.08, 0.06], [0.02, 0.05, 0.03]);
            this.drawCube(mat4Transform(tx, pos[1] + towerH * 0.65, pos[2], 0, 0, 0, 3.1, 0.55, 3.1), stripeCol, stripeCol);
            this.drawCube(mat4Transform(tx, pos[1] + towerH - 0.35, pos[2], 0, 0, 0, 3.1, 0.45, 3.1), stripeCol, stripeCol);
            if (isUltra) {
              // Ground pipeline tank near reactor
              this.drawCube(mat4Transform(tx - side * 3.8, pos[1] + 1.0, pos[2], 0, 0, 0, 2.4, 2.0, 5.5), [0.06, 0.12, 0.08], [stripeCol[0] * 0.4, stripeCol[1] * 0.4, stripeCol[2] * 0.4]);
            }
          } else if (bid === 'arctic') {
            const ty = pos[1] + towerH * 0.5 - 0.5;
            this.drawCube(mat4Transform(tx, ty, pos[2], 0, idx * 0.5, side * 0.16, 1.8, towerH, 1.8), [0.08, 0.18, 0.32], [stripeCol[0] * 0.5, stripeCol[1] * 0.5, stripeCol[2] * 0.5]);
            if (isUltra) {
              // Twin secondary crystal shard
              this.drawCube(mat4Transform(tx - side * 2.1, pos[1] + towerH * 0.28, pos[2] + 1.6, 0, idx * 0.9, -side * 0.28, 1.1, towerH * 0.55, 1.1), stripeCol, [stripeCol[0] * 0.65, stripeCol[1] * 0.65, stripeCol[2] * 0.65]);
            }
          } else if (bid === 'solar') {
            // Layered canyon mesa monolith with glowing rim
            const ty = pos[1] + towerH * 0.42 - 0.5;
            this.drawCube(mat4Transform(tx, ty, pos[2], 0, 0, 0, 5.4, towerH * 0.85, 4.4), [0.14, 0.05, 0.06], [0.08, 0.02, 0.02]);
            this.drawCube(mat4Transform(tx, pos[1] + towerH * 0.85 - 0.4, pos[2], 0, 0, 0, 5.6, 0.35, 4.6), stripeCol, stripeCol);
            if (isUltra) {
              this.drawCube(mat4Transform(tx, pos[1] + towerH * 0.98, pos[2], 0, state.time * 1.6 + idx, 0, 2.2, 0.28, 2.2), stripeCol, stripeCol);
            }
          } else {
            // Cyber Sunset skyline monolith + neon synth-palm fins in ultra detail
            const ty = pos[1] + towerH * 0.5 - 0.5;
            this.drawCube(mat4Transform(tx, ty, pos[2], 0, 0, 0, 3.2, towerH, 3.2), [0.05, 0.03, 0.12], [0.02, 0.01, 0.05]);
            this.drawCube(mat4Transform(tx, pos[1] + towerH - 0.4, pos[2], 0, 0, 0, 3.4, 0.35, 3.4), stripeCol, stripeCol);
            if (isUltra && idx % 2 === 0) {
              const pxx = pos[0] + side * (ROAD_HALF_WIDTH + 4.4);
              this.drawCube(mat4Transform(pxx, pos[1] + 2.8, pos[2], 0, 0, -side * 0.1, 0.38, 5.6, 0.38), [0.12, 0.04, 0.18], biome.curbR);
              this.drawCube(mat4Transform(pxx, pos[1] + 5.7, pos[2], 0, state.time * 0.5 + idx, 0.35, 3.2, 0.2, 0.6), biome.curbL, biome.curbL);
              this.drawCube(mat4Transform(pxx, pos[1] + 5.7, pos[2], 0, state.time * 0.5 + idx, -0.35, 0.6, 0.2, 3.2), biome.curbR, biome.curbR);
            }
          }

          // 4. Ultra Detail: Distant outer horizon megastructure silhouettes
          if (isUltra && idx % 2 === 1) {
            const farDist = ROAD_HALF_WIDTH + 28 + seed * 18;
            const farH = 14 + seed * 34;
            const fx = pos[0] + side * farDist;
            this.drawCube(
              mat4Transform(fx, pos[1] + farH * 0.5 - 1.0, pos[2], 0, 0, 0, 7.5, farH, 6.5),
              [0.03, 0.02, 0.08],
              [stripeCol[0] * 0.16, stripeCol[1] * 0.16, stripeCol[2] * 0.16]
            );
            this.drawCube(
              mat4Transform(fx, pos[1] + farH - 0.8, pos[2], 0, 0, 0, 7.7, 0.45, 6.7),
              stripeCol,
              [stripeCol[0] * 0.65, stripeCol[1] * 0.65, stripeCol[2] * 0.65]
            );
          }
        }
      }
    }
  }

  renderAmbientNpcs(state) {
    const p = state.player;
    for (const npc of state.ambientNpcs) {
      const rz = npc.z - p.z;
      if (rz < -8 || rz > 225) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), npc.x, npc.y);

      if (npc.kind === 'outrunner') {
        // Off-road hover-bike racing parallel on the neon plains
        this.drawCube(mat4Transform(pos[0], pos[1], pos[2], 0, 0, 0, 0.75, 0.42, 2.3), [0.1, 0.1, 0.2], npc.color);
        this.drawCube(mat4Transform(pos[0], pos[1] + 0.42, pos[2] + 0.1, 0.42, 0.42, 0.45), [0.95, 0.95, 1.0], npc.color);
        this.drawCube(mat4Transform(pos[0], pos[1] - 0.08, pos[2] + 1.5, 0.24, 0.16, 1.3), npc.color, npc.color);
      } else if (npc.kind === 'drone') {
        // Hovering neon camera / pacemaker drone above the track
        this.drawCube(mat4Transform(pos[0], pos[1], pos[2], 0, state.time * 3, 0, 0.85, 0.42, 0.85), [0.12, 0.12, 0.22], npc.color);
        this.drawCube(mat4Transform(pos[0] - 0.9, pos[1] + 0.12, pos[2], 0, state.time * 14, 0, 0.65, 0.08, 0.22), [0.0, 0.95, 1.0], [0.0, 0.95, 1.0]);
        this.drawCube(mat4Transform(pos[0] + 0.9, pos[1] + 0.12, pos[2], 0, -state.time * 14, 0, 0.65, 0.08, 0.22), [0.0, 0.95, 1.0], [0.0, 0.95, 1.0]);
      } else if (npc.kind === 'skyCruiser') {
        // High-altitude neon sky-cruiser with twin contrails
        this.drawCube(mat4Transform(pos[0], pos[1], pos[2], 0, 0, 0, 2.2, 0.55, 5.2), [0.1, 0.1, 0.25], npc.color);
        this.drawCube(mat4Transform(pos[0] - 0.7, pos[1], pos[2] + 4.2, 0.22, 0.18, 3.8), npc.color, npc.color);
        this.drawCube(mat4Transform(pos[0] + 0.7, pos[1], pos[2] + 4.2, 0.22, 0.18, 3.8), npc.color, npc.color);
      }
    }
  }

  renderKart(x, y, z, yaw, pitch, chassisId, accentColor, trailColor, isBoosting, time, edition = 'none', isBraking = false) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const localToWorld = (lx, ly, lz, sx, sy, sz, rx = 0, ry = 0) => {
      const wx = x + lx * cosY + lz * sinY;
      const wz = z - lx * sinY + lz * cosY;
      return mat4Transform(wx, y + ly, wz, pitch + rx, yaw + ry, 0, sx, sy, sz);
    };

    // Varied NPC Vehicle Archetypes (non-sedan classes: semi-rig, bus, superbike, trike, truck, hover-pod, buggy)
    if (chassisId === 'semiRig') {
      const brakeCol = isBraking ? [1.0, 0.08, 0.16] : [0.85, 0.1, 0.2];
      // Tall tractor cab up front + long glowing cargo trailer behind
      this.drawCube(localToWorld(0, 1.38, -2.05, 2.3, 1.85, 1.95), [0.1, 0.11, 0.2], [accentColor[0] * 0.38, accentColor[1] * 0.38, accentColor[2] * 0.38]);
      this.drawCube(localToWorld(0, 1.72, -3.05, 1.95, 0.55, 0.12), [0.75, 0.96, 1.0], accentColor);
      // Long freight trailer with twin neon side stripes
      this.drawCube(localToWorld(0, 1.65, 1.15, 2.55, 2.25, 4.35), [0.07, 0.08, 0.15], [accentColor[0] * 0.22, accentColor[1] * 0.22, accentColor[2] * 0.22]);
      this.drawCube(localToWorld(-1.3, 1.65, 1.15, 0.08, 0.28, 4.2), accentColor, accentColor);
      this.drawCube(localToWorld(1.3, 1.65, 1.15, 0.08, 0.28, 4.2), accentColor, accentColor);
      this.drawCube(localToWorld(0, 2.8, 1.15, 2.4, 0.12, 4.1), accentColor, accentColor);
      // Rear brake bar
      this.drawCube(localToWorld(0, 0.95, 3.36, 2.4, isBraking ? 0.42 : 0.22, 0.1), brakeCol, isBraking ? [1.0, 0.15, 0.22] : brakeCol);
      // 6 Heavy rig wheels
      for (const [wx, wz] of [[-1.32, -2.2], [1.32, -2.2], [-1.35, 0.3], [1.35, 0.3], [-1.35, 2.4], [1.35, 2.4]]) {
        this.drawCube(localToWorld(wx, 0.5, wz, 0.46, 0.92, 0.94), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
        this.drawCube(localToWorld(wx * 1.04, 0.5, wz, 0.12, 0.46, 0.46), accentColor, accentColor);
      }
      return;
    }

    if (chassisId === 'cyberBus') {
      const brakeCol = isBraking ? [1.0, 0.08, 0.16] : [0.85, 0.1, 0.2];
      // Sleek elongated neon transit bus
      this.drawCube(localToWorld(0, 1.42, 0, 2.42, 2.05, 5.45), [0.08, 0.1, 0.2], [accentColor[0] * 0.3, accentColor[1] * 0.3, accentColor[2] * 0.3]);
      // Panoramic illuminated passenger window band
      this.drawCube(localToWorld(0, 1.72, -0.1, 2.48, 0.62, 4.65), [0.65, 0.95, 1.0], [accentColor[0] * 0.85, accentColor[1] * 0.85, accentColor[2] * 0.85]);
      // Roof transit pod
      this.drawCube(localToWorld(0, 2.55, 0.2, 1.6, 0.24, 3.4), accentColor, accentColor);
      // Brake light strip
      this.drawCube(localToWorld(0, 0.92, 2.76, 2.25, isBraking ? 0.38 : 0.18, 0.1), brakeCol, isBraking ? [1.0, 0.15, 0.22] : brakeCol);
      for (const [wx, wz] of [[-1.28, -1.85], [1.28, -1.85], [-1.28, 1.05], [1.28, 1.05], [-1.28, 2.05], [1.28, 2.05]]) {
        this.drawCube(localToWorld(wx, 0.44, wz, 0.4, 0.82, 0.84), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
        this.drawCube(localToWorld(wx * 1.04, 0.44, wz, 0.1, 0.4, 0.4), accentColor, accentColor);
      }
      return;
    }

    if (chassisId === 'motoBike') {
      // Razor-slim neon lightcycle / superbike
      this.drawCube(localToWorld(0, 0.56, 0, 0.52, 0.55, 2.15), [0.1, 0.1, 0.2], [accentColor[0] * 0.55, accentColor[1] * 0.55, accentColor[2] * 0.55]);
      this.drawCube(localToWorld(0, 0.82, -0.45, 0.62, 0.34, 0.85), accentColor, accentColor);
      // Leaning rider + helmet
      this.drawCube(localToWorld(0, 1.05, 0.12, 0.45, 0.48, 0.58), [0.14, 0.14, 0.24], [0.1, 0.1, 0.2]);
      this.drawCube(localToWorld(0, 1.38, -0.04, 0.42, 0.4, 0.44), [0.95, 0.98, 1.0], accentColor);
      // Tall glowing front & rear lightcycle wheels
      this.drawCube(localToWorld(0, 0.42, -0.96, 0.32, 0.78, 0.78), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
      this.drawCube(localToWorld(0, 0.42, -0.96, 0.38, 0.52, 0.52), accentColor, accentColor);
      this.drawCube(localToWorld(0, 0.44, 0.96, 0.36, 0.82, 0.82), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
      this.drawCube(localToWorld(0, 0.44, 0.96, 0.42, 0.55, 0.55), accentColor, accentColor);
      // Light-ribbon trail
      const fl = isBoosting ? 1.9 : 0.85;
      this.drawCube(localToWorld(0, 0.46, 1.35 + fl * 0.4, 0.16, 0.24, fl), trailColor, trailColor);
      return;
    }

    if (chassisId === 'trikeMech') {
      // Wide 3-wheel heavy dragster trike (1 big front wheel + wide twin rear turbines)
      this.drawCube(localToWorld(0, 0.52, 0.2, 1.3, 0.48, 2.55), [0.1, 0.11, 0.22], [accentColor[0] * 0.35, accentColor[1] * 0.35, accentColor[2] * 0.35]);
      // Single centered front wheel + fork
      this.drawCube(localToWorld(0, 0.44, -1.32, 0.46, 0.82, 0.84), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
      this.drawCube(localToWorld(0, 0.44, -1.32, 0.52, 0.46, 0.46), accentColor, accentColor);
      // Wide twin rear turbine pods & oversized rear drag slicks
      this.drawCube(localToWorld(-0.98, 0.62, 0.85, 0.56, 0.56, 1.45), accentColor, [accentColor[0] * 0.65, accentColor[1] * 0.65, accentColor[2] * 0.65]);
      this.drawCube(localToWorld(0.98, 0.62, 0.85, 0.56, 0.56, 1.45), accentColor, [accentColor[0] * 0.65, accentColor[1] * 0.65, accentColor[2] * 0.65]);
      this.drawCube(localToWorld(-1.28, 0.5, 0.95, 0.52, 0.94, 0.96), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
      this.drawCube(localToWorld(1.28, 0.5, 0.95, 0.52, 0.94, 0.96), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
      // High drag wing
      this.drawCube(localToWorld(0, 1.38, 1.25, 2.45, 0.14, 0.48), accentColor, accentColor);
      return;
    }

    if (chassisId === 'cyberTruck') {
      const brakeCol = isBraking ? [1.0, 0.08, 0.16] : [0.85, 0.1, 0.2];
      // Heavy armored neon cyber-truck body & tall angular cab
      this.drawCube(localToWorld(0, 0.72, 0, 2.15, 0.78, 3.85), [0.1, 0.11, 0.18], [accentColor[0] * 0.26, accentColor[1] * 0.26, accentColor[2] * 0.26]);
      this.drawCube(localToWorld(0, 1.48, -0.45, 1.92, 0.78, 1.65), [0.08, 0.09, 0.16], [accentColor[0] * 0.4, accentColor[1] * 0.4, accentColor[2] * 0.4]);
      // Glowing roof lightbar & cargo bed rails
      this.drawCube(localToWorld(0, 1.92, -0.9, 1.65, 0.12, 0.2), accentColor, accentColor);
      this.drawCube(localToWorld(-0.98, 1.22, 0.95, 0.14, 0.26, 1.85), accentColor, accentColor);
      this.drawCube(localToWorld(0.98, 1.22, 0.95, 0.14, 0.26, 1.85), accentColor, accentColor);
      // Wide brake light bar (flares bright red when brake-checking!)
      this.drawCube(localToWorld(0, 0.85, 1.96, 2.05, isBraking ? 0.34 : 0.18, 0.1), brakeCol, isBraking ? [1.0, 0.15, 0.22] : brakeCol);
      // 4 Oversized truck wheels
      for (const [wx, wy, wz] of [[-1.18, 0.48, -1.2], [1.18, 0.48, -1.2], [-1.22, 0.52, 1.2], [1.22, 0.52, 1.2]]) {
        this.drawCube(localToWorld(wx, wy, wz, 0.48, 0.84, 0.88), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
        this.drawCube(localToWorld(wx * 1.04, wy, wz, 0.12, 0.42, 0.44), accentColor, accentColor);
      }
      return;
    }

    if (chassisId === 'hoverPod') {
      const hoverY = 0.26 + Math.sin(time * 7 + x) * 0.1;
      // Sleek floating twin-nacelle hover-racer (no wheels!)
      this.drawCube(localToWorld(0, 0.55 + hoverY, 0.1, 1.05, 0.46, 3.05), [0.1, 0.12, 0.24], [accentColor[0] * 0.38, accentColor[1] * 0.38, accentColor[2] * 0.38]);
      this.drawCube(localToWorld(-0.92, 0.48 + hoverY, -0.35, 0.44, 0.38, 2.25), accentColor, [accentColor[0] * 0.72, accentColor[1] * 0.72, accentColor[2] * 0.72]);
      this.drawCube(localToWorld(0.92, 0.48 + hoverY, -0.35, 0.44, 0.38, 2.25), accentColor, [accentColor[0] * 0.72, accentColor[1] * 0.72, accentColor[2] * 0.72]);
      this.drawCube(localToWorld(0, 0.45 + hoverY, -0.35, 1.85, 0.1, 0.35), accentColor, accentColor);
      // Glowing cockpit canopy & twin thruster plumes
      this.drawCube(localToWorld(0, 0.92 + hoverY, 0.25, 0.65, 0.36, 0.95), [0.9, 0.96, 1.0], accentColor);
      const fl = isBoosting ? 1.8 : 0.75;
      this.drawCube(localToWorld(-0.92, 0.46 + hoverY, 0.95 + fl * 0.4, 0.28, 0.24, fl), trailColor, trailColor);
      this.drawCube(localToWorld(0.92, 0.46 + hoverY, 0.95 + fl * 0.4, 0.28, 0.24, fl), trailColor, trailColor);
      return;
    }

    if (chassisId === 'microBuggy') {
      // Compact agile dune-buggy with glowing roll-cage bars
      this.drawCube(localToWorld(0, 0.48, 0, 1.28, 0.44, 1.95), [0.12, 0.12, 0.22], [accentColor[0] * 0.36, accentColor[1] * 0.36, accentColor[2] * 0.36]);
      this.drawCube(localToWorld(-0.56, 1.02, 0.08, 0.1, 0.75, 0.1), accentColor, accentColor);
      this.drawCube(localToWorld(0.56, 1.02, 0.08, 0.1, 0.75, 0.1), accentColor, accentColor);
      this.drawCube(localToWorld(0, 1.38, 0.08, 1.22, 0.1, 0.72), accentColor, accentColor);
      this.drawCube(localToWorld(0, 0.92, 0.05, 0.5, 0.45, 0.5), [0.95, 0.96, 1.0], accentColor);
      for (const [wx, wy, wz, sz] of [[-0.78, 0.34, -0.68, 0.55], [0.78, 0.34, -0.68, 0.55], [-0.88, 0.44, 0.68, 0.76], [0.88, 0.44, 0.68, 0.76]]) {
        this.drawCube(localToWorld(wx, wy, wz, 0.38, sz, sz), [0.05, 0.05, 0.08], [0.02, 0.02, 0.03]);
        this.drawCube(localToWorld(wx * 1.05, wy, wz, 0.1, sz * 0.5, sz * 0.5), accentColor, accentColor);
      }
      return;
    }

    const isDrifter = chassisId === 'drifter';
    const isApex = chassisId === 'apex';

    // Limited Edition Trim Overrides
    const isFounder = edition === 'founder';
    const isHolo = edition === 'holo';
    const isStealth = edition === 'stealth';
    const isOverdrive = edition === 'overdrive';

    const holoCol = [
      0.55 + 0.45 * Math.sin(time * 5.2),
      0.55 + 0.45 * Math.sin(time * 5.2 + 2.09),
      0.55 + 0.45 * Math.sin(time * 5.2 + 4.18),
    ];
    const shellBase = isStealth ? [0.03, 0.03, 0.05] : [0.1, 0.12, 0.24];
    const effectiveAccent = isFounder
      ? [1.0, 0.82, 0.22]
      : isHolo
      ? holoCol
      : isStealth
      ? [1.0, 0.18, 0.32]
      : isOverdrive
      ? [0.22, 1.0, 0.56]
      : accentColor;
    const effectiveTrail = isFounder ? [1.0, 0.84, 0.28] : isHolo ? holoCol : trailColor;

    // Chassis dimensions vary visibly by model!
    const bodyW = isDrifter ? 1.82 : isApex ? 1.42 : 1.56;
    const bodyL = isApex ? 2.85 : isDrifter ? 2.3 : 2.48;
    const noseL = isApex ? 1.15 : 0.72;
    const noseW = isApex ? 0.85 : isDrifter ? 1.25 : 1.05;

    // Main low-slung go-kart chassis
    this.drawCube(
      localToWorld(0, 0.42, 0, bodyW, 0.42, bodyL),
      shellBase,
      [effectiveAccent[0] * 0.28, effectiveAccent[1] * 0.28, effectiveAccent[2] * 0.28]
    );
    // Tapered nose cone
    this.drawCube(
      localToWorld(0, 0.36, -bodyL * 0.5 - noseL * 0.3, noseW, 0.28, noseL),
      shellBase,
      [effectiveAccent[0] * 0.58, effectiveAccent[1] * 0.58, effectiveAccent[2] * 0.58]
    );
    // Glowing underglow trim strip
    this.drawCube(localToWorld(0, 0.18, 0, bodyW + 0.12, 0.1, bodyL - 0.1), effectiveTrail, effectiveTrail);

    // Bright twin headlights
    this.drawCube(localToWorld(-noseW * 0.35, 0.42, -bodyL * 0.5 - noseL * 0.75, 0.22, 0.14, 0.12), [1, 1, 1], [0.95, 0.98, 1.0]);
    this.drawCube(localToWorld(noseW * 0.35, 0.42, -bodyL * 0.5 - noseL * 0.75, 0.22, 0.14, 0.12), [1, 1, 1], [0.95, 0.98, 1.0]);

    // Chassis-specific aero details
    if (isDrifter) {
      this.drawCube(localToWorld(-bodyW * 0.52, 0.34, 0.15, 0.24, 0.28, 1.5), effectiveAccent, [effectiveAccent[0] * 0.7, effectiveAccent[1] * 0.7, effectiveAccent[2] * 0.7]);
      this.drawCube(localToWorld(bodyW * 0.52, 0.34, 0.15, 0.24, 0.28, 1.5), effectiveAccent, [effectiveAccent[0] * 0.7, effectiveAccent[1] * 0.7, effectiveAccent[2] * 0.7]);
    } else if (isApex) {
      this.drawCube(localToWorld(0, 0.22, -bodyL * 0.5 - noseL * 0.7, 1.65, 0.08, 0.35), effectiveAccent, effectiveAccent);
      this.drawCube(localToWorld(0, 0.92, 0.7, 0.12, 0.52, 0.95), effectiveAccent, effectiveAccent);
    }

    // Limited Edition Special Attachments
    if (isFounder) {
      // Floating golden crown halo beacon + twin gold stabilizer fins
      this.drawCube(localToWorld(0, 1.72 + Math.sin(time * 4) * 0.06, 0.1, 0.48, 0.14, 0.48), [1, 0.85, 0.2], [1, 0.85, 0.25]);
      this.drawCube(localToWorld(-bodyW * 0.55, 0.9, 0.95, 0.14, 0.65, 0.75), [1, 0.82, 0.22], [0.95, 0.72, 0.12]);
      this.drawCube(localToWorld(bodyW * 0.55, 0.9, 0.95, 0.14, 0.65, 0.75), [1, 0.82, 0.22], [0.95, 0.72, 0.12]);
    } else if (isHolo) {
      // Iridescent floating halo ring nodes at wingtips
      this.drawCube(localToWorld(-1.05, 1.05, bodyL * 0.46, 0.22, 0.48, 0.22), holoCol, holoCol);
      this.drawCube(localToWorld(1.05, 1.05, bodyL * 0.46, 0.22, 0.48, 0.22), holoCol, holoCol);
    } else if (isStealth) {
      // Twin laser-red rear blade fins
      this.drawCube(localToWorld(-0.72, 1.02, bodyL * 0.36, 0.09, 0.72, 1.0), [1, 0.15, 0.28], [1, 0.15, 0.28]);
      this.drawCube(localToWorld(0.72, 1.02, bodyL * 0.36, 0.09, 0.72, 1.0), [1, 0.15, 0.28], [1, 0.15, 0.28]);
    } else if (isOverdrive) {
      // Dual glowing reactor pods & wide energy wing extensions
      this.drawCube(localToWorld(-0.56, 0.72, 0.62, 0.34, 0.34, 0.95), [0.22, 1.0, 0.56], [0.22, 1.0, 0.56]);
      this.drawCube(localToWorld(0.56, 0.72, 0.62, 0.34, 0.34, 0.95), [0.22, 1.0, 0.56], [0.22, 1.0, 0.56]);
      this.drawCube(localToWorld(0, 1.24, bodyL * 0.48, 2.35, 0.09, 0.34), [0.0, 0.95, 1.0], [0.0, 0.95, 1.0]);
    }

    // Driver torso & neon visor helmet
    this.drawCube(localToWorld(0, 0.85, 0.12, 0.72, 0.52, 0.65), [0.16, 0.15, 0.3], [0.12, 0.12, 0.22]);
    this.drawCube(localToWorld(0, 1.28, 0.10, 0.56, 0.52, 0.56), [0.92, 0.96, 1.0], [effectiveAccent[0] * 0.55, effectiveAccent[1] * 0.55, effectiveAccent[2] * 0.55]);

    // Rear go-kart wing / spoiler
    const wingY = isApex ? 1.15 : 0.98;
    const wingW = isDrifter ? 1.98 : isOverdrive ? 2.15 : 1.7;
    this.drawCube(localToWorld(0, wingY, bodyL * 0.46, wingW, 0.12, 0.42), effectiveAccent, effectiveAccent);
    this.drawCube(localToWorld(-0.55, 0.72, bodyL * 0.45, 0.12, 0.52, 0.2), [0.15, 0.15, 0.25], [0.2, 0.2, 0.3]);
    this.drawCube(localToWorld(0.55, 0.72, bodyL * 0.45, 0.12, 0.52, 0.2), [0.15, 0.15, 0.25], [0.2, 0.2, 0.3]);

    // Glowing red tail-light bar
    this.drawCube(localToWorld(0, 0.52, bodyL * 0.5 + 0.04, bodyW * 0.75, 0.12, 0.08), [1.0, 0.12, 0.25], [1.0, 0.15, 0.28]);

    // 4 Chunky Go-Kart Wheels with glowing rims
    const wheelXFront = bodyW * 0.56;
    const wheelXRear = bodyW * 0.6;
    const wheelOffsets = [
      [-wheelXFront, 0.32, -bodyL * 0.34],
      [wheelXFront, 0.32, -bodyL * 0.34],
      [-wheelXRear, 0.35, bodyL * 0.34],
      [wheelXRear, 0.35, bodyL * 0.34],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      this.drawCube(localToWorld(wx, wy, wz, 0.38, 0.58, 0.64), [0.06, 0.06, 0.09], [0.02, 0.02, 0.04]);
      this.drawCube(localToWorld(wx * 1.06, wy, wz, 0.1, 0.3, 0.32), effectiveAccent, effectiveAccent);
    }

    // Twin Exhaust Flame Jets
    const flameLen = isBoosting ? 1.7 + Math.sin(time * 40) * 0.35 : 0.46 + Math.sin(time * 28) * 0.12;
    this.drawCube(localToWorld(-0.36, 0.46, bodyL * 0.52 + flameLen * 0.4, 0.22, 0.22, flameLen), effectiveTrail, effectiveTrail);
    this.drawCube(localToWorld(0.36, 0.46, bodyL * 0.52 + flameLen * 0.4, 0.22, 0.22, flameLen), effectiveTrail, effectiveTrail);
  }

  renderPowerUpPickup(pos, type, t) {
    const gl = this.gl;
    const [x, y, z] = pos;
    const styles = {
      TURBO:     { box: [0.0, 0.78, 1.0],  wire: [0.5, 0.98, 1.0], core: [0.85, 1.0, 1.0] },
      SHIELD:    { box: [0.12, 0.85, 0.52], wire: [0.35, 1.0, 0.65], core: [0.4, 1.0, 0.7] },
      PLASMA:    { box: [0.95, 0.16, 0.82], wire: [1.0, 0.55, 0.95], core: [1.0, 0.4, 0.95] },
      MAGNET:    { box: [0.95, 0.74, 0.12], wire: [1.0, 0.92, 0.45], core: [1.0, 0.88, 0.22] },
      PHASE:     { box: [0.58, 0.24, 0.98], wire: [0.82, 0.62, 1.0], core: [0.88, 0.72, 1.0] },
      OVERCLOCK: { box: [1.0, 0.48, 0.06], wire: [1.0, 0.82, 0.35], core: [1.0, 0.78, 0.2] },
      TRIPLE:    { box: [1.0, 0.22, 0.58], wire: [1.0, 0.65, 0.85], core: [1.0, 0.35, 0.72] },
      MINE:      { box: [0.95, 0.14, 0.24], wire: [1.0, 0.45, 0.5], core: [1.0, 0.25, 0.3] },
      SHOCKWAVE: { box: [0.28, 0.88, 1.0], wire: [0.78, 0.98, 1.0], core: [0.55, 0.96, 1.0] },
      EMP:       { box: [0.65, 0.35, 1.0], wire: [0.86, 0.7, 1.0], core: [0.78, 0.52, 1.0] },
      WARP:      { box: [0.0, 0.95, 0.78], wire: [0.55, 1.0, 0.92], core: [0.25, 1.0, 0.88] },
      REPAIR:    { box: [0.16, 0.92, 0.46], wire: [0.85, 1.0, 0.9], core: [0.92, 1.0, 0.95] },
    };
    const st = styles[type] || styles.TURBO;
    const boxMat = mat4Transform(x, y, z, t * 1.1, t * 1.9, 0, 1.2, 1.2, 1.2);

    // Translucent tinted outer cube
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.meshLoc.uAlpha, type === 'PHASE' ? 0.36 : 0.62);
    this.drawCube(boxMat, st.box, [st.box[0] * 0.75, st.box[1] * 0.75, st.box[2] * 0.75]);
    gl.uniform1f(this.meshLoc.uAlpha, 1.0);
    gl.disable(gl.BLEND);

    // Distinct 3D inner emblem per power-up type!
    if (type === 'REPAIR') {
      // Glowing 3D medical/repair '+' cross
      this.drawCube(mat4Transform(x, y, z, 0, t * 2.5, 0, 0.82, 0.22, 0.22), st.core, st.core);
      this.drawCube(mat4Transform(x, y, z, 0, t * 2.5, 0, 0.22, 0.82, 0.22), st.core, st.core);
    } else if (type === 'TRIPLE') {
      // 3 orbiting plasma orbs
      for (let k = 0; k < 3; k++) {
        const a = t * 4 + k * (Math.PI * 2 / 3);
        this.drawCube(mat4Transform(x + Math.cos(a) * 0.34, y + Math.sin(a) * 0.2, z + Math.sin(a) * 0.34, t * 4, a, 0, 0.28, 0.28, 0.28), st.core, st.core);
      }
    } else if (type === 'MAGNET') {
      // U-shaped horseshoe magnet bars
      this.drawCube(mat4Transform(x - 0.26, y + 0.08, z, 0, t * 2.5, 0, 0.16, 0.65, 0.18), st.core, st.core);
      this.drawCube(mat4Transform(x + 0.26, y + 0.08, z, 0, t * 2.5, 0, 0.16, 0.65, 0.18), st.core, st.core);
      this.drawCube(mat4Transform(x, y - 0.24, z, 0, t * 2.5, 0, 0.68, 0.16, 0.18), st.core, st.core);
    } else if (type === 'MINE') {
      // Spiked X-mine core
      this.drawCube(mat4Transform(x, y, z, 0, t * 3, Math.PI * 0.25, 0.95, 0.18, 0.18), st.core, st.core);
      this.drawCube(mat4Transform(x, y, z, 0, t * 3, -Math.PI * 0.25, 0.95, 0.18, 0.18), st.core, st.core);
    } else if (type === 'EMP') {
      // Tall vertical antenna spire + ring bar
      this.drawCube(mat4Transform(x, y, z, 0, t * 3, 0, 0.18, 1.05, 0.18), st.core, st.core);
      this.drawCube(mat4Transform(x, y + 0.18, z, 0, -t * 4, 0, 0.78, 0.14, 0.78), st.wire, st.wire);
    } else if (type === 'WARP') {
      // Tilted portal frame ring
      this.drawCube(mat4Transform(x, y, z, 0.5, t * 4, 0.5, 0.92, 0.14, 0.92), st.core, st.core);
    } else if (type === 'SHOCKWAVE') {
      // Pulsing flat horizontal shock-ring
      const sc = 0.7 + 0.28 * Math.sin(t * 9);
      this.drawCube(mat4Transform(x, y, z, 0, t * 2, 0, sc * 1.1, 0.18, sc * 1.1), st.core, st.core);
    } else if (type === 'OVERCLOCK') {
      // Tall rotating diamond crystal
      this.drawCube(mat4Transform(x, y, z, Math.PI * 0.25, t * 3.5, Math.PI * 0.25, 0.42, 0.85, 0.42), st.core, st.core);
    } else if (type === 'SHIELD') {
      // Vertical shield crest slab
      this.drawCube(mat4Transform(x, y, z, 0, t * 2.8, 0, 0.65, 0.82, 0.18), st.core, st.core);
    } else if (type === 'PHASE') {
      // Counter-rotating inner ghost frame
      gl.bindVertexArray(this.wireCubeVao);
      this.drawWireBox(mat4Transform(x, y, z, -t * 2.5, -t * 3.2, 0, 0.65, 0.65, 0.65), st.core);
      gl.bindVertexArray(this.cubeVao);
    } else if (type === 'TURBO') {
      // Forward twin lightning bars
      this.drawCube(mat4Transform(x - 0.16, y + 0.12, z, 0, t * 3, 0.45, 0.2, 0.65, 0.2), st.core, st.core);
      this.drawCube(mat4Transform(x + 0.16, y - 0.12, z, 0, t * 3, 0.45, 0.2, 0.65, 0.2), st.core, st.core);
    } else {
      // PLASMA spinning orb core
      this.drawCube(mat4Transform(x, y, z, -t * 3, -t * 4, 0, 0.52, 0.52, 0.52), st.core, st.core);
    }

    // Crisp wireframe edge outline on every pickup cube
    gl.bindVertexArray(this.wireCubeVao);
    this.drawWireBox(boxMat, st.wire);
    gl.bindVertexArray(this.cubeVao);
  }

  renderActiveFx(state) {
    if (!state.activeFx || state.activeFx.length === 0) return;
    const gl = this.gl;
    const p = state.player;
    gl.bindVertexArray(this.cubeVao);

    for (const fx of state.activeFx) {
      const prog = fx.age / fx.maxAge;
      const alpha = Math.max(0.05, 1 - prog);
      const rz = fx.z - p.z;
      if (rz < -20 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), fx.x, 0.6);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniform1f(this.meshLoc.uAlpha, alpha * 0.75);

      if (fx.kind === 'shockwave') {
        const rad = 2.0 + prog * 18.0;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + prog * 2;
          this.drawCube(
            mat4Transform(pos[0] + Math.cos(a) * rad, pos[1], pos[2] + Math.sin(a) * rad, 0, a, 0, 0.6, 0.45, rad * 0.8),
            fx.color,
            fx.color
          );
        }
      } else if (fx.kind === 'emp') {
        const sweepZ = pos[2] - prog * 110;
        this.drawCube(mat4Transform(pos[0], pos[1] + 1.2, sweepZ, 0, 0, 0, ROAD_HALF_WIDTH * 2.1, 2.4, 1.2), fx.color, fx.color);
      } else if (fx.kind === 'warp') {
        const sc = 4.5 * (1 - prog * 0.6);
        this.drawCube(mat4Transform(pos[0], pos[1] + 1.0, pos[2], 0, prog * 6, 0, sc, sc, 0.6), fx.color, fx.color);
      } else if (fx.kind === 'repair') {
        const sc = 1.4 + prog * 2.0;
        this.drawCube(mat4Transform(pos[0], pos[1] + 1.8 + prog * 1.5, pos[2], 0, prog * 4, 0, sc, 0.35, 0.35), fx.color, fx.color);
        this.drawCube(mat4Transform(pos[0], pos[1] + 1.8 + prog * 1.5, pos[2], 0, prog * 4, 0, 0.35, sc, 0.35), fx.color, fx.color);
      }

      gl.uniform1f(this.meshLoc.uAlpha, 1.0);
      gl.disable(gl.BLEND);
    }
  }

  renderNpcBoundingBoxes(state) {
    const gl = this.gl;
    const p = state.player;
    gl.bindVertexArray(this.wireCubeVao);

    const resolveBoxColor = (entity, defaultCol) => {
      if (entity.brakingZone === 'critical') {
        const flash = 0.72 + 0.28 * Math.sin(state.time * 22);
        return [1.0, 0.1 * flash, 0.22 * flash]; // Alert Red inside braking distance!
      }
      if (entity.brakingZone === 'caution') {
        return [1.0, 0.84, 0.14]; // Amber Yellow in caution braking margin!
      }
      return defaultCol;
    };

    // Competitive NPC Rival Karts (set preset boxes for default chassis, calculated for AI-generated!)
    for (const r of state.rivals) {
      const rz = r.z - p.z;
      if (rz < -8 || rz > 220) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), r.x, 0);
      const yaw = r.spunOut > 0 ? r.spunOut * 11 : -r.driftAngle;
      const box = getNpcBoundingBox(r);
      this.drawWireBox(
        mat4Transform(pos[0], pos[1] + box.yOffset, pos[2], 0, yaw, 0, box.w, box.h, box.l),
        resolveBoxColor(r, box.color)
      );
    }

    // Ambient NPC Vehicles (set preset boxes for defaults, calculated for AI-generated!)
    for (const npc of state.ambientNpcs) {
      const rz = npc.z - p.z;
      if (rz < -8 || rz > 225) continue;
      const pos = this.sampleTrackPos(Math.max(0, rz), npc.x, npc.y);
      const box = getNpcBoundingBox(npc);
      this.drawWireBox(
        mat4Transform(pos[0], pos[1] + box.yOffset, pos[2], 0, 0, 0, box.w, box.h, box.l),
        resolveBoxColor(npc, box.color)
      );
    }
  }

  drawWireBox(modelMat, color) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.meshLoc.uModel, false, modelMat);
    gl.uniform3fv(this.meshLoc.uColor, [0, 0, 0]);
    gl.uniform3fv(this.meshLoc.uEmissive, color);
    gl.drawArrays(gl.LINES, 0, this.wireCubeCount);
  }

  drawCube(modelMat, color, emissive) {
    this.drawCurrentMesh(this.cubeCount, modelMat, color, emissive);
  }

  drawCurrentMesh(count, modelMat, color, emissive) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.meshLoc.uModel, false, modelMat);
    gl.uniform3fv(this.meshLoc.uColor, color);
    gl.uniform3fv(this.meshLoc.uEmissive, emissive);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }
}
