/**
 * Unified keyboard + touch input manager.
 * Produces a zero-allocation reusable input snapshot for PlayerSim.
 */
export class InputManager {
  constructor() {
    this._keys = new Set();
    this._touchControls = null;

    // Reusable state object (zero-alloc hot loop)
    this.state = {
      moveX: 0,
      moveY: 0,
      run: false,
      interactPressed: false,
      attackPressed: false,
      dodgePressed: false
    };

    this._prevInteract = false;
    this._prevAttack = false;
    this._prevDodge = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  attachTouchControls(touchControls) {
    this._touchControls = touchControls;
  }

  _onKeyDown(e) {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this._keys.add(code);
  }

  _onKeyUp(e) {
    this._keys.delete(e.code);
  }

  _onBlur() {
    this._keys.clear();
  }

  /**
   * Updates and returns the unified input state for this simulation tick.
   */
  sample() {
    let kx = 0;
    let ky = 0;

    if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) kx -= 1;
    if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) kx += 1;
    if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) ky -= 1;
    if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 && ky !== 0) {
      const inv = 0.70710678;
      kx *= inv;
      ky *= inv;
    }

    let tx = 0;
    let ty = 0;
    let touchRun = false;
    let touchInteract = false;
    let touchAttack = false;
    let touchDodge = false;

    if (this._touchControls) {
      tx = this._touchControls.joyX;
      ty = this._touchControls.joyY;
      touchRun = this._touchControls.runHeld;
      touchInteract = this._touchControls.interactHeld;
      touchAttack = this._touchControls.attackHeld;
      touchDodge = this._touchControls.dodgeHeld;
    }

    // Combine keyboard and touch (prefer whichever has magnitude)
    const kMag = kx * kx + ky * ky;
    const tMag = tx * tx + ty * ty;
    if (tMag > kMag) {
      this.state.moveX = tx;
      this.state.moveY = ty;
    } else {
      this.state.moveX = kx;
      this.state.moveY = ky;
    }

    this.state.run =
      this._keys.has('ShiftLeft') ||
      this._keys.has('ShiftRight') ||
      touchRun;

    const interactDown =
      this._keys.has('KeyE') ||
      this._keys.has('Space') ||
      touchInteract;
    const attackDown = this._keys.has('KeyJ') || touchAttack;
    const dodgeDown = this._keys.has('KeyK') || touchDodge;

    // Edge-triggered actions
    this.state.interactPressed = interactDown && !this._prevInteract;
    this.state.attackPressed = attackDown && !this._prevAttack;
    this.state.dodgePressed = dodgeDown && !this._prevDodge;

    this._prevInteract = interactDown;
    this._prevAttack = attackDown;
    this._prevDodge = dodgeDown;

    return this.state;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
