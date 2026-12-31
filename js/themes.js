// Translucent Candy & Real Plastic Theme Presets + Bubble Size Configurations
(function (global) {
  'use strict';

  const THEMES = {
    macaron: {
      id: 'macaron',
      name: '彩虹马卡龙',
      css: {
        bgTop: '#fff7f5',
        bgBottom: '#f2f7ff',
        blob1: 'rgba(255, 186, 212, 0.48)',
        blob2: 'rgba(170, 239, 219, 0.48)',
        blob3: 'rgba(255, 228, 168, 0.44)',
        textMain: '#52455b',
        textMuted: 'rgba(82, 69, 91, 0.56)',
        accentColor: '#ee7ea6',
        accentSoftBg: 'rgba(238, 126, 166, 0.14)',
        accentPrimaryBg: 'linear-gradient(135deg, #ff99bb, #ffaf96)'
      },
      sheet: {
        fillTop: 'rgba(255, 255, 255, 0.56)',
        fillBottom: 'rgba(248, 245, 255, 0.40)',
        border: 'rgba(255, 255, 255, 0.88)',
        innerGlow: 'rgba(255, 255, 255, 0.65)',
        shadow: 'rgba(128, 108, 152, 0.14)',
        sheen: 'rgba(255, 255, 255, 0.34)',
        perfColor: 'rgba(198, 184, 212, 0.48)'
      },
      bubbles: [
        { h: 342, s: 88, l: 78 }, // Strawberry Milk
        { h: 18,  s: 92, l: 79 }, // Peach Soda
        { h: 45,  s: 94, l: 78 }, // Lemon Cream
        { h: 158, s: 68, l: 75 }, // Mint Jelly
        { h: 202, s: 86, l: 79 }, // Sky Cotton
        { h: 264, s: 76, l: 81 }  // Taro Cloud
      ],
      jellyAlpha: 0.46,
      rimAlpha: 0.62,
      poppedAlpha: 0.24,
      sparkleColor: '#ffffff'
    },

    peach: {
      id: 'peach',
      name: '蜜桃苏打',
      css: {
        bgTop: '#fff4ef',
        bgBottom: '#ffeef5',
        blob1: 'rgba(255, 178, 168, 0.48)',
        blob2: 'rgba(255, 210, 176, 0.46)',
        blob3: 'rgba(255, 184, 210, 0.42)',
        textMain: '#5e4449',
        textMuted: 'rgba(94, 68, 73, 0.56)',
        accentColor: '#f27d8e',
        accentSoftBg: 'rgba(242, 125, 142, 0.14)',
        accentPrimaryBg: 'linear-gradient(135deg, #ff96a8, #ffb38a)'
      },
      sheet: {
        fillTop: 'rgba(255, 252, 250, 0.58)',
        fillBottom: 'rgba(255, 240, 242, 0.42)',
        border: 'rgba(255, 255, 255, 0.90)',
        innerGlow: 'rgba(255, 245, 240, 0.65)',
        shadow: 'rgba(176, 114, 122, 0.14)',
        sheen: 'rgba(255, 255, 255, 0.36)',
        perfColor: 'rgba(222, 176, 182, 0.5)'
      },
      bubbles: [
        { h: 350, s: 90, l: 79 },
        { h: 8,   s: 92, l: 79 },
        { h: 24,  s: 94, l: 81 },
        { h: 336, s: 82, l: 82 },
        { h: 36,  s: 90, l: 85 }
      ],
      jellyAlpha: 0.48,
      rimAlpha: 0.64,
      poppedAlpha: 0.25,
      sparkleColor: '#fff9f2'
    },

    mint: {
      id: 'mint',
      name: '薄荷海盐',
      css: {
        bgTop: '#f0fbf8',
        bgBottom: '#edf5ff',
        blob1: 'rgba(155, 238, 214, 0.48)',
        blob2: 'rgba(155, 214, 255, 0.46)',
        blob3: 'rgba(204, 245, 238, 0.50)',
        textMain: '#38545c',
        textMuted: 'rgba(56, 84, 92, 0.56)',
        accentColor: '#48b8a8',
        accentSoftBg: 'rgba(72, 184, 168, 0.14)',
        accentPrimaryBg: 'linear-gradient(135deg, #5fd0bc, #6ebff8)'
      },
      sheet: {
        fillTop: 'rgba(250, 255, 254, 0.58)',
        fillBottom: 'rgba(236, 248, 255, 0.40)',
        border: 'rgba(255, 255, 255, 0.90)',
        innerGlow: 'rgba(240, 255, 252, 0.68)',
        shadow: 'rgba(84, 136, 152, 0.14)',
        sheen: 'rgba(255, 255, 255, 0.38)',
        perfColor: 'rgba(148, 198, 206, 0.52)'
      },
      bubbles: [
        { h: 162, s: 70, l: 75 },
        { h: 180, s: 74, l: 77 },
        { h: 198, s: 86, l: 79 },
        { h: 146, s: 64, l: 78 },
        { h: 210, s: 82, l: 84 }
      ],
      jellyAlpha: 0.45,
      rimAlpha: 0.60,
      poppedAlpha: 0.24,
      sparkleColor: '#f6ffff'
    },

    taro: {
      id: 'taro',
      name: '香芋牛奶',
      css: {
        bgTop: '#f7f3ff',
        bgBottom: '#f0f4ff',
        blob1: 'rgba(206, 182, 255, 0.48)',
        blob2: 'rgba(242, 194, 232, 0.44)',
        blob3: 'rgba(182, 204, 255, 0.46)',
        textMain: '#4d4364',
        textMuted: 'rgba(77, 67, 100, 0.56)',
        accentColor: '#9b7ce8',
        accentSoftBg: 'rgba(155, 124, 232, 0.14)',
        accentPrimaryBg: 'linear-gradient(135deg, #b392f8, #e69ed8)'
      },
      sheet: {
        fillTop: 'rgba(255, 253, 255, 0.58)',
        fillBottom: 'rgba(244, 239, 255, 0.42)',
        border: 'rgba(255, 255, 255, 0.88)',
        innerGlow: 'rgba(248, 242, 255, 0.68)',
        shadow: 'rgba(118, 98, 162, 0.15)',
        sheen: 'rgba(255, 255, 255, 0.36)',
        perfColor: 'rgba(184, 168, 218, 0.52)'
      },
      bubbles: [
        { h: 266, s: 78, l: 81 },
        { h: 282, s: 72, l: 82 },
        { h: 242, s: 78, l: 82 },
        { h: 312, s: 70, l: 84 },
        { h: 256, s: 60, l: 86 }
      ],
      jellyAlpha: 0.46,
      rimAlpha: 0.62,
      poppedAlpha: 0.24,
      sparkleColor: '#fdf8ff'
    },

    clear: {
      id: 'clear',
      name: '经典透明膜',
      css: {
        bgTop: '#f5efe6',
        bgBottom: '#ebe3d6',
        blob1: 'rgba(255, 250, 242, 0.72)',
        blob2: 'rgba(222, 232, 244, 0.46)',
        blob3: 'rgba(240, 224, 200, 0.44)',
        textMain: '#4d4a46',
        textMuted: 'rgba(77, 74, 70, 0.56)',
        accentColor: '#7b93ad',
        accentSoftBg: 'rgba(123, 147, 173, 0.15)',
        accentPrimaryBg: 'linear-gradient(135deg, #8aa2bc, #6f89a6)'
      },
      sheet: {
        fillTop: 'rgba(255, 255, 255, 0.46)',
        fillBottom: 'rgba(236, 244, 252, 0.30)',
        border: 'rgba(255, 255, 255, 0.86)',
        innerGlow: 'rgba(255, 255, 255, 0.74)',
        shadow: 'rgba(110, 96, 78, 0.14)',
        sheen: 'rgba(255, 255, 255, 0.46)',
        perfColor: 'rgba(155, 165, 178, 0.48)'
      },
      bubbles: [
        { h: 205, s: 24, l: 88 },
        { h: 210, s: 20, l: 90 },
        { h: 198, s: 22, l: 89 }
      ],
      jellyAlpha: 0.30,
      rimAlpha: 0.56,
      poppedAlpha: 0.22,
      isCrystalClear: true,
      sparkleColor: '#ffffff'
    }
  };

  const BUBBLE_SIZES = {
    small: {
      id: 'small',
      label: '小',
      radiusDesktop: 20,
      radiusMobile: 18,
      gap: 4.5,
      pitchScale: 1.26,
      squeezeMs: 145
    },
    medium: {
      id: 'medium',
      label: '中',
      radiusDesktop: 29,
      radiusMobile: 25,
      gap: 6,
      pitchScale: 1.0,
      squeezeMs: 185
    },
    large: {
      id: 'large',
      label: '大',
      radiusDesktop: 41,
      radiusMobile: 34,
      gap: 8,
      pitchScale: 0.74,
      squeezeMs: 235
    }
  };

  global.BubbleThemes = {
    THEMES,
    BUBBLE_SIZES
  };
})(window);
