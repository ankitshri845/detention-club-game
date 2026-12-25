/**
 * Dedicated PNG sprite-sheet loader (zero color/palette tinting).
 * Features:
 * - Auto-detects tight non-white 4x2 content bounds (handles both 16:9 and portrait-padded PNGs).
 * - Uses smart row-band and column-band detection so punch/stride poses and floating sweat drops stay intact.
 * - Edge flood-fill transparency from cell borders preserves interior white shirts, socks, and eyes 100%.
 * - Trims and anchors each frame by its bottom-center feet position for rock-solid ground shadow alignment.
 */
const DEFAULT_GRID_FRAMES = {
  idle_right: { col: 0, row: 0 },
  walk_right_1: { col: 1, row: 0 },
  walk_right_2: { col: 2, row: 0 },
  walk_right_3: { col: 3, row: 0 },
  idle_front: { col: 0, row: 1 },
  idle_back: { col: 1, row: 1 },
  social_talk_laugh: { col: 2, row: 1 },
  action_punch: { col: 3, row: 1 }
};

export class SpriteAtlasLoader {
  constructor(basePath = './assets/sprites') {
    this.basePath = basePath;
    this.manifest = null;
    this.images = new Map();
    this.frames = new Map();
    this.processedSheets = new Map();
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
      const gridTemplate = this.manifest.gridTemplate || DEFAULT_GRID_FRAMES;

      const tasks = [];
      for (const group of ['characters', 'rooms']) {
        const entries = this.manifest[group] || {};
        for (const [key, entry] of Object.entries(entries)) {
          if (entry && entry.image) {
            tasks.push(this._loadEntry(`${group}:${key}`, entry, gridTemplate));
          }
        }
      }
      await Promise.all(tasks);
    } catch {
      // Fallback to un-tinted procedural cartoon rendering silently
    }
    this.ready = true;
  }

  async _loadEntry(id, entry, gridTemplate) {
    const img = new Image();
    img.src = `${this.basePath}/${entry.image}`;
    await new Promise((resolve) => {
      img.onload = resolve;
      img.onerror = resolve;
    });
    if (!img.complete || img.naturalWidth === 0) return;

    this.images.set(id, img);

    if (entry.type === 'grid') {
      const framesDef = entry.frames || gridTemplate;
      const sheet = this._processGridSheet(img, entry, framesDef);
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

  /**
   * Auto-detects tight 4x2 bounds on both 16:9 and portrait-padded PNGs,
   * splits into 2 row bands x 4 column bands, removes exterior white via edge flood-fill,
   * and anchors each frame by its bottom-center feet.
   */
  _processGridSheet(img, entry, framesDef) {
    const cols = entry.cols || 4;
    const rows = entry.rows || 2;
    const threshold = entry.whiteThreshold ?? 236;
    const imgW = img.naturalWidth;
    const imgH = img.naturalHeight;

    // Draw full sheet once to inspect foreground pixels
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = imgW;
    fullCanvas.height = imgH;
    const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
    fullCtx.drawImage(img, 0, 0);
    const fullData = fullCtx.getImageData(0, 0, imgW, imgH).data;

    const isFgPixel = (x, y) => {
      const p = (y * imgW + x) * 4;
      const a = fullData[p + 3];
      if (a < 24) return false;
      const r = fullData[p];
      const g = fullData[p + 1];
      const b = fullData[p + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      // Treat near-white low-saturation pixels as background
      return !(minC >= threshold && maxC - minC <= 24);
    };

    // 1. Tight overall non-white bounding box
    let minX = imgW;
    let maxX = -1;
    let minY = imgH;
    let maxY = -1;
    const rowHasFg = new Uint8Array(imgH);

    for (let y = 0; y < imgH; y++) {
      let foundInRow = false;
      for (let x = 0; x < imgW; x++) {
        if (isFgPixel(x, y)) {
          foundInRow = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
      if (foundInRow) {
        rowHasFg[y] = 1;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    // Fallback if empty
    if (maxX < minX || maxY < minY) {
      return { frames: {}, uniformScale: 1 };
    }

    // 2. Detect vertical row bands (expecting 2 rows)
    const tightH = maxY - minY + 1;
    let rowBands = this._detectBands(rowHasFg, minY, maxY, 3, Math.max(12, Math.floor(tightH * 0.14)));

    if (rowBands.length !== rows) {
      // Fallback: uniform split of the tight vertical bounding box
      rowBands = [];
      for (let r = 0; r < rows; r++) {
        const y0 = Math.round(minY + (r * tightH) / rows);
        const y1 = Math.round(minY + ((r + 1) * tightH) / rows) - 1;
        rowBands.push([y0, Math.max(y0, y1)]);
      }
    } else {
      // Extend each row band safely halfway into inter-row gap (keeps floating sweat drops / hair tufts)
      const expanded = [];
      for (let r = 0; r < rowBands.length; r++) {
        const prevEnd = r === 0 ? Math.max(0, rowBands[r][0] - 8) : Math.floor((rowBands[r - 1][1] + rowBands[r][0]) / 2);
        const nextStart =
          r === rowBands.length - 1
            ? Math.min(imgH - 1, rowBands[r][1] + 8)
            : Math.floor((rowBands[r][1] + rowBands[r + 1][0]) / 2);
        expanded.push([prevEnd, nextStart]);
      }
      rowBands = expanded;
    }

    // 3. Inside each row band, detect horizontal column bands (expecting 4 columns)
    const gridRects = [];
    for (let r = 0; r < rows; r++) {
      const [ry0, ry1] = rowBands[r];
      const colHasFg = new Uint8Array(imgW);
      let rMinX = imgW;
      let rMaxX = -1;

      for (let x = minX; x <= maxX; x++) {
        for (let y = ry0; y <= ry1; y++) {
          if (isFgPixel(x, y)) {
            colHasFg[x] = 1;
            if (x < rMinX) rMinX = x;
            if (x > rMaxX) rMaxX = x;
            break;
          }
        }
      }

      if (rMaxX < rMinX) {
        rMinX = minX;
        rMaxX = maxX;
      }

      const rTightW = rMaxX - rMinX + 1;
      let colBands = this._detectBands(colHasFg, rMinX, rMaxX, 4, Math.max(14, Math.floor(rTightW * 0.05)));

      if (colBands.length !== cols) {
        // Fallback: uniform 4-column split inside tight row width
        colBands = [];
        for (let c = 0; c < cols; c++) {
          const x0 = Math.round(rMinX + (c * rTightW) / cols);
          const x1 = Math.round(rMinX + ((c + 1) * rTightW) / cols) - 1;
          colBands.push([x0, Math.max(x0, x1)]);
        }
      } else {
        // Extend each column band halfway into the whitespace gap so detached sweat drops / edges are kept
        const expanded = [];
        for (let c = 0; c < colBands.length; c++) {
          const left =
            c === 0 ? Math.max(0, colBands[c][0] - 8) : Math.floor((colBands[c - 1][1] + colBands[c][0]) / 2);
          const right =
            c === colBands.length - 1
              ? Math.min(imgW - 1, colBands[c][1] + 8)
              : Math.floor((colBands[c][1] + colBands[c + 1][0]) / 2);
          expanded.push([left, right]);
        }
        colBands = expanded;
      }

      gridRects.push(colBands.map(([cx0, cx1]) => ({ sx: cx0, sy: ry0, sw: Math.max(1, cx1 - cx0 + 1), sh: Math.max(1, ry1 - ry0 + 1) })));
    }

    // 4. Slice each cell, flood-fill exterior white background, trim & feet-anchor
    const processedFrames = {};
    for (const [name, coord] of Object.entries(framesDef)) {
      const rect = gridRects[coord.row] && gridRects[coord.row][coord.col];
      if (!rect) continue;

      const cellCanvas = document.createElement('canvas');
      cellCanvas.width = rect.sw;
      cellCanvas.height = rect.sh;
      const ctx = cellCanvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(fullCanvas, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);

      if (entry.edgeFloodFill) {
        this._edgeFloodFillTransparent(ctx, rect.sw, rect.sh, threshold);
      }

      processedFrames[name] = this._trimAndAnchor(cellCanvas, ctx, rect.sw, rect.sh);
    }

    // Compute uniform scale from referenceFrame (consistent height across all 8 poses)
    const refName = entry.referenceFrame || 'idle_front';
    const refFrame = processedFrames[refName] || Object.values(processedFrames)[0];
    const targetHeight = entry.targetHeight || 136;
    const uniformScale = refFrame && refFrame.height > 0 ? targetHeight / refFrame.height : 1;

    return {
      frames: processedFrames,
      uniformScale
    };
  }

  /**
   * Finds contiguous foreground bands along a 1D occupancy array,
   * bridging tiny gaps (mergeGap) and discarding tiny specks (< minSpan).
   */
  _detectBands(occupancy, start, end, mergeGap, minSpan) {
    const raw = [];
    let bandStart = -1;
    let gap = 0;

    for (let i = start; i <= end; i++) {
      if (occupancy[i]) {
        if (bandStart === -1) bandStart = i;
        gap = 0;
      } else if (bandStart !== -1) {
        gap++;
        if (gap > mergeGap) {
          const bandEnd = i - gap;
          if (bandEnd - bandStart + 1 >= minSpan) {
            raw.push([bandStart, bandEnd]);
          }
          bandStart = -1;
          gap = 0;
        }
      }
    }

    if (bandStart !== -1) {
      const bandEnd = end - gap;
      if (bandEnd - bandStart + 1 >= minSpan) {
        raw.push([bandStart, bandEnd]);
      }
    }

    return raw;
  }

  /**
   * BFS flood-fill from the 4 outer borders of the cell.
   * Only exterior white/near-white pixels become transparent; interior white shirts, socks & eyes stay 100% solid.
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
      data[idx * 4 + 3] = 0;

      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) enqueue(idx - 1);
      if (x < w - 1) enqueue(idx + 1);
      if (y > 0) enqueue(idx - w);
      if (y < h - 1) enqueue(idx + w);
    }

    // Soft-edge anti-halo tolerance on bright fringe pixels directly touching erased background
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

    // Bottom 12% feet horizontal center so punching/striding stays planted on the oval shadow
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

  getSprite(id) {
    return {
      image: this.images.get(id) || null,
      meta: this.frames.get(id) || null
    };
  }
}
