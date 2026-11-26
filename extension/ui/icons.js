/**
 * NIKKE Overload Gear Optimizer - Monochrome Inline SVG Icon Set
 * Pure stateless UI icon factory (Linear Obsidian Aesthetic, Zero System Emojis).
 */

(function (global) {
  'use strict';

  /**
   * Inline SVG icon templates keyed by semantic role.
   * Each helper accepts an optional CSS class name.
   */
  const UI_SVGS = {
    unlock: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><rect x="3.2" y="7.2" width="9.6" height="6.6" rx="1.6" stroke="currentColor" stroke-width="1.4"/><path d="M5.4 7.2V5.1a2.6 2.6 0 0 1 4.8-1.35" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    key: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><circle cx="5.4" cy="8.2" r="2.6" stroke="currentColor" stroke-width="1.5"/><path d="M7.9 8.2h5.3M11.1 8.2v2.1M13.1 8.2v1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    moduleLock: (cls = "ui-svg") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><polygon points="8,1.6 13.4,5.4 11.4,13.6 4.6,13.6 2.6,5.4" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><polygon points="8,4.6 10.6,6.8 9.6,11 6.4,11 5.4,6.8" fill="currentColor"/></svg>`,
    gem: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><polygon points="8,1.8 13.2,6.2 8,14.2 2.8,6.2" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    bolt: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M9.2 1.8 3.6 9.1h4.1l-0.9 5.1 5.6-7.3H8.3l0.9-5.1Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>`,
    crown: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M2.2 12.2h11.6L14.4 5l-3.4 2.8L8 3.6 5 7.8 1.6 5l0.6 7.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>`,
    warn: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M8 2.2 14.2 13H1.8L8 2.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.3v3.3M8 11.3v.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    sync: (cls = "ui-svg-xs") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M13 5.2A5.3 5.3 0 0 0 3.7 4.4M3 10.8a5.3 5.3 0 0 0 9.3.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M11.2 5.4h2.2V3.2M4.8 10.6H2.6v2.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevronUp: (cls = "ui-svg-sm") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    chevronDown: (cls = "ui-svg-sm") =>
      `<svg viewBox="0 0 16 16" fill="none" class="${cls}" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  };

  const NIKKE_UI_ICONS = { UI_SVGS };
  global.NIKKE_UI_ICONS = NIKKE_UI_ICONS;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = NIKKE_UI_ICONS;
  }
})(typeof window !== "undefined" ? window : globalThis);
