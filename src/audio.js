// Procedural Web Audio API synthesizer for Neon Kart Infinity
// Zero external sound assets required.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.driftOsc = null;
    this.driftGain = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.initialized = true;

    // Continuous kart engine hum
    const engineOsc = this.ctx.createOscillator();
    const engineFilter = this.ctx.createBiquadFilter();
    const engineGain = this.ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 65;
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(this.ctx.destination);
    engineOsc.start();
    this.engineOsc = engineOsc;
    this.engineFilter = engineFilter;
    this.engineGain = engineGain;

    // Continuous drift synth whine
    const driftOsc = this.ctx.createOscillator();
    const driftGain = this.ctx.createGain();
    driftOsc.type = 'triangle';
    driftOsc.frequency.value = 280;
    driftGain.gain.value = 0.0;
    driftOsc.connect(driftGain);
    driftGain.connect(this.ctx.destination);
    driftOsc.start();
    this.driftOsc = driftOsc;
    this.driftGain = driftGain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.muted && this.engineGain && this.driftGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0, now, 0.03);
      this.driftGain.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  updateContinuous(speedRatio, isDrifting, driftTier, active) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const baseFreq = 58 + speedRatio * 115;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + speedRatio * 550, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.038 + speedRatio * 0.02, now, 0.06);

    if (isDrifting) {
      const dFreq = 310 + driftTier * 140 + speedRatio * 80;
      this.driftOsc.frequency.setTargetAtTime(dFreq, now, 0.05);
      this.driftGain.gain.setTargetAtTime(0.035, now, 0.04);
    } else {
      this.driftGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.1) {
    if (this.muted || !this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playCoin() {
    this.playTone(980, 1480, 0.09, 'sine', 0.08);
  }

  playBoost(tier = 1) {
    const start = 260 + tier * 90;
    this.playTone(start, start * 2.4, 0.28, 'sawtooth', 0.09);
    this.playTone(start * 1.5, start * 3.0, 0.22, 'triangle', 0.06);
  }

  playJump() {
    this.playTone(240, 720, 0.2, 'triangle', 0.09);
  }

  playItemPickup() {
    this.playTone(520, 1040, 0.12, 'square', 0.06);
    setTimeout(() => this.playTone(780, 1560, 0.14, 'triangle', 0.07), 70);
  }

  playPlasmaFire() {
    this.playTone(1200, 220, 0.22, 'sawtooth', 0.1);
  }

  playZap() {
    this.playTone(880, 140, 0.26, 'square', 0.11);
  }

  playNearMiss() {
    this.playTone(620, 920, 0.1, 'triangle', 0.06);
  }

  playShieldBlock() {
    this.playTone(440, 880, 0.18, 'sine', 0.11);
  }

  playHit() {
    this.playTone(170, 42, 0.34, 'sawtooth', 0.15);
    this.playTone(110, 35, 0.3, 'square', 0.1);
  }

  playWarning(urgent = false) {
    const f1 = urgent ? 960 : 760;
    const f2 = urgent ? 1280 : 980;
    this.playTone(f1, f2, 0.11, 'square', urgent ? 0.12 : 0.08);
    setTimeout(() => this.playTone(f2, f1, 0.11, 'square', urgent ? 0.11 : 0.07), 115);
  }
}
