/**
 * Design Mate — Live Webpage Typography & Spacing Inspector (Content Script)
 * Uses Shadow DOM isolation and rAF-throttled hover detection.
 */
(() => {
  if (window.__designMateLoaded) {
    return;
  }
  window.__designMateLoaded = true;

  const WEIGHT_LABELS = {
    '100': 'Thin',
    '200': 'ExtraLight',
    '300': 'Light',
    '400': 'Regular',
    '500': 'Medium',
    '600': 'SemiBold',
    '700': 'Bold',
    '800': 'ExtraBold',
    '900': 'Black'
  };

  function parseRgbString(cssColor) {
    const match = String(cssColor || '').match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i);
    if (!match) {
      return { r: 0, g: 0, b: 0, hex: '#000000', rgb: 'rgb(0, 0, 0)', hsl: 'hsl(0, 0%, 0%)' };
    }
    const r = Math.round(Number(match[1]));
    const g = Math.round(Number(match[2]));
    const b = Math.round(Number(match[3]));
    const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();

    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h /= 6;
    }
    const hsl = `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
    return { r, g, b, hex, rgb: `rgb(${r}, ${g}, ${b})`, hsl };
  }

  function roundPx(val) {
    const n = parseFloat(val) || 0;
    return Math.round(n * 10) / 10;
  }

  function extractTypography(el) {
    const cs = window.getComputedStyle(el);
    const rootFs = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
    const fontSizePx = parseFloat(cs.fontSize) || 16;
    const fontSizeRem = Number((fontSizePx / rootFs).toFixed(3));
    const fontFamily = cs.fontFamily || 'system-ui, sans-serif';
    const primaryFont = fontFamily.split(',')[0].replace(/['"]/g, '').trim() || 'system-ui';
    const fontWeight = String(cs.fontWeight || '400');
    const weightLabel = WEIGHT_LABELS[fontWeight] || '';
    const lineHeightRaw = cs.lineHeight;
    let lineHeightDisplay = lineHeightRaw;
    if (lineHeightRaw && lineHeightRaw.endsWith('px')) {
      const lhPx = parseFloat(lineHeightRaw);
      const ratio = (lhPx / fontSizePx).toFixed(2);
      lineHeightDisplay = `${Math.round(lhPx * 10) / 10}px (${ratio})`;
    }
    const letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const colorInfo = parseRgbString(cs.color);
    const tag = el.tagName.toLowerCase();
    const textSample = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 64);

    return {
      id: `type-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tag,
      primaryFont,
      fontFamily,
      fontSize: `${Math.round(fontSizePx * 10) / 10}px`,
      fontSizeRem: `${fontSizeRem}rem`,
      fontWeight,
      weightLabel,
      lineHeight: lineHeightDisplay,
      lineHeightCss: lineHeightRaw,
      letterSpacing,
      colorHex: colorInfo.hex,
      colorRgb: colorInfo.rgb,
      colorHsl: colorInfo.hsl,
      sample: textSample || 'The quick brown fox jumps',
      domain: window.location.hostname.replace(/^www\./, '') || 'local',
      url: window.location.href,
      createdAt: Date.now()
    };
  }

  function computeNearbyDistances(el, rect) {
    const candidates = new Set();

    // 1. Collect siblings across up to 5 ancestor levels (handles nested wrapper divs)
    let ancestor = el.parentElement;
    let depth = 0;
    while (ancestor && ancestor !== document.body && depth < 5) {
      Array.from(ancestor.children).forEach((child) => candidates.add(child));
      ancestor = ancestor.parentElement;
      depth++;
    }

    // 2. Ray-probe outward from each edge to catch adjacent components in other branches
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const steps = [12, 36, 80, 160, 280];
    const probe = (px, py) => {
      if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) return;
      const hit = document.elementFromPoint(px, py);
      if (hit && hit !== document.body && hit !== document.documentElement) {
        candidates.add(hit);
        if (hit.parentElement && hit.parentElement !== document.body) {
          candidates.add(hit.parentElement);
        }
      }
    };
    steps.forEach((s) => {
      probe(cx, rect.top - s);
      probe(cx, rect.bottom + s);
      probe(rect.left - s, cy);
      probe(rect.right + s, cy);
    });

    const best = { top: null, right: null, bottom: null, left: null };

    const horizOverlap = (a, b) => Math.min(a.right, b.right) > Math.max(a.left, b.left);
    const vertOverlap = (a, b) => Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);

    candidates.forEach((cand) => {
      if (!cand || cand === el || cand === document.body || cand === document.documentElement) return;
      if (cand.id === 'design-mate-root' || cand.closest('#design-mate-root')) return;
      if (el.contains(cand) || cand.contains(el)) return;

      const cs = window.getComputedStyle(cand);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return;

      const cr = cand.getBoundingClientRect();
      if (cr.width <= 0 || cr.height <= 0) return;
      const tag = cand.tagName.toLowerCase();

      // Above
      if (cr.bottom <= rect.top + 0.5 && horizOverlap(rect, cr)) {
        const d = Math.round(rect.top - cr.bottom);
        if (!best.top || d < best.top.dist) {
          const midX = (Math.max(rect.left, cr.left) + Math.min(rect.right, cr.right)) / 2;
          best.top = { dist: d, target: tag, line: { x1: midX, y1: cr.bottom, x2: midX, y2: rect.top } };
        }
      }
      // Below
      if (cr.top >= rect.bottom - 0.5 && horizOverlap(rect, cr)) {
        const d = Math.round(cr.top - rect.bottom);
        if (!best.bottom || d < best.bottom.dist) {
          const midX = (Math.max(rect.left, cr.left) + Math.min(rect.right, cr.right)) / 2;
          best.bottom = { dist: d, target: tag, line: { x1: midX, y1: rect.bottom, x2: midX, y2: cr.top } };
        }
      }
      // Left
      if (cr.right <= rect.left + 0.5 && vertOverlap(rect, cr)) {
        const d = Math.round(rect.left - cr.right);
        if (!best.left || d < best.left.dist) {
          const midY = (Math.max(rect.top, cr.top) + Math.min(rect.bottom, cr.bottom)) / 2;
          best.left = { dist: d, target: tag, line: { x1: cr.right, y1: midY, x2: rect.left, y2: midY } };
        }
      }
      // Right
      if (cr.left >= rect.right - 0.5 && vertOverlap(rect, cr)) {
        const d = Math.round(cr.left - rect.right);
        if (!best.right || d < best.right.dist) {
          const midY = (Math.max(rect.top, cr.top) + Math.min(rect.bottom, cr.bottom)) / 2;
          best.right = { dist: d, target: tag, line: { x1: rect.right, y1: midY, x2: cr.left, y2: midY } };
        }
      }
    });

    return best;
  }

  function extractSpacing(el) {
    const cs = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const margin = {
      top: roundPx(cs.marginTop),
      right: roundPx(cs.marginRight),
      bottom: roundPx(cs.marginBottom),
      left: roundPx(cs.marginLeft)
    };
    const padding = {
      top: roundPx(cs.paddingTop),
      right: roundPx(cs.paddingRight),
      bottom: roundPx(cs.paddingBottom),
      left: roundPx(cs.paddingLeft)
    };
    const distances = computeNearbyDistances(el, rect);

    return {
      tag: el.tagName.toLowerCase(),
      width: roundPx(rect.width),
      height: roundPx(rect.height),
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      margin,
      padding,
      distances,
      domain: window.location.hostname.replace(/^www\./, '') || 'local',
      url: window.location.href,
      createdAt: Date.now()
    };
  }

  function buildCssSnippet(t) {
    return [
      `font-family: ${t.fontFamily};`,
      `font-size: ${t.fontSize};`,
      `font-weight: ${t.fontWeight};`,
      `line-height: ${t.lineHeightCss};`,
      `letter-spacing: ${t.letterSpacing};`,
      `color: ${t.colorHex};`
    ].join('\n');
  }

  function buildSpacingCssSnippet(s) {
    return [
      `width: ${s.width}px;`,
      `height: ${s.height}px;`,
      `padding: ${s.padding.top}px ${s.padding.right}px ${s.padding.bottom}px ${s.padding.left}px;`,
      `margin: ${s.margin.top}px ${s.margin.right}px ${s.margin.bottom}px ${s.margin.left}px;`
    ].join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  }

  function downloadSpec(t) {
    const data = {
      generator: 'Design Mate',
      exportedAt: new Date().toISOString(),
      source: t.url,
      element: `<${t.tag}>`,
      typography: {
        primaryFont: t.primaryFont,
        fontFamily: t.fontFamily,
        fontSize: t.fontSize,
        fontSizeRem: t.fontSizeRem,
        fontWeight: t.fontWeight,
        weightLabel: t.weightLabel || undefined,
        lineHeight: t.lineHeightCss,
        letterSpacing: t.letterSpacing,
        color: {
          hex: t.colorHex,
          rgb: t.colorRgb,
          hsl: t.colorHsl
        }
      },
      css: buildCssSnippet(t)
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeFont = t.primaryFont.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `design-mate-${safeFont}-${t.tag}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const STYLES = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', system-ui, sans-serif;
    }
    * { box-sizing: border-box; }
    .dm-margin-box {
      position: fixed;
      border: 1.5px dashed rgba(45, 82, 8, 0.55);
      background: rgba(13, 17, 10, 0.05);
      border-radius: 6px;
      pointer-events: none;
      display: none;
    }
    .dm-highlight {
      position: fixed;
      border: 2px solid #2D5208;
      background: rgba(171, 223, 117, 0.18);
      border-radius: 6px;
      pointer-events: none;
      transition: all 60ms ease-out;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
      display: none;
    }
    .dm-highlight.pinned {
      border-color: #2D5208;
      background: rgba(171, 223, 117, 0.24);
    }
    .dm-guides {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: none;
    }
    .dm-guide-line {
      position: fixed;
      background: #2D5208;
      opacity: 0.75;
    }
    .dm-guide-pill {
      position: fixed;
      transform: translate(-50%, -50%);
      background: #0D110A;
      color: #ABDF75;
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 999px;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(13, 17, 10, 0.25);
    }
    .dm-hud {
      position: fixed;
      top: 16px;
      right: 16px;
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      background: #FFFFFF;
      border: 1px solid #DCE1D5;
      border-radius: 999px;
      color: #0D110A;
      font-size: 12px;
      font-weight: 600;
      box-shadow: 0 12px 32px rgba(13, 17, 10, 0.14);
    }
    .dm-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #ABDF75;
      border: 1px solid rgba(45, 82, 8, 0.35);
      box-shadow: 0 0 0 3px rgba(171, 223, 117, 0.35);
    }
    .dm-hud-hint {
      color: #5C6657;
      font-size: 11px;
      font-weight: 500;
    }
    .dm-hud-exit {
      background: #EEF1EA;
      color: #0D110A;
      border: 1px solid #DCE1D5;
      border-radius: 999px;
      padding: 4px 11px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      transition: background 150ms ease, border-color 150ms ease;
    }
    .dm-hud-exit:hover {
      background: #ABDF75;
      border-color: rgba(45, 82, 8, 0.25);
      color: #0D110A;
    }
    .dm-tooltip {
      position: fixed;
      pointer-events: none;
      width: 290px;
      background: #FFFFFF;
      border: 1px solid #DCE1D5;
      border-radius: 18px;
      padding: 14px 15px;
      color: #0D110A;
      box-shadow: 0 16px 42px rgba(13, 17, 10, 0.16), 0 2px 6px rgba(13, 17, 10, 0.06);
      display: none;
      font-size: 12px;
    }
    .dm-tooltip.pinned {
      pointer-events: auto;
      width: 330px;
      border-color: #2D5208;
    }
    .dm-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
      padding-bottom: 9px;
      border-bottom: 1px solid #EEF1EA;
    }
    .dm-font-title {
      font-size: 15px;
      font-weight: 700;
      color: #0D110A;
      letter-spacing: -0.015em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 215px;
    }
    .dm-tag {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 7px;
      background: rgba(171, 223, 117, 0.36);
      color: #2D5208;
      border: 1px solid rgba(45, 82, 8, 0.16);
      text-transform: uppercase;
    }
    .dm-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin-bottom: 10px;
    }
    .dm-metric {
      background: #EEF1EA;
      border-radius: 10px;
      padding: 7px 9px;
    }
    .dm-metric-label {
      font-size: 10px;
      font-weight: 600;
      color: #5C6657;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 2px;
    }
    .dm-metric-val {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #0D110A;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .dm-color-row {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #EEF1EA;
      border-radius: 11px;
      padding: 7px 10px;
      margin-bottom: 10px;
    }
    .dm-swatch {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      border: 1px solid rgba(13, 17, 10, 0.18);
      flex-shrink: 0;
    }
    .dm-color-hex {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #0D110A;
    }
    .dm-color-rgb {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 10.5px;
      color: #3B4337;
      margin-left: auto;
    }
    .dm-box-diagram {
      background: #EEF1EA;
      border: 1px dashed #B8C2AE;
      border-radius: 14px;
      padding: 6px 10px 8px;
      margin-bottom: 10px;
      display: grid;
      grid-template-rows: auto auto auto;
      gap: 4px;
    }
    .dm-box-row {
      display: grid;
      grid-template-columns: 32px 1fr 32px;
      align-items: center;
      gap: 4px;
    }
    .dm-box-edge {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 10px;
      font-weight: 700;
      color: #3B4337;
      text-align: center;
    }
    .dm-box-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 2px;
    }
    .dm-box-label {
      font-size: 9px;
      font-weight: 700;
      color: #5C6657;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .dm-box-padding {
      background: rgba(171, 223, 117, 0.36);
      border: 1px solid rgba(45, 82, 8, 0.24);
      border-radius: 11px;
      padding: 5px 8px 7px;
      display: grid;
      grid-template-rows: auto auto auto;
      gap: 4px;
    }
    .dm-box-core {
      background: #FFFFFF;
      border: 1px solid #DCE1D5;
      border-radius: 8px;
      padding: 7px 8px;
      text-align: center;
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #0D110A;
      box-shadow: 0 1px 3px rgba(13, 17, 10, 0.06);
    }
    .dm-dim-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin-bottom: 10px;
    }
    .dm-dim-card {
      background: #EEF1EA;
      border-radius: 11px;
      padding: 7px 10px;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
    }
    .dm-dim-label {
      font-size: 10px;
      font-weight: 700;
      color: #5C6657;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .dm-dim-val {
      font-family: 'SF Mono', 'JetBrains Mono', monospace;
      font-size: 13px;
      font-weight: 800;
      color: #0D110A;
    }
    .dm-actions {
      display: none;
      gap: 7px;
      margin-top: 10px;
    }
    .dm-tooltip.pinned .dm-actions {
      display: flex;
    }
    .dm-btn {
      flex: 1;
      border: 1px solid #DCE1D5;
      background: #EEF1EA;
      color: #0D110A;
      border-radius: 11px;
      padding: 8px 9px;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 150ms ease;
      text-align: center;
    }
    .dm-btn:hover {
      background: #E4E8DF;
      border-color: #C9D0C0;
    }
    .dm-btn-primary {
      background: #ABDF75;
      border-color: rgba(45, 82, 8, 0.22);
      color: #0D110A;
    }
    .dm-btn-primary:hover {
      filter: brightness(0.97);
    }
    .dm-pin-hint {
      font-size: 10.5px;
      font-weight: 500;
      color: #5C6657;
      text-align: center;
    }
    .dm-tooltip.pinned .dm-pin-hint {
      display: none;
    }
    .dm-unpin-row {
      display: none;
      justify-content: space-between;
      align-items: center;
      margin-top: 9px;
      padding-top: 9px;
      border-top: 1px solid #EEF1EA;
      font-size: 10.5px;
      color: #5C6657;
    }
    .dm-tooltip.pinned .dm-unpin-row {
      display: flex;
    }
    .dm-link-btn {
      background: none;
      border: none;
      color: #2D5208;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      padding: 0;
    }
    .dm-link-btn:hover { text-decoration: underline; }
    .hidden { display: none !important; }
  `;

  class DesignMateInspector {
    constructor() {
      this.active = false;
      this.mode = 'typography'; // 'typography' | 'spacing'
      this.pinned = false;
      this.currentData = null;
      this.currentSpacing = null;
      this.rafId = null;
      this.lastMouse = { x: 0, y: 0 };
      this.host = null;
      this.shadow = null;

      this.onMouseMove = this.onMouseMove.bind(this);
      this.onClick = this.onClick.bind(this);
      this.onKeyDown = this.onKeyDown.bind(this);
    }

    mount() {
      if (this.host) return;
      this.host = document.createElement('div');
      this.host.id = 'design-mate-root';
      this.shadow = this.host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = STYLES;

      this.marginBoxEl = document.createElement('div');
      this.marginBoxEl.className = 'dm-margin-box';

      this.highlightEl = document.createElement('div');
      this.highlightEl.className = 'dm-highlight';

      this.guidesEl = document.createElement('div');
      this.guidesEl.className = 'dm-guides';

      this.hudEl = document.createElement('div');
      this.hudEl.className = 'dm-hud';
      this.hudEl.innerHTML = `
        <span class="dm-dot"></span>
        <span data-dm="hud-title">Design Mate · Typography</span>
        <span class="dm-hud-hint" data-dm="hud-hint">Click text to pin · Esc to exit</span>
        <button class="dm-hud-exit" type="button">Exit</button>
      `;

      this.tooltipEl = document.createElement('div');
      this.tooltipEl.className = 'dm-tooltip';
      this.tooltipEl.innerHTML = `
        <div class="dm-head">
          <div class="dm-font-title" data-dm="title">Inter</div>
          <span class="dm-tag" data-dm="tag">H1</span>
        </div>

        <div data-dm="type-body">
          <div class="dm-grid">
            <div class="dm-metric">
              <div class="dm-metric-label">Size</div>
              <div class="dm-metric-val" data-dm="size">16px</div>
            </div>
            <div class="dm-metric">
              <div class="dm-metric-label">Weight</div>
              <div class="dm-metric-val" data-dm="weight">400 Regular</div>
            </div>
            <div class="dm-metric">
              <div class="dm-metric-label">Line Height</div>
              <div class="dm-metric-val" data-dm="lh">1.5</div>
            </div>
            <div class="dm-metric">
              <div class="dm-metric-label">Spacing</div>
              <div class="dm-metric-val" data-dm="ls">0px</div>
            </div>
          </div>
          <div class="dm-color-row">
            <span class="dm-swatch" data-dm="swatch"></span>
            <span class="dm-color-hex" data-dm="hex">#000000</span>
            <span class="dm-color-rgb" data-dm="rgb">rgb(0, 0, 0)</span>
          </div>
        </div>

        <div data-dm="spacing-body" class="hidden">
          <div class="dm-dim-row">
            <div class="dm-dim-card">
              <span class="dm-dim-label">Width</span>
              <span class="dm-dim-val" data-dm="sp-width">320px</span>
            </div>
            <div class="dm-dim-card">
              <span class="dm-dim-label">Height</span>
              <span class="dm-dim-val" data-dm="sp-height">48px</span>
            </div>
          </div>

          <div class="dm-box-diagram">
            <div class="dm-box-top-bar">
              <span class="dm-box-label">Margin</span>
              <span class="dm-box-edge" data-dm="sp-mt">0</span>
              <span class="dm-box-label" style="opacity:0">Margin</span>
            </div>
            <div class="dm-box-row">
              <span class="dm-box-edge" data-dm="sp-ml">0</span>
              <div class="dm-box-padding">
                <div class="dm-box-top-bar">
                  <span class="dm-box-label">Padding</span>
                  <span class="dm-box-edge" data-dm="sp-pt">0</span>
                  <span class="dm-box-label" style="opacity:0">Pad</span>
                </div>
                <div class="dm-box-row">
                  <span class="dm-box-edge" data-dm="sp-pl">0</span>
                  <div class="dm-box-core" data-dm="sp-size">320 × 48</div>
                  <span class="dm-box-edge" data-dm="sp-pr">0</span>
                </div>
                <div class="dm-box-edge" data-dm="sp-pb">0</div>
              </div>
              <span class="dm-box-edge" data-dm="sp-mr">0</span>
            </div>
            <div class="dm-box-edge" data-dm="sp-mb">0</div>
          </div>
        </div>

        <div class="dm-pin-hint" data-dm="pin-hint">Click element to pin &amp; copy CSS</div>
        <div class="dm-actions">
          <button class="dm-btn dm-btn-primary" type="button" data-action="copy">Copy CSS</button>
          <button class="dm-btn" type="button" data-action="download" data-dm="btn-download">Download</button>
          <button class="dm-btn" type="button" data-action="save" data-dm="btn-save">Save</button>
        </div>
        <div class="dm-unpin-row">
          <span>Pinned element</span>
          <button class="dm-link-btn" type="button" data-action="unpin">Resume hover</button>
        </div>
      `;

      this.shadow.append(styleEl, this.marginBoxEl, this.highlightEl, this.guidesEl, this.hudEl, this.tooltipEl);
      document.documentElement.appendChild(this.host);

      this.hudEl.querySelector('.dm-hud-exit').addEventListener('click', (e) => {
        e.stopPropagation();
        this.stop();
      });

      this.tooltipEl.addEventListener('click', async (e) => {
        e.stopPropagation();
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;

        if (action === 'copy') {
          const text = this.mode === 'spacing' && this.currentSpacing
            ? buildSpacingCssSnippet(this.currentSpacing)
            : (this.currentData ? buildCssSnippet(this.currentData) : '');
          if (text) {
            await copyText(text);
            this.flashButton(btn, 'Copied!');
          }
        } else if (action === 'download' && this.currentData) {
          downloadSpec(this.currentData);
          this.flashButton(btn, 'Saved File');
        } else if (action === 'save' && this.currentData) {
          await chrome.runtime.sendMessage({
            type: 'SAVE_TYPOGRAPHY_TOKEN',
            payload: this.currentData
          });
          this.flashButton(btn, 'Saved ✓');
        } else if (action === 'unpin') {
          this.unpin();
        }
      });
    }

    updateModeUI() {
      if (!this.hudEl || !this.tooltipEl) return;
      const hudTitle = this.hudEl.querySelector('[data-dm="hud-title"]');
      const hudHint = this.hudEl.querySelector('[data-dm="hud-hint"]');
      const typeBody = this.tooltipEl.querySelector('[data-dm="type-body"]');
      const spacingBody = this.tooltipEl.querySelector('[data-dm="spacing-body"]');
      const btnDownload = this.tooltipEl.querySelector('[data-dm="btn-download"]');
      const btnSave = this.tooltipEl.querySelector('[data-dm="btn-save"]');

      if (this.mode === 'spacing') {
        hudTitle.textContent = 'Design Mate · Spacing';
        hudHint.textContent = 'Click element to measure · Esc to exit';
        typeBody.classList.add('hidden');
        spacingBody.classList.remove('hidden');
        btnDownload.classList.add('hidden');
        btnSave.classList.add('hidden');
      } else {
        hudTitle.textContent = 'Design Mate · Typography';
        hudHint.textContent = 'Click text to pin · Esc to exit';
        typeBody.classList.remove('hidden');
        spacingBody.classList.add('hidden');
        btnDownload.classList.remove('hidden');
        btnSave.classList.remove('hidden');
      }
    }

    flashButton(btn, tempText) {
      const orig = btn.textContent;
      btn.textContent = tempText;
      setTimeout(() => {
        if (btn.isConnected) btn.textContent = orig;
      }, 1300);
    }

    start(mode = 'typography') {
      const switching = this.active && this.mode !== mode;
      this.mode = mode;
      if (this.active && !switching) return;
      this.active = true;
      this.pinned = false;
      this.mount();
      this.updateModeUI();
      this.unpin();
      if (!switching) {
        document.addEventListener('mousemove', this.onMouseMove, true);
        document.addEventListener('click', this.onClick, true);
        document.addEventListener('keydown', this.onKeyDown, true);
      }
      chrome.runtime.sendMessage({ type: 'INSPECTOR_STATE_CHANGED', active: true, mode: this.mode });
    }

    stop() {
      if (!this.active) return;
      this.active = false;
      this.pinned = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      document.removeEventListener('mousemove', this.onMouseMove, true);
      document.removeEventListener('click', this.onClick, true);
      document.removeEventListener('keydown', this.onKeyDown, true);
      if (this.host) {
        this.host.remove();
        this.host = null;
        this.shadow = null;
      }
      chrome.runtime.sendMessage({ type: 'INSPECTOR_STATE_CHANGED', active: false });
    }

    toggle(mode = 'typography') {
      if (this.active && this.mode === mode) {
        this.stop();
      } else {
        this.start(mode);
      }
      return { active: this.active, mode: this.mode };
    }

    unpin() {
      this.pinned = false;
      if (this.highlightEl) this.highlightEl.classList.remove('pinned');
      if (this.tooltipEl) this.tooltipEl.classList.remove('pinned');
    }

    onMouseMove(e) {
      if (!this.active || this.pinned) return;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      if (this.rafId) return;
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.inspectAt(this.lastMouse.x, this.lastMouse.y);
      });
    }

    inspectAt(x, y) {
      const target = document.elementFromPoint(x, y);
      if (!target || target === this.host || target.closest('#design-mate-root')) return;

      const rect = target.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      this.highlightEl.style.display = 'block';
      this.highlightEl.style.left = `${rect.left}px`;
      this.highlightEl.style.top = `${rect.top}px`;
      this.highlightEl.style.width = `${rect.width}px`;
      this.highlightEl.style.height = `${rect.height}px`;

      if (this.mode === 'spacing') {
        this.marginBoxEl.style.display = 'block';
        const spacing = extractSpacing(target);
        this.currentSpacing = spacing;

        this.marginBoxEl.style.left = `${rect.left - spacing.margin.left}px`;
        this.marginBoxEl.style.top = `${rect.top - spacing.margin.top}px`;
        this.marginBoxEl.style.width = `${rect.width + spacing.margin.left + spacing.margin.right}px`;
        this.marginBoxEl.style.height = `${rect.height + spacing.margin.top + spacing.margin.bottom}px`;

        this.renderDistanceGuides(spacing.distances);
        this.renderSpacingTooltip(spacing, x, y);
      } else {
        this.marginBoxEl.style.display = 'none';
        this.guidesEl.style.display = 'none';
        const data = extractTypography(target);
        this.currentData = data;
        this.renderTypographyTooltip(data, x, y);
      }
    }

    renderDistanceGuides(distances) {
      this.guidesEl.innerHTML = '';
      this.guidesEl.style.display = 'block';

      Object.entries(distances).forEach(([dir, info]) => {
        if (!info || info.dist <= 0) return;
        const { x1, y1, x2, y2 } = info.line;
        const isVert = dir === 'top' || dir === 'bottom';

        const line = document.createElement('div');
        line.className = 'dm-guide-line';
        if (isVert) {
          line.style.left = `${x1}px`;
          line.style.top = `${Math.min(y1, y2)}px`;
          line.style.width = '1.5px';
          line.style.height = `${Math.abs(y2 - y1)}px`;
        } else {
          line.style.left = `${Math.min(x1, x2)}px`;
          line.style.top = `${y1}px`;
          line.style.width = `${Math.abs(x2 - x1)}px`;
          line.style.height = '1.5px';
        }

        const pill = document.createElement('div');
        pill.className = 'dm-guide-pill';
        pill.style.left = `${(x1 + x2) / 2}px`;
        pill.style.top = `${(y1 + y2) / 2}px`;
        pill.textContent = `${info.dist}px`;

        this.guidesEl.append(line, pill);
      });
    }

    positionTooltip(x, y) {
      this.tooltipEl.style.display = 'block';
      const pad = 16;
      const tipW = this.pinned ? 330 : 290;
      const tipH = this.tooltipEl.offsetHeight || 240;
      let left = x + 16;
      let top = y + 16;
      if (left + tipW + pad > window.innerWidth) left = Math.max(pad, x - tipW - 16);
      if (top + tipH + pad > window.innerHeight) top = Math.max(pad, window.innerHeight - tipH - pad);
      this.tooltipEl.style.left = `${left}px`;
      this.tooltipEl.style.top = `${top}px`;
    }

    renderTypographyTooltip(data, x, y) {
      const q = (sel) => this.tooltipEl.querySelector(`[data-dm="${sel}"]`);
      q('title').textContent = data.primaryFont;
      q('tag').textContent = data.tag;
      q('size').textContent = `${data.fontSize} · ${data.fontSizeRem}`;
      q('weight').textContent = data.weightLabel ? `${data.fontWeight} ${data.weightLabel}` : data.fontWeight;
      q('lh').textContent = data.lineHeight;
      q('ls').textContent = data.letterSpacing;
      q('swatch').style.background = data.colorHex;
      q('hex').textContent = data.colorHex;
      q('rgb').textContent = data.colorRgb;
      this.positionTooltip(x, y);
    }

    renderSpacingTooltip(s, x, y) {
      const q = (sel) => this.tooltipEl.querySelector(`[data-dm="${sel}"]`);
      q('title').textContent = `${s.width} × ${s.height} px`;
      q('tag').textContent = s.tag;
      q('sp-width').textContent = `${s.width}px`;
      q('sp-height').textContent = `${s.height}px`;
      q('sp-mt').textContent = s.margin.top;
      q('sp-mr').textContent = s.margin.right;
      q('sp-mb').textContent = s.margin.bottom;
      q('sp-ml').textContent = s.margin.left;
      q('sp-pt').textContent = s.padding.top;
      q('sp-pr').textContent = s.padding.right;
      q('sp-pb').textContent = s.padding.bottom;
      q('sp-pl').textContent = s.padding.left;
      q('sp-size').textContent = `${s.width} × ${s.height}`;
      this.positionTooltip(x, y);
    }

    onClick(e) {
      if (!this.active) return;
      const path = e.composedPath();
      if (path.includes(this.hudEl) || path.includes(this.tooltipEl)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (this.pinned) {
        this.unpin();
        this.inspectAt(e.clientX, e.clientY);
        return;
      }

      this.inspectAt(e.clientX, e.clientY);
      if (this.mode === 'spacing' && this.currentSpacing) {
        this.pinned = true;
        this.highlightEl.classList.add('pinned');
        this.tooltipEl.classList.add('pinned');
        this.renderSpacingTooltip(this.currentSpacing, e.clientX, e.clientY);
        chrome.runtime.sendMessage({
          type: 'SET_LAST_INSPECTED_SPACING',
          payload: this.currentSpacing
        });
      } else if (this.mode === 'typography' && this.currentData) {
        this.pinned = true;
        this.highlightEl.classList.add('pinned');
        this.tooltipEl.classList.add('pinned');
        this.renderTypographyTooltip(this.currentData, e.clientX, e.clientY);
        chrome.runtime.sendMessage({
          type: 'SET_LAST_INSPECTED_TYPE',
          payload: this.currentData
        });
        chrome.storage.local.get(['recentColors']).then(({ recentColors = [] }) => {
          const hex = this.currentData.colorHex;
          const updated = [hex, ...recentColors.filter((h) => h !== hex)].slice(0, 8);
          chrome.storage.local.set({ lastPickedColor: hex, recentColors: updated });
        });
      }
    }

    onKeyDown(e) {
      if (!this.active) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (this.pinned) {
          this.unpin();
        } else {
          this.stop();
        }
      }
    }
  }

  const controller = new DesignMateInspector();
  window.__designMateController = controller;

  function extractPageColors() {
    const counts = new Map();
    const parseCssColor = (val) => {
      if (!val || val === 'none' || val === 'transparent') return null;
      const m = String(val).match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
      if (!m) return null;
      const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (alpha < 0.08) return null;
      const r = Math.round(Number(m[1]));
      const g = Math.round(Number(m[2]));
      const b = Math.round(Number(m[3]));
      const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
    };

    const addColor = (cssVal) => {
      const hex = parseCssColor(cssVal);
      if (!hex) return;
      counts.set(hex, (counts.get(hex) || 0) + 1);
    };

    const nodes = document.querySelectorAll('body, body *');
    const limit = Math.min(nodes.length, 2000);
    for (let i = 0; i < limit; i++) {
      const el = nodes[i];
      if (!el || el.id === 'design-mate-root' || el.closest('#design-mate-root')) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;

      addColor(cs.color);
      addColor(cs.backgroundColor);
      if (parseFloat(cs.borderTopWidth) > 0) addColor(cs.borderTopColor);
      if (el instanceof SVGElement) {
        addColor(cs.fill);
        addColor(cs.stroke);
      }
    }

    const colors = Array.from(counts.entries())
      .map(([hex, count]) => ({ hex, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 120);

    return {
      colors,
      domain: window.location.hostname.replace(/^www\./, '') || 'local',
      scannedElements: limit
    };
  }

  function extractDesignSystem() {
    const colorCounts = new Map();
    const fontCounts = new Map();
    const typeScaleMap = new Map();
    const spacingCounts = new Map();
    const radiusCounts = new Map();
    const shadowCounts = new Map();

    const parseCssColor = (val) => {
      if (!val || val === 'none' || val === 'transparent') return null;
      const m = String(val).match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
      if (!m) return null;
      const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (alpha < 0.08) return null;
      const r = Math.round(Number(m[1]));
      const g = Math.round(Number(m[2]));
      const b = Math.round(Number(m[3]));
      const toHex = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
    };

    const addCount = (map, key) => {
      if (!key) return;
      map.set(key, (map.get(key) || 0) + 1);
    };

    const addPxSpace = (raw) => {
      if (!raw || raw === '0px' || raw === 'normal' || raw === 'auto') return;
      const n = parseFloat(raw);
      if (!isNaN(n) && n > 0 && n <= 256) {
        const clean = `${Math.round(n * 10) / 10}px`;
        addCount(spacingCounts, clean);
      }
    };

    const nodes = document.querySelectorAll('body, body *');
    const limit = Math.min(nodes.length, 2000);

    for (let i = 0; i < limit; i++) {
      const el = nodes[i];
      if (!el || el.id === 'design-mate-root' || el.closest('#design-mate-root')) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;

      // Colors
      addCount(colorCounts, parseCssColor(cs.color));
      addCount(colorCounts, parseCssColor(cs.backgroundColor));
      if (parseFloat(cs.borderTopWidth) > 0) {
        addCount(colorCounts, parseCssColor(cs.borderTopColor));
      }

      // Typography
      const primaryFont = (cs.fontFamily || 'system-ui').split(',')[0].replace(/['"]/g, '').trim();
      if (primaryFont) {
        if (!fontCounts.has(primaryFont)) {
          fontCounts.set(primaryFont, { primaryFont, fontFamily: cs.fontFamily, count: 0 });
        }
        fontCounts.get(primaryFont).count += 1;
      }

      if (el.childNodes.length > 0 && (el.innerText || '').trim().length > 0) {
        const fs = `${Math.round(parseFloat(cs.fontSize) * 10) / 10}px`;
        const fw = String(cs.fontWeight || '400');
        const lh = cs.lineHeight;
        const typeKey = `${primaryFont}|${fs}|${fw}`;
        if (!typeScaleMap.has(typeKey)) {
          typeScaleMap.set(typeKey, { primaryFont, fontSize: fs, fontSizeNum: parseFloat(fs) || 16, fontWeight: fw, lineHeight: lh, count: 0 });
        }
        typeScaleMap.get(typeKey).count += 1;
      }

      // Spacing
      addPxSpace(cs.paddingTop);
      addPxSpace(cs.paddingRight);
      addPxSpace(cs.paddingBottom);
      addPxSpace(cs.paddingLeft);
      addPxSpace(cs.marginTop);
      addPxSpace(cs.marginBottom);
      addPxSpace(cs.gap);

      // Border Radius
      const br = cs.borderRadius;
      if (br && br !== '0px') {
        addCount(radiusCounts, br);
      }

      // Box Shadow
      const sh = cs.boxShadow;
      if (sh && sh !== 'none') {
        addCount(shadowCounts, sh);
      }
    }

    const colors = Array.from(colorCounts.entries())
      .map(([hex, count]) => ({ hex, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 16);

    const fontFamilies = Array.from(fontCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const typeScale = Array.from(typeScaleMap.values())
      .sort((a, b) => b.fontSizeNum - a.fontSizeNum)
      .slice(0, 10);

    const spacingScale = Array.from(spacingCounts.entries())
      .map(([value, count]) => ({ value, num: parseFloat(value), count }))
      .sort((a, b) => a.num - b.num)
      .slice(0, 14);

    const radii = Array.from(radiusCounts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const shadows = Array.from(shadowCounts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      domain: window.location.hostname.replace(/^www\./, '') || 'local',
      scannedElements: limit,
      colors,
      fontFamilies,
      typeScale,
      spacingScale,
      radii,
      shadows,
      generatedAt: Date.now()
    };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;
    if (message.type === 'START_INSPECTOR') {
      controller.start(message.mode || 'typography');
      sendResponse({ active: controller.active, mode: controller.mode });
    } else if (message.type === 'STOP_INSPECTOR') {
      controller.stop();
      sendResponse({ active: controller.active, mode: controller.mode });
    } else if (message.type === 'TOGGLE_INSPECTOR') {
      const state = controller.toggle(message.mode || 'typography');
      sendResponse(state);
    } else if (message.type === 'GET_INSPECTOR_STATE') {
      sendResponse({ active: controller.active, mode: controller.mode });
    } else if (message.type === 'EXTRACT_PAGE_COLORS') {
      sendResponse(extractPageColors());
    } else if (message.type === 'EXTRACT_DESIGN_SYSTEM') {
      sendResponse(extractDesignSystem());
    }
  });
})();
