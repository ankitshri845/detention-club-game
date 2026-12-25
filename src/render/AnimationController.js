/**
 * Modular animation controller with natural timing (breathing, blinking, weight shift),
 * personality-based movement modifiers, and smooth eye-gaze tracking.
 */
const PERSONALITY_MODIFIERS = {
  confident: { strideAmp: 1.06, speedScale: 1.0, slouch: 0, bounce: 1.0 },
  shy: { strideAmp: 0.78, speedScale: 0.92, slouch: 2.0, bounce: 0.7 },
  lazy: { strideAmp: 0.85, speedScale: 0.86, slouch: 3.0, bounce: 0.6 },
  nervous: { strideAmp: 0.9, speedScale: 1.06, slouch: 1.5, bounce: 1.15 },
  angry: { strideAmp: 1.12, speedScale: 1.05, slouch: 1.0, bounce: 0.9 },
  playful: { strideAmp: 1.05, speedScale: 1.04, slouch: 0, bounce: 1.25 }
};

export class AnimationController {
  constructor() {
    this._states = new Map();
    this._pose = {
      breatheY: 0,
      bobY: 0,
      weightShiftX: 0,
      legL: 0,
      legR: 0,
      armL: 0,
      armR: 0,
      leanX: 0,
      slouchY: 0,
      isBlinking: false,
      gazeX: 0,
      gazeY: 0,
      spriteStep: 0,
      walkTilt: 0
    };
  }

  _getTrack(entityId) {
    let track = this._states.get(entityId);
    if (!track) {
      track = {
        time: Math.random() * 10,
        walkDist: 0,
        walkPhase: 0,
        blinkTimer: 2.0 + Math.random() * 2.5,
        blinkDur: 0,
        gazeX: 0,
        gazeY: 0
      };
      this._states.set(entityId, track);
    }
    return track;
  }

  updateAndSample(entity, dt) {
    const track = this._getTrack(entity.id);
    const mod = PERSONALITY_MODIFIERS[entity.personalityStyle] || PERSONALITY_MODIFIERS.confident;

    track.time += dt;

    // Periodic natural blinking
    if (track.blinkDur > 0) {
      track.blinkDur -= dt;
    } else {
      track.blinkTimer -= dt;
      if (track.blinkTimer <= 0) {
        track.blinkDur = 0.12;
        track.blinkTimer = 2.6 + Math.random() * 2.8;
      }
    }

    // Smooth eye-gaze tracking toward true movement velocity or facing direction
    const vx = entity.actualVx !== undefined ? entity.actualVx : entity.vx || 0;
    const vy = entity.actualVy !== undefined ? entity.actualVy : entity.vy || 0;
    const speed = Math.hypot(vx, vy);

    let targetGazeX = 0;
    let targetGazeY = 0;
    if (speed > 10) {
      targetGazeX = Math.max(-1, Math.min(1, vx / 140));
      targetGazeY = Math.max(-1, Math.min(1, vy / 140));
    } else if (entity.facing === 'left') {
      targetGazeX = -0.6;
    } else if (entity.facing === 'right') {
      targetGazeX = 0.6;
    } else if (entity.facing === 'back') {
      targetGazeY = -0.4;
    }

    const gazeBlend = 1 - Math.exp(-10 * dt);
    track.gazeX += (targetGazeX - track.gazeX) * gazeBlend;
    track.gazeY += (targetGazeY - track.gazeY) * gazeBlend;

    const pose = this._pose;
    pose.isBlinking = track.blinkDur > 0;
    pose.slouchY = mod.slouch;
    pose.gazeX = track.gazeX;
    pose.gazeY = track.gazeY;

    if (entity.animState === 'walk' || entity.animState === 'run') {
      const isRun = entity.animState === 'run';
      // Crisp distance-driven walk stepping using true post-collision speed (15px per frame -> ~9-10 FPS walk, ~15 FPS run)
      track.walkDist += speed * dt;
      const step = Math.floor(track.walkDist / 15) % 4;
      pose.spriteStep = step;

      // Keep feet planted firmly on oval shadow (no floating gap)
      pose.bobY = 0;

      // Procedural fallback pose values
      const freq = (isRun ? Math.PI * 6 : Math.PI * 4) * mod.speedScale;
      track.walkPhase += dt * freq;
      const s = Math.sin(track.walkPhase);
      const c = Math.cos(track.walkPhase);
      const amp = (isRun ? 1.0 : 0.72) * mod.strideAmp;
      pose.legL = s * amp;
      pose.legR = -s * amp;
      pose.armL = -s * amp * (isRun ? 1.1 : 0.8);
      pose.armR = s * amp * (isRun ? 1.1 : 0.8);
      pose.breatheY = 0;
      pose.weightShiftX = c * 0.9;
      pose.leanX = isRun ? 3.2 : 1.0;
      pose.walkTilt = 0;
    } else {
      pose.legL = 0;
      pose.legR = 0;
      pose.armL = Math.sin(track.time * 1.7) * 0.035;
      pose.armR = -Math.sin(track.time * 1.7) * 0.035;
      pose.bobY = 0;
      // Gentle idle breathing (0.99 - 1.01 scaleY)
      pose.breatheY = Math.sin(track.time * 2.4);
      pose.weightShiftX = Math.sin(track.time * 1.05) * 0.9;
      pose.leanX = 0;
      pose.spriteStep = 0;
      pose.walkTilt = 0;
    }

    return pose;
  }
}
