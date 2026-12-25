import { Y_SCALE } from './Camera25D.js';

const OUTLINE = '#2A1E1A';

/**
 * Bright, warm, sunlit 2.5D RoomRenderer matching the illustrated character sprite quality.
 * Uses offscreen static room caching for steady 60fps on low-end Android.
 */
export class RoomRenderer {
  constructor() {
    this._cache = new Map();
  }

  unloadRoomCache(roomId) {
    const canvas = this._cache.get(roomId);
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
      this._cache.delete(roomId);
    }
  }

  evictExcept(keepIds) {
    for (const roomId of this._cache.keys()) {
      if (!keepIds.has(roomId)) {
        this.unloadRoomCache(roomId);
      }
    }
  }

  _getOrBuildStaticCanvas(room) {
    const existing = this._cache.get(room.id);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    const wallH = room.wallHeight;
    const floorH = Math.ceil(room.height * Y_SCALE);
    canvas.width = room.width;
    canvas.height = wallH + floorH + 16;

    const ctx = canvas.getContext('2d');
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Warm Cream Upper Wall (#FDF6E7)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, wallH);
    wallGrad.addColorStop(0, room.wallColor || '#FDF6E7');
    wallGrad.addColorStop(1, '#F7EBD5');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, room.width, wallH);

    // Cheerful Soft Mint-Teal Lower Wainscoting (#8EC5B6)
    const wainscotH = 74;
    ctx.fillStyle = room.wainscotColor || '#8EC5B6';
    ctx.fillRect(0, wallH - wainscotH, room.width, wainscotH);

    // Subtle vertical wainscoting panel grooves
    ctx.strokeStyle = 'rgba(42, 30, 26, 0.10)';
    ctx.lineWidth = 1.5;
    for (let x = 48; x < room.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, wallH - wainscotH + 6);
      ctx.lineTo(x, wallH - 14);
      ctx.stroke();
    }

    // Honey-Wood Baseboard (#C8844A)
    ctx.fillStyle = room.baseboardColor || '#C8844A';
    ctx.fillRect(0, wallH - 13, room.width, 13);

    // Wainscot top trim rail
    ctx.fillStyle = '#D99B5E';
    ctx.fillRect(0, wallH - wainscotH - 4, room.width, 6);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, wallH - wainscotH - 4, room.width, 6);
    ctx.beginPath();
    ctx.moveTo(0, wallH - 13);
    ctx.lineTo(room.width, wallH - 13);
    ctx.moveTo(0, wallH);
    ctx.lineTo(room.width, wallH);
    ctx.stroke();

    // 2. Foreshortened Sunlit Floor
    ctx.save();
    ctx.translate(0, wallH);
    this._drawFloor(ctx, room.width, floorH, room.floorStyle);
    ctx.restore();

    // 3. Back Wall Props (chalkboard, windows + sunlight beams, posters, clock, CCTV)
    if (room.wallProps) {
      for (const wp of room.wallProps) {
        this._drawWallProp(ctx, wp, wallH);
      }
    }

    // 4. Full-height Doorways
    for (const door of room.doors) {
      this._drawDoorway(ctx, door, wallH);
    }

    // Subtle warm side wall edge framing
    ctx.fillStyle = 'rgba(42, 30, 26, 0.14)';
    ctx.fillRect(0, 0, 10, canvas.height);
    ctx.fillRect(room.width - 10, 0, 10, canvas.height);

    this._cache.set(room.id, canvas);
    return canvas;
  }

  _drawFloor(ctx, w, h, style) {
    if (style === 'warm_maple') {
      // Bright sunlit cream/maple perspective floor tiles (#F2DFC0 & #E8CFA8)
      const rowColors = ['#F2DFC0', '#E8CFA8'];
      let y = 0;
      let rowH = 28;
      let rowIdx = 0;
      while (y < h) {
        const nextH = Math.min(rowH, h - y);
        const colW = 84;
        const vanishX = w * 0.5;
        for (let x = -120, colIdx = 0; x < w + 120; x += colW, colIdx++) {
          const tTop = y / h;
          const tBot = (y + nextH) / h;
          const topX1 = vanishX + (x - vanishX) * (0.86 + tTop * 0.14);
          const topX2 = vanishX + (x + colW - vanishX) * (0.86 + tTop * 0.14);
          const botX1 = vanishX + (x - vanishX) * (0.86 + tBot * 0.14);
          const botX2 = vanishX + (x + colW - vanishX) * (0.86 + tBot * 0.14);

          ctx.fillStyle = rowColors[(rowIdx + colIdx) % 2];
          ctx.beginPath();
          ctx.moveTo(topX1, y);
          ctx.lineTo(topX2, y);
          ctx.lineTo(botX2, y + nextH);
          ctx.lineTo(botX1, y + nextH);
          ctx.closePath();
          ctx.fill();
        }
        y += rowH;
        rowH += 4;
        rowIdx++;
      }

      // Warm subtle tile grout lines
      ctx.strokeStyle = 'rgba(140, 96, 52, 0.22)';
      ctx.lineWidth = 1.2;
      y = 0;
      rowH = 28;
      while (y < h) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        y += rowH;
        rowH += 4;
      }
      const vanishX = w * 0.5;
      for (let x = -120; x <= w + 120; x += 84) {
        const topX = vanishX + (x - vanishX) * 0.86;
        ctx.beginPath();
        ctx.moveTo(topX, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    } else if (style === 'cafeteria_tile') {
      // Bright sunlit cream & terracotta cafeteria tiles
      const tileW = 54;
      const tileH = 34;
      for (let y = 0, r = 0; y < h; y += tileH, r++) {
        for (let x = 0, c = 0; x < w; x += tileW, c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#FAF2E1' : '#F2D8B8';
          ctx.fillRect(x, y, tileW, tileH);
        }
      }
      ctx.strokeStyle = 'rgba(140, 96, 52, 0.16)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += tileH) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    } else {
      // Warm sunlit school corridor checkered tiles
      const tileW = 58;
      const tileH = 34;
      for (let y = 0, r = 0; y < h; y += tileH, r++) {
        for (let x = 0, c = 0; x < w; x += tileW, c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#F4EBDC' : '#D9E8EE';
          ctx.fillRect(x, y, tileW, tileH);
        }
      }
      ctx.strokeStyle = 'rgba(90, 108, 124, 0.18)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += tileH) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    }

    // Soft warm wall-to-floor ambient shadow
    const grad = ctx.createLinearGradient(0, 0, 0, 22);
    grad.addColorStop(0, 'rgba(42, 30, 26, 0.16)');
    grad.addColorStop(1, 'rgba(42, 30, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, 22);
  }

  _drawWallProp(ctx, wp, wallH) {
    ctx.save();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;

    if (wp.type === 'chalkboard') {
      // Oak frame (#C8844A)
      ctx.fillStyle = '#C8844A';
      ctx.fillRect(wp.x - 8, wp.y - 8, wp.w + 16, wp.h + 16);
      ctx.strokeRect(wp.x - 8, wp.y - 8, wp.w + 16, wp.h + 16);

      // Crisp Forest-Green Chalkboard (#1E6347)
      ctx.fillStyle = '#1E6347';
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);

      // Subtle inner sheen
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(wp.x + 8, wp.y + 8, wp.w - 16, 26);

      // Neat chalk text
      ctx.fillStyle = 'rgba(253, 250, 240, 0.94)';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wp.label || 'DETENTION CLUB 101', wp.x + wp.w * 0.5, wp.y + 44);

      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(253, 250, 240, 0.78)';
      ctx.fillText(wp.sub1 || '1. No Running in Halls   2. Stay Sharp', wp.x + wp.w * 0.5, wp.y + 74);
      ctx.fillText(wp.sub2 || 'Today: Free Roam & Social Observation', wp.x + wp.w * 0.5, wp.y + 98);

      // Oak chalk tray & chalk sticks
      ctx.fillStyle = '#B96C28';
      ctx.fillRect(wp.x - 6, wp.y + wp.h + 2, wp.w + 12, 9);
      ctx.strokeRect(wp.x - 6, wp.y + wp.h + 2, wp.w + 12, 9);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wp.x + 28, wp.y + wp.h - 2, 18, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(wp.x + 54, wp.y + wp.h - 2, 14, 4);
    } else if (wp.type === 'window') {
      // Bright sky-blue window (#7EC8F8) with clouds & green trees
      const skyGrad = ctx.createLinearGradient(0, wp.y, 0, wp.y + wp.h);
      skyGrad.addColorStop(0, '#5BB4F0');
      skyGrad.addColorStop(0.65, '#7EC8F8');
      skyGrad.addColorStop(1, '#C9ECFF');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);

      // Fluffy clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(wp.x + 44, wp.y + 34, 13, 0, Math.PI * 2);
      ctx.arc(wp.x + 60, wp.y + 30, 17, 0, Math.PI * 2);
      ctx.arc(wp.x + 78, wp.y + 35, 12, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit green treetops outside
      ctx.fillStyle = '#52B765';
      ctx.beginPath();
      ctx.arc(wp.x + 28, wp.y + wp.h - 4, 24, Math.PI, 0);
      ctx.arc(wp.x + 84, wp.y + wp.h - 2, 29, Math.PI, 0);
      ctx.arc(wp.x + 142, wp.y + wp.h - 6, 26, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#74D184';
      ctx.beginPath();
      ctx.arc(wp.x + 56, wp.y + wp.h - 10, 16, Math.PI, 0);
      ctx.arc(wp.x + 114, wp.y + wp.h - 8, 18, Math.PI, 0);
      ctx.fill();

      // Window frame & mullions
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);

      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(wp.x + wp.w * 0.5 - 3, wp.y, 6, wp.h);
      ctx.strokeRect(wp.x + wp.w * 0.5 - 3, wp.y, 6, wp.h);
      ctx.fillRect(wp.x, wp.y + wp.h * 0.52 - 3, wp.w, 6);
      ctx.strokeRect(wp.x, wp.y + wp.h * 0.52 - 3, wp.w, 6);

      // Honey-wood window sill
      ctx.fillStyle = '#D99B5E';
      ctx.fillRect(wp.x - 6, wp.y + wp.h, wp.w + 12, 10);
      ctx.strokeRect(wp.x - 6, wp.y + wp.h, wp.w + 12, 10);

      // Soft golden diagonal sunlight beam across the floor
      ctx.fillStyle = 'rgba(255, 240, 180, 0.22)';
      ctx.beginPath();
      ctx.moveTo(wp.x, wallH);
      ctx.lineTo(wp.x + wp.w, wallH);
      ctx.lineTo(wp.x + wp.w + 55, wallH + 220);
      ctx.lineTo(wp.x - 15, wallH + 220);
      ctx.closePath();
      ctx.fill();
    } else if (wp.type === 'poster') {
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);

      ctx.fillStyle = wp.accent || '#3A7CA5';
      ctx.fillRect(wp.x + 5, wp.y + 5, wp.w - 10, 20);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wp.title || 'NOTICE', wp.x + wp.w * 0.5, wp.y + 18);

      ctx.fillStyle = '#D8CFC2';
      for (let ly = wp.y + 34; ly < wp.y + wp.h - 10; ly += 10) {
        ctx.fillRect(wp.x + 10, ly, wp.w - 20, 4);
      }
    } else if (wp.type === 'clock') {
      ctx.fillStyle = '#C8844A';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y + wp.r, wp.r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y + wp.r, wp.r - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y + wp.r);
      ctx.lineTo(wp.x, wp.y + wp.r - 12);
      ctx.moveTo(wp.x, wp.y + wp.r);
      ctx.lineTo(wp.x + 9, wp.y + wp.r + 3);
      ctx.stroke();
    } else if (wp.type === 'bulletin_board') {
      ctx.fillStyle = '#C8844A';
      ctx.fillRect(wp.x - 6, wp.y - 6, wp.w + 12, wp.h + 12);
      ctx.strokeRect(wp.x - 6, wp.y - 6, wp.w + 12, wp.h + 12);

      ctx.fillStyle = '#D9A773';
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);

      const notes = [
        { dx: 14, dy: 14, w: 44, h: 58, c: '#FEF08A' },
        { dx: 70, dy: 12, w: 50, h: 64, c: '#BAE6FD' },
        { dx: 132, dy: 18, w: 42, h: 54, c: '#FECACA' }
      ];
      for (const n of notes) {
        ctx.fillStyle = n.c;
        ctx.fillRect(wp.x + n.dx, wp.y + n.dy, n.w, n.h);
        ctx.strokeRect(wp.x + n.dx, wp.y + n.dy, n.w, n.h);
      }
    } else if (wp.type === 'cctv_camera') {
      // Wall bracket + angled dome/box CCTV camera (foreshadowing Stage 5)
      ctx.fillStyle = '#475569';
      ctx.fillRect(wp.x, wp.y + 4, 8, 12);
      ctx.strokeRect(wp.x, wp.y + 4, 8, 12);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(wp.x + 6, wp.y, 20, 14);
      ctx.strokeRect(wp.x + 6, wp.y, 20, 14);

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(wp.x + 22, wp.y + 2, 5, 10);

      // Blinking red recording LED
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(wp.x + 14, wp.y + 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (wp.type === 'menu_board') {
      ctx.fillStyle = '#C8844A';
      ctx.fillRect(wp.x - 6, wp.y - 6, wp.w + 12, wp.h + 12);
      ctx.strokeRect(wp.x - 6, wp.y - 6, wp.w + 12, wp.h + 12);

      ctx.fillStyle = '#2A3439';
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);

      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wp.label || "TODAY'S MENU", wp.x + wp.w * 0.5, wp.y + 30);

      ctx.fillStyle = '#FDF6E7';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('Pizza Slice $2.00   |   Fries $1.50', wp.x + wp.w * 0.5, wp.y + 62);
      ctx.fillText('Apple Juice $1.00   |   Pretzel $1.25', wp.x + wp.w * 0.5, wp.y + 88);
    } else if (wp.type === 'exit_sign') {
      ctx.fillStyle = '#1E6347';
      ctx.fillRect(wp.x, wp.y, wp.w, wp.h);
      ctx.strokeRect(wp.x, wp.y, wp.w, wp.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(wp.label || 'EXIT', wp.x + wp.w * 0.5, wp.y + 17);
    }

    ctx.restore();
  }

  _drawDoorway(ctx, door, wallH) {
    ctx.save();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;

    const dh = 152;
    const dy = wallH - dh;

    // Honey-oak outer frame
    ctx.fillStyle = '#B96C28';
    ctx.fillRect(door.x - 7, dy - 7, door.w + 14, dh + 7);
    ctx.strokeRect(door.x - 7, dy - 7, door.w + 14, dh + 7);

    if (door.isDouble) {
      const halfW = door.w * 0.5;
      for (let s = 0; s < 2; s++) {
        const dx = door.x + s * halfW;
        ctx.fillStyle = '#3A7CA5';
        ctx.fillRect(dx, dy, halfW, dh);
        ctx.strokeRect(dx, dy, halfW, dh);

        ctx.fillStyle = '#7EC8F8';
        ctx.fillRect(dx + 14, dy + 18, halfW - 28, 48);
        ctx.strokeRect(dx + 14, dy + 18, halfW - 28, 48);

        // Push bar
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(dx + 10, dy + 82, halfW - 20, 7);
        ctx.strokeRect(dx + 10, dy + 82, halfW - 20, 7);
      }
    } else {
      // Door panel
      ctx.fillStyle = '#D98C45';
      ctx.fillRect(door.x, dy, door.w, dh);
      ctx.strokeRect(door.x, dy, door.w, dh);

      // Sky-tinted glass pane
      ctx.fillStyle = '#7EC8F8';
      ctx.fillRect(door.x + 22, dy + 18, door.w - 44, 46);
      ctx.strokeRect(door.x + 22, dy + 18, door.w - 44, 46);

      // Brass doorknob
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(door.x + door.w - 14, dy + 86, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Door label plate
    ctx.fillStyle = '#2A1E1A';
    ctx.fillRect(door.x - 4, dy - 24, door.w + 8, 16);
    ctx.strokeRect(door.x - 4, dy - 24, door.w + 8, 16);
    ctx.fillStyle = '#FDF6E7';
    ctx.font = 'bold 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(door.label.toUpperCase(), door.x + door.w * 0.5, dy - 13);

    // Floor doormat
    ctx.fillStyle = '#64748B';
    ctx.fillRect(door.x + 4, wallH + 2, door.w - 8, 14);
    ctx.strokeRect(door.x + 4, wallH + 2, door.w - 8, 14);

    ctx.restore();
  }

  drawFloorAndWalls(ctx, cam, room) {
    const staticCanvas = this._getOrBuildStaticCanvas(room);
    const sx = cam.worldToScreenX(0);
    const sy = cam.worldToScreenY(0) - room.wallHeight * cam.zoom;
    ctx.drawImage(
      staticCanvas,
      sx,
      sy,
      staticCanvas.width * cam.zoom,
      staticCanvas.height * cam.zoom
    );
  }

  drawProp(ctx, cam, prop, room) {
    const depthScale = cam.getDepthScale(prop.y + prop.d, room.height);
    const cx = cam.worldToScreenX(prop.x + prop.w * 0.5);
    const syBot = cam.worldToScreenY(prop.y + prop.d);
    const w = prop.w * cam.zoom * depthScale;
    const sx = cx - w * 0.5;
    const d = prop.d * Y_SCALE * cam.zoom * depthScale;
    const h = prop.h * cam.zoom * depthScale;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;

    // Subtle floor contact shadow under every prop
    ctx.fillStyle = 'rgba(42, 30, 26, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, syBot + 2, w * 0.52, Math.max(5, d * 0.42), 0, 0, Math.PI * 2);
    ctx.fill();

    if (prop.type === 'student_desk') {
      // 1. Slate-blue school chair (#5482B5) tucked behind desk
      const chairW = w * 0.44;
      const chairX = cx - chairW * 0.5;
      const chairTopY = syBot - d - h * 1.18;

      ctx.fillStyle = '#64748B';
      ctx.fillRect(chairX + 4, chairTopY + 14, 4, h * 0.7);
      ctx.fillRect(chairX + chairW - 8, chairTopY + 14, 4, h * 0.7);
      ctx.strokeRect(chairX + 4, chairTopY + 14, 4, h * 0.7);
      ctx.strokeRect(chairX + chairW - 8, chairTopY + 14, 4, h * 0.7);

      ctx.fillStyle = '#5482B5';
      this._roundRect(ctx, chairX, chairTopY, chairW, 18 * depthScale, 4);
      ctx.fill();
      ctx.stroke();

      // 2. Slender metal legs
      ctx.fillStyle = '#64748B';
      ctx.fillRect(sx + 8, syBot - h * 0.78, 4.5, h * 0.78);
      ctx.fillRect(sx + w - 12.5, syBot - h * 0.78, 4.5, h * 0.78);
      ctx.strokeRect(sx + 8, syBot - h * 0.78, 4.5, h * 0.78);
      ctx.strokeRect(sx + w - 12.5, syBot - h * 0.78, 4.5, h * 0.78);

      // Under-desk book cubby
      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx + 4, syBot - h * 0.82, w - 8, h * 0.22);
      ctx.strokeRect(sx + 4, syBot - h * 0.82, w - 8, h * 0.22);

      // 3. Rich honey-oak trapezoidal tabletop (#E09145 top, #F2B472 highlight)
      const topY = syBot - d - h * 0.82;
      const botY = syBot - h * 0.82;
      const inset = 7 * depthScale;

      ctx.fillStyle = '#E09145';
      ctx.beginPath();
      ctx.moveTo(sx + inset, topY);
      ctx.lineTo(sx + w - inset, topY);
      ctx.lineTo(sx + w, botY);
      ctx.lineTo(sx, botY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wood highlight (#F2B472)
      ctx.strokeStyle = '#F2B472';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + inset + 6, topY + 4);
      ctx.lineTo(sx + w - inset - 6, topY + 4);
      ctx.stroke();

      // Darker front edge (#B96C28)
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx, botY, w, 6 * depthScale);
      ctx.strokeRect(sx, botY, w, 6 * depthScale);

      // Small desk details: open notebook, pencil, and colored textbook
      ctx.fillStyle = '#FFFDF7';
      ctx.fillRect(sx + w * 0.18, topY + d * 0.24, 22 * depthScale, 12 * depthScale);
      ctx.strokeRect(sx + w * 0.18, topY + d * 0.24, 22 * depthScale, 12 * depthScale);

      // Pencil
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(sx + w * 0.44, topY + d * 0.42, 14 * depthScale, 3 * depthScale);

      // Textbook
      ctx.fillStyle = '#3A7CA5';
      ctx.fillRect(sx + w * 0.65, topY + d * 0.2, 18 * depthScale, 13 * depthScale);
      ctx.strokeRect(sx + w * 0.65, topY + d * 0.2, 18 * depthScale, 13 * depthScale);
    } else if (prop.type === 'teacher_desk') {
      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx + 5, syBot - h * 0.86, w - 10, h * 0.86);
      ctx.strokeRect(sx + 5, syBot - h * 0.86, w - 10, h * 0.86);

      const topY = syBot - d - h * 0.86;
      const botY = syBot - h * 0.86;
      const inset = 7 * depthScale;
      ctx.fillStyle = '#E09145';
      ctx.beginPath();
      ctx.moveTo(sx + inset, topY);
      ctx.lineTo(sx + w - inset, topY);
      ctx.lineTo(sx + w, botY);
      ctx.lineTo(sx, botY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gradebook & coffee mug
      ctx.fillStyle = '#D9534F';
      ctx.fillRect(sx + 20, topY + d * 0.28, 26 * depthScale, 14 * depthScale);
      ctx.strokeRect(sx + 20, topY + d * 0.28, 26 * depthScale, 14 * depthScale);

      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(sx + w - 26, topY + d * 0.5, 5.5 * depthScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (prop.type === 'locker_bank') {
      // Vibrant school-blue lockers (#3A7CA5 with #5EA3CC highlights)
      ctx.fillStyle = '#3A7CA5';
      ctx.fillRect(sx, syBot - h, w, h);
      ctx.strokeRect(sx, syBot - h, w, h);

      ctx.fillStyle = '#5EA3CC';
      ctx.fillRect(sx, syBot - d - h, w, d);
      ctx.strokeRect(sx, syBot - d - h, w, d);

      const doors = 4;
      const dw = w / doors;
      const startNum = prop.startNum || 1;
      for (let i = 0; i < doors; i++) {
        const dx = sx + i * dw;
        ctx.strokeRect(dx, syBot - h, dw, h);

        // Highlight strip
        ctx.fillStyle = '#5EA3CC';
        ctx.fillRect(dx + 3, syBot - h + 4, 4, h - 8);

        // Vents
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(dx + 9, syBot - h + 14, dw - 16, 3);
        ctx.fillRect(dx + 9, syBot - h + 20, dw - 16, 3);

        // Number plate
        ctx.fillStyle = '#FDF6E7';
        ctx.fillRect(dx + dw * 0.5 - 8, syBot - h + 28, 16, 11);
        ctx.fillStyle = OUTLINE;
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(startNum + i).padStart(2, '0'), dx + dw * 0.5, syBot - h + 36);

        // Handle
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(dx + dw - 8, syBot - h * 0.5, 3.5, 12);
      }
    } else if (prop.type === 'water_fountain') {
      // Stainless steel school water fountain
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(sx + 4, syBot - h, w - 8, h);
      ctx.strokeRect(sx + 4, syBot - h, w - 8, h);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(sx, syBot - d - h, w, d);
      ctx.strokeRect(sx, syBot - d - h, w, d);

      // Basin & spout
      ctx.fillStyle = '#64748B';
      ctx.fillRect(sx + 6, syBot - d * 0.7 - h, w - 12, d * 0.45);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(sx + w * 0.5 - 3, syBot - d - h - 8, 6, 10);
      ctx.strokeRect(sx + w * 0.5 - 3, syBot - d - h - 8, 6, 10);
    } else if (prop.type === 'bench') {
      ctx.fillStyle = '#5482B5';
      ctx.fillRect(sx + 10, syBot - h * 0.7, 6, h * 0.7);
      ctx.fillRect(sx + w - 16, syBot - h * 0.7, 6, h * 0.7);
      ctx.strokeRect(sx + 10, syBot - h * 0.7, 6, h * 0.7);
      ctx.strokeRect(sx + w - 16, syBot - h * 0.7, 6, h * 0.7);

      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx, syBot - h * 0.85, w, h * 0.24);
      ctx.strokeRect(sx, syBot - h * 0.85, w, h * 0.24);

      ctx.fillStyle = '#E09145';
      ctx.fillRect(sx, syBot - d - h * 0.85, w, d);
      ctx.strokeRect(sx, syBot - d - h * 0.85, w, d);
    } else if (prop.type === 'bookshelf') {
      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx, syBot - h, w, h);
      ctx.strokeRect(sx, syBot - h, w, h);

      ctx.fillStyle = '#E09145';
      ctx.fillRect(sx, syBot - d - h, w, d);
      ctx.strokeRect(sx, syBot - d - h, w, d);

      const colors = ['#D9534F', '#3A7CA5', '#52B765', '#F0AD4E'];
      for (let shelf = 0; shelf < 3; shelf++) {
        const shelfY = syBot - h + 14 + shelf * 30 * depthScale;
        ctx.fillStyle = '#7C4517';
        ctx.fillRect(sx + 4, shelfY, w - 8, 20 * depthScale);
        for (let b = 0; b < 5; b++) {
          ctx.fillStyle = colors[(shelf + b) % colors.length];
          ctx.fillRect(sx + 7 + b * 11 * depthScale, shelfY + 2, 8 * depthScale, 16 * depthScale);
          ctx.strokeRect(sx + 7 + b * 11 * depthScale, shelfY + 2, 8 * depthScale, 16 * depthScale);
        }
      }
    } else if (prop.type === 'serving_counter') {
      // Stainless/wood cafeteria counter with food trays & sneeze guard
      ctx.fillStyle = '#C8844A';
      ctx.fillRect(sx + 4, syBot - h * 0.72, w - 8, h * 0.72);
      ctx.strokeRect(sx + 4, syBot - h * 0.72, w - 8, h * 0.72);

      // Countertop
      const topY = syBot - d - h * 0.72;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(sx, topY, w, d);
      ctx.strokeRect(sx, topY, w, d);

      // Food trays along counter
      const trayColors = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#F97316'];
      for (let t = 0; t < 5; t++) {
        const tx = sx + 22 + t * ((w - 44) / 5);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(tx, topY + 6, 44 * depthScale, 20 * depthScale);
        ctx.strokeRect(tx, topY + 6, 44 * depthScale, 20 * depthScale);

        ctx.fillStyle = trayColors[t];
        ctx.fillRect(tx + 5, topY + 9, 34 * depthScale, 13 * depthScale);
      }

      // Glass sneeze guard
      ctx.fillStyle = 'rgba(126, 200, 248, 0.35)';
      ctx.fillRect(sx + 8, topY - 22 * depthScale, w - 16, 20 * depthScale);
      ctx.strokeRect(sx + 8, topY - 22 * depthScale, w - 16, 20 * depthScale);
    } else if (prop.type === 'lunch_table') {
      // Long sunlit cafeteria lunch table with attached blue benches & food trays
      const benchH = 12 * depthScale;
      // Back bench
      ctx.fillStyle = '#5482B5';
      ctx.fillRect(sx + 12, syBot - d - h * 0.92, w - 24, benchH);
      ctx.strokeRect(sx + 12, syBot - d - h * 0.92, w - 24, benchH);

      // Metal frame legs
      ctx.fillStyle = '#64748B';
      ctx.fillRect(sx + 18, syBot - h * 0.72, 6, h * 0.72);
      ctx.fillRect(sx + w - 24, syBot - h * 0.72, 6, h * 0.72);
      ctx.strokeRect(sx + 18, syBot - h * 0.72, 6, h * 0.72);
      ctx.strokeRect(sx + w - 24, syBot - h * 0.72, 6, h * 0.72);

      // Tabletop
      const topY = syBot - d * 0.75 - h * 0.74;
      const topD = d * 0.65;
      ctx.fillStyle = '#F2B472';
      ctx.fillRect(sx, topY, w, topD);
      ctx.strokeRect(sx, topY, w, topD);

      ctx.fillStyle = '#B96C28';
      ctx.fillRect(sx, topY + topD, w, 6 * depthScale);
      ctx.strokeRect(sx, topY + topD, w, 6 * depthScale);

      // Lunch trays on table
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(sx + w * 0.16, topY + 5, 28 * depthScale, 14 * depthScale);
      ctx.strokeRect(sx + w * 0.16, topY + 5, 28 * depthScale, 14 * depthScale);
      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(sx + w * 0.68, topY + 5, 28 * depthScale, 14 * depthScale);
      ctx.strokeRect(sx + w * 0.68, topY + 5, 28 * depthScale, 14 * depthScale);

      // Front bench
      ctx.fillStyle = '#5482B5';
      ctx.fillRect(sx + 12, syBot - h * 0.36, w - 24, benchH);
      ctx.strokeRect(sx + 12, syBot - h * 0.36, w - 24, benchH);
    } else if (prop.type === 'vending_machine') {
      // Bright crimson/blue snack & drink vending machine
      ctx.fillStyle = '#D9534F';
      ctx.fillRect(sx, syBot - h, w, h);
      ctx.strokeRect(sx, syBot - h, w, h);

      ctx.fillStyle = '#E87A76';
      ctx.fillRect(sx, syBot - d - h, w, d);
      ctx.strokeRect(sx, syBot - d - h, w, d);

      // Illuminated drink display panel
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(sx + 8, syBot - h + 12, w * 0.62, h * 0.56);
      ctx.strokeRect(sx + 8, syBot - h + 12, w * 0.62, h * 0.56);

      const drinkColors = ['#F59E0B', '#10B981', '#3B82F6', '#EF4444'];
      for (let row = 0; row < 3; row++) {
        const dy = syBot - h + 18 + row * 22 * depthScale;
        for (let col = 0; col < 3; col++) {
          ctx.fillStyle = drinkColors[(row + col) % drinkColors.length];
          ctx.fillRect(sx + 12 + col * 14 * depthScale, dy, 10 * depthScale, 15 * depthScale);
        }
      }

      // Coin slot & pickup flap
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(sx + w * 0.74, syBot - h + 28, 12, 26);
      ctx.fillRect(sx + 10, syBot - 28, w - 20, 18);
    } else if (prop.type === 'trash_bin') {
      ctx.fillStyle = '#64748B';
      ctx.fillRect(sx, syBot - h, w, h);
      ctx.strokeRect(sx, syBot - h, w, h);

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(sx + w * 0.5, syBot - h, w * 0.5, d * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
