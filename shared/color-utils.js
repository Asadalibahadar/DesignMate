/**
 * Design Mate — Shared Color, Contrast & Design Token Utilities
 */

export function normalizeHex(hex) {
  if (!hex || typeof hex !== 'string') return '#000000';
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length === 8) {
    clean = clean.slice(0, 6);
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#000000';
  return `#${clean.toUpperCase()}`;
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex).slice(1);
  const num = parseInt(norm, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function rgbToHsl(r, g, b) {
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
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

export function formatColorValues(hex) {
  const normalized = normalizeHex(hex);
  const { r, g, b } = hexToRgb(normalized);
  const { h, s, l } = rgbToHsl(r, g, b);
  return {
    hex: normalized,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${h}, ${s}%, ${l}%)`,
    r,
    g,
    b,
    h,
    s,
    l
  };
}

export function getRelativeLuminance(r, g, b) {
  const transform = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * transform(r) + 0.7152 * transform(g) + 0.0722 * transform(b);
}

export function getContrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const l1 = getRelativeLuminance(a.r, a.g, a.b);
  const l2 = getRelativeLuminance(b.r, b.g, b.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getBestTextColor(bgHex) {
  const whiteContrast = getContrastRatio(bgHex, '#FFFFFF');
  const darkContrast = getContrastRatio(bgHex, '#0B0D0A');
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#0B0D0A';
}

export function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hn < 60) [rp, gp, bp] = [c, x, 0];
  else if (hn < 120) [rp, gp, bp] = [x, c, 0];
  else if (hn < 180) [rp, gp, bp] = [0, c, x];
  else if (hn < 240) [rp, gp, bp] = [0, x, c];
  else if (hn < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255)
  };
}

/**
 * Generates a Tailwind-inspired color scale for any input hex:
 * - 5 Tints: 50, 100, 200, 300, 400
 * - Base: 500 (exact input color)
 * - 5 Shades: 600, 700, 800, 900, 950
 */
export function generateTailwindScale(baseHex) {
  const norm = normalizeHex(baseHex);
  const { r, g, b } = hexToRgb(norm);
  const { h, s, l } = rgbToHsl(r, g, b);

  // Target lightness & saturation adjustments relative to base color
  const tintSteps = [
    { step: '50', factor: 0.90, satScale: 0.72 },
    { step: '100', factor: 0.78, satScale: 0.80 },
    { step: '200', factor: 0.60, satScale: 0.88 },
    { step: '300', factor: 0.40, satScale: 0.94 },
    { step: '400', factor: 0.20, satScale: 0.98 }
  ];

  const shadeSteps = [
    { step: '600', factor: 0.18, satScale: 1.04 },
    { step: '700', factor: 0.36, satScale: 1.06 },
    { step: '800', factor: 0.54, satScale: 1.04 },
    { step: '900', factor: 0.72, satScale: 0.98 },
    { step: '950', factor: 0.84, satScale: 0.92 }
  ];

  const tints = tintSteps.map(({ step, factor, satScale }) => {
    const newL = Math.min(97, l + (97 - l) * factor);
    const newS = Math.min(100, Math.max(0, s * satScale));
    const rgb = hslToRgb(h, newS, newL);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    return { step, kind: 'tint', hex, ...formatColorValues(hex) };
  });

  const base = {
    step: '500',
    kind: 'base',
    hex: norm,
    ...formatColorValues(norm)
  };

  const shades = shadeSteps.map(({ step, factor, satScale }) => {
    const newL = Math.max(8, l - (l - 8) * factor);
    const newS = Math.min(100, Math.max(0, s * satScale));
    const rgb = hslToRgb(h, newS, newL);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    return { step, kind: 'shade', hex, ...formatColorValues(hex) };
  });

  return { tints, base, shades, all: [...tints, base, ...shades] };
}

export function formatTailwindScaleCss(scale, tokenName = 'primary') {
  const cleanName = slugify(tokenName);
  const lines = [':root {'];
  scale.all.forEach((item) => {
    lines.push(`  --color-${cleanName}-${item.step}: ${item.hex};`);
  });
  lines.push('}');
  return lines.join('\n');
}

export function classifyColorFamily(hex) {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  if (s < 12 || l <= 6 || l >= 96) return 'Neutrals';
  if (h < 20 || h >= 345) return 'Reds';
  if (h < 45) return 'Oranges & Browns';
  if (h < 70) return 'Yellows';
  if (h < 160) return 'Greens';
  if (h < 200) return 'Teals & Cyans';
  if (h < 255) return 'Blues';
  if (h < 300) return 'Purples';
  return 'Pinks & Magentas';
}

function colorDistance(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

/**
 * Deduplicates near-identical shades and groups extracted website colors into
 * organized shade families sorted from lightest to darkest.
 */
export function groupColorsByShadeFamily(rawColors = []) {
  const sortedByFreq = [...rawColors].sort((a, b) => (b.count || 1) - (a.count || 1));
  const merged = [];

  for (const item of sortedByFreq) {
    const hex = normalizeHex(item.hex);
    const existing = merged.find((m) => colorDistance(m.hex, hex) <= 10);
    if (existing) {
      existing.count += item.count || 1;
    } else {
      merged.push({
        hex,
        count: item.count || 1,
        ...formatColorValues(hex)
      });
    }
  }

  const familyOrder = [
    'Greens',
    'Blues',
    'Teals & Cyans',
    'Purples',
    'Pinks & Magentas',
    'Reds',
    'Oranges & Browns',
    'Yellows',
    'Neutrals'
  ];

  const groupsMap = new Map();
  merged.forEach((c) => {
    const family = classifyColorFamily(c.hex);
    if (!groupsMap.has(family)) groupsMap.set(family, []);
    groupsMap.get(family).push({ ...c, family });
  });

  const groups = [];
  familyOrder.forEach((family) => {
    const list = groupsMap.get(family);
    if (list && list.length > 0) {
      list.sort((a, b) => b.l - a.l);
      groups.push({ family, colors: list });
    }
  });

  return { groups, totalColors: merged.length };
}

export function formatDesignSystemCss(ds) {
  if (!ds) return ':root {}';
  const lines = [`/* Design System extracted from ${ds.domain || 'website'} */`, ':root {'];

  if (ds.colors?.length) {
    lines.push('  /* Colors */');
    ds.colors.forEach((c, idx) => lines.push(`  --ds-color-${idx + 1}: ${c.hex};`));
  }
  if (ds.fontFamilies?.length) {
    lines.push('', '  /* Font Families */');
    ds.fontFamilies.forEach((f, idx) => lines.push(`  --ds-font-${idx + 1}: ${f.fontFamily};`));
  }
  if (ds.spacingScale?.length) {
    lines.push('', '  /* Spacing */');
    ds.spacingScale.forEach((s, idx) => lines.push(`  --ds-space-${idx + 1}: ${s.value};`));
  }
  if (ds.radii?.length) {
    lines.push('', '  /* Border Radius */');
    ds.radii.forEach((r, idx) => lines.push(`  --ds-radius-${idx + 1}: ${r.value};`));
  }
  if (ds.shadows?.length) {
    lines.push('', '  /* Shadows */');
    ds.shadows.forEach((sh, idx) => lines.push(`  --ds-shadow-${idx + 1}: ${sh.value};`));
  }

  lines.push('}');
  return lines.join('\n');
}

export function extractDomain(url) {
  if (!url) return 'local';
  try {
    return new URL(url).hostname.replace(/^www\./, '') || 'local';
  } catch {
    return 'local';
  }
}

export function formatTypographyCss(item) {
  const lines = [
    `font-family: ${item.fontFamily};`,
    `font-size: ${item.fontSize};`,
    `font-weight: ${item.fontWeight};`,
    `line-height: ${item.lineHeight};`,
    `letter-spacing: ${item.letterSpacing};`,
    `color: ${item.colorHex};`
  ];
  return lines.join('\n');
}

function slugify(str) {
  return String(str || 'token')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'token';
}

export function formatCssVariables(colors = [], typography = []) {
  const lines = [':root {'];
  if (colors.length > 0) {
    lines.push('  /* Colors */');
    colors.forEach((c, idx) => {
      const base = c.name ? slugify(c.name) : `color-${idx + 1}`;
      lines.push(`  --dm-${base}: ${c.hex};`);
    });
  }
  if (typography.length > 0) {
    if (colors.length > 0) lines.push('');
    lines.push('  /* Typography */');
    typography.forEach((t, idx) => {
      const base = t.name ? slugify(t.name) : `type-${slugify(t.tag || 'text')}-${idx + 1}`;
      lines.push(`  --dm-${base}-font-family: ${t.fontFamily};`);
      lines.push(`  --dm-${base}-font-size: ${t.fontSize};`);
      lines.push(`  --dm-${base}-font-weight: ${t.fontWeight};`);
      lines.push(`  --dm-${base}-line-height: ${t.lineHeight};`);
      lines.push(`  --dm-${base}-letter-spacing: ${t.letterSpacing};`);
      lines.push(`  --dm-${base}-color: ${t.colorHex};`);
    });
  }
  lines.push('}');
  return lines.join('\n');
}

export function formatDesignTokensJson(colors = [], typography = []) {
  const payload = {
    $schema: 'https://tr.designtokens.org/format/',
    exportedAt: new Date().toISOString(),
    generator: 'Design Mate v1.0.0',
    color: {},
    typography: {}
  };

  colors.forEach((c, idx) => {
    const key = c.name ? slugify(c.name) : `color-${idx + 1}`;
    const uniqueKey = payload.color[key] ? `${key}-${idx + 1}` : key;
    payload.color[uniqueKey] = {
      $type: 'color',
      $value: c.hex,
      rgb: c.rgb,
      hsl: c.hsl,
      source: c.domain || 'unknown'
    };
  });

  typography.forEach((t, idx) => {
    const key = t.name ? slugify(t.name) : `${slugify(t.tag || 'text')}-${idx + 1}`;
    const uniqueKey = payload.typography[key] ? `${key}-${idx + 1}` : key;
    payload.typography[uniqueKey] = {
      $type: 'typography',
      $value: {
        fontFamily: t.fontFamily,
        fontSize: t.fontSize,
        fontWeight: t.fontWeight,
        lineHeight: t.lineHeight,
        letterSpacing: t.letterSpacing,
        color: t.colorHex
      },
      source: t.domain || 'unknown'
    };
  });

  return JSON.stringify(payload, null, 2);
}
