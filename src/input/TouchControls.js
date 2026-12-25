/**
 * Mobile virtual left thumbstick + right action buttons (Run, Interact, Attack/Push, Dodge).
 * Uses multi-touch pointer events so moving and pressing Run/Interact simultaneously works smoothly.
 */
export class TouchControls {
  constructor(container) {
    this.container = container;
    this.joyX = 0;
    this.joyY = 0;
    this.runHeld = false;
    this.interactHeld = false;
    this.attackHeld = false;
    this.dodgeHeld = false;

    this._joyPointerId = null;
    this._joyCenterX = 0;
    this._joyCenterY = 0;
    this._maxRadius = 44;

    const isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;

    this._visible = isTouchDevice;
    this._buildDom();
    this._applyVisibility();
  }

  _buildDom() {
    this.root = document.createElement('div');
    this.root.style.cssText = `
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 20;
      overflow: hidden;
    `;

    // Top-right HUD bar (Zoom pill + Touch UI toggle)
    this.topBar = document.createElement('div');
    this.topBar.style.cssText = `
      position: absolute;
      top: 10px;
      right: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      pointer-events: none;
    `;
    this.root.appendChild(this.topBar);

    // Compact MDickie-style Zoom control pill
    this.zoomPill = document.createElement('div');
    this.zoomPill.style.cssText = `
      display: flex;
      align-items: center;
      border-radius: 999px;
      border: 1.5px solid rgba(255,255,255,0.28);
      background: rgba(20, 22, 31, 0.72);
      color: #eef2ff;
      font-size: 11px;
      font-weight: 700;
      pointer-events: auto;
      overflow: hidden;
      backdrop-filter: blur(4px);
    `;

    const mkZoomBtn = (text, title, pad) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.title = title;
      b.style.cssText = `
        border: none;
        background: transparent;
        color: #eef2ff;
        font-size: 11px;
        font-weight: 700;
        padding: 5px ${pad};
        cursor: pointer;
        line-height: 1;
      `;
      return b;
    };

    this.zoomOutBtn = mkZoomBtn('−', 'Zoom Out', '8px');
    this.zoomLabelBtn = mkZoomBtn('1.50x', 'Cycle Zoom (0.85x / 1.0x / 1.25x / 1.5x / 2.0x / 2.5x)', '7px');
    this.zoomLabelBtn.style.minWidth = '44px';
    this.zoomLabelBtn.style.color = '#fbbf24';
    this.zoomLabelBtn.style.fontFamily = 'monospace';
    this.zoomInBtn = mkZoomBtn('+', 'Zoom In', '8px');

    this.zoomPill.appendChild(this.zoomOutBtn);
    this.zoomPill.appendChild(this.zoomLabelBtn);
    this.zoomPill.appendChild(this.zoomInBtn);
    this.topBar.appendChild(this.zoomPill);

    // Toggle button (useful in desktop preview to test touch controls)
    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.textContent = 'Touch UI';
    this.toggleBtn.style.cssText = `
      pointer-events: auto;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1.5px solid rgba(255,255,255,0.28);
      background: rgba(20, 22, 31, 0.72);
      color: #eef2ff;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      backdrop-filter: blur(4px);
    `;
    this.toggleBtn.addEventListener('click', () => {
      this._visible = !this._visible;
      this._applyVisibility();
    });
    this.topBar.appendChild(this.toggleBtn);

    // Controls layer
    this.layer = document.createElement('div');
    this.layer.style.cssText = `
      position: absolute;
      inset: 0;
      pointer-events: none;
    `;
    this.root.appendChild(this.layer);

    // Left Virtual Thumbstick Base
    this.joyBase = document.createElement('div');
    this.joyBase.style.cssText = `
      position: absolute;
      left: 24px;
      bottom: 24px;
      width: 112px;
      height: 112px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.12);
      border: 2px solid rgba(255, 255, 255, 0.3);
      pointer-events: auto;
      touch-action: none;
      display: flex;
      align-items: center;
      justify-content: center;
    `;

    this.joyKnob = document.createElement('div');
    this.joyKnob.style.cssText = `
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.72);
      border: 2px solid #1a1a1a;
      box-shadow: 0 3px 8px rgba(0,0,0,0.35);
      transform: translate(0px, 0px);
      pointer-events: none;
    `;
    this.joyBase.appendChild(this.joyKnob);
    this.layer.appendChild(this.joyBase);

    // Joystick pointer handlers
    this.joyBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this._joyPointerId !== null) return;
      this._joyPointerId = e.pointerId;
      this.joyBase.setPointerCapture(e.pointerId);
      const rect = this.joyBase.getBoundingClientRect();
      this._joyCenterX = rect.left + rect.width * 0.5;
      this._joyCenterY = rect.top + rect.height * 0.5;
      this._updateJoystick(e.clientX, e.clientY);
    });

    this.joyBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      this._updateJoystick(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e.pointerId !== this._joyPointerId) return;
      this._joyPointerId = null;
      this.joyX = 0;
      this.joyY = 0;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    };
    this.joyBase.addEventListener('pointerup', resetJoy);
    this.joyBase.addEventListener('pointercancel', resetJoy);

    // Right Action Buttons cluster
    this.btnCluster = document.createElement('div');
    this.btnCluster.style.cssText = `
      position: absolute;
      right: 22px;
      bottom: 22px;
      width: 156px;
      height: 140px;
      pointer-events: none;
    `;
    this.layer.appendChild(this.btnCluster);

    // 4 buttons: Run, Interact, Attack/Push, Dodge
    this._createButton({
      label: 'RUN',
      right: 0,
      bottom: 0,
      size: 64,
      bg: 'rgba(59, 130, 246, 0.78)',
      onChange: (down) => (this.runHeld = down)
    });

    this._createButton({
      label: 'ACT',
      right: 76,
      bottom: 8,
      size: 58,
      bg: 'rgba(16, 185, 129, 0.82)',
      onChange: (down) => (this.interactHeld = down)
    });

    this._createButton({
      label: 'HIT',
      right: 74,
      bottom: 76,
      size: 50,
      bg: 'rgba(239, 68, 68, 0.80)',
      onChange: (down) => (this.attackHeld = down)
    });

    this._createButton({
      label: 'DODGE',
      right: 6,
      bottom: 76,
      size: 50,
      bg: 'rgba(245, 158, 11, 0.80)',
      onChange: (down) => (this.dodgeHeld = down)
    });

    this.container.appendChild(this.root);
  }

  _createButton({ label, right, bottom, size, bg, stub = false, onChange }) {
    const btn = document.createElement('div');
    btn.textContent = label;
    btn.style.cssText = `
      position: absolute;
      right: ${right}px;
      bottom: ${bottom}px;
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${bg};
      border: 2px solid #1a1a1a;
      box-shadow: 0 3px 8px rgba(0,0,0,0.35);
      color: #ffffff;
      font-size: ${size > 55 ? 12 : 10}px;
      font-weight: 800;
      letter-spacing: 0.4px;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      touch-action: none;
      opacity: ${stub ? '0.68' : '0.95'};
      transition: transform 0.06s ease;
    `;

    let activePointerId = null;

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      btn.setPointerCapture(e.pointerId);
      btn.style.transform = 'scale(0.92)';
      onChange(true);
    });

    const release = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      btn.style.transform = 'scale(1)';
      onChange(false);
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);

    this.btnCluster.appendChild(btn);
  }

  _updateJoystick(clientX, clientY) {
    let dx = clientX - this._joyCenterX;
    let dy = clientY - this._joyCenterY;
    const dist = Math.hypot(dx, dy);

    if (dist > this._maxRadius) {
      dx = (dx / dist) * this._maxRadius;
      dy = (dy / dist) * this._maxRadius;
    }

    this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;

    // Deadzone of 15%
    const norm = dist / this._maxRadius;
    if (norm < 0.15) {
      this.joyX = 0;
      this.joyY = 0;
    } else {
      this.joyX = dx / this._maxRadius;
      this.joyY = dy / this._maxRadius;
    }
  }

  bindZoomControls({ onZoomIn, onZoomOut, onCycle }) {
    this.zoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onZoomIn) onZoomIn();
    });
    this.zoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onZoomOut) onZoomOut();
    });
    this.zoomLabelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onCycle) onCycle();
    });
  }

  setZoomDisplay(zoom) {
    this.zoomLabelBtn.textContent = `${zoom.toFixed(2).replace(/\.00$/, '.0')}x`;
  }

  _applyVisibility() {
    this.layer.style.display = this._visible ? 'block' : 'none';
    this.toggleBtn.textContent = this._visible ? 'Hide Touch' : 'Touch UI';
  }
}
