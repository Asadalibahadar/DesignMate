# Design Mate

**All-in-one website design inspection Chrome extension for UX/UI designers.**  
Inspect colors, typography, spacing, full palettes, and design systems directly on live webpages — processed 100% locally with no login or backend required.

---

## One-Click Download

**[Download DesignMate-v1.0.0.zip](https://github.com/Asadalibahadar/DesignMate/raw/main/DesignMate-v1.0.0.zip)**

### Quick Install in Chrome
1. Click **[Download DesignMate-v1.0.0.zip](https://github.com/Asadalibahadar/DesignMate/raw/main/DesignMate-v1.0.0.zip)** above and unzip it.
2. Open `chrome://extensions` in Chrome and enable **Developer mode** (top right).
3. Click **Load unpacked** and select the unzipped folder.

---

## Core Features

### 1. Unified Inspector (`Inspector` Tab)
- **Color Picker**: Sample any pixel from a live webpage with Chrome's native Eyedropper. Automatically captures **HEX**, **RGB**, and **HSL** values, shows WCAG contrast ratios, and copies with one click.
- **Typography Inspector**: Hover over any text element on a live webpage to inspect its **font family**, **size (`px` / `rem`)**, **weight**, **line height**, **letter spacing**, and **color**. Click to pin, copy CSS, download a `.json` font spec, or save to your library.
- **Spacing & Box Model Inspector**: Click any element (buttons, inputs, cards, containers) to measure its exact **width**, **height**, **4-sided margin & padding**, and **component-to-component gaps** with visual on-page guide lines.

### 2. Color Palette Extractor (`Extractor` Tab)
- Automatically scans visible DOM elements and SVGs on any live website to detect all colors in use.
- Groups similar shades into organized families (**Greens**, **Blues**, **Teals & Cyans**, **Purples**, **Pinks & Magentas**, **Reds**, **Oranges & Browns**, **Yellows**, **Neutrals**) with usage counts.
- Copy `:root` CSS variables or save the complete palette to your library in one click.

### 3. Design System Extractor (`System` Tab)
- Generates a complete design system snapshot from any website:
  - **Colors**
  - **Typography Scale** (font families, sizes, weights)
  - **Spacing Scale** (`px` tokens)
  - **Border Radii** (with live corner previews)
  - **Elevation & Box Shadows** (with live shadow previews)
- Copy as `:root` CSS variables or export as `<domain>-design-system.json`.

### 4. Tailwind-Style Tints & Shades (`Scale` Tab)
- Enter any HEX color or pick from your inspected colors to generate **5 Tints (`50`–`400`)**, **Base (`500`)**, and **5 Shades (`600`–`950`)** following Tailwind's perceptual scale approach.
- Click any swatch to copy its HEX, copy the full CSS variable scale, or save all 11 steps to your library.

### 5. Design Library (`Library` Tab)
- Searchable local collection of saved colors, palettes, and typography tokens tagged by source domain.
- Export your entire library as **CSS Variables (`.css`)** or **W3C-style Design Tokens (`.json`)**.

---

## Privacy & Architecture
- **Manifest V3** Chrome extension (`activeTab`, `scripting`, `storage`, `tabs`).
- **100% Local**: All inspection, extraction, and storage (`chrome.storage.local`) happen locally in your browser with zero external requests, accounts, or tracking.

---

## Author
Created by **Asad Ali Bahadar** — [Instagram (@asadalibahadar)](https://instagram.com/asadalibahadar)
