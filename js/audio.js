// Procedural Web Audio API ASMR Bubble-Wrap Synthesizer
// Zero external audio dependencies — crisp LDPE snaps, candy chimes, jelly bloops, crinkles & sheet tear.
(function (global) {
  'use strict';

  // Soft healing pentatonic notes (C5, D5, E5, G5, A5, C6, D6, E6)
  const CANDY_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  class BubbleAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.mode = 'candy'; // 'candy' | 'real' | 'jelly' | 'mute'
      this.noteCursor = 0;
      this.lastPopTime = 0;
    }

    ensureContext() {
      if (this.mode === 'mute') return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.09, this.ctx.currentTime);

        this.master = this.ctx.createGain();
        this.master.gain.setValueAtTime(0.92, this.ctx.currentTime);

        this.compressor.connect(this.master);
        this.master.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(0.6);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMode(mode) {
      this.mode = mode;
    }

    _createNoiseBuffer(durationSec) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _createOutputBus(pan = 0) {
      const ctx = this.ctx;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.7, Math.min(0.7, pan)), ctx.currentTime);
        panner.connect(this.compressor);
        return panner;
      }
      return this.compressor;
    }

    /**
     * Core physically-inspired bubble pop sound
     * @param {Object} opts
     * @param {number} opts.pan -1..1 horizontal screen position
     * @param {number} opts.pitchScale small=1.26, medium=1.0, large=0.74
     * @param {boolean} opts.isSparkle rare pearl sparkle bubble
     * @param {number} opts.intensity 0.7..1.25 (higher on squeeze-pop)
     */
    playPop({ pan = 0, pitchScale = 1.0, isSparkle = false, intensity = 1.0 } = {}) {
      if (this.mode === 'mute') return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const out = this._createOutputBus(pan);
      const jitter = 0.9 + Math.random() * 0.22; // Organic per-bubble timbre variation
      const p = pitchScale * jitter;
      const vol = Math.min(1.25, Math.max(0.65, intensity));

      // 1. Air-pocket cavity rupture transient (membrane inversion snap)
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = this.mode === 'real' ? 'triangle' : 'sine';

      const startFreq = (this.mode === 'real' ? 1150 : 980) * p;
      const endFreq = (this.mode === 'real' ? 170 : 210) * p;
      const bodyDur = (this.mode === 'real' ? 0.024 : 0.032) / Math.sqrt(pitchScale);

      bodyOsc.frequency.setValueAtTime(startFreq, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + bodyDur);

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.46 * vol, now + 0.0016);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + bodyDur + 0.012);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(out);
      bodyOsc.start(now);
      bodyOsc.stop(now + bodyDur + 0.02);

      // 2. Crisp LDPE plastic burst (resonant bandpass noise transient)
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(950 * pitchScale, now);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const crackFreq = (this.mode === 'real' ? 2850 : 2450) * p;
      bp.frequency.setValueAtTime(Math.min(7200, crackFreq), now);
      bp.Q.setValueAtTime(this.mode === 'real' ? 1.85 : 1.5, now);

      const noiseGain = ctx.createGain();
      const crackLevel = (this.mode === 'real' ? 0.82 : 0.56) * vol;
      const crackDur = (this.mode === 'real' ? 0.026 : 0.030);

      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(crackLevel, now + 0.0012);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);

      noiseSrc.connect(hp);
      hp.connect(bp);
      bp.connect(noiseGain);
      noiseGain.connect(out);

      const randomOffset = Math.random() * 0.3;
      noiseSrc.start(now, randomOffset, crackDur + 0.015);

      // 3. Mode-specific acoustic polish
      if (this.mode === 'real') {
        // Tiny secondary plastic snap flutter 5ms later for realistic polyethylene texture
        const snap2 = ctx.createBufferSource();
        snap2.buffer = this.noiseBuffer;
        const bp2 = ctx.createBiquadFilter();
        bp2.type = 'bandpass';
        bp2.frequency.setValueAtTime(4600 * jitter, now + 0.005);
        bp2.Q.setValueAtTime(2.6, now + 0.005);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, now + 0.004);
        g2.gain.linearRampToValueAtTime(0.24 * vol, now + 0.006);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
        snap2.connect(bp2);
        bp2.connect(g2);
        g2.connect(out);
        snap2.start(now + 0.004, Math.random() * 0.3, 0.025);
      } else if (this.mode === 'candy') {
        // Delicate translucent pentatonic drop overtone (steps gracefully on fast sweeps!)
        const delta = now - this.lastPopTime;
        if (delta < 0.24) {
          this.noteCursor = (this.noteCursor + 1) % CANDY_NOTES.length;
        } else {
          this.noteCursor = Math.floor(Math.random() * CANDY_NOTES.length);
        }
        this.lastPopTime = now;

        const baseNote = CANDY_NOTES[this.noteCursor] * (0.85 + pitchScale * 0.16);
        const chime = ctx.createOscillator();
        const chimeGain = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(baseNote, now);
        chime.frequency.exponentialRampToValueAtTime(baseNote * 1.015, now + 0.09);

        chimeGain.gain.setValueAtTime(0.0001, now);
        chimeGain.gain.linearRampToValueAtTime((isSparkle ? 0.16 : 0.095) * vol, now + 0.005);
        chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + (isSparkle ? 0.26 : 0.14));

        chime.connect(chimeGain);
        chimeGain.connect(out);
        chime.start(now);
        chime.stop(now + (isSparkle ? 0.28 : 0.16));

        if (isSparkle) {
          // Soft airy fifth shimmer for pearl candy bubbles
          const sh = ctx.createOscillator();
          const shGain = ctx.createGain();
          sh.type = 'sine';
          sh.frequency.setValueAtTime(baseNote * 1.5, now + 0.018);
          shGain.gain.setValueAtTime(0.0001, now + 0.018);
          shGain.gain.linearRampToValueAtTime(0.09 * vol, now + 0.032);
          shGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
          sh.connect(shGain);
          shGain.connect(out);
          sh.start(now + 0.018);
          sh.stop(now + 0.36);
        }
      } else if (this.mode === 'jelly') {
        // Bouncy upward liquid water-drop bloop right after the pop!
        const bloop = ctx.createOscillator();
        const bloopGain = ctx.createGain();
        bloop.type = 'sine';
        const f0 = 330 * p;
        const f1 = (isSparkle ? 1240 : 880) * p;
        bloop.frequency.setValueAtTime(f0, now + 0.003);
        bloop.frequency.exponentialRampToValueAtTime(f1, now + 0.068);

        bloopGain.gain.setValueAtTime(0.0001, now + 0.003);
        bloopGain.gain.linearRampToValueAtTime(0.20 * vol, now + 0.012);
        bloopGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

        bloop.connect(bloopGain);
        bloopGain.connect(out);
        bloop.start(now + 0.003);
        bloop.stop(now + 0.11);
      }
    }

    /** Soft elastic film squish when pressing down or squeezing a bubble */
    playSqueeze({ pan = 0, pitchScale = 1.0 } = {}) {
      if (this.mode === 'mute') return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const out = this._createOutputBus(pan);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(340 * pitchScale, now + 0.055);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    /** Gentle crinkled plastic rustle when poking an already-popped dimple */
    playCrinkle({ pan = 0 } = {}) {
      if (this.mode === 'mute') return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const out = this._createOutputBus(pan);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 + Math.random() * 1800, now);
      bp.Q.setValueAtTime(3.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(now, Math.random() * 0.35, 0.05);
    }

    /** Perforated plastic sheet tear + fresh sheet unroll whoosh */
    playSheetSwap() {
      if (this.mode === 'mute') return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const out = this.compressor;

      // Filtered sweeping rustle
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(900, now + 0.34);
      bp.Q.setValueAtTime(1.4, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.20, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(now, 0.05, 0.38);
    }

    /** Warm dreamy windchime arpeggio when an entire sheet is finished */
    playSheetComplete() {
      if (this.mode === 'mute') return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      if (this.mode === 'real') {
        // Pure real mode: keep it authentic without musical chimes
        return;
      }

      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        const t = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

        osc.connect(g);
        g.connect(this.compressor);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }
  }

  global.BubbleAudioEngine = BubbleAudioEngine;
})(window);
