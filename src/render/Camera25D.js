/**
 * Front-elevated 2.5D belt-scroller camera:
 * - Top ~42% of screen: full-height back wall
 * - Bottom ~58% of screen: foreshortened walkable floor
 * - Depth scaling: ~0.86x near back wall -> ~1.08x near foreground
 */
export const Y_SCALE = 0.85;

export class Camera25D {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1.0;
    this.viewportW = 960;
    this.viewportH = 540;
    this.followSpeed = 9.0;
  }

  setViewport(w, h) {
    this.viewportW = w;
    this.viewportH = h;
  }

  snapTo(targetX, targetY, room) {
    this.x = targetX;
    this.y = targetY;
    this._clampToRoom(room);
  }

  follow(targetX, targetY, room, dt) {
    const blend = 1 - Math.exp(-this.followSpeed * dt);
    this.x += (targetX - this.x) * blend;
    this.y += (targetY - this.y) * blend;
    this._clampToRoom(room);
  }

  _clampToRoom(room) {
    if (!room) return;
    const halfW = (this.viewportW * 0.5) / this.zoom;
    const halfH = (this.viewportH * 0.5) / (this.zoom * Y_SCALE);

    // Horizontal clamp
    if (room.width <= halfW * 2) {
      this.x = room.width * 0.5;
    } else {
      const minX = halfW;
      const maxX = room.width - halfW;
      if (this.x < minX) this.x = minX;
      if (this.x > maxX) this.x = maxX;
    }

    // Vertical clamp: keep top of back wall and bottom of floor neatly framed
    const topWorld = -room.wallHeight / Y_SCALE;
    const botWorld = room.height + 12;
    const totalSpan = botWorld - topWorld;

    if (totalSpan <= halfH * 2) {
      this.y = (topWorld + botWorld) * 0.5;
    } else {
      const minY = topWorld + halfH;
      const maxY = botWorld - halfH;
      if (this.y < minY) this.y = minY;
      if (this.y > maxY) this.y = maxY;
    }
  }

  worldToScreenX(wx) {
    return (wx - this.x) * this.zoom + this.viewportW * 0.5;
  }

  worldToScreenY(wy, wz = 0) {
    return (wy - this.y) * Y_SCALE * this.zoom - wz * this.zoom + this.viewportH * 0.5;
  }

  /**
   * Subtle 2.5D depth scaling: 0.86x at back wall (y=0) -> 1.08x at foreground (y=roomHeight).
   */
  getDepthScale(wy, roomHeight) {
    const t = Math.max(0, Math.min(1, wy / Math.max(1, roomHeight)));
    return 0.86 + t * 0.22;
  }
}
