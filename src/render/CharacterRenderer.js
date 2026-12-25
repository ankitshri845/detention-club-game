const OUTLINE = '#1a1d26';

export const EXPRESSIONS = [
  'neutral',
  'happy',
  'smirk',
  'angry',
  'nervous',
  'confused',
  'laugh'
];

/**
 * Tall, well-proportioned 2D cartoon-comic CharacterRenderer (~136px tall, head ~1/5.6 body).
 * Supports 7 facial expressions, automatic blinking, eye-gaze tracking, cel-shading,
 * articulated upper/lower arms & legs, and optional PNG sprite-sheet override.
 */
export class CharacterRenderer {
  constructor(atlasLoader) {
    this.atlasLoader = atlasLoader;
  }

  drawShadow(ctx, sx, sy, scale) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 26, 0.30)';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 1 * scale, 18 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCharacter(ctx, entity, pose, sx, sy, scale) {
    // 1. Check dedicated custom processed 4x2 sprite sheet (zero color tinting!)
    const spriteKey = `characters:${entity.id}`;
    const sheet = this.atlasLoader && this.atlasLoader.getProcessedSheet(spriteKey);
    if (sheet) {
      this._drawSpriteSheetFrame(ctx, sheet, entity, pose, sx, sy, scale);
      return;
    }

    // 2. Check optional JSON-meta sprite sheet
    if (this.atlasLoader && this.atlasLoader.hasSprite(spriteKey)) {
      const { image, meta } = this.atlasLoader.getSprite(spriteKey);
      if (image && meta && meta.frames) {
        const frameKey = `${entity.animState}_${entity.facing}_0`;
        const f = meta.frames[frameKey];
        if (f) {
          ctx.drawImage(
            image,
            f.x,
            f.y,
            f.w,
            f.h,
            sx - f.w * 0.5 * scale,
            sy - f.h * scale,
            f.w * scale,
            f.h * scale
          );
          return;
        }
      }
    }

    // 3. Procedural School Days-style multi-part cartoon fallback

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const dir = entity.facing; // 'front' | 'back' | 'left' | 'right'
    const app = entity.appearance;
    const expr = entity.expression || 'neutral';

    if (dir === 'left' || dir === 'right') {
      this._drawSide(ctx, dir, app, pose, expr);
    } else {
      this._drawFrontOrBack(ctx, dir, app, pose, expr);
    }

    ctx.restore();
  }

  _drawSpriteSheetFrame(ctx, sheet, entity, pose, sx, sy, scale) {
    const WALK_CYCLE = ['walk_right_1', 'walk_right_2', 'walk_right_3', 'walk_right_2'];
    const dir = entity.facing;
    const isLeft = entity.facingX === -1;
    let frameName = 'idle_front';
    let flipX = false;
    let extraY = 0;
    let tilt = 0;

    if (entity.animState === 'social_talk_laugh') {
      frameName = 'social_talk_laugh';
      flipX = isLeft;
    } else if (entity.animState === 'action_punch') {
      frameName = 'action_punch';
      flipX = isLeft;
    } else if (entity.animState === 'hit_stumble') {
      frameName = 'idle_right';
      flipX = isLeft;
      tilt = isLeft ? 0.14 : -0.14;
    } else if (entity.animState === 'dodge') {
      frameName = 'walk_right_3';
      flipX = isLeft;
      tilt = isLeft ? -0.12 : 0.12;
    } else if (entity.animState === 'walk' || entity.animState === 'run') {
      // Base sprite faces RIGHT (facingX === 1); mirror ONLY when facingX === -1
      frameName = WALK_CYCLE[pose.spriteStep] || 'walk_right_1';
      flipX = isLeft;
      extraY = pose.bobY;
    } else {
      // Idle: use idle_front / idle_back when stopped facing down/up
      if (dir === 'back') frameName = 'idle_back';
      else if (dir === 'right' || dir === 'left') {
        frameName = 'idle_right';
        flipX = isLeft;
      } else {
        frameName = 'idle_front';
      }
    }

    const frame = sheet.frames[frameName] || sheet.frames.idle_front;
    if (!frame) return;

    const wScale = (entity.appearance && entity.appearance.widthScale) || 1.0;
    const hScale = (entity.appearance && entity.appearance.heightScale) || 1.0;
    const finalScaleX = scale * sheet.uniformScale * wScale;
    const finalScaleY = scale * sheet.uniformScale * hScale;
    // Gentle idle breathing: scaleY 0.99 - 1.01
    const breatheScaleY = entity.animState === 'idle' ? 1 + pose.breatheY * 0.01 : 1;

    ctx.save();
    ctx.translate(sx, sy + extraY);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.scale(flipX ? -finalScaleX : finalScaleX, finalScaleY * breatheScaleY);

    // Draw anchored by bottom-center feet (anchorX, anchorY)
    ctx.drawImage(
      frame.canvas,
      -frame.anchorX,
      -frame.anchorY,
      frame.width,
      frame.height
    );
    ctx.restore();
  }

  drawSpeechBubble(ctx, sx, topY, text, speakerName, viewportW = 960, occupiedRects = null) {
    if (!text) return;
    ctx.save();
    ctx.font = '600 11px system-ui, sans-serif';
    const maxW = 190;
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i++) {
      const test = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW - 18 && current) {
        lines.push(current);
        current = words[i];
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    let boxW = 60;
    for (let i = 0; i < lines.length; i++) {
      boxW = Math.max(boxW, ctx.measureText(lines[i]).width + 20);
    }
    if (speakerName) {
      boxW = Math.max(boxW, ctx.measureText(speakerName).width + 22);
    }
    const lineH = 14;
    const boxH = 12 + lines.length * lineH + (speakerName ? 12 : 0);
    const bx = Math.max(10, Math.min(viewportW - boxW - 10, Math.round(sx - boxW * 0.5)));
    let by = Math.max(8, Math.round(topY - boxH - 8));

    if (occupiedRects) {
      for (let i = 0; i < occupiedRects.length; i++) {
        const r = occupiedRects[i];
        const overlapX = bx < r.x + r.w + 6 && bx + boxW + 6 > r.x;
        const overlapY = by < r.y + r.h + 8 && by + boxH + 8 > r.y;
        if (overlapX && overlapY) {
          by = Math.max(8, r.y - boxH - 10);
        }
      }
      occupiedRects.push({ x: bx, y: by, w: boxW, h: boxH });
    }

    const tailX = Math.max(bx + 12, Math.min(bx + boxW - 12, Math.round(sx)));

    // Comic white rounded bubble with warm dark ink outline
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = '#2A1E1A';
    ctx.lineWidth = 2;
    this._roundRect(ctx, bx, by, boxW, boxH, 9);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.moveTo(tailX - 5, by + boxH - 1);
    ctx.lineTo(tailX, by + boxH + 7);
    ctx.lineTo(tailX + 5, by + boxH - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tailX - 5, by + boxH);
    ctx.lineTo(tailX, by + boxH + 7);
    ctx.lineTo(tailX + 5, by + boxH);
    ctx.stroke();

    const textCx = bx + boxW * 0.5;
    let ty = by + 13;
    if (speakerName) {
      ctx.fillStyle = '#3A7CA5';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(speakerName, textCx, ty);
      ty += 12;
    }

    ctx.fillStyle = '#2A1E1A';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], textCx, ty + i * lineH);
    }
    ctx.restore();
  }

  _drawFrontOrBack(ctx, dir, app, pose, expr) {
    const isBack = dir === 'back';
    const bob = pose.bobY;
    const breathe = pose.breatheY;
    const wx = pose.weightShiftX;
    const slouch = pose.slouchY;

    // 1. Legs & Shoes (y: -60 to 0)
    this._drawLegFront(ctx, -6.5 + wx * 0.35, -60, pose.legL, app.pantsColor, app.shoeColor, false);
    this._drawLegFront(ctx, 6.5 + wx * 0.35, -60, pose.legR, app.pantsColor, app.shoeColor, true);

    // 2. Back-swinging arms
    const shoulderY = -98 + bob + breathe + slouch;
    if (pose.armL < -0.05) this._drawArmFront(ctx, -15 + wx, shoulderY, pose.armL, app, true);
    if (pose.armR < -0.05) this._drawArmFront(ctx, 15 + wx, shoulderY, pose.armR, app, true);

    // 3. Fitted Torso (Blazer + Shirt + Tie, y: -102 to -58)
    const torsoY = -102 + bob + breathe + slouch;
    this._drawTorsoFront(ctx, wx, torsoY, isBack, app);

    // 4. Forward-swinging arms
    if (pose.armL >= -0.05) this._drawArmFront(ctx, -15 + wx, shoulderY, pose.armL, app, false);
    if (pose.armR >= -0.05) this._drawArmFront(ctx, 15 + wx, shoulderY, pose.armR, app, false);

    // 5. Neck (y: -109 to -100)
    ctx.fillStyle = app.skinTone;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.0;
    ctx.fillRect(wx * 0.8 - 4.2, torsoY - 7, 8.4, 9);
    ctx.beginPath();
    ctx.moveTo(wx * 0.8 - 4.2, torsoY - 6);
    ctx.lineTo(wx * 0.8 - 4.2, torsoY + 1);
    ctx.moveTo(wx * 0.8 + 4.2, torsoY - 6);
    ctx.lineTo(wx * 0.8 + 4.2, torsoY + 1);
    ctx.stroke();

    // Subtle neck shadow
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(wx * 0.8 - 4, torsoY - 7, 8, 3.5);

    // 6. Sculpted Head & Hair (center y: -121, height ~24px -> 1/5.6 of 136px)
    const headY = -121 + bob + breathe * 0.65 + slouch * 0.8;
    this._drawHeadFrontOrBack(ctx, wx * 0.8, headY, isBack, app, pose, expr);
  }

  _drawLegFront(ctx, cx, hipY, stride, pantsColor, shoeColor, isRight) {
    const lift = Math.max(0, -stride) * 6.5;
    const kneeShift = stride * 2.5;

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.1;

    // Upper thigh + shin (tapered trousers)
    ctx.fillStyle = pantsColor;
    ctx.beginPath();
    ctx.moveTo(cx - 5.2, hipY);
    ctx.lineTo(cx + 5.2, hipY);
    ctx.lineTo(cx + 4.5 + kneeShift * 0.2, hipY + 52 - lift);
    ctx.lineTo(cx - 4.5 + kneeShift * 0.2, hipY + 52 - lift);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle leg cel-shade
    ctx.fillStyle = isRight ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(cx + 1, hipY + 2);
    ctx.lineTo(cx + 4.8, hipY + 2);
    ctx.lineTo(cx + 4.2 + kneeShift * 0.2, hipY + 51 - lift);
    ctx.lineTo(cx + 0.8, hipY + 51 - lift);
    ctx.closePath();
    ctx.fill();

    // Detailed sneaker/shoe
    const shoeY = hipY + 54 - lift;
    ctx.fillStyle = shoeColor;
    ctx.beginPath();
    ctx.ellipse(cx + kneeShift * 0.2, shoeY, 6.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White rubber sole trim
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(cx + kneeShift * 0.2, shoeY + 2.6, 5.6, 1.8, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  _drawArmFront(ctx, sx, sy, swing, app, isBack) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(swing * 0.36);

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.0;

    // Upper arm (blazer sleeve)
    ctx.fillStyle = app.uniformColor;
    this._roundRect(ctx, -4, 0, 8, 19, 3.6);
    ctx.fill();
    ctx.stroke();

    // Lower forearm (slight natural elbow bend)
    ctx.translate(0, 17);
    ctx.rotate(swing * 0.18 - 0.06);
    ctx.fillStyle = app.uniformColor;
    this._roundRect(ctx, -3.6, 0, 7.2, 16, 3.2);
    ctx.fill();
    ctx.stroke();

    // Crisp shirt cuff
    ctx.fillStyle = app.shirtColor;
    ctx.fillRect(-3, 13.5, 6, 3);

    // Hand
    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.ellipse(0, 19.5, 3.8, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBack) {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 19.5, 3.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawTorsoFront(ctx, cx, topY, isBack, app) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;

    // Fitted high-school blazer (broad shoulders -> tapered waist)
    ctx.fillStyle = app.uniformColor;
    ctx.beginPath();
    ctx.moveTo(cx - 14.5, topY + 2);
    ctx.quadraticCurveTo(cx, topY - 1.5, cx + 14.5, topY + 2);
    ctx.lineTo(cx + 12.2, topY + 42);
    ctx.quadraticCurveTo(cx, topY + 44.5, cx - 12.2, topY + 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right-side cel shading
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.moveTo(cx + 7.5, topY + 2);
    ctx.lineTo(cx + 14.5, topY + 2);
    ctx.lineTo(cx + 12.2, topY + 42);
    ctx.lineTo(cx + 6.5, topY + 42.5);
    ctx.closePath();
    ctx.fill();

    if (!isBack) {
      // White collared shirt V-opening
      ctx.fillStyle = app.shirtColor;
      ctx.beginPath();
      ctx.moveTo(cx - 6.2, topY + 0.5);
      ctx.lineTo(cx + 6.2, topY + 0.5);
      ctx.lineTo(cx, topY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // School tie
      ctx.fillStyle = app.tieColor;
      ctx.beginPath();
      ctx.moveTo(cx - 2.2, topY + 2);
      ctx.lineTo(cx + 2.2, topY + 2);
      ctx.lineTo(cx + 2.8, topY + 19);
      ctx.lineTo(cx, topY + 23.5);
      ctx.lineTo(cx - 2.8, topY + 19);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Blazer lapels
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, topY + 2);
      ctx.lineTo(cx - 8.5, topY + 12);
      ctx.lineTo(cx - 1.5, topY + 19);
      ctx.moveTo(cx + 6.5, topY + 2);
      ctx.lineTo(cx + 8.5, topY + 12);
      ctx.lineTo(cx + 1.5, topY + 19);
      ctx.stroke();

      // Gold crest pin
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx + 7.2, topY + 15, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Back center seam & collar
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 6);
      ctx.lineTo(cx, topY + 41);
      ctx.stroke();
    }
  }

  _drawHeadFrontOrBack(ctx, cx, cy, isBack, app, pose, expr) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.1;

    // Ears
    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.ellipse(cx - 10.2, cy + 1, 2.5, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 10.2, cy + 1, 2.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sculpted human-cartoon oval/jawline head (~20x24px)
    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.bezierCurveTo(cx + 10.5, cy - 12, cx + 10.5, cy - 1, cx + 9.2, cy + 5);
    ctx.quadraticCurveTo(cx + 7.2, cy + 11.5, cx, cy + 12.2);
    ctx.quadraticCurveTo(cx - 7.2, cy + 11.5, cx - 9.2, cy + 5);
    ctx.bezierCurveTo(cx - 10.5, cy - 1, cx - 10.5, cy - 12, cx, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!isBack) {
      // Subtle cel-shading on jawline/side
      ctx.fillStyle = 'rgba(180, 105, 70, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx + 6.5, cy - 8);
      ctx.quadraticCurveTo(cx + 9.5, cy + 3, cx + 2, cy + 11.5);
      ctx.quadraticCurveTo(cx + 7.5, cy + 9, cx + 8.5, cy + 2);
      ctx.closePath();
      ctx.fill();

      // Eyes + Gaze Tracking + Expression
      this._drawFaceDetails(ctx, cx, cy, app, pose, expr);

      // Layered styled hair with highlight
      ctx.fillStyle = app.hairColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - 10.8, cy - 1.5);
      ctx.quadraticCurveTo(cx - 11.5, cy - 14.5, cx, cy - 15.2);
      ctx.quadraticCurveTo(cx + 11.5, cy - 14.5, cx + 10.8, cy - 1.5);
      ctx.lineTo(cx + 8, cy - 6.2);
      ctx.lineTo(cx + 4.5, cy - 3.2);
      ctx.lineTo(cx + 1, cy - 7.2);
      ctx.lineTo(cx - 3.5, cy - 3.0);
      ctx.lineTo(cx - 7.5, cy - 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hair highlight swoop
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy - 11.5);
      ctx.quadraticCurveTo(cx, cy - 13, cx + 5.5, cy - 11.2);
      ctx.stroke();
    } else {
      // Back of head hair
      ctx.fillStyle = app.hairColor;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1.2, 10.8, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Back hair tuft
      ctx.beginPath();
      ctx.moveTo(cx - 3.5, cy - 13.5);
      ctx.lineTo(cx, cy - 16.5);
      ctx.lineTo(cx + 3.5, cy - 13.5);
      ctx.fill();
      ctx.stroke();
    }
  }

  _drawFaceDetails(ctx, cx, cy, app, pose, expr) {
    const eyeY = cy + 0.2;
    const gx = pose.gazeX * 1.1;
    const gy = pose.gazeY * 0.7;

    // 1. Eyes
    if (pose.isBlinking || expr === 'laugh') {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (expr === 'laugh') {
        // Happy curved laughing eyes (^ ^)
        ctx.arc(cx - 4.3, eyeY + 0.8, 2.5, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 4.3, eyeY + 0.8, 2.5, Math.PI * 1.1, Math.PI * 1.9);
      } else {
        ctx.moveTo(cx - 6.5, eyeY);
        ctx.lineTo(cx - 2.0, eyeY);
        ctx.moveTo(cx + 2.0, eyeY);
        ctx.lineTo(cx + 6.5, eyeY);
      }
      ctx.stroke();
    } else {
      for (const ex of [cx - 4.3, cx + 4.3]) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 2.5, 2.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Iris + Pupil (tracks movement gaze)
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(ex + gx, eyeY + gy, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + gx, eyeY + gy, 0.9, 0, Math.PI * 2);
        ctx.fill();

        // Specular catchlight
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + gx - 0.5, eyeY + gy - 0.6, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Eyebrows (expression-driven)
    ctx.strokeStyle = app.hairColor;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    if (expr === 'angry') {
      ctx.moveTo(cx - 6.8, cy - 5.2);
      ctx.lineTo(cx - 2.0, cy - 3.3);
      ctx.moveTo(cx + 2.0, cy - 3.3);
      ctx.lineTo(cx + 6.8, cy - 5.2);
    } else if (expr === 'nervous' || expr === 'confused') {
      ctx.moveTo(cx - 6.8, cy - 3.6);
      ctx.lineTo(cx - 2.0, cy - 5.4);
      ctx.moveTo(cx + 2.0, cy - 4.8);
      ctx.lineTo(cx + 6.8, cy - 4.2);
    } else if (expr === 'happy' || expr === 'laugh') {
      ctx.moveTo(cx - 6.8, cy - 4.6);
      ctx.lineTo(cx - 2.0, cy - 5.6);
      ctx.moveTo(cx + 2.0, cy - 5.6);
      ctx.lineTo(cx + 6.8, cy - 4.6);
    } else {
      ctx.moveTo(cx - 6.6, cy - 4.0);
      ctx.lineTo(cx - 2.0, cy - 4.5);
      ctx.moveTo(cx + 2.0, cy - 4.5);
      ctx.lineTo(cx + 6.6, cy - 4.0);
    }
    ctx.stroke();

    // 3. Subtle nose
    ctx.strokeStyle = 'rgba(130, 75, 50, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2.2);
    ctx.lineTo(cx + 0.8, cy + 4.0);
    ctx.lineTo(cx - 0.5, cy + 4.3);
    ctx.stroke();

    // 4. Mouth (7 expressions)
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (expr === 'happy') {
      ctx.arc(cx, cy + 5.6, 3.2, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    } else if (expr === 'laugh') {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.arc(cx, cy + 5.6, 3.6, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (expr === 'smirk') {
      ctx.moveTo(cx - 2.2, cy + 7.2);
      ctx.quadraticCurveTo(cx + 1.2, cy + 7.5, cx + 3.4, cy + 5.8);
      ctx.stroke();
    } else if (expr === 'angry') {
      ctx.arc(cx, cy + 9.2, 2.8, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else if (expr === 'nervous') {
      ctx.moveTo(cx - 3.0, cy + 7.2);
      ctx.quadraticCurveTo(cx - 1.0, cy + 6.2, cx, cy + 7.2);
      ctx.quadraticCurveTo(cx + 1.0, cy + 8.2, cx + 3.0, cy + 7.0);
      ctx.stroke();
    } else if (expr === 'confused') {
      ctx.ellipse(cx + 1.0, cy + 7.2, 1.5, 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // neutral relaxed mouth
      ctx.moveTo(cx - 2.5, cy + 7.0);
      ctx.quadraticCurveTo(cx, cy + 7.6, cx + 2.5, cy + 7.0);
      ctx.stroke();
    }
  }

  _drawSide(ctx, dir, app, pose, expr) {
    const flip = dir === 'left' ? -1 : 1;
    ctx.save();
    ctx.scale(flip, 1);

    const bob = pose.bobY;
    const breathe = pose.breatheY;
    const lean = pose.leanX;
    const slouch = pose.slouchY;

    // 1. Back arm
    this._drawArmSide(ctx, 1 + lean, -98 + bob + breathe + slouch, pose.armL, app, true);

    // 2. Back leg & Front leg
    this._drawLegSide(ctx, 0, -60, pose.legL, app.pantsColor, app.shoeColor, true);
    this._drawLegSide(ctx, 0, -60, pose.legR, app.pantsColor, app.shoeColor, false);

    // 3. Fitted Torso (side profile)
    const torsoY = -102 + bob + breathe + slouch;
    ctx.fillStyle = app.uniformColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    this._roundRect(ctx, -9 + lean * 0.4, torsoY, 18, 43, 5);
    ctx.fill();
    ctx.stroke();

    // Shirt collar & tie glimpse
    ctx.fillStyle = app.shirtColor;
    ctx.beginPath();
    ctx.moveTo(3 + lean * 0.4, torsoY + 1);
    ctx.lineTo(9 + lean * 0.4, torsoY + 1);
    ctx.lineTo(7 + lean * 0.4, torsoY + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = app.tieColor;
    ctx.fillRect(6 + lean * 0.4, torsoY + 5, 2.5, 13);

    // 4. Neck
    ctx.fillStyle = app.skinTone;
    ctx.fillRect(-3 + lean * 0.5, torsoY - 7, 7, 8);

    // 5. Side Head
    const headX = 1 + lean * 0.6;
    const headY = -121 + bob + breathe * 0.65 + slouch * 0.8;

    ctx.fillStyle = app.skinTone;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 9.8, 12.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nose profile
    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.moveTo(headX + 9.2, headY - 1);
    ctx.lineTo(headX + 12.0, headY + 2.5);
    ctx.lineTo(headX + 9.0, headY + 4.0);
    ctx.fill();
    ctx.stroke();

    // Side eye
    const gx = Math.abs(pose.gazeX) * 0.7;
    if (pose.isBlinking || expr === 'laugh') {
      ctx.beginPath();
      ctx.moveTo(headX + 3.5, headY);
      ctx.lineTo(headX + 7.5, headY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(headX + 5.5, headY + 0.2, 2.1, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(headX + 6.0 + gx, headY + 0.3, 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(headX + 6.1 + gx, headY + 0.3, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side mouth
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (expr === 'happy' || expr === 'laugh' || expr === 'smirk') {
      ctx.moveTo(headX + 5.2, headY + 6.5);
      ctx.quadraticCurveTo(headX + 7.5, headY + 7.2, headX + 8.8, headY + 5.6);
    } else {
      ctx.moveTo(headX + 5.5, headY + 6.8);
      ctx.lineTo(headX + 8.5, headY + 6.5);
    }
    ctx.stroke();

    // Side hair
    ctx.fillStyle = app.hairColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(headX - 10, headY + 5);
    ctx.quadraticCurveTo(headX - 12.5, headY - 14, headX + 2, headY - 15);
    ctx.quadraticCurveTo(headX + 11.5, headY - 13, headX + 9.5, headY - 4);
    ctx.lineTo(headX + 3, headY - 6);
    ctx.lineTo(headX - 1.5, headY - 2);
    ctx.lineTo(headX - 3.5, headY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ear
    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.ellipse(headX - 2, headY + 1.5, 2.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 6. Front arm
    this._drawArmSide(ctx, -1 + lean, -98 + bob + breathe + slouch, pose.armR, app, false);

    ctx.restore();
  }

  _drawLegSide(ctx, cx, hipY, swing, pantsColor, shoeColor, isBack) {
    ctx.save();
    ctx.translate(cx, hipY);
    ctx.rotate(swing * 0.45);

    ctx.fillStyle = pantsColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.1;
    this._roundRect(ctx, -4.5, 0, 9, 53, 3.5);
    ctx.fill();
    ctx.stroke();

    if (isBack) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      this._roundRect(ctx, -4.5, 0, 9, 53, 3.5);
      ctx.fill();
    }

    // Shoe
    ctx.fillStyle = shoeColor;
    ctx.beginPath();
    ctx.ellipse(2.5, 55, 7.6, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White sole
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(2.5, 57.2, 6.8, 1.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _drawArmSide(ctx, sx, sy, swing, app, isBack) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(swing * 0.52);

    ctx.fillStyle = app.uniformColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.0;
    this._roundRect(ctx, -3.8, 0, 7.6, 19, 3.4);
    ctx.fill();
    ctx.stroke();

    ctx.translate(0, 17);
    ctx.rotate(swing * 0.2 - 0.14);
    this._roundRect(ctx, -3.4, 0, 6.8, 16, 3.0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = app.shirtColor;
    ctx.fillRect(-2.8, 13.5, 5.6, 2.8);

    ctx.fillStyle = app.skinTone;
    ctx.beginPath();
    ctx.ellipse(0, 19, 3.6, 4.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBack) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 19, 3.6, 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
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
