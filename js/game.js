// High-DPI Tactile Candy Bubble-Wrap Simulator
// Staggered honeycomb bubble layout, translucent Fresnel dome shading,
// membrane spring physics, crinkled popped dimples, squeeze/sweep modes & sheet swap.
(function (global) {
  'use strict';

  const { THEMES, BUBBLE_SIZES } = global.BubbleThemes;
  const AudioEngine = global.BubbleAudioEngine;

  const SOUND_MODES = [
    { id: 'candy', label: '糖果音' },
    { id: 'real',  label: '真实音' },
    { id: 'jelly', label: '果冻音' },
    { id: 'mute',  label: '静音' }
  ];

  const SOUND_ICONS = {
    candy: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14.5V6.5l7-2v8"/><circle cx="6.5" cy="14.5" r="2.2"/><circle cx="13.5" cy="12.5" r="2.2"/></svg>',
    real:  '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8v4h3l4 3.2V4.8L6.5 8h-3Z"/><path d="M13.5 7.2a4 4 0 0 1 0 5.6"/><path d="M15.8 5a7 7 0 0 1 0 10"/></svg>',
    jelly: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.2c2.8 3.6 5.2 6.3 5.2 9A5.2 5.2 0 1 1 4.8 12.2c0-2.7 2.4-5.4 5.2-9Z"/><path d="M8.2 12.8a2.3 2.3 0 0 0 2.1 1.6"/></svg>',
    mute:  '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8v4h3l4 3.2V4.8L6.5 8h-3Z"/><path d="M13.5 7.8l4 4.4M17.5 7.8l-4 4.4"/></svg>'
  };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(t) {
    const c1 = 1.35;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function loadPref(key, fallback) {
    try {
      const val = global.localStorage.getItem('bubblepop_' + key);
      return val !== null ? val : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function savePref(key, val) {
    try {
      global.localStorage.setItem('bubblepop_' + key, val);
    } catch (_) {}
  }

  class BubbleWrapApp {
    constructor() {
      this.canvas = document.getElementById('bubble-canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: true });
      this.hintEl = document.getElementById('soft-hint');
      this.toastEl = document.getElementById('whisper-toast');
      this.dockEl = document.querySelector('.control-dock');
      this.soundBtn = document.getElementById('sound-btn');
      this.soundIconEl = document.getElementById('sound-icon');
      this.soundLabelEl = document.getElementById('sound-label');
      this.wringBtn = document.getElementById('wring-btn');
      this.freshBtn = document.getElementById('fresh-btn');

      this.audio = new AudioEngine();

      // Restored user preferences
      const savedTheme = loadPref('theme', 'macaron');
      const savedSize = loadPref('size', 'medium');
      const savedFeel = loadPref('feel', 'tap');
      const savedSound = loadPref('sound', 'candy');

      this.themeId = THEMES[savedTheme] ? savedTheme : 'macaron';
      this.sizeId = BUBBLE_SIZES[savedSize] ? savedSize : 'medium';
      this.feelMode = savedFeel === 'squeeze' ? 'squeeze' : 'tap';
      this.soundIdx = Math.max(0, SOUND_MODES.findIndex((s) => s.id === savedSound));

      // Viewport & DPI
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2.5);

      // Sheet layout geometry
      this.sheet = { x: 0, y: 0, w: 0, h: 0, r: 24, padX: 26, padY: 30 };
      this.bubbles = [];
      this.particles = [];
      this.rings = [];
      this.intactCount = 0;

      // Sheet animation states
      this.enterAnim = 1;       // 0..1 fresh sheet roll-in
      this.exitSheet = null;    // Ghost snapshot of outgoing sheet
      this.wringState = null;   // Active wring/twist animation
      this.autoSwapTimer = null;

      // Interactive pointer tracking (multi-touch ready)
      this.pointers = new Map();
      this.hoverBubble = null;
      this.lightPos = { x: 0.3, y: 0.25, tx: 0.3, ty: 0.25 };
      this.totalPoppedSession = 0;
      this.lastVibeAt = 0;
      this.toastTimer = null;
      this.quietTimer = null;

      // Animation loop
      this.lastFrameTime = performance.now();
      this.elapsed = 0;

      this._initUI();
      this.applyTheme(this.themeId, false);
      this.applySoundMode(this.soundIdx, false);
      this._resizeAndRebuild(false);
      this._bindEvents();
      this._loop(performance.now());
    }

    get theme() {
      return THEMES[this.themeId];
    }

    get sizeCfg() {
      return BUBBLE_SIZES[this.sizeId];
    }

    _initUI() {
      // Sync active swatch
      document.querySelectorAll('.swatch-btn').forEach((btn) => {
        const active = btn.dataset.theme === this.themeId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });

      // Sync active size
      document.querySelectorAll('[data-size]').forEach((btn) => {
        const active = btn.dataset.size === this.sizeId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });

      // Sync active feel mode
      document.querySelectorAll('[data-feel]').forEach((btn) => {
        const active = btn.dataset.feel === this.feelMode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    }

    applyTheme(themeId, persist = true) {
      if (!THEMES[themeId]) return;
      this.themeId = themeId;
      if (persist) savePref('theme', themeId);

      const t = THEMES[themeId];
      const root = document.documentElement.style;
      root.setProperty('--bg-top', t.css.bgTop);
      root.setProperty('--bg-bottom', t.css.bgBottom);
      root.setProperty('--blob-1', t.css.blob1);
      root.setProperty('--blob-2', t.css.blob2);
      root.setProperty('--blob-3', t.css.blob3);
      root.setProperty('--text-main', t.css.textMain);
      root.setProperty('--text-muted', t.css.textMuted);
      root.setProperty('--accent-color', t.css.accentColor);
      root.setProperty('--accent-soft-bg', t.css.accentSoftBg);
      root.setProperty('--accent-primary-bg', t.css.accentPrimaryBg);

      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', t.css.bgTop);

      document.querySelectorAll('.swatch-btn').forEach((btn) => {
        const active = btn.dataset.theme === themeId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });

      // Gently bounce intact bubbles when changing flavor
      if (persist) {
        for (let i = 0; i < this.bubbles.length; i++) {
          const b = this.bubbles[i];
          if (b.state === 'intact') {
            b.wobbleVel += (Math.random() - 0.5) * 1.4;
          }
        }
      }
    }

    applySoundMode(idx, notify = true) {
      this.soundIdx = ((idx % SOUND_MODES.length) + SOUND_MODES.length) % SOUND_MODES.length;
      const modeObj = SOUND_MODES[this.soundIdx];
      this.audio.setMode(modeObj.id);
      savePref('sound', modeObj.id);

      this.soundIconEl.innerHTML = SOUND_ICONS[modeObj.id];
      this.soundLabelEl.textContent = modeObj.label;

      if (notify && modeObj.id !== 'mute') {
        this.audio.playPop({ pan: 0, pitchScale: this.sizeCfg.pitchScale, intensity: 0.78 });
      }
    }

    showWhisper(text, duration = 1800) {
      if (!this.toastEl) return;
      clearTimeout(this.toastTimer);
      this.toastEl.textContent = text;
      this.toastEl.classList.add('is-visible');
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('is-visible');
      }, duration);
    }

    _vibrate(ms) {
      const now = performance.now();
      if (now - this.lastVibeAt < 24) return;
      this.lastVibeAt = now;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(ms);
        } catch (_) {}
      }
    }

    _markActivePopping() {
      if (this.dockEl) {
        this.dockEl.classList.add('is-quiet');
        clearTimeout(this.quietTimer);
        this.quietTimer = setTimeout(() => {
          this.dockEl.classList.remove('is-quiet');
        }, 1600);
      }
    }

    _resizeAndRebuild(animateEnter = false) {
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2.5);

      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';

      this._buildSheet(animateEnter);
    }

    _buildSheet(animateEnter = true) {
      clearTimeout(this.autoSwapTimer);
      this.autoSwapTimer = null;
      this.wringState = null;
      this.pointers.clear();
      this.hoverBubble = null;

      const isCompact = this.width <= 780;
      const topSafe = isCompact ? 68 : 74;
      const bottomSafe = isCompact ? 124 : 92;
      const sideSafe = isCompact ? 16 : 36;

      const availW = Math.max(240, Math.min(1040, this.width - sideSafe * 2));
      const availH = Math.max(260, Math.min(680, this.height - topSafe - bottomSafe));

      const cfg = this.sizeCfg;
      const baseR = isCompact ? cfg.radiusMobile : cfg.radiusDesktop;
      const pitchX = baseR * 2 + cfg.gap;
      const pitchY = pitchX * 0.8660254; // Hexagonal packing (sin 60 deg)

      const marginX = Math.max(20, Math.round(baseR * 0.85));
      const marginTop = Math.max(28, Math.round(baseR * 1.05)); // Extra room for top tear perforation
      const marginBottom = Math.max(22, Math.round(baseR * 0.85));

      const innerW = availW - marginX * 2;
      const innerH = availH - marginTop - marginBottom;

      // Odd rows are shifted by +0.5 * pitchX, so reserve half a pitch width
      const cols = Math.max(4, Math.floor((innerW - baseR * 2 - pitchX * 0.5) / pitchX) + 1);
      const rows = Math.max(4, Math.floor((innerH - baseR * 2) / pitchY) + 1);

      const gridW = (cols - 1) * pitchX + pitchX * 0.5 + baseR * 2;
      const gridH = (rows - 1) * pitchY + baseR * 2;

      const sheetW = Math.round(gridW + marginX * 2);
      const sheetH = Math.round(gridH + marginTop + marginBottom);

      const centerY = topSafe + (this.height - topSafe - bottomSafe) * 0.5;
      this.sheet = {
        x: Math.round((this.width - sheetW) * 0.5),
        y: Math.round(centerY - sheetH * 0.5),
        w: sheetW,
        h: sheetH,
        r: isCompact ? 18 : 24,
        perfY: 13
      };

      const startX = this.sheet.x + (sheetW - gridW) * 0.5 + baseR;
      const startY = this.sheet.y + marginTop + baseR;

      const bubbles = [];
      let id = 0;

      // Smooth diagonal-wave candy color distribution with subtle organic randomness
      const paletteCount = 6;
      const colorPhase = Math.floor(Math.random() * paletteCount);

      for (let row = 0; row < rows; row++) {
        const isOdd = row % 2 === 1;
        const rowCols = isOdd ? cols : cols;
        const offsetX = isOdd ? pitchX * 0.5 : 0;

        for (let col = 0; col < rowCols; col++) {
          const bx = startX + col * pitchX + offsetX;
          const by = startY + row * pitchY;

          // Harmonious soft diagonal gradient + subtle playful variety
          const waveIdx = (Math.floor((row * 0.7 + col * 0.65)) + colorPhase + (Math.random() < 0.28 ? 1 : 0)) % 12;

          // Pre-generate organic crinkle lines for popped state
          const creases = [];
          const creaseCount = 4 + Math.floor(Math.random() * 3);
          const baseAngle = Math.random() * Math.PI * 2;
          for (let c = 0; c < creaseCount; c++) {
            const ang = baseAngle + (c / creaseCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
            creases.push({
              ang,
              r0: 0.16 + Math.random() * 0.2,
              r1: 0.58 + Math.random() * 0.28,
              bend: (Math.random() - 0.5) * 0.32
            });
          }

          bubbles.push({
            id: id++,
            row,
            col,
            x: bx,
            y: by,
            r: baseR,
            colorSeed: waveIdx,
            state: 'intact',       // 'intact' | 'popped'
            isSparkle: Math.random() < 0.065,
            sparklePhase: Math.random() * Math.PI * 2,
            pressure: 0,           // 0..1 active press deformation
            squeezeMs: 0,
            wobble: 0,             // radial spring displacement
            wobbleVel: 0,
            hover: 0,
            popAge: 0,             // seconds since popped
            crinkleBounce: 0,
            crinkleVel: 0,
            tearAngle: Math.random() * Math.PI * 2,
            creases,
            enterDelay: ((row / Math.max(1, rows)) + (col / Math.max(1, rowCols))) * 0.48
          });
        }
      }

      this.bubbles = bubbles;
      this.intactCount = bubbles.length;
      this.enterAnim = animateEnter ? 0 : 1;
    }

    swapFreshSheet(reason = 'manual') {
      clearTimeout(this.autoSwapTimer);
      this.autoSwapTimer = null;

      // Capture lightweight visual snapshot of outgoing sheet so it peels away gracefully
      if (this.bubbles.length > 0) {
        this.exitSheet = {
          sheet: { ...this.sheet },
          bubbles: this.bubbles.map((b) => ({
            id: b.id,
            x: b.x,
            y: b.y,
            r: b.r,
            colorSeed: b.colorSeed,
            state: b.state,
            isSparkle: b.isSparkle,
            sparklePhase: b.sparklePhase,
            wobble: 0,
            pressure: 0,
            hover: 0,
            crinkleBounce: 0,
            tearAngle: b.tearAngle,
            creases: b.creases
          })),
          themeId: this.themeId,
          progress: 0
        };
      }

      this.audio.playSheetSwap();
      this._buildSheet(true);

      if (reason === 'auto') {
        this.showWhisper('一整张捏完啦 · 换上新的一张 ✨', 2100);
      }
    }

    triggerWring() {
      if (this.wringState) return;
      const intact = this.bubbles.filter((b) => b.state === 'intact');
      if (intact.length === 0) {
        this.swapFreshSheet('manual');
        return;
      }

      this.audio.ensureContext();
      this._markActivePopping();

      // Sort bubbles diagonally like twisting a sheet from top-left to bottom-right
      const sorted = intact.slice().sort((a, b) => {
        const da = (a.x + a.y * 0.85) + (Math.random() - 0.5) * 90;
        const db = (b.x + b.y * 0.85) + (Math.random() - 0.5) * 90;
        return da - db;
      });

      const totalDuration = clamp(sorted.length * 14, 340, 820);
      const schedule = sorted.map((b, i) => ({
        bubble: b,
        fireAt: (i / Math.max(1, sorted.length - 1)) * totalDuration + Math.random() * 24,
        fired: false
      }));

      this.wringState = {
        elapsed: 0,
        duration: totalDuration + 240,
        schedule
      };
    }

    _hitTest(px, py) {
      // Quick bounds check against sheet
      const s = this.sheet;
      if (px < s.x - 16 || px > s.x + s.w + 16 || py < s.y - 16 || py > s.y + s.h + 16) {
        return null;
      }

      let best = null;
      let bestDistSq = Infinity;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        const dx = px - b.x;
        const dy = py - b.y;
        const hitR = b.r * 1.06;
        const dSq = dx * dx + dy * dy;
        if (dSq <= hitR * hitR && dSq < bestDistSq) {
          best = b;
          bestDistSq = dSq;
        }
      }
      return best;
    }

    _popBubble(b, intensity = 1.0) {
      if (!b || b.state !== 'intact') return;

      b.state = 'popped';
      b.pressure = 0;
      b.squeezeMs = 0;
      b.popAge = 0;
      b.crinkleBounce = 0.35;
      b.crinkleVel = -3.8;
      this.intactCount = Math.max(0, this.intactCount - 1);
      this.totalPoppedSession++;

      if (this.totalPoppedSession === 3 && this.hintEl) {
        this.hintEl.classList.add('is-hidden');
      }

      this._markActivePopping();

      // Stereo pan based on horizontal position on sheet
      const pan = clamp(((b.x - this.sheet.x) / Math.max(1, this.sheet.w)) * 2 - 1, -0.7, 0.7);
      this.audio.playPop({
        pan,
        pitchScale: this.sizeCfg.pitchScale,
        isSparkle: b.isSparkle,
        intensity
      });

      this._vibrate(intensity > 1.08 ? 14 : 8);

      // Propagate tactile membrane ripple to neighboring bubbles!
      const rippleRange = b.r * 3.4;
      const rippleRangeSq = rippleRange * rippleRange;
      for (let i = 0; i < this.bubbles.length; i++) {
        const other = this.bubbles[i];
        if (other === b || other.state !== 'intact') continue;
        const dx = other.x - b.x;
        const dy = other.y - b.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < rippleRangeSq) {
          const factor = 1 - Math.sqrt(dSq) / rippleRange;
          other.wobbleVel += (2.4 + Math.random() * 1.1) * factor * intensity;
        }
      }

      // Spawn soft air-puff ring & glossy candy micro-particles
      this._spawnPopEffects(b, intensity);

      // Auto swap when the entire sheet is popped
      if (this.intactCount === 0 && !this.autoSwapTimer) {
        this.audio.playSheetComplete();
        this._spawnSheetFinishBreeze();
        this.autoSwapTimer = setTimeout(() => {
          this.swapFreshSheet('auto');
        }, 920);
      }
    }

    _pokePoppedBubble(b) {
      if (!b || b.state !== 'popped') return;
      b.crinkleBounce = 0.28;
      b.crinkleVel = -2.4;
      const pan = clamp(((b.x - this.sheet.x) / Math.max(1, this.sheet.w)) * 2 - 1, -0.7, 0.7);
      this.audio.playCrinkle({ pan });
    }

    _getBubbleHSL(b, themeObj) {
      const palette = themeObj.bubbles;
      return palette[b.colorSeed % palette.length];
    }

    _spawnPopEffects(b, intensity) {
      const hsl = this._getBubbleHSL(b, this.theme);

      // Crisp translucent air-puff ring
      this.rings.push({
        x: b.x,
        y: b.y,
        r: b.r * 0.82,
        maxR: b.r * (b.isSparkle ? 2.15 : 1.72) * Math.sqrt(intensity),
        age: 0,
        life: b.isSparkle ? 0.34 : 0.24,
        hue: hsl.h,
        sat: hsl.s,
        light: hsl.l,
        isClear: !!this.theme.isCrystalClear
      });

      // Light, joyful glossy droplets & micro-sparkles
      const count = b.isSparkle ? 12 : 7;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.65;
        const speed = (65 + Math.random() * 125) * (b.r / 29) * intensity;
        const isStar = b.isSparkle && i % 2 === 0;
        this.particles.push({
          x: b.x + Math.cos(ang) * b.r * 0.45,
          y: b.y + Math.sin(ang) * b.r * 0.45,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 18,
          size: isStar ? 4.2 + Math.random() * 3.5 : 2.2 + Math.random() * 3.4,
          age: 0,
          life: isStar ? 0.55 + Math.random() * 0.25 : 0.32 + Math.random() * 0.2,
          hue: hsl.h,
          sat: hsl.s,
          light: Math.min(94, hsl.l + 8),
          isStar,
          isClear: !!this.theme.isCrystalClear,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 6
        });
      }
    }

    _spawnSheetFinishBreeze() {
      const s = this.sheet;
      const palette = this.theme.bubbles;
      for (let i = 0; i < 24; i++) {
        const hsl = palette[i % palette.length];
        this.particles.push({
          x: s.x + Math.random() * s.w,
          y: s.y + s.h * (0.2 + Math.random() * 0.7),
          vx: (Math.random() - 0.5) * 42,
          vy: -45 - Math.random() * 75,
          size: 3.5 + Math.random() * 4.5,
          age: 0,
          life: 0.75 + Math.random() * 0.45,
          hue: hsl.h,
          sat: hsl.s,
          light: Math.min(94, hsl.l + 8),
          isStar: i % 2 === 0,
          isClear: !!this.theme.isCrystalClear,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 4
        });
      }
    }

    _bindEvents() {
      // Canvas Pointer Events (Unified Mouse + Multi-Touch)
      this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
      this.canvas.addEventListener('pointermove', (e) => this._onPointerMove(e));
      global.addEventListener('pointerup', (e) => this._onPointerUp(e));
      global.addEventListener('pointercancel', (e) => this._onPointerUp(e));

      // Theme swatches
      document.querySelectorAll('.swatch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.applyTheme(btn.dataset.theme, true);
        });
      });

      // Bubble size selector
      document.querySelectorAll('[data-size]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextSize = btn.dataset.size;
          if (!BUBBLE_SIZES[nextSize] || nextSize === this.sizeId) return;
          this.sizeId = nextSize;
          savePref('size', nextSize);
          document.querySelectorAll('[data-size]').forEach((b) => {
            const active = b.dataset.size === nextSize;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-checked', String(active));
          });
          this.swapFreshSheet('size');
        });
      });

      // Tactile feel mode selector
      document.querySelectorAll('[data-feel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextFeel = btn.dataset.feel;
          if (nextFeel === this.feelMode) return;
          this.feelMode = nextFeel;
          savePref('feel', nextFeel);
          document.querySelectorAll('[data-feel]').forEach((b) => {
            const active = b.dataset.feel === nextFeel;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-checked', String(active));
          });
          if (nextFeel === 'squeeze') {
            this.showWhisper('蓄力模式：按住泡泡感受鼓胀阻力，撑到极限啵一声爆开', 2400);
          } else {
            this.showWhisper('轻捏模式：点一下或手指滑过，顺滑连爆', 1900);
          }
        });
      });

      // Sound style cycle
      this.soundBtn.addEventListener('click', () => {
        this.applySoundMode(this.soundIdx + 1, true);
      });

      // Wring / twist button
      this.wringBtn.addEventListener('click', () => {
        this.triggerWring();
      });

      // Fresh sheet button
      this.freshBtn.addEventListener('click', () => {
        this.swapFreshSheet('manual');
      });

      // Keyboard shortcuts (desktop convenience)
      global.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'Space' || e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          this.swapFreshSheet('manual');
        } else if (e.key === 'w' || e.key === 'W') {
          this.triggerWring();
        } else if (e.key === 'm' || e.key === 'M') {
          if (SOUND_MODES[this.soundIdx].id === 'mute') {
            this.applySoundMode(0, true);
          } else {
            this.applySoundMode(SOUND_MODES.length - 1, false);
          }
        }
      });

      // Responsive resize (debounced)
      let resizeTimer = null;
      global.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          this._resizeAndRebuild(false);
        }, 120);
      });
    }

    _canvasPoint(e) {
      const rect = this.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    _onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      this.audio.ensureContext();
      this.canvas.classList.add('is-pressing');

      const pt = this._canvasPoint(e);
      this.lightPos.tx = clamp(pt.x / Math.max(1, this.width), 0.1, 0.9);
      this.lightPos.ty = clamp(pt.y / Math.max(1, this.height), 0.1, 0.9);

      const hit = this._hitTest(pt.x, pt.y);
      const pState = {
        id: e.pointerId,
        x: pt.x,
        y: pt.y,
        bubble: hit,
        lastCrinkled: null
      };
      this.pointers.set(e.pointerId, pState);

      if (!hit) return;

      if (hit.state === 'intact') {
        if (this.feelMode === 'tap') {
          this._popBubble(hit, 1.0);
          pState.bubble = null;
        } else {
          // Squeeze mode: begin pressurizing the bubble!
          hit.pressure = Math.max(hit.pressure, 0.18);
          const pan = clamp(((hit.x - this.sheet.x) / Math.max(1, this.sheet.w)) * 2 - 1, -0.7, 0.7);
          this.audio.playSqueeze({ pan, pitchScale: this.sizeCfg.pitchScale });
        }
      } else {
        this._pokePoppedBubble(hit);
        pState.lastCrinkled = hit;
      }
    }

    _onPointerMove(e) {
      const pt = this._canvasPoint(e);
      this.lightPos.tx = clamp(pt.x / Math.max(1, this.width), 0.1, 0.9);
      this.lightPos.ty = clamp(pt.y / Math.max(1, this.height), 0.1, 0.9);

      const pState = this.pointers.get(e.pointerId);
      if (!pState) {
        // Desktop hover tracking
        if (e.pointerType === 'mouse') {
          this.hoverBubble = this._hitTest(pt.x, pt.y);
        }
        return;
      }

      // Interpolate along pointer path so fast swipes smoothly pop every bubble touched!
      const dx = pt.x - pState.x;
      const dy = pt.y - pState.y;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(8, this.sizeCfg.radiusMobile * 0.55);
      const steps = Math.max(1, Math.ceil(dist / step));

      for (let s = 1; s <= steps; s++) {
        const sx = pState.x + (dx * s) / steps;
        const sy = pState.y + (dy * s) / steps;
        const hit = this._hitTest(sx, sy);

        if (this.feelMode === 'tap') {
          if (hit && hit.state === 'intact') {
            const speedBoost = clamp(0.95 + dist * 0.004, 0.95, 1.15);
            this._popBubble(hit, speedBoost);
          } else if (hit && hit.state === 'popped' && hit !== pState.lastCrinkled) {
            // Subtle quiet crinkle when dragging over already-popped area
            if (Math.random() < 0.45) {
              this._pokePoppedBubble(hit);
            }
            pState.lastCrinkled = hit;
          }
        } else {
          // Squeeze mode: if pointer leaves currently squeezed bubble, let it spring back
          if (pState.bubble && pState.bubble !== hit) {
            const prev = pState.bubble;
            if (prev.state === 'intact' && prev.pressure > 0.05) {
              prev.wobbleVel += prev.pressure * 4.5;
            }
            prev.pressure = 0;
            prev.squeezeMs = 0;
            pState.bubble = null;
          }
          if (hit && hit.state === 'intact' && pState.bubble !== hit) {
            pState.bubble = hit;
            hit.pressure = Math.max(hit.pressure, 0.14);
            const pan = clamp(((hit.x - this.sheet.x) / Math.max(1, this.sheet.w)) * 2 - 1, -0.7, 0.7);
            this.audio.playSqueeze({ pan, pitchScale: this.sizeCfg.pitchScale });
          }
        }
      }

      pState.x = pt.x;
      pState.y = pt.y;
    }

    _onPointerUp(e) {
      const pState = this.pointers.get(e.pointerId);
      if (pState) {
        if (pState.bubble && pState.bubble.state === 'intact' && pState.bubble.pressure > 0.04) {
          // Released mid-squeeze -> elastic spring bounce!
          pState.bubble.wobbleVel += pState.bubble.pressure * 5.2;
          pState.bubble.pressure = 0;
          pState.bubble.squeezeMs = 0;
        }
        this.pointers.delete(e.pointerId);
      }
      if (this.pointers.size === 0) {
        this.canvas.classList.remove('is-pressing');
      }
    }

    _update(dt) {
      this.elapsed += dt;

      // Smooth specular light parallax
      this.lightPos.x = lerp(this.lightPos.x, this.lightPos.tx, Math.min(1, dt * 5));
      this.lightPos.y = lerp(this.lightPos.y, this.lightPos.ty, Math.min(1, dt * 5));

      // Fresh sheet entry roll-in
      if (this.enterAnim < 1) {
        this.enterAnim = Math.min(1, this.enterAnim + dt * 2.4);
      }

      // Outgoing sheet peel-away animation
      if (this.exitSheet) {
        this.exitSheet.progress += dt * 2.35;
        if (this.exitSheet.progress >= 1) {
          this.exitSheet = null;
        }
      }

      // Active wring/twist cascade
      if (this.wringState) {
        this.wringState.elapsed += dt * 1000;
        const sched = this.wringState.schedule;
        for (let i = 0; i < sched.length; i++) {
          const item = sched[i];
          if (!item.fired && this.wringState.elapsed >= item.fireAt) {
            item.fired = true;
            if (item.bubble.state === 'intact') {
              this._popBubble(item.bubble, 0.92 + Math.random() * 0.25);
            }
          }
        }
        if (this.wringState.elapsed >= this.wringState.duration) {
          this.wringState = null;
        }
      }

      // Active squeeze pointers
      if (this.feelMode === 'squeeze' && this.pointers.size > 0) {
        const targetMs = this.sizeCfg.squeezeMs;
        this.pointers.forEach((pState) => {
          const b = pState.bubble;
          if (!b || b.state !== 'intact') return;
          b.squeezeMs += dt * 1000;
          b.pressure = clamp(0.16 + (b.squeezeMs / targetMs) * 0.84, 0, 1);
          if (b.squeezeMs >= targetMs) {
            this._popBubble(b, 1.2);
            pState.bubble = null;
          }
        });
      }

      // Per-bubble spring physics
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];

        if (b.state === 'intact') {
          // Damped spring wobble
          const force = -260 * b.wobble - 15 * b.wobbleVel;
          b.wobbleVel += force * dt;
          b.wobble += b.wobbleVel * dt;
          if (Math.abs(b.wobble) < 0.0004 && Math.abs(b.wobbleVel) < 0.0004) {
            b.wobble = 0;
            b.wobbleVel = 0;
          }

          // Smooth hover
          const targetHover = b === this.hoverBubble ? 1 : 0;
          b.hover = lerp(b.hover, targetHover, Math.min(1, dt * 14));
        } else {
          b.popAge += dt;
          // Popped dimple micro-crinkle spring
          const f = -240 * b.crinkleBounce - 18 * b.crinkleVel;
          b.crinkleVel += f * dt;
          b.crinkleBounce += b.crinkleVel * dt;
          if (Math.abs(b.crinkleBounce) < 0.0005 && Math.abs(b.crinkleVel) < 0.0005) {
            b.crinkleBounce = 0;
            b.crinkleVel = 0;
          }
        }
      }

      // Expanding air-puff rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.age += dt;
        if (r.age >= r.life) {
          this.rings.splice(i, 1);
        }
      }

      // Glossy pop droplets & stars
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy = p.vy * Math.pow(0.14, dt) + (p.isStar ? -12 : 95) * dt;
        p.rot += p.rotSpeed * dt;
      }
    }

    _drawRoundedRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    _drawSheetBase(ctx, s, themeObj) {
      const sh = themeObj.sheet;

      ctx.save();

      // Soft desk drop shadow beneath the plastic film
      ctx.shadowColor = sh.shadow;
      ctx.shadowBlur = 34;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 16;

      this._drawRoundedRectPath(ctx, s.x, s.y, s.w, s.h, s.r);
      const sheetGrad = ctx.createLinearGradient(s.x, s.y, s.x + s.w * 0.4, s.y + s.h);
      sheetGrad.addColorStop(0, sh.fillTop);
      sheetGrad.addColorStop(1, sh.fillBottom);
      ctx.fillStyle = sheetGrad;
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Clip inside sheet for sheen, sealed edge margin & top tear perforation
      ctx.save();
      this._drawRoundedRectPath(ctx, s.x, s.y, s.w, s.h, s.r);
      ctx.clip();

      // Dynamic glossy plastic sheen tracking light gently
      const sheenX = s.x + s.w * (0.15 + this.lightPos.x * 0.7);
      const sheenGrad = ctx.createLinearGradient(sheenX - s.w * 0.45, s.y, sheenX + s.w * 0.45, s.y + s.h);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(0.46, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(0.52, sh.sheen);
      sheenGrad.addColorStop(0.60, 'rgba(255, 255, 255, 0)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Subtle heat-sealed side strips (real roll-film detail)
      const stripW = 9;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(s.x, s.y, stripW, s.h);
      ctx.fillRect(s.x + s.w - stripW, s.y, stripW, s.h);

      // Top serrated tear-off perforation line (虚线撕口 + 两侧小撕角)
      const perfY = s.y + (s.perfY || 13);
      ctx.strokeStyle = sh.perfColor;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4.5, 5.5]);
      ctx.beginPath();
      ctx.moveTo(s.x + 12, perfY);
      ctx.lineTo(s.x + s.w - 12, perfY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny authentic tear-starter notches at left & right edges of perforation
      ctx.fillStyle = sh.perfColor;
      ctx.beginPath();
      ctx.moveTo(s.x, perfY - 3.5);
      ctx.lineTo(s.x + 6, perfY);
      ctx.lineTo(s.x, perfY + 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s.x + s.w, perfY - 3.5);
      ctx.lineTo(s.x + s.w - 6, perfY);
      ctx.lineTo(s.x + s.w, perfY + 3.5);
      ctx.closePath();
      ctx.fill();

      // Subtle inner specular top highlight rim
      ctx.strokeStyle = sh.innerGlow;
      ctx.lineWidth = 2;
      this._drawRoundedRectPath(ctx, s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3, s.r - 1);
      ctx.stroke();

      ctx.restore();

      // Crisp translucent outer film border
      this._drawRoundedRectPath(ctx, s.x, s.y, s.w, s.h, s.r);
      ctx.strokeStyle = sh.border;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }

    _drawIntactBubble(ctx, b, themeObj, scaleFactor = 1) {
      const hsl = this._getBubbleHSL(b, themeObj);
      const isClear = !!themeObj.isCrystalClear;

      // Dynamic elastic squish + spring wobble + high-pressure tremble
      const press = b.pressure || 0;
      const hoverBoost = (b.hover || 0) * 0.025;
      const wobble = b.wobble || 0;
      const wobbleScale = 1 + wobble * 0.075 + press * 0.085 + hoverBoost;
      const r = b.r * wobbleScale * scaleFactor;
      if (!Number.isFinite(r) || r <= 1) return;

      let jitterX = 0;
      let jitterY = 0;
      if (press > 0.35) {
        const amp = (press - 0.35) * 1.8;
        const bid = b.id || 0;
        jitterX = Math.sin(this.elapsed * 78 + bid) * amp;
        jitterY = Math.cos(this.elapsed * 69 + bid * 1.7) * amp;
      }

      const cx = b.x + jitterX;
      const cy = b.y + jitterY;

      // 1. Heat-sealed flange ring where the bubble joins the base film
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.045, 0, Math.PI * 2);
      ctx.strokeStyle = isClear
        ? 'rgba(180, 194, 210, 0.34)'
        : `hsla(${hsl.h}, ${Math.max(20, hsl.s - 20)}%, ${Math.max(55, hsl.l - 12)}%, 0.24)`;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 2. Soft drop shadow cast onto the plastic sheet beneath the dome
      const shadowShift = (1 - press * 0.65);
      ctx.beginPath();
      ctx.arc(cx + r * 0.08 * shadowShift, cy + r * 0.14 * shadowShift, r * 0.96, 0, Math.PI * 2);
      ctx.fillStyle = isClear
        ? `rgba(116, 126, 140, ${0.13 * shadowShift})`
        : `hsla(${hsl.h}, ${Math.max(22, hsl.s - 30)}%, 46%, ${0.14 * shadowShift})`;
      ctx.fill();

      // 3. Translucent air-filled jelly dome body (Fresnel refraction gradient: clear center, tinted rim)
      const lightShiftX = (this.lightPos.x - 0.5) * r * 0.22;
      const lightShiftY = (this.lightPos.y - 0.5) * r * 0.22;
      const gx = cx - r * 0.22 + lightShiftX;
      const gy = cy - r * 0.24 + lightShiftY;

      const domeGrad = ctx.createRadialGradient(gx, gy, r * 0.06, cx, cy, r);
      if (isClear) {
        domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
        domeGrad.addColorStop(0.32, 'rgba(246, 251, 255, 0.20)');
        domeGrad.addColorStop(0.74, 'rgba(210, 224, 240, 0.28)');
        domeGrad.addColorStop(0.93, 'rgba(170, 190, 212, 0.44)');
        domeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.58)');
      } else {
        const a = themeObj.jellyAlpha + press * 0.12;
        const rimA = themeObj.rimAlpha + press * 0.12;
        domeGrad.addColorStop(0, `hsla(${hsl.h}, ${hsl.s}%, 97%, ${a * 0.72})`);
        domeGrad.addColorStop(0.30, `hsla(${hsl.h}, ${hsl.s}%, ${Math.min(93, hsl.l + 10)}%, ${a * 0.44})`);
        domeGrad.addColorStop(0.74, `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${a * 0.88})`);
        domeGrad.addColorStop(0.93, `hsla(${hsl.h}, ${Math.min(98, hsl.s + 6)}%, ${hsl.l - 10}%, ${rimA})`);
        domeGrad.addColorStop(1, `hsla(${hsl.h}, ${hsl.s}%, 96%, 0.55)`);
      }

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = domeGrad;
      ctx.fill();

      // 4. Bottom-right internal caustic bounce glow (key to translucent jelly look!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
      ctx.clip();

      const causticGrad = ctx.createRadialGradient(
        cx + r * 0.34, cy + r * 0.38, r * 0.05,
        cx + r * 0.28, cy + r * 0.32, r * 0.72
      );
      causticGrad.addColorStop(0, isClear ? 'rgba(255, 255, 255, 0.62)' : `hsla(${hsl.h}, 95%, 96%, 0.56)`);
      causticGrad.addColorStop(0.55, isClear ? 'rgba(255, 255, 255, 0.14)' : `hsla(${hsl.h}, 90%, 92%, 0.12)`);
      causticGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = causticGrad;
      ctx.beginPath();
      ctx.arc(cx + r * 0.24, cy + r * 0.28, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // 5. Crisp curved specular window reflection (top-left glossy plastic gleam)
      ctx.save();
      ctx.translate(cx - r * 0.30 + lightShiftX * 0.4, cy - r * 0.32 + lightShiftY * 0.4);
      ctx.rotate(-0.68);
      const specRx = r * (0.28 + press * 0.08);
      const specRy = r * (0.14 - press * 0.025);
      ctx.beginPath();
      ctx.ellipse(0, 0, specRx, Math.max(1.5, specRy), 0, 0, Math.PI * 2);
      ctx.fillStyle = isClear ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.82)';
      ctx.fill();
      ctx.restore();

      // Tiny secondary specular pinpoint
      ctx.beginPath();
      ctx.arc(cx - r * 0.03 + lightShiftX * 0.3, cy - r * 0.54 + lightShiftY * 0.3, Math.max(1.3, r * 0.075), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.fill();

      ctx.restore();

      // Crisp delicate translucent outer edge rim
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = isClear
        ? 'rgba(255, 255, 255, 0.78)'
        : `hsla(${hsl.h}, ${hsl.s}%, 96%, ${0.65 + (b.hover || 0) * 0.25})`;
      ctx.lineWidth = 1.15;
      ctx.stroke();

      // 6. Squeeze tension ring when actively holding in Squeeze mode
      if (press > 0.1) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * (1.03 + press * 0.09), -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * press);
        ctx.strokeStyle = isClear
          ? `rgba(120, 150, 185, ${0.45 + press * 0.45})`
          : `hsla(${hsl.h}, 92%, 68%, ${0.42 + press * 0.52})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 7. Rare pearl sparkle glint
      if (b.isSparkle && scaleFactor > 0.7) {
        const pulse = 0.55 + 0.45 * Math.sin(this.elapsed * 3.4 + b.sparklePhase);
        this._drawStar(
          ctx,
          cx + r * 0.26,
          cy - r * 0.22,
          r * (0.14 + pulse * 0.08),
          `rgba(255, 255, 255, ${0.52 + pulse * 0.42})`,
          this.elapsed * 0.5 + b.sparklePhase
        );
      }
    }

    _drawPoppedBubble(ctx, b, themeObj) {
      const hsl = this._getBubbleHSL(b, themeObj);
      const isClear = !!themeObj.isCrystalClear;
      const bounce = 1 - (b.crinkleBounce || 0) * 0.16;
      const r = b.r * 0.94 * bounce;
      if (!Number.isFinite(r) || r <= 1) return;
      const cx = b.x;
      const cy = b.y;

      // 1. Relaxed outer sealed ring
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.04, 0, Math.PI * 2);
      ctx.strokeStyle = isClear
        ? 'rgba(162, 176, 192, 0.34)'
        : `hsla(${hsl.h}, ${Math.max(16, hsl.s - 24)}%, ${hsl.l - 14}%, 0.28)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 2. Concave deflated translucent dimple (inverted shading: darker top-left, lighter bottom-right!)
      const concaveGrad = ctx.createLinearGradient(cx - r * 0.7, cy - r * 0.7, cx + r * 0.7, cy + r * 0.7);
      if (isClear) {
        concaveGrad.addColorStop(0, 'rgba(142, 156, 172, 0.24)');
        concaveGrad.addColorStop(0.5, 'rgba(218, 226, 236, 0.13)');
        concaveGrad.addColorStop(1, 'rgba(255, 255, 255, 0.40)');
      } else {
        const a = themeObj.poppedAlpha * 1.15;
        concaveGrad.addColorStop(0, `hsla(${hsl.h}, ${Math.max(18, hsl.s - 22)}%, ${hsl.l - 18}%, ${a})`);
        concaveGrad.addColorStop(0.52, `hsla(${hsl.h}, ${Math.max(18, hsl.s - 20)}%, ${hsl.l}%, ${a * 0.48})`);
        concaveGrad.addColorStop(1, `hsla(${hsl.h}, ${hsl.s}%, 97%, ${a * 1.18})`);
      }

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = concaveGrad;
      ctx.fill();

      // 3. Organic crumpled plastic wrinkle creases
      const creases = b.creases || [];
      ctx.lineCap = 'round';
      for (let i = 0; i < creases.length; i++) {
        const cr = creases[i];
        const x0 = cx + Math.cos(cr.ang) * r * cr.r0;
        const y0 = cy + Math.sin(cr.ang) * r * cr.r0;
        const x1 = cx + Math.cos(cr.ang + cr.bend) * r * cr.r1;
        const y1 = cy + Math.sin(cr.ang + cr.bend) * r * cr.r1;
        const mx = (x0 + x1) * 0.5 - Math.sin(cr.ang) * r * 0.08;
        const my = (y0 + y1) * 0.5 + Math.cos(cr.ang) * r * 0.08;

        // Soft shadow crease
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.strokeStyle = isClear
          ? 'rgba(122, 138, 156, 0.28)'
          : `hsla(${hsl.h}, ${Math.max(16, hsl.s - 26)}%, ${hsl.l - 24}%, 0.30)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Hair-thin white specular plastic fold right next to crease
        ctx.beginPath();
        ctx.moveTo(x0 + 0.9, y0 + 0.9);
        ctx.quadraticCurveTo(mx + 0.9, my + 0.9, x1 + 0.9, y1 + 0.9);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // 4. Tiny ruptured air-escape slit mark near center
      const ta = b.tearAngle || 0;
      const sx = cx + Math.cos(ta) * r * 0.22;
      const sy = cy + Math.sin(ta) * r * 0.22;
      const ex = cx - Math.cos(ta) * r * 0.18;
      const ey = cy - Math.sin(ta) * r * 0.18;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx + Math.sin(ta) * r * 0.09, cy - Math.cos(ta) * r * 0.09, ex, ey);
      ctx.strokeStyle = isClear
        ? 'rgba(105, 118, 134, 0.34)'
        : `hsla(${hsl.h}, ${Math.max(18, hsl.s - 22)}%, ${hsl.l - 30}%, 0.34)`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    _drawStar(ctx, x, y, radius, fillStyle, rot = 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      const inner = radius * 0.28;
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 === 0 ? radius : inner;
        const a = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    }

    _drawEffects(ctx) {
      // Expanding air-puff rings
      for (let i = 0; i < this.rings.length; i++) {
        const ring = this.rings[i];
        const t = ring.age / ring.life;
        const ease = easeOutCubic(t);
        const curR = lerp(ring.r, ring.maxR, ease);
        const alpha = (1 - t) * 0.62;

        ctx.beginPath();
        ctx.arc(ring.x, ring.y, curR, 0, Math.PI * 2);
        ctx.strokeStyle = ring.isClear
          ? `rgba(255, 255, 255, ${alpha})`
          : `hsla(${ring.hue}, ${ring.sat}%, ${Math.min(92, ring.light + 6)}%, ${alpha})`;
        ctx.lineWidth = Math.max(0.8, (1 - t) * 3.0);
        ctx.stroke();
      }

      // Glossy droplets & sparkles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const t = p.age / p.life;
        const alpha = Math.pow(1 - t, 1.35) * 0.9;
        const curSize = p.size * (1 - t * 0.45);

        if (p.isStar) {
          const col = p.isClear
            ? `rgba(255, 255, 255, ${alpha})`
            : `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${alpha})`;
          this._drawStar(ctx, p.x, p.y, curSize * 1.4, col, p.rot);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, curSize, 0, Math.PI * 2);
          ctx.fillStyle = p.isClear
            ? `rgba(255, 255, 255, ${alpha * 0.9})`
            : `hsla(${p.hue}, ${p.sat}%, ${p.light}%, ${alpha})`;
          ctx.fill();

          // Tiny glossy glint on droplet
          ctx.beginPath();
          ctx.arc(p.x - curSize * 0.28, p.y - curSize * 0.28, curSize * 0.32, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.fill();
        }
      }
    }

    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Outgoing sheet gently peeling/sliding away
      if (this.exitSheet) {
        const ex = this.exitSheet;
        const p = easeInOutQuad(Math.min(1, ex.progress));
        const exTheme = THEMES[ex.themeId] || this.theme;
        const cx = ex.sheet.x + ex.sheet.w * 0.5;
        const cy = ex.sheet.y + ex.sheet.h * 0.5;

        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p * 1.15);
        ctx.translate(cx - p * 46, cy - p * (this.height * 0.38));
        ctx.rotate(-p * 0.085);
        ctx.scale(1 - p * 0.08, 1 - p * 0.08);
        ctx.translate(-cx, -cy);

        this._drawSheetBase(ctx, ex.sheet, exTheme);
        for (let i = 0; i < ex.bubbles.length; i++) {
          const b = ex.bubbles[i];
          if (b.state === 'intact') {
            this._drawIntactBubble(ctx, b, exTheme, 1);
          } else {
            this._drawPoppedBubble(ctx, b, exTheme);
          }
        }
        ctx.restore();
      }

      // 2. Current active bubble wrap sheet
      const s = this.sheet;
      const cx = s.x + s.w * 0.5;
      const cy = s.y + s.h * 0.5;

      ctx.save();

      // Fresh sheet glide-in transform
      if (this.enterAnim < 1) {
        const e = easeOutCubic(this.enterAnim);
        ctx.globalAlpha = clamp(this.enterAnim * 1.7, 0, 1);
        ctx.translate(cx, cy + (1 - e) * 44);
        ctx.scale(0.95 + e * 0.05, 0.95 + e * 0.05);
        ctx.translate(-cx, -cy);
      }

      // Subtle tactile twist/wring deformation during "拧一拧"
      if (this.wringState) {
        const wt = this.wringState.elapsed / this.wringState.duration;
        const wave = Math.sin(wt * Math.PI);
        const twist = Math.sin(wt * Math.PI * 3.5) * 0.032 * wave;
        const pinchX = 1 - wave * 0.055;
        const stretchY = 1 + wave * 0.02;
        ctx.translate(cx, cy);
        ctx.transform(pinchX, twist, -twist * 0.7, stretchY, 0, 0);
        ctx.translate(-cx, -cy);
      }

      this._drawSheetBase(ctx, s, this.theme);

      // Draw all bubbles (popped dimples first, intact glossy domes cleanly on top)
      const themeObj = this.theme;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        if (b.state === 'popped') {
          this._drawPoppedBubble(ctx, b, themeObj);
        }
      }

      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        if (b.state === 'intact') {
          let enterScale = 1;
          if (this.enterAnim < 1) {
            const localT = clamp((this.enterAnim - b.enterDelay * 0.45) / 0.52, 0, 1);
            enterScale = easeOutBack(localT);
          }
          this._drawIntactBubble(ctx, b, themeObj, Math.max(0.01, enterScale));
        }
      }

      // Effects rendered inside sheet coordinate transform so rings stay anchored
      this._drawEffects(ctx);

      ctx.restore();
      ctx.restore();
    }

    _loop(now) {
      global.requestAnimationFrame((t) => this._loop(t));
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this._update(dt);
      this._render();
    }
  }

  // Boot cleanly once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      global.__bubbleWrapApp = new BubbleWrapApp();
    });
  } else {
    global.__bubbleWrapApp = new BubbleWrapApp();
  }
})(window);
