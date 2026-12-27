'use strict';

const routerDeskAppearance = (() => {
  const presets = Object.freeze({
    system: 'Follow system',
    light: 'Light',
    dark: 'Dark',
    contrast: 'High Contrast',
    swiftstream: 'SwiftStream',
    custom: 'Custom'
  });
  const defaultAccent = '#167d69';
  const systemDark = matchMedia('(prefers-color-scheme: dark)');

  function normalize(value = {}) {
    return {
      theme: Object.hasOwn(presets, value.theme) ? value.theme : 'system',
      customThemeBase: value.customThemeBase === 'dark' ? 'dark' : 'light',
      customThemeAccent: /^#[0-9a-f]{6}$/i.test(value.customThemeAccent || '')
        ? value.customThemeAccent.toLowerCase()
        : defaultAccent
    };
  }

  function accentText(accent) {
    const channels = accent.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
    const [r, g, b] = channels.map(value => value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
  }

  function paint(target, value) {
    const { theme, customThemeBase, customThemeAccent } = normalize(value);
    const base = theme === 'custom' ? customThemeBase
      : theme === 'system' ? (systemDark.matches ? 'dark' : 'light')
      : ['dark', 'contrast', 'swiftstream'].includes(theme) ? 'dark' : 'light';
    const accent = theme === 'custom' ? customThemeAccent
      : theme === 'swiftstream' ? '#17c9f4'
      : theme === 'contrast' ? '#ffde59'
      : base === 'dark' ? '#66dfc2' : defaultAccent;

    target.dataset.theme = base;
    target.dataset.appearance = theme;
    target.style.setProperty('--appearance-accent', accent);
    target.style.setProperty('--appearance-accent-text', accentText(accent));
  }

  function restore() {
    let preferences = {};
    try {
      preferences = {
        theme: localStorage.getItem('rd-theme'),
        ...JSON.parse(localStorage.getItem('rd-appearance') || '{}')
      };
    } catch {}
    paint(document.documentElement, preferences);
  }

  function apply(value) {
    const preferences = normalize(value);
    paint(document.documentElement, preferences);
    try {
      localStorage.setItem('rd-theme', preferences.theme);
      localStorage.setItem('rd-appearance', JSON.stringify(preferences));
    } catch {}
  }

  restore();
  return { presets, paint, apply, systemDark };
})();
