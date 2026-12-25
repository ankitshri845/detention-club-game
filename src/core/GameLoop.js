/**
 * Fixed-timestep simulation loop with frame-drop clamping (low-end Android safeguard).
 */
export class GameLoop {
  /**
   * @param {Object} opts
   * @param {(dt: number) => void} opts.onUpdate
   * @param {(alpha: number, dt: number) => void} opts.onRender
   * @param {number} [opts.fixedDt=1/60]
   * @param {number} [opts.maxFrameDt=0.05]
   */
  constructor({ onUpdate, onRender, fixedDt = 1 / 60, maxFrameDt = 0.05 }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.fixedDt = fixedDt;
    this.maxFrameDt = maxFrameDt;

    this._rafId = 0;
    this._running = false;
    this._lastTimeMs = 0;
    this._accumulator = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTimeMs = performance.now();
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this._running = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  _tick(nowMs) {
    if (!this._running) return;

    const rawDt = (nowMs - this._lastTimeMs) * 0.001;
    this._lastTimeMs = nowMs;

    // Clamp delta to prevent spiral of death on Android GC pauses / tab switches
    const clampedDt = rawDt > this.maxFrameDt ? this.maxFrameDt : rawDt < 0 ? 0 : rawDt;
    this._accumulator += clampedDt;

    let steps = 0;
    while (this._accumulator >= this.fixedDt && steps < 4) {
      this.onUpdate(this.fixedDt);
      this._accumulator -= this.fixedDt;
      steps++;
    }

    const alpha = this._accumulator / this.fixedDt;
    this.onRender(alpha, clampedDt);

    this._rafId = requestAnimationFrame(this._tick);
  }
}
