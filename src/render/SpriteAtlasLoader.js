/**
 * Loads PNG sprite sheets and JSON metadata from /public/assets/sprites/.
 * For grid sheets with `edgeFloodFill: true`, slices each cell onto an offscreen canvas,
 * flood-fills exterior white background from the cell border (preserving interior white shirts/eyes),
 * applies 1px soft-edge anti-aliasing, and trims/anchors each frame by its bottom-center feet.
 */
export class SpriteAtlasLoader {
  constructor(basePath = '/assets/sprites') {
    this.basePath = basePath;
    this.manifest = null;
    this.images = new Map();
    this.frames = new Map();
    this.processedSheets = new Map();
    this.variantCache = new Map();
    this.ready = false;
  }

  async init() {
    try {
      const res = await fetch(`${this.basePath}/manifest.json`);
      if (!res.ok) {
        this.ready = true;
        return;
      }
      this.manifest = await res.json();

      const tasks = [];
      for (const group of ['characters', 'rooms']) {
        const entries = this.manifest[group] || {};
        for (const [key, entry] of Object.entries(entries)) {
          if (entry && entry.image) {
            tasks.push(this._loadEntry(`${group}:${key}`, entry));
          }
        }
      }
      await Promise.all(tasks);
    } catch {
      // Fallback to procedural cartoon rendering silently
    }
    this.ready = true;
  }

  async _loadEntry(id, entry) {
    const img = new Image();
    img.src = `${this.basePath}/${entry.image}`;
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
    });
    if (!img.complete || img.naturalWidth === 0) return;

    this.images.set(id, img);

    if (entry.type === 'grid' && entry.frames) {
      const sheet = this._processGridSheet(img, entry);
      this.processedSheets.set(id, sheet);
      return;
    }

    if (entry.meta) {
      try {
        const metaRes = await fetch(`${this.basePath}/${entry.meta}`);
        if (metaRes.ok) {
          this.frames.set(id, await metaRes.json());
        }
      } catch {
        // Ignore missing metadata
      }
    }
  }

  _processGridSheet(img, entry) {
    const cols = entry.cols || 4;
    const rows = entry.rows || 2;
    const cellW = Math.floor(img.naturalWidth / cols);
    const cellH = Math.floor(img.naturalHeight / rows);
    const threshold = entry.whiteThreshold ?? 236;

    const processedFrames = {};

    for (const [name, coord] of Object.entries(entry.frames)) {
      const sx = Math.round(coord.col * (img.naturalWidth / cols));
      const sy = Math.round(coord.row * (img.naturalHeight / rows));

      const cellCanvas = document.createElement('canvas');
      cellCanvas.width = cellW;
      cellCanvas.height = cellH;
      const ctx = cellCanvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, sx, sy, cellW, cellH, 0, 0, cellW, cellH);

      if (entry.edgeFloodFill) {
        this._edgeFloodFillTransparent(ctx, cellW, cellH, threshold);
      }

      // Trim to opaque bounds & anchor by bottom-center feet
      const trimmed = this._trimAndAnchor(cellCanvas, ctx, cellW, cellH);
      processedFrames[name] = trimmed;
    }

    // Compute uniform scale from referenceFrame (so all frames share consistent character height)
    const refName = entry.referenceFrame || Object.keys(processedFrames)[0];
    const refFrame = processedFrames[refName];
    const targetHeight = entry.targetHeight || 136;
    const uniformScale = refFrame && refFrame.height > 0 ? targetHeight / refFrame.height : 1;

    return {
      frames: processedFrames,
      uniformScale
    };
  }

  /**
   * BFS flood-fill from the 4 outer borders of the cell.
   * Only exterior white/near-white pixels become transparent; interior white shirts & eyes stay 100% solid.
   */
  _edgeFloodFillTransparent(ctx, w, h, threshold) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const total = w * h;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isBgWhite = (idx) => {
      const p = idx * 4;
      const a = data[p + 3];
      if (a < 20) return true;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      // Near-white with low saturation
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return minC >= threshold && maxC - minC <= 24;
    };

    const enqueue = (idx) => {
      if (visited[idx]) return;
      if (!isBgWhite(idx)) return;
      visited[idx] = 1;
      queue[tail++] = idx;
    };

    // Seed all 4 border edges
    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      data[idx * 4 + 3] = 0; // Transparent exterior

      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) enqueue(idx - 1);
      if (x < w - 1) enqueue(idx + 1);
      if (y > 0) enqueue(idx - w);
      if (y < h - 1) enqueue(idx + w);
    }

    // Soft-edge tolerance: feather bright anti-aliased fringe pixels directly adjacent to erased background
    for (let i = 0; i < total; i++) {
      if (visited[i]) continue;
      const p = i * 4;
      if (data[p + 3] === 0) continue;

      const x = i % w;
      const y = (i - x) / w;
      const touchesBg =
        (x > 0 && visited[i - 1]) ||
        (x < w - 1 && visited[i + 1]) ||
        (y > 0 && visited[i - w]) ||
        (y < h - 1 && visited[i + w]);

      if (touchesBg) {
        const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
        if (lum > 215) {
          // Gently reduce alpha on bright fringe pixels to avoid white halo
          data[p + 3] = Math.max(0, Math.round((255 - lum) * 3.5));
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  _trimAndAnchor(cellCanvas, ctx, w, h) {
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      return { canvas: cellCanvas, width: w, height: h, anchorX: w * 0.5, anchorY: h };
    }

    const trimW = maxX - minX + 1;
    const trimH = maxY - minY + 1;

    // Compute horizontal center from the bottom 12% (feet) so punching/striding stays planted on the shadow
    const feetStartY = Math.max(minY, maxY - Math.ceil(trimH * 0.12));
    let feetSumX = 0;
    let feetCount = 0;
    for (let y = feetStartY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (data[(y * w + x) * 4 + 3] > 40) {
          feetSumX += x - minX;
          feetCount++;
        }
      }
    }

    const anchorX = feetCount > 0 ? feetSumX / feetCount : trimW * 0.5;
    const anchorY = trimH;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = trimW;
    outCanvas.height = trimH;
    const outCtx = outCanvas.getContext('2d');
    outCtx.drawImage(cellCanvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH);

    return {
      canvas: outCanvas,
      width: trimW,
      height: trimH,
      anchorX,
      anchorY
    };
  }

  hasSprite(id) {
    return this.processedSheets.has(id) || this.images.has(id);
  }

  getProcessedSheet(id) {
    return this.processedSheets.get(id) || null;
  }

  /**
   * Returns custom npc_<id> sheet if present, or caches a tinted offscreen variant
   * of the base 4x2 player sheet so every NPC looks distinct at 60fps.
   */
  getOrCreateVariantSheet(entityId, palette) {
    const customKey = `characters:${entityId}`;
    if (this.processedSheets.has(customKey)) {
      return this.processedSheets.get(customKey);
    }
    if (!palette) return this.processedSheets.get('characters:player') || null;
    if (this.variantCache.has(entityId)) {
      return this.variantCache.get(entityId);
    }

    const base = this.processedSheets.get('characters:player');
    if (!base) return null;

    const hairRgb = this._hexToRgb(palette.hair);
    const shirtRgb = this._hexToRgb(palette.shirt);
    const tieRgb = this._hexToRgb(palette.tie);
    const pantsRgb = this._hexToRgb(palette.pants);
    const skinRgb = this._hexToRgb(palette.skin);

    const variantFrames = {};
    for (const [name, f] of Object.entries(base.frames)) {
      const c = document.createElement('canvas');
      c.width = f.width;
      c.height = f.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(f.canvas, 0, 0);

      const imgData = ctx.getImageData(0, 0, f.width, f.height);
      const d = imgData.data;
      const h = f.height;

      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);

        // 1. Preserve dark comic ink outlines
        if (maxC < 65) continue;

        // 2. Strictly PROTECT all skin pixels (face, neck, forearms, hands) from ANY tinting
        if (r > 140 && g > 85 && r - b > 22) continue;

        const py = ((i >> 2) / f.width) | 0;
        const normY = py / h;

        // 3. Hair (subtle natural tone in head region only, normY < 0.21)
        if (hairRgb && normY < 0.21 && maxC < 150 && r > g && g >= b && r - b >= 8) {
          const lum = (r + g + b) / 230;
          d[i] = Math.min(255, hairRgb.r * lum);
          d[i + 1] = Math.min(255, hairRgb.g * lum);
          d[i + 2] = Math.min(255, hairRgb.b * lum);
          continue;
        }

        // 4. Shirt-ONLY tinting: bright low-saturation pixels strictly inside torso band (22%..56%)
        if (
          shirtRgb &&
          normY >= 0.22 &&
          normY <= 0.56 &&
          r > 185 &&
          g > 185 &&
          b > 185 &&
          maxC - minC < 32
        ) {
          const shade = maxC / 255;
          d[i] = Math.min(255, shirtRgb.r * shade);
          d[i + 1] = Math.min(255, shirtRgb.g * shade);
          d[i + 2] = Math.min(255, shirtRgb.b * shade);
          continue;
        }

        // 5. Trousers (subtle natural tone in lower body)
        if (pantsRgb && normY > 0.48 && normY < 0.94 && maxC < 125 && minC >= 42 && maxC - minC < 20) {
          const lum = maxC / 78;
          d[i] = Math.min(255, pantsRgb.r * lum);
          d[i + 1] = Math.min(255, pantsRgb.g * lum);
          d[i + 2] = Math.min(255, pantsRgb.b * lum);
        }
      }

      ctx.putImageData(imgData, 0, 0);
      variantFrames[name] = {
        canvas: c,
        width: f.width,
        height: f.height,
        anchorX: f.anchorX,
        anchorY: f.anchorY
      };
    }

    const variantSheet = {
      frames: variantFrames,
      uniformScale: base.uniformScale
    };
    this.variantCache.set(entityId, variantSheet);
    return variantSheet;
  }

  _hexToRgb(hex) {
    if (!hex) return null;
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return null;
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  getSprite(id) {
    return {
      image: this.images.get(id) || null,
      meta: this.frames.get(id) || null
    };
  }
}
