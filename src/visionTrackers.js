// In-browser 3D ML landmark tracking via MediaPipe Tasks Vision (HandLandmarker + FaceLandmarker).
// Runs 100% locally in WebGL/WASM on the user's device; falls back cleanly if offline/blocked.

const MP_BUNDLE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MP_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const HAND_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task';
const FACE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';

export class VisionTrackers {
  constructor() {
    this.status = 'idle'; // 'idle' | 'loading' | 'ready' | 'fallback'
    this.loadPromise = null;
    this.handLandmarker = null;
    this.faceLandmarker = null;
    this.lastHandTs = 0;
    this.lastFaceTs = 0;
    this.lastHandVideoTime = -1;
    this.lastFaceVideoTime = -1;
    this.lastHandResult = null;
    this.lastFaceResult = null;
    this.maxInferenceSamples = 30;
    this.handInferenceSamples = [];
    this.faceInferenceSamples = [];
    this.lastHandInferenceMs = 0;
    this.lastFaceInferenceMs = 0;
    this.avgHandInferenceMs = 0;
    this.avgFaceInferenceMs = 0;
    this.lastInferenceMs = 0;
    this.webAiStatus = 'unchecked';
    this.logged21Landmarks = false;
    this.error = null;
    this.prepCanvas = document.createElement('canvas');
    this.prepCanvas.width = 256;
    this.prepCanvas.height = 192;
    this.screenAspect = 16 / 9;
    this.prepCtx = this.prepCanvas.getContext('2d', { willReadFrequently: true });
    this.lastPrepVideoTime = -1;
    this.lastPrepResult = null;
    this.lastLightMode = 'broadband-video';
  }

  setScreenAspect(aspect) {
    if (!Number.isFinite(aspect) || aspect <= 0) return;
    const clamped = Math.max(0.4, Math.min(3.5, aspect));
    this.screenAspect = clamped;
    const targetW = clamped >= 1 ? 256 : Math.max(96, Math.round(256 * clamped));
    const targetH = clamped >= 1 ? Math.max(96, Math.round(256 / clamped)) : 256;
    if (this.prepCanvas.width !== targetW || this.prepCanvas.height !== targetH) {
      this.prepCanvas.width = targetW;
      this.prepCanvas.height = targetH;
      this.lastPrepVideoTime = -1;
      this.lastPrepResult = null;
    }
  }

  /**
   * Normalizes a video frame across any emitted/reflected light spectrum (including
   * monochrome red/green/blue/amber/IR-tinted LEDs and mixed neon+room lighting):
   * - Narrowband / extreme color-cast frames -> SNR-weighted neutral luminance + contrast stretch + mild gamma lift
   * - Broadband / mixed-spectrum frames -> Gray-World white balance + gentle contrast expansion
   * Cached per videoEl.currentTime so hand + face detection on the same frame share one pass.
   */
  prepareSpectrumFrame(videoEl) {
    if (!videoEl || !this.prepCtx) return videoEl;
    const sw = videoEl.videoWidth || videoEl.width || 0;
    const sh = videoEl.videoHeight || videoEl.height || 0;
    if (sw < 8 || sh < 8) return null;

    const vidTime = typeof videoEl.currentTime === 'number' ? videoEl.currentTime : -1;
    if (vidTime > 0 && vidTime === this.lastPrepVideoTime && this.lastPrepResult) {
      return this.lastPrepResult;
    }

    // Keep prepCanvas proportional to the actual video frame so narrowband frames are never stretched
    const vidAspect = Math.max(0.4, Math.min(3.5, sw / Math.max(1, sh)));
    const targetPW = vidAspect >= 1 ? 256 : Math.max(96, Math.round(256 * vidAspect));
    const targetPH = vidAspect >= 1 ? Math.max(96, Math.round(256 / vidAspect)) : 256;
    if (this.prepCanvas.width !== targetPW || this.prepCanvas.height !== targetPH) {
      this.prepCanvas.width = targetPW;
      this.prepCanvas.height = targetPH;
    }

    const pw = this.prepCanvas.width;
    const ph = this.prepCanvas.height;
    this.prepCtx.drawImage(videoEl, 0, 0, sw, sh, 0, 0, pw, ph);

    let imgData;
    try {
      imgData = this.prepCtx.getImageData(0, 0, pw, ph);
    } catch {
      return videoEl;
    }

    const d = imgData.data;
    const totalBytes = d.length;

    // Fast stats pass (stride 4 pixels = 16 bytes)
    let sumR = 0, sumG = 0, sumB = 0, n = 0;
    let minR = 255, minG = 255, minB = 255;
    let maxR = 0, maxG = 0, maxB = 0;
    for (let i = 0; i < totalBytes; i += 16) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      sumR += r; sumG += g; sumB += b; n++;
      if (r < minR) minR = r; if (r > maxR) maxR = r;
      if (g < minG) minG = g; if (g > maxG) maxG = g;
      if (b < minB) minB = b; if (b > maxB) maxB = b;
    }
    if (n === 0) return this.prepCanvas;

    const mR = sumR / n;
    const mG = sumG / n;
    const mB = sumB / n;
    const spanR = maxR - minR;
    const spanG = maxG - minG;
    const spanB = maxB - minB;
    const maxMean = Math.max(mR, mG, mB);
    const minMean = Math.min(mR, mG, mB);
    const maxSpan = Math.max(spanR, spanG, spanB);
    const minSpan = Math.min(spanR, spanG, spanB);

    const isNarrowband =
      maxMean / Math.max(1, minMean) > 1.85 ||
      (minSpan < 28 && maxSpan >= 28);

    if (isNarrowband) {
      this.lastLightMode = 'narrowband-luma';
      const totalSpan = Math.max(1, spanR + spanG + spanB);
      const wR = spanR / totalSpan;
      const wG = spanG / totalSpan;
      const wB = spanB / totalSpan;

      let lMin = 255;
      let lMax = 0;
      for (let i = 0; i < totalBytes; i += 16) {
        const l = wR * d[i] + wG * d[i + 1] + wB * d[i + 2];
        if (l < lMin) lMin = l;
        if (l > lMax) lMax = l;
      }
      const lSpan = Math.max(16, lMax - lMin);
      const invSpan = 1 / lSpan;

      for (let i = 0; i < totalBytes; i += 4) {
        const l = wR * d[i] + wG * d[i + 1] + wB * d[i + 2];
        const norm = Math.max(0, Math.min(1, (l - lMin) * invSpan));
        const out = Math.min(255, Math.max(0, Math.round(Math.pow(norm, 0.85) * 255)));
        d[i] = out;
        d[i + 1] = out;
        d[i + 2] = out;
      }
      this.prepCtx.putImageData(imgData, 0, 0);
      this.lastPrepVideoTime = vidTime;
      this.lastPrepResult = this.prepCanvas;
      return this.prepCanvas;
    }

    // For normal broadband lighting, pass the hardware <video> element directly
    // to MediaPipe for maximum GPU throughput and compatibility.
    this.lastLightMode = 'broadband-video';
    this.lastPrepVideoTime = vidTime;
    this.lastPrepResult = videoEl;
    return videoEl;
  }

  ensureLoaded() {
    if (this.status === 'ready') return Promise.resolve(true);
    if (this.loadPromise) return this.loadPromise;

    this.status = 'loading';
    const timeoutPromise = new Promise((resolve) =>
      setTimeout(() => {
        if (this.status === 'loading') {
          this.status = 'fallback';
          this.loadPromise = null;
          resolve(false);
        }
      }, 12000)
    );
    this.loadPromise = Promise.race([
      this._load().catch((err) => {
        this.error = err;
        this.status = 'fallback';
        this.loadPromise = null;
        return false;
      }),
      timeoutPromise,
    ]);
    return this.loadPromise;
  }

  async _createWithFallback(createFn, baseOpts, extraOpts) {
    try {
      return await createFn({
        ...extraOpts,
        baseOptions: { ...baseOpts, delegate: 'GPU' },
      });
    } catch {
      return await createFn({
        ...extraOpts,
        baseOptions: { ...baseOpts, delegate: 'CPU' },
      });
    }
  }

  async _load() {
    const mp = await import(MP_BUNDLE_URL);
    const { FilesetResolver, HandLandmarker, FaceLandmarker } = mp;
    const vision = await FilesetResolver.forVisionTasks(MP_WASM_URL);

    const [handLandmarker, faceLandmarker] = await Promise.all([
      this._createWithFallback(
        (opts) => HandLandmarker.createFromOptions(vision, opts),
        { modelAssetPath: HAND_MODEL_URL },
        {
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.25,
          minHandPresenceConfidence: 0.25,
          minTrackingConfidence: 0.25,
        }
      ),
      this._createWithFallback(
        (opts) => FaceLandmarker.createFromOptions(vision, opts),
        { modelAssetPath: FACE_MODEL_URL },
        {
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          minFaceDetectionConfidence: 0.25,
          minFacePresenceConfidence: 0.25,
          minTrackingConfidence: 0.25,
        }
      ),
    ]);

    this.handLandmarker = handLandmarker;
    this.faceLandmarker = faceLandmarker;
    this.status = 'ready';
    this.checkWebAI();
    return true;
  }

  async checkWebAI() {
    try {
      const lmApi =
        typeof window !== 'undefined'
          ? window.LanguageModel || (window.ai && window.ai.languageModel)
          : null;
      if (!lmApi) {
        this.webAiStatus = 'unavailable';
        console.info('[WebAI] Chrome Built-in LanguageModel API not exposed; using MediaPipe ML landmarks.');
        return this.webAiStatus;
      }
      if (typeof lmApi.availability === 'function') {
        this.webAiStatus = await lmApi.availability();
      } else if (typeof lmApi.capabilities === 'function') {
        const cap = await lmApi.capabilities();
        this.webAiStatus = (cap && cap.available) || 'unknown';
      } else {
        this.webAiStatus = 'available';
      }
      console.info(`[WebAI] Built-in LanguageModel status: ${this.webAiStatus}`);
    } catch (err) {
      this.webAiStatus = 'error';
      console.info('[WebAI] Check failed:', err && err.message ? err.message : err);
    }
    return this.webAiStatus;
  }

  detectHands(videoEl, nowMs = performance.now()) {
    if (this.status !== 'ready' || !this.handLandmarker) return null;
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return null;

    // Avoid re-running detectForVideo on the same decoded video frame inside requestAnimationFrame
    const vidTime = typeof videoEl.currentTime === 'number' ? videoEl.currentTime : -1;
    if (vidTime > 0 && vidTime === this.lastHandVideoTime && this.lastHandResult) {
      return this.lastHandResult;
    }

    const ts = Math.max(Math.floor(nowMs), this.lastHandTs + 1);
    this.lastHandTs = ts;

    const frameSource = this.prepareSpectrumFrame(videoEl) || videoEl;

    const inferStartMs = performance.now();
    let result;
    try {
      result = this.handLandmarker.detectForVideo(frameSource, ts);
    } catch {
      if (frameSource !== videoEl) {
        try {
          result = this.handLandmarker.detectForVideo(videoEl, ts + 1);
          this.lastHandTs = ts + 1;
        } catch {
          return null;
        }
      } else {
        return null;
      }
    }
    this.lastHandInferenceMs = performance.now() - inferStartMs;
    this.handInferenceSamples.push(this.lastHandInferenceMs);
    if (this.handInferenceSamples.length > this.maxInferenceSamples) {
      this.handInferenceSamples.shift();
    }
    let handInferSum = 0;
    for (let i = 0; i < this.handInferenceSamples.length; i++) {
      handInferSum += this.handInferenceSamples[i];
    }
    this.avgHandInferenceMs = handInferSum / this.handInferenceSamples.length;
    this.lastInferenceMs = this.avgHandInferenceMs;

    const vw = videoEl.videoWidth || 4;
    const vh = videoEl.videoHeight || 3;
    const videoAspect = vw / Math.max(1, vh);
    const aspectScale = videoAspect / (4 / 3);

    const rawHands = result && result.landmarks ? result.landmarks : [];
    const hands = rawHands.map((lm) => {
      // Preserve all 21 mirrored 3D landmarks (0..20) per hand
      const landmarks = lm.map((pt) => ({
        mx: 1 - pt.x,
        my: pt.y,
        mz: pt.z,
      }));
      const p0 = landmarks[0];
      const p5 = landmarks[5];
      const p9 = landmarks[9];
      const p17 = landmarks[17];
      const mx = (p0.mx + p5.mx + p9.mx + p17.mx) * 0.25;
      const my = (p0.my + p5.my + p9.my + p17.my) * 0.25;
      const mz = (p0.mz + p5.mz + p9.mz + p17.mz) * 0.25;
      const palmSpan = Math.hypot((p9.mx - p0.mx) * aspectScale, p9.my - p0.my);
      const wrist = { mx: p0.mx, my: p0.my };
      return { mx, my, mz, palmSpan, wrist, landmarks, landmarkCount: landmarks.length };
    });

    hands.sort((a, b) => a.mx - b.mx);

    let left = null;
    let right = null;
    if (hands.length >= 2) {
      left = hands[0];
      right = hands[hands.length - 1];
    } else if (hands.length === 1) {
      if (hands[0].mx < 0.5) left = hands[0];
      else right = hands[0];
    }

    const out = { count: hands.length, hands, left, right, videoWidth: vw, videoHeight: vh, videoAspect, aspectScale };
    if (!this.logged21Landmarks && hands.length > 0 && hands[0].landmarkCount >= 21) {
      this.logged21Landmarks = true;
      console.info(`[Landmarks21] Hand detected with ${hands[0].landmarkCount} coordinates (first=${JSON.stringify(hands[0].landmarks[0])})`);
    }
    this.lastHandVideoTime = vidTime;
    this.lastHandResult = out;
    return out;
  }

  detectFace(videoEl, nowMs = performance.now()) {
    if (this.status !== 'ready' || !this.faceLandmarker) return null;
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth) return null;

    // Avoid re-running detectForVideo on the same decoded video frame inside requestAnimationFrame
    const vidTime = typeof videoEl.currentTime === 'number' ? videoEl.currentTime : -1;
    if (vidTime > 0 && vidTime === this.lastFaceVideoTime && this.lastFaceResult) {
      return this.lastFaceResult;
    }

    const ts = Math.max(Math.floor(nowMs), this.lastFaceTs + 1);
    this.lastFaceTs = ts;

    const frameSource = this.prepareSpectrumFrame(videoEl) || videoEl;

    const inferStartMs = performance.now();
    let result;
    try {
      result = this.faceLandmarker.detectForVideo(frameSource, ts);
    } catch {
      if (frameSource !== videoEl) {
        try {
          result = this.faceLandmarker.detectForVideo(videoEl, ts + 1);
          this.lastFaceTs = ts + 1;
        } catch {
          return null;
        }
      } else {
        return null;
      }
    }
    this.lastFaceInferenceMs = performance.now() - inferStartMs;
    this.faceInferenceSamples.push(this.lastFaceInferenceMs);
    if (this.faceInferenceSamples.length > this.maxInferenceSamples) {
      this.faceInferenceSamples.shift();
    }
    let faceInferSum = 0;
    for (let i = 0; i < this.faceInferenceSamples.length; i++) {
      faceInferSum += this.faceInferenceSamples[i];
    }
    this.avgFaceInferenceMs = faceInferSum / this.faceInferenceSamples.length;
    this.lastInferenceMs = this.avgFaceInferenceMs;

    if (!result || !result.faceLandmarks || result.faceLandmarks.length === 0) {
      const empty = { detected: false };
      this.lastFaceVideoTime = vidTime;
      this.lastFaceResult = empty;
      return empty;
    }

    const lm = result.faceLandmarks[0];
    const toMirrored = (p) => ({ mx: 1 - p.x, my: p.y, mz: p.z });

    const eyeA = toMirrored(lm[33]);
    const eyeB = toMirrored(lm[263]);
    const leftEye = eyeA.mx <= eyeB.mx ? eyeA : eyeB;
    const rightEye = eyeA.mx <= eyeB.mx ? eyeB : eyeA;

    const nose = toMirrored(lm[1]);
    const forehead = toMirrored(lm[10]);
    const chin = toMirrored(lm[152]);
    const cheekA = toMirrored(lm[234]);
    const cheekB = toMirrored(lm[454]);

    const vw = videoEl.videoWidth || 4;
    const vh = videoEl.videoHeight || 3;
    const videoAspect = vw / Math.max(1, vh);
    const aspectScale = videoAspect / (4 / 3);

    const midEyeX = (leftEye.mx + rightEye.mx) * 0.5;
    const midEyeY = (leftEye.my + rightEye.my) * 0.5;
    const faceScale = Math.max(0.02, Math.hypot((rightEye.mx - leftEye.mx) * aspectScale, rightEye.my - leftEye.my));

    // Orientation-independent mirrored pose signals (relative to arbitrary baseline)
    const yawProxy = ((nose.mx - midEyeX) * aspectScale) / faceScale;
    const rollProxy = (rightEye.my - leftEye.my) / faceScale;
    // Forehead-nose-chin ratio: strongly negative when tilting UP, strongly positive when nodding DOWN
    const pitchProxy = ((nose.my - forehead.my) - (chin.my - nose.my)) / faceScale;

    const xs = [forehead.mx, chin.mx, cheekA.mx, cheekB.mx, leftEye.mx, rightEye.mx, nose.mx];
    const ys = [forehead.my, chin.my, cheekA.my, cheekB.my, leftEye.my, rightEye.my, nose.my];
    const faceBox = {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys),
    };

    let eyeHoriz = 0;
    let eyeVert = 0;
    const cats = result.faceBlendshapes && result.faceBlendshapes[0] && result.faceBlendshapes[0].categories;
    if (cats) {
      const map = Object.create(null);
      for (let i = 0; i < cats.length; i++) {
        map[cats[i].categoryName] = cats[i].score;
      }
      eyeHoriz =
        ((map.eyeLookOutLeft || 0) + (map.eyeLookInRight || 0)) -
        ((map.eyeLookInLeft || 0) + (map.eyeLookOutRight || 0));
      eyeVert =
        ((map.eyeLookUpLeft || 0) + (map.eyeLookUpRight || 0)) -
        ((map.eyeLookDownLeft || 0) + (map.eyeLookDownRight || 0));
    }

    const out = {
      detected: true,
      midEyeX,
      midEyeY,
      noseX: nose.mx,
      noseY: nose.my,
      faceScale,
      yawProxy,
      rollProxy,
      pitchProxy,
      eyeHoriz,
      eyeVert,
      faceBox,
      videoWidth: vw,
      videoHeight: vh,
      videoAspect,
      aspectScale,
    };
    this.lastFaceVideoTime = vidTime;
    this.lastFaceResult = out;
    return out;
  }
}
