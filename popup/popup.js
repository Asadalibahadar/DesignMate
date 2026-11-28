import {
  normalizeHex,
  formatColorValues,
  getContrastRatio,
  getBestTextColor,
  extractDomain,
  formatTypographyCss,
  formatCssVariables,
  formatDesignTokensJson,
  generateTailwindScale,
  formatTailwindScaleCss,
  groupColorsByShadeFamily,
  formatDesignSystemCss
} from '../shared/color-utils.js';

const state = {
  activeTab: 'inspector',
  activeDomain: 'ready',
  currentColor: formatColorValues('#ABDF75'),
  scaleBaseHex: '#ABDF75',
  scaleName: 'brand',
  recentColors: [],
  colors: [],
  typography: [],
  lastInspectedType: null,
  lastInspectedSpacing: null,
  extractedPalette: null,
  designSystem: null,
  libraryFilter: 'all',
  searchQuery: '',
  inspectorActive: false,
  inspectorMode: 'typography'
};

const els = {
  activeDomain: document.getElementById('active-domain'),
  libraryCount: document.getElementById('library-count'),
  tabs: document.querySelectorAll('.tab'),
  panels: {
    inspector: document.getElementById('panel-inspector'),
    extractor: document.getElementById('panel-extractor'),
    system: document.getElementById('panel-system'),
    palette: document.getElementById('panel-palette'),
    library: document.getElementById('panel-library')
  },
  btnEyedropper: document.getElementById('btn-eyedropper'),
  btnSendToScale: document.getElementById('btn-send-to-scale'),
  swatchBanner: document.getElementById('swatch-banner'),
  swatchHexHero: document.getElementById('swatch-hex-hero'),
  contrastWhite: document.getElementById('contrast-white'),
  contrastDark: document.getElementById('contrast-dark'),
  valHex: document.getElementById('val-hex'),
  valRgb: document.getElementById('val-rgb'),
  valHsl: document.getElementById('val-hsl'),
  colorNameInput: document.getElementById('color-name-input'),
  btnSaveColor: document.getElementById('btn-save-color'),
  recentSwatches: document.getElementById('recent-swatches'),

  btnToggleInspector: document.getElementById('btn-toggle-inspector'),
  inspectorBtnLabel: document.getElementById('inspector-btn-label'),
  btnToggleSpacing: document.getElementById('btn-toggle-spacing'),
  spacingBtnLabel: document.getElementById('spacing-btn-label'),
  typeNotice: document.getElementById('type-notice'),
  typeEmpty: document.getElementById('type-empty'),
  typeDetails: document.getElementById('type-details'),
  typePrimaryFont: document.getElementById('type-primary-font'),
  typeFontStack: document.getElementById('type-font-stack'),
  typeTag: document.getElementById('type-tag'),
  typeSize: document.getElementById('type-size'),
  typeWeight: document.getElementById('type-weight'),
  typeLh: document.getElementById('type-lh'),
  typeLs: document.getElementById('type-ls'),
  typeSwatch: document.getElementById('type-swatch'),
  typeColorHex: document.getElementById('type-color-hex'),
  typeColorRgb: document.getElementById('type-color-rgb'),
  btnCopyTypeColor: document.getElementById('btn-copy-type-color'),
  btnCopyTypeCss: document.getElementById('btn-copy-type-css'),
  btnDownloadType: document.getElementById('btn-download-type'),
  btnSaveType: document.getElementById('btn-save-type'),

  spacingTag: document.getElementById('spacing-tag'),
  spacingEmpty: document.getElementById('spacing-empty'),
  spacingDetails: document.getElementById('spacing-details'),
  spWidth: document.getElementById('sp-width'),
  spHeight: document.getElementById('sp-height'),
  spMt: document.getElementById('sp-mt'),
  spMr: document.getElementById('sp-mr'),
  spMb: document.getElementById('sp-mb'),
  spMl: document.getElementById('sp-ml'),
  spPt: document.getElementById('sp-pt'),
  spPr: document.getElementById('sp-pr'),
  spPb: document.getElementById('sp-pb'),
  spPl: document.getElementById('sp-pl'),
  spSize: document.getElementById('sp-size'),
  btnCopySpacingCss: document.getElementById('btn-copy-spacing-css'),

  btnExtractPalette: document.getElementById('btn-extract-palette'),
  extractorNotice: document.getElementById('extractor-notice'),
  extractorSummary: document.getElementById('extractor-summary'),
  extractorStats: document.getElementById('extractor-stats'),
  extractorDomain: document.getElementById('extractor-domain'),
  extractorGroups: document.getElementById('extractor-groups'),
  btnCopyExtractedCss: document.getElementById('btn-copy-extracted-css'),
  btnSaveExtractedPalette: document.getElementById('btn-save-extracted-palette'),

  btnExtractSystem: document.getElementById('btn-extract-system'),
  systemNotice: document.getElementById('system-notice'),
  systemSummary: document.getElementById('system-summary'),
  systemStats: document.getElementById('system-stats'),
  systemDomain: document.getElementById('system-domain'),
  systemSections: document.getElementById('system-sections'),
  btnCopySystemCss: document.getElementById('btn-copy-system-css'),
  btnExportSystemJson: document.getElementById('btn-export-system-json'),

  btnUseActiveColor: document.getElementById('btn-use-active-color'),
  scaleColorPicker: document.getElementById('scale-color-picker'),
  scaleHexInput: document.getElementById('scale-hex-input'),
  scaleNameInput: document.getElementById('scale-name-input'),
  scaleTints: document.getElementById('scale-tints'),
  scaleBase: document.getElementById('scale-base'),
  scaleShades: document.getElementById('scale-shades'),
  btnCopyScaleCss: document.getElementById('btn-copy-scale-css'),
  btnSaveScale: document.getElementById('btn-save-scale'),

  librarySearch: document.getElementById('library-search'),
  filterPills: document.querySelectorAll('.filter-pill'),
  libraryList: document.getElementById('library-list'),
  btnExportCss: document.getElementById('btn-export-css'),
  btnExportJson: document.getElementById('btn-export-json'),
  toast: document.getElementById('toast')
};

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, 1600);
}

async function copyToClipboard(text, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast('Clipboard permission denied');
  }
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function renderColorCard() {
  const c = state.currentColor;
  els.swatchBanner.style.background = c.hex;
  els.swatchHexHero.textContent = c.hex;
  els.swatchHexHero.style.color = getBestTextColor(c.hex);

  const wRatio = getContrastRatio(c.hex, '#FFFFFF');
  const dRatio = getContrastRatio(c.hex, '#0D110A');
  els.contrastWhite.textContent = `W ${wRatio}:1`;
  els.contrastDark.textContent = `D ${dRatio}:1`;

  els.valHex.textContent = c.hex;
  els.valRgb.textContent = c.rgb;
  els.valHsl.textContent = c.hsl;
}

function renderRecentSwatches() {
  els.recentSwatches.innerHTML = '';
  if (state.recentColors.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'recent-empty';
    empty.textContent = 'Picked colors appear here';
    els.recentSwatches.appendChild(empty);
    return;
  }

  state.recentColors.forEach((hex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'recent-swatch';
    btn.style.background = hex;
    btn.title = hex;
    btn.setAttribute('aria-label', `Select ${hex}`);
    btn.addEventListener('click', () => {
      state.currentColor = formatColorValues(hex);
      renderColorCard();
      copyToClipboard(hex, `Selected & copied ${hex}`);
    });
    els.recentSwatches.appendChild(btn);
  });
}

function renderTypographyCard() {
  const t = state.lastInspectedType;
  if (!t) {
    els.typeEmpty.classList.remove('hidden');
    els.typeDetails.classList.add('hidden');
    els.typeTag.classList.add('hidden');
    return;
  }

  els.typeEmpty.classList.add('hidden');
  els.typeDetails.classList.remove('hidden');
  els.typeTag.classList.remove('hidden');

  els.typePrimaryFont.textContent = t.primaryFont;
  els.typeFontStack.textContent = t.fontFamily;
  els.typeTag.textContent = t.tag;
  els.typeSize.textContent = `${t.fontSize} (${t.fontSizeRem || ''})`.replace(' ()', '');
  els.typeWeight.textContent = t.weightLabel ? `${t.fontWeight} ${t.weightLabel}` : t.fontWeight;
  els.typeLh.textContent = t.lineHeight;
  els.typeLs.textContent = t.letterSpacing;
  els.typeSwatch.style.background = t.colorHex;
  els.typeColorHex.textContent = t.colorHex;
  els.typeColorRgb.textContent = t.colorRgb;
}

function renderInspectorButton() {
  const isTypeActive = state.inspectorActive && state.inspectorMode === 'typography';
  const isSpaceActive = state.inspectorActive && state.inspectorMode === 'spacing';

  els.btnToggleInspector.classList.toggle('is-active', isTypeActive);
  els.inspectorBtnLabel.textContent = isTypeActive ? 'Stop' : 'Type';

  els.btnToggleSpacing.classList.toggle('is-active', isSpaceActive);
  els.spacingBtnLabel.textContent = isSpaceActive ? 'Stop' : 'Spacing';
}

function renderSpacingCard() {
  const s = state.lastInspectedSpacing;
  if (!s) {
    els.spacingEmpty.classList.remove('hidden');
    els.spacingDetails.classList.add('hidden');
    els.spacingTag.classList.add('hidden');
    return;
  }

  els.spacingEmpty.classList.add('hidden');
  els.spacingDetails.classList.remove('hidden');
  els.spacingTag.classList.remove('hidden');

  els.spacingTag.textContent = s.tag;
  els.spWidth.textContent = `${s.width}px`;
  els.spHeight.textContent = `${s.height}px`;
  els.spMt.textContent = s.margin.top;
  els.spMr.textContent = s.margin.right;
  els.spMb.textContent = s.margin.bottom;
  els.spMl.textContent = s.margin.left;
  els.spPt.textContent = s.padding.top;
  els.spPr.textContent = s.padding.right;
  els.spPb.textContent = s.padding.bottom;
  els.spPl.textContent = s.padding.left;
  els.spSize.textContent = `${s.width} × ${s.height}`;
}

function createScaleChip(item) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'scale-chip';
  btn.title = `${item.step}: ${item.hex} (click to copy)`;

  const swatch = document.createElement('div');
  swatch.className = 'scale-chip-swatch';
  swatch.style.background = item.hex;

  const meta = document.createElement('div');
  meta.className = 'scale-chip-meta';

  const stepEl = document.createElement('span');
  stepEl.className = 'scale-step';
  stepEl.textContent = item.step;

  const hexEl = document.createElement('span');
  hexEl.className = 'scale-hex';
  hexEl.textContent = item.hex;

  meta.append(stepEl, hexEl);
  btn.append(swatch, meta);

  btn.addEventListener('click', () => {
    copyToClipboard(item.hex, `Copied ${item.step}: ${item.hex}`);
  });

  return btn;
}

function renderTailwindScale() {
  const scale = generateTailwindScale(state.scaleBaseHex);
  els.scaleColorPicker.value = scale.base.hex;
  els.scaleHexInput.value = scale.base.hex;

  els.scaleTints.innerHTML = '';
  scale.tints.forEach((item) => els.scaleTints.appendChild(createScaleChip(item)));

  els.scaleBase.innerHTML = '';
  const baseCard = document.createElement('button');
  baseCard.type = 'button';
  baseCard.className = 'scale-base-card';
  baseCard.innerHTML = `
    <span class="scale-base-swatch" style="background: ${scale.base.hex}"></span>
    <span class="scale-base-info">
      <span class="scale-base-title">500 · ${scale.base.hex}</span>
      <span class="scale-base-sub">${scale.base.rgb} · ${scale.base.hsl}</span>
    </span>
    <span class="format-action">Copy</span>
  `;
  baseCard.addEventListener('click', () => {
    copyToClipboard(scale.base.hex, `Copied 500: ${scale.base.hex}`);
  });
  els.scaleBase.appendChild(baseCard);

  els.scaleShades.innerHTML = '';
  scale.shades.forEach((item) => els.scaleShades.appendChild(createScaleChip(item)));
}

function renderExtractedPalette() {
  const data = state.extractedPalette;
  if (!data || !data.groups || data.groups.length === 0) {
    els.extractorSummary.classList.add('hidden');
    return;
  }

  els.extractorSummary.classList.remove('hidden');
  els.extractorStats.textContent = `${data.totalColors} colors · ${data.groups.length} shade groups`;
  els.extractorDomain.textContent = data.domain || state.activeDomain;
  els.extractorGroups.innerHTML = '';

  data.groups.forEach((group) => {
    const card = document.createElement('div');
    card.className = 'family-card';

    const header = document.createElement('div');
    header.className = 'family-header';
    const title = document.createElement('span');
    title.className = 'section-label';
    title.textContent = group.family;
    const count = document.createElement('span');
    count.className = 'scale-range';
    count.textContent = `${group.colors.length} shades`;
    header.append(title, count);

    const grid = document.createElement('div');
    grid.className = 'family-grid';

    group.colors.forEach((c) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ext-chip';
      chip.title = `${c.hex} (used ${c.count}×) — click to copy`;

      const sw = document.createElement('div');
      sw.className = 'ext-swatch';
      sw.style.background = c.hex;

      const meta = document.createElement('div');
      meta.className = 'ext-meta';
      const hexEl = document.createElement('span');
      hexEl.className = 'ext-hex';
      hexEl.textContent = c.hex;
      const cntEl = document.createElement('span');
      cntEl.className = 'ext-count';
      cntEl.textContent = `${c.count}×`;
      meta.append(hexEl, cntEl);

      chip.append(sw, meta);
      chip.addEventListener('click', () => {
        state.currentColor = formatColorValues(c.hex);
        state.scaleBaseHex = c.hex;
        renderColorCard();
        renderTailwindScale();
        copyToClipboard(c.hex, `Copied ${c.hex}`);
      });

      grid.appendChild(chip);
    });

    card.append(header, grid);
    els.extractorGroups.appendChild(card);
  });
}

function createSystemCard(title, badgeText) {
  const card = document.createElement('div');
  card.className = 'card';
  const top = document.createElement('div');
  top.className = 'card-top-label';
  const label = document.createElement('span');
  label.className = 'section-label';
  label.textContent = title;
  const badge = document.createElement('span');
  badge.className = 'scale-range';
  badge.textContent = badgeText;
  top.append(label, badge);
  card.appendChild(top);
  return card;
}

function renderDesignSystem() {
  const ds = state.designSystem;
  if (!ds) {
    els.systemSummary.classList.add('hidden');
    return;
  }

  els.systemSummary.classList.remove('hidden');
  const totalTokens = (ds.colors?.length || 0) + (ds.typeScale?.length || 0) + (ds.spacingScale?.length || 0) + (ds.radii?.length || 0) + (ds.shadows?.length || 0);
  els.systemStats.textContent = `${totalTokens} system tokens`;
  els.systemDomain.textContent = ds.domain || state.activeDomain;
  els.systemSections.innerHTML = '';

  // 1. Colors
  if (ds.colors?.length) {
    const card = createSystemCard('Colors', `${ds.colors.length}`);
    const wrap = document.createElement('div');
    wrap.className = 'ds-swatches';
    ds.colors.forEach((c) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'ds-swatch-pill';
      pill.innerHTML = `<span class="ds-dot" style="background:${c.hex}"></span><span class="ds-mono">${c.hex}</span>`;
      pill.addEventListener('click', () => copyToClipboard(c.hex, `Copied ${c.hex}`));
      wrap.appendChild(pill);
    });
    card.appendChild(wrap);
    els.systemSections.appendChild(card);
  }

  // 2. Typography Scale
  if (ds.typeScale?.length) {
    const card = createSystemCard('Typography Scale', `${ds.fontFamilies?.length || 0} fonts`);
    const list = document.createElement('div');
    list.className = 'ds-type-list';
    ds.typeScale.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'ds-type-row';
      row.innerHTML = `<span class="ds-type-font">${t.primaryFont}</span><span class="ds-type-meta">${t.fontSize} · w${t.fontWeight}</span>`;
      list.appendChild(row);
    });
    card.appendChild(list);
    els.systemSections.appendChild(card);
  }

  // 3. Spacing Scale
  if (ds.spacingScale?.length) {
    const card = createSystemCard('Spacing Scale', `${ds.spacingScale.length} tokens`);
    const wrap = document.createElement('div');
    wrap.className = 'ds-token-pills';
    ds.spacingScale.forEach((s) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'ds-token-pill';
      pill.textContent = s.value;
      pill.addEventListener('click', () => copyToClipboard(s.value, `Copied ${s.value}`));
      wrap.appendChild(pill);
    });
    card.appendChild(wrap);
    els.systemSections.appendChild(card);
  }

  // 4. Border Radius
  if (ds.radii?.length) {
    const card = createSystemCard('Border Radius', `${ds.radii.length}`);
    const grid = document.createElement('div');
    grid.className = 'ds-radii-grid';
    ds.radii.forEach((r) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'ds-radius-item';
      item.innerHTML = `<span class="ds-radius-preview" style="border-radius:${r.value}"></span><span class="ds-mono">${r.value}</span>`;
      item.addEventListener('click', () => copyToClipboard(`border-radius: ${r.value};`, `Copied ${r.value}`));
      grid.appendChild(item);
    });
    card.appendChild(grid);
    els.systemSections.appendChild(card);
  }

  // 5. Shadows
  if (ds.shadows?.length) {
    const card = createSystemCard('Elevation & Shadows', `${ds.shadows.length}`);
    const list = document.createElement('div');
    list.className = 'ds-shadow-list';
    ds.shadows.forEach((sh) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'ds-shadow-item';
      item.innerHTML = `<span class="ds-shadow-box" style="box-shadow:${sh.value}"></span><span class="ds-shadow-val">${sh.value}</span>`;
      item.addEventListener('click', () => copyToClipboard(`box-shadow: ${sh.value};`, 'Copied box-shadow'));
      list.appendChild(item);
    });
    card.appendChild(list);
    els.systemSections.appendChild(card);
  }
}

function updateLibraryCount() {
  els.libraryCount.textContent = String(state.colors.length + state.typography.length);
}

function renderLibrary() {
  updateLibraryCount();
  els.libraryList.innerHTML = '';

  const q = state.searchQuery.trim().toLowerCase();
  const showColors = state.libraryFilter === 'all' || state.libraryFilter === 'colors';
  const showType = state.libraryFilter === 'all' || state.libraryFilter === 'typography';

  const items = [];
  if (showColors) {
    state.colors.forEach((c) => {
      const hay = `${c.name || ''} ${c.hex} ${c.rgb} ${c.domain || ''}`.toLowerCase();
      if (!q || hay.includes(q)) items.push({ kind: 'color', data: c });
    });
  }
  if (showType) {
    state.typography.forEach((t) => {
      const hay = `${t.primaryFont} ${t.fontFamily} ${t.tag} ${t.colorHex} ${t.domain || ''}`.toLowerCase();
      if (!q || hay.includes(q)) items.push({ kind: 'type', data: t });
    });
  }

  items.sort((a, b) => (b.data.createdAt || 0) - (a.data.createdAt || 0));

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'lib-empty';
    empty.textContent = q
      ? 'No matching tokens found.'
      : 'Your Design Library is empty. Save colors, scales, or typography specs to build your token collection.';
    els.libraryList.appendChild(empty);
    return;
  }

  items.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'lib-item';

    if (entry.kind === 'color') {
      const c = entry.data;
      const swatch = document.createElement('span');
      swatch.className = 'lib-swatch';
      swatch.style.background = c.hex;

      const info = document.createElement('div');
      info.className = 'lib-info';
      const title = document.createElement('div');
      title.className = 'lib-title';
      title.textContent = c.name ? `${c.name} · ${c.hex}` : c.hex;
      const sub = document.createElement('div');
      sub.className = 'lib-sub';
      sub.textContent = `${c.rgb} · ${c.domain || 'local'}`;
      info.append(title, sub);

      const btns = document.createElement('div');
      btns.className = 'lib-btns';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'icon-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => copyToClipboard(c.hex, `Copied ${c.hex}`));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn danger';
      delBtn.textContent = '×';
      delBtn.title = 'Remove color';
      delBtn.addEventListener('click', async () => {
        state.colors = state.colors.filter((item) => item.hex !== c.hex);
        await chrome.storage.local.set({ colors: state.colors });
        renderLibrary();
        showToast('Removed color');
      });

      btns.append(copyBtn, delBtn);
      row.append(swatch, info, btns);
    } else {
      const t = entry.data;
      const badge = document.createElement('span');
      badge.className = 'lib-type-badge';
      badge.textContent = (t.tag || 'T').toUpperCase().slice(0, 3);

      const info = document.createElement('div');
      info.className = 'lib-info';
      const title = document.createElement('div');
      title.className = 'lib-title';
      title.textContent = `${t.primaryFont} · ${t.fontSize}`;
      const sub = document.createElement('div');
      sub.className = 'lib-sub';
      sub.textContent = `w${t.fontWeight} · ${t.colorHex} · ${t.domain || 'local'}`;
      info.append(title, sub);

      const btns = document.createElement('div');
      btns.className = 'lib-btns';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'icon-btn';
      copyBtn.textContent = 'CSS';
      copyBtn.addEventListener('click', () => copyToClipboard(formatTypographyCss(t), 'Copied CSS'));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn danger';
      delBtn.textContent = '×';
      delBtn.title = 'Remove typography token';
      delBtn.addEventListener('click', async () => {
        state.typography = state.typography.filter((item) => item.id !== t.id);
        await chrome.storage.local.set({ typography: state.typography });
        renderLibrary();
        showToast('Removed typography token');
      });

      btns.append(copyBtn, delBtn);
      row.append(badge, info, btns);
    }

    els.libraryList.appendChild(row);
  });
}

function switchTab(tabName) {
  state.activeTab = tabName;
  els.tabs.forEach((btn) => {
    const isTarget = btn.dataset.tab === tabName;
    btn.classList.toggle('active', isTarget);
    btn.setAttribute('aria-selected', String(isTarget));
  });
  Object.entries(els.panels).forEach(([key, panel]) => {
    panel.classList.toggle('active', key === tabName);
  });
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function isRestrictedUrl(url) {
  if (!url) return true;
  return /^(chrome|chrome-extension|edge|about|devtools|view-source):/i.test(url);
}

async function ensureInspectorInjected(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: 'GET_INSPECTOR_STATE' });
    return res;
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/inspector.js']
    });
    return { active: false };
  }
}

async function init() {
  const stored = await chrome.storage.local.get([
    'colors',
    'typography',
    'recentColors',
    'lastPickedColor',
    'lastInspectedType',
    'lastInspectedSpacing',
    'lastExtractedPalette',
    'lastDesignSystem'
  ]);

  state.colors = stored.colors || [];
  state.typography = stored.typography || [];
  state.recentColors = stored.recentColors || [];
  if (stored.lastPickedColor) {
    state.currentColor = formatColorValues(stored.lastPickedColor);
    state.scaleBaseHex = state.currentColor.hex;
  }
  state.lastInspectedType = stored.lastInspectedType || null;
  state.lastInspectedSpacing = stored.lastInspectedSpacing || null;
  state.extractedPalette = stored.lastExtractedPalette || null;
  state.designSystem = stored.lastDesignSystem || null;

  const tab = await getActiveTab();
  if (tab?.url) {
    state.activeDomain = extractDomain(tab.url);
    els.activeDomain.textContent = state.activeDomain;
  }

  if (tab?.id && !isRestrictedUrl(tab.url)) {
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'GET_INSPECTOR_STATE' });
      state.inspectorActive = Boolean(res?.active);
      state.inspectorMode = res?.mode || 'typography';
    } catch {
      state.inspectorActive = false;
    }
  }

  renderColorCard();
  renderRecentSwatches();
  renderTypographyCard();
  renderSpacingCard();
  renderExtractedPalette();
  renderDesignSystem();
  renderInspectorButton();
  renderTailwindScale();
  renderLibrary();
}

// Event Listeners
els.tabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('.format-row[data-copy-target]').forEach((row) => {
  row.addEventListener('click', () => {
    const targetId = row.dataset.copyTarget;
    const text = document.getElementById(targetId)?.textContent || '';
    if (text) copyToClipboard(text, `Copied ${text}`);
  });
});

els.btnEyedropper.addEventListener('click', async () => {
  if (!window.EyeDropper) {
    showToast('EyeDropper API not supported in this browser');
    return;
  }
  try {
    const dropper = new window.EyeDropper();
    const result = await dropper.open();
    if (!result?.sRGBHex) return;

    const formatted = formatColorValues(result.sRGBHex);
    state.currentColor = formatted;
    state.scaleBaseHex = formatted.hex;
    state.recentColors = [formatted.hex, ...state.recentColors.filter((h) => h !== formatted.hex)].slice(0, 8);

    await chrome.storage.local.set({
      lastPickedColor: formatted.hex,
      recentColors: state.recentColors
    });

    renderColorCard();
    renderRecentSwatches();
    renderTailwindScale();
    await copyToClipboard(formatted.hex, `Picked & copied ${formatted.hex}`);
  } catch (err) {
    if (err?.name !== 'AbortError') {
      showToast('Could not open eyedropper');
    }
  }
});

els.btnSendToScale.addEventListener('click', () => {
  state.scaleBaseHex = state.currentColor.hex;
  renderTailwindScale();
  switchTab('palette');
});

els.btnUseActiveColor.addEventListener('click', () => {
  state.scaleBaseHex = state.currentColor.hex;
  renderTailwindScale();
  showToast(`Loaded ${state.scaleBaseHex}`);
});

els.scaleColorPicker.addEventListener('input', (e) => {
  state.scaleBaseHex = normalizeHex(e.target.value);
  renderTailwindScale();
});

els.scaleHexInput.addEventListener('input', (e) => {
  const val = e.target.value.trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(val)) {
    state.scaleBaseHex = normalizeHex(val);
    renderTailwindScale();
  }
});

els.scaleNameInput.addEventListener('input', (e) => {
  state.scaleName = e.target.value.trim() || 'brand';
});

els.btnCopyScaleCss.addEventListener('click', () => {
  const scale = generateTailwindScale(state.scaleBaseHex);
  const css = formatTailwindScaleCss(scale, state.scaleName);
  copyToClipboard(css, 'Copied Tailwind CSS scale');
});

els.btnSaveScale.addEventListener('click', async () => {
  const scale = generateTailwindScale(state.scaleBaseHex);
  const baseName = (els.scaleNameInput.value.trim() || 'brand').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const { colors = [] } = await chrome.storage.local.get('colors');

  let updated = [...colors];
  for (const item of [...scale.all].reverse()) {
    const token = {
      id: `color-${Date.now()}-${item.step}`,
      name: `${baseName}-${item.step}`,
      hex: item.hex,
      rgb: item.rgb,
      hsl: item.hsl,
      domain: 'tailwind-scale',
      createdAt: Date.now()
    };
    updated = [token, ...updated.filter((c) => c.hex !== token.hex)];
  }
  updated = updated.slice(0, 200);
  await chrome.storage.local.set({ colors: updated });
  state.colors = updated;
  renderLibrary();
  showToast(`Saved 11-step "${baseName}" scale`);
});

els.btnSaveColor.addEventListener('click', async () => {
  const c = state.currentColor;
  const tokenName = els.colorNameInput.value.trim();
  const token = {
    id: `color-${Date.now()}`,
    name: tokenName || '',
    hex: c.hex,
    rgb: c.rgb,
    hsl: c.hsl,
    domain: state.activeDomain,
    createdAt: Date.now()
  };

  const res = await chrome.runtime.sendMessage({
    type: 'SAVE_COLOR_TOKEN',
    payload: token
  });

  if (res?.ok) {
    state.colors = res.colors;
    els.colorNameInput.value = '';
    renderLibrary();
    showToast(`Saved ${c.hex} to Library`);
  }
});

async function launchPageInspector(mode) {
  els.typeNotice.classList.add('hidden');
  const tab = await getActiveTab();
  if (!tab?.id || isRestrictedUrl(tab.url)) {
    els.typeNotice.textContent = 'Cannot inspect browser system pages. Open any website tab and try again.';
    els.typeNotice.classList.remove('hidden');
    return;
  }

  try {
    await ensureInspectorInjected(tab.id);
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_INSPECTOR', mode });
    state.inspectorActive = Boolean(res?.active);
    state.inspectorMode = res?.mode || mode;
    renderInspectorButton();
    if (state.inspectorActive) {
      window.close();
    }
  } catch (err) {
    els.typeNotice.textContent = `Unable to start inspector: ${err?.message || 'Permission denied'}`;
    els.typeNotice.classList.remove('hidden');
  }
}

els.btnToggleInspector.addEventListener('click', () => launchPageInspector('typography'));
els.btnToggleSpacing.addEventListener('click', () => launchPageInspector('spacing'));

els.btnCopySpacingCss.addEventListener('click', () => {
  const s = state.lastInspectedSpacing;
  if (!s) return;
  const css = [
    `width: ${s.width}px;`,
    `height: ${s.height}px;`,
    `padding: ${s.padding.top}px ${s.padding.right}px ${s.padding.bottom}px ${s.padding.left}px;`,
    `margin: ${s.margin.top}px ${s.margin.right}px ${s.margin.bottom}px ${s.margin.left}px;`
  ].join('\n');
  copyToClipboard(css, 'Copied spacing CSS');
});

els.btnExtractPalette.addEventListener('click', async () => {
  els.extractorNotice.classList.add('hidden');
  const tab = await getActiveTab();
  if (!tab?.id || isRestrictedUrl(tab.url)) {
    els.extractorNotice.textContent = 'Cannot extract colors from browser system pages. Open any website tab and try again.';
    els.extractorNotice.classList.remove('hidden');
    return;
  }

  try {
    await ensureInspectorInjected(tab.id);
    const raw = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_PAGE_COLORS' });
    const grouped = groupColorsByShadeFamily(raw?.colors || []);
    state.extractedPalette = {
      ...grouped,
      domain: raw?.domain || state.activeDomain,
      extractedAt: Date.now()
    };
    await chrome.storage.local.set({ lastExtractedPalette: state.extractedPalette });
    renderExtractedPalette();
    showToast(`Extracted ${grouped.totalColors} colors`);
  } catch (err) {
    els.extractorNotice.textContent = `Unable to extract colors: ${err?.message || 'Permission denied'}`;
    els.extractorNotice.classList.remove('hidden');
  }
});

els.btnCopyExtractedCss.addEventListener('click', () => {
  const data = state.extractedPalette;
  if (!data || !data.groups?.length) {
    showToast('Extract website colors first');
    return;
  }
  const lines = [':root {'];
  data.groups.forEach((g) => {
    const slug = g.family.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    lines.push(`  /* ${g.family} */`);
    g.colors.forEach((c, idx) => {
      lines.push(`  --${slug}-${idx + 1}: ${c.hex};`);
    });
  });
  lines.push('}');
  copyToClipboard(lines.join('\n'), 'Copied palette CSS variables');
});

els.btnSaveExtractedPalette.addEventListener('click', async () => {
  const data = state.extractedPalette;
  if (!data || !data.groups?.length) {
    showToast('Extract website colors first');
    return;
  }
  const { colors = [] } = await chrome.storage.local.get('colors');
  let updated = [...colors];
  let added = 0;

  data.groups.forEach((g) => {
    const familySlug = g.family.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    g.colors.forEach((c, idx) => {
      const token = {
        id: `color-${Date.now()}-${familySlug}-${idx}`,
        name: `${familySlug}-${idx + 1}`,
        hex: c.hex,
        rgb: c.rgb,
        hsl: c.hsl,
        domain: data.domain || state.activeDomain,
        createdAt: Date.now()
      };
      if (!updated.some((existing) => existing.hex === token.hex)) {
        added++;
      }
      updated = [token, ...updated.filter((item) => item.hex !== token.hex)];
    });
  });

  updated = updated.slice(0, 200);
  await chrome.storage.local.set({ colors: updated });
  state.colors = updated;
  renderLibrary();
  showToast(`Saved ${data.totalColors} palette colors (${added} new)`);
});

els.btnExtractSystem.addEventListener('click', async () => {
  els.systemNotice.classList.add('hidden');
  const tab = await getActiveTab();
  if (!tab?.id || isRestrictedUrl(tab.url)) {
    els.systemNotice.textContent = 'Cannot extract design system from browser system pages. Open any website tab and try again.';
    els.systemNotice.classList.remove('hidden');
    return;
  }

  try {
    await ensureInspectorInjected(tab.id);
    const ds = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_DESIGN_SYSTEM' });
    state.designSystem = ds;
    await chrome.storage.local.set({ lastDesignSystem: ds });
    renderDesignSystem();
    showToast(`Generated system for ${ds.domain}`);
  } catch (err) {
    els.systemNotice.textContent = `Unable to generate design system: ${err?.message || 'Permission denied'}`;
    els.systemNotice.classList.remove('hidden');
  }
});

els.btnCopySystemCss.addEventListener('click', () => {
  if (!state.designSystem) {
    showToast('Generate a design system first');
    return;
  }
  copyToClipboard(formatDesignSystemCss(state.designSystem), 'Copied Design System CSS');
});

els.btnExportSystemJson.addEventListener('click', () => {
  if (!state.designSystem) {
    showToast('Generate a design system first');
    return;
  }
  const domain = (state.designSystem.domain || 'website').replace(/[^a-z0-9.-]+/gi, '-');
  downloadFile(`${domain}-design-system.json`, JSON.stringify(state.designSystem, null, 2), 'application/json');
  showToast(`Exported ${domain}-design-system.json`);
});

els.btnCopyTypeColor.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!state.lastInspectedType) return;
  const hex = state.lastInspectedType.colorHex;
  state.currentColor = formatColorValues(hex);
  state.scaleBaseHex = hex;
  renderColorCard();
  renderTailwindScale();
  copyToClipboard(hex, `Copied ${hex}`);
});

els.btnCopyTypeCss.addEventListener('click', () => {
  if (!state.lastInspectedType) return;
  copyToClipboard(formatTypographyCss(state.lastInspectedType), 'Copied typography CSS');
});

els.btnDownloadType.addEventListener('click', () => {
  const t = state.lastInspectedType;
  if (!t) return;
  const safeFont = t.primaryFont.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const payload = {
    generator: 'Design Mate',
    exportedAt: new Date().toISOString(),
    source: t.url || t.domain,
    element: `<${t.tag}>`,
    typography: t,
    css: formatTypographyCss(t)
  };
  downloadFile(`design-mate-${safeFont}-${t.tag}.json`, JSON.stringify(payload, null, 2), 'application/json');
  showToast('Downloaded font spec');
});

els.btnSaveType.addEventListener('click', async () => {
  if (!state.lastInspectedType) return;
  const res = await chrome.runtime.sendMessage({
    type: 'SAVE_TYPOGRAPHY_TOKEN',
    payload: state.lastInspectedType
  });
  if (res?.ok) {
    state.typography = res.typography;
    renderLibrary();
    showToast('Saved typography to Library');
  }
});

els.librarySearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderLibrary();
});

els.filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    state.libraryFilter = pill.dataset.filter;
    els.filterPills.forEach((p) => p.classList.toggle('active', p === pill));
    renderLibrary();
  });
});

els.btnExportCss.addEventListener('click', async () => {
  if (state.colors.length === 0 && state.typography.length === 0) {
    showToast('Save tokens to Library first');
    return;
  }
  const css = formatCssVariables(state.colors, state.typography);
  await copyToClipboard(css, 'Copied & downloaded CSS variables');
  downloadFile('design-mate-tokens.css', css, 'text/css');
});

els.btnExportJson.addEventListener('click', () => {
  if (state.colors.length === 0 && state.typography.length === 0) {
    showToast('Save tokens to Library first');
    return;
  }
  const json = formatDesignTokensJson(state.colors, state.typography);
  downloadFile('design-mate-tokens.json', json, 'application/json');
  showToast('Exported design-mate-tokens.json');
});

init();
