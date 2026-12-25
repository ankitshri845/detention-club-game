import { ROOMS } from './data/rooms.js';
import { updateNpcs, findNearestNpc, interactWithNpc, shoveNpc } from './NpcSim.js';
import {
  updateEventDirector,
  findNearbyActiveEvent,
  reactToActiveEvent
} from './EventDirector.js';
import { handleRoomTransition } from './RoomSimManager.js';

const WALK_SPEED = 148;
const RUN_SPEED = 248;
const DODGE_SPEED = 420;
const ACCEL = 18;

/**
 * Updates player movement, collisions, NPCs, EventDirector, interactables, door transitions, and game clock.
 * Pure simulation — zero DOM or Canvas dependencies.
 */
export function updateWorld(world, input, dt) {
  // Advance in-game clock
  world.timeMin += dt / world.realSecondsPerGameMinute;

  // Update all NPCs & central Ambient Event Director (3-tier filtered)
  updateNpcs(world, dt);
  updateEventDirector(world, dt);

  // Decay toast message
  if (world.toast.timer > 0) {
    world.toast.timer = Math.max(0, world.toast.timer - dt);
  }

  // Handle doorway fade transition & cooldown
  const tr = world.transition;
  if (tr.cooldownTimer > 0) {
    tr.cooldownTimer = Math.max(0, tr.cooldownTimer - dt);
  }
  if (tr.phase !== 'idle') {
    tr.elapsed += dt;
    if (tr.phase === 'fade_out' && tr.elapsed >= tr.duration) {
      const door = tr.pendingDoor;
      if (door) {
        const prevRoomId = world.currentRoomId;
        world.currentRoomId = door.targetRoomId;
        world.player.roomId = door.targetRoomId;
        world.player.x = door.targetX;
        world.player.y = door.targetY;
        world.player.vx = 0;
        world.player.vy = 0;
        world.player.actualVx = 0;
        world.player.actualVy = 0;
        world.player.facing = door.targetFacing || 'front';
        handleRoomTransition(world, prevRoomId, door.targetRoomId);
      }
      tr.phase = 'fade_in';
      tr.elapsed = 0;
      tr.pendingDoor = null;
      tr.cooldownTimer = 0.6;
    } else if (tr.phase === 'fade_in' && tr.elapsed >= tr.duration) {
      tr.phase = 'idle';
      tr.elapsed = 0;
    }
    return;
  }

  const room = ROOMS[world.currentRoomId];
  const player = world.player;

  // Cooldowns & timers
  if (player.dodgeCooldown > 0) {
    player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);
  }
  if (player.dodgeTimer > 0) {
    player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
  }
  if (player.knockbackTimer > 0) {
    player.knockbackTimer = Math.max(0, player.knockbackTimer - dt);
  }
  if (player.actionTimer > 0) {
    player.actionTimer = Math.max(0, player.actionTimer - dt);
    if (player.actionTimer === 0) {
      player.actionAnimState = null;
    }
  }

  // Movement input
  const mag = Math.hypot(input.moveX, input.moveY);
  const hasInput = mag > 0.05;
  const speed = input.run ? RUN_SPEED : WALK_SPEED;

  // Trigger instant responsive DODGE (~0.22s burst, ~0.8s cooldown)
  if (input.dodgePressed && player.dodgeCooldown <= 0 && player.dodgeTimer <= 0) {
    player.dodgeTimer = 0.22;
    player.dodgeCooldown = 0.8;
    player.actionAnimState = null;
    player.actionTimer = 0;
    if (hasInput) {
      player.dodgeDirX = input.moveX / mag;
      player.dodgeDirY = input.moveY / mag;
    } else {
      player.dodgeDirX = player.facingX || 1;
      player.dodgeDirY = 0;
    }
    player.expression = 'smirk';
  }

  // Cancel social_talk_laugh immediately if player starts moving
  if (hasInput && player.actionAnimState === 'social_talk_laugh') {
    player.actionAnimState = null;
    player.actionTimer = 0;
  }

  // Save pre-movement position to compute true post-collision displacement velocity
  const prevX = player.x;
  const prevY = player.y;

  if (player.knockbackTimer > 0) {
    // Brief, damped hit reaction; player input resumes immediately after the shove.
    player.vx = player.knockbackVx;
    player.vy = player.knockbackVy;
    player.x += player.vx * dt;
    resolveRoomCollisions(player, room);
    player.y += player.vy * dt;
    resolveRoomCollisions(player, room);
    const damping = Math.exp(-7.5 * dt);
    player.knockbackVx *= damping;
    player.knockbackVy *= damping;
    player.actionAnimState = 'hit_stumble';
    player.actionTimer = Math.max(player.actionTimer, player.knockbackTimer);
  } else if (player.dodgeTimer > 0) {
    player.vx = player.dodgeDirX * DODGE_SPEED;
    player.vy = player.dodgeDirY * DODGE_SPEED;
    player.x += player.vx * dt;
    resolveRoomCollisions(player, room);
    player.y += player.vy * dt;
    resolveRoomCollisions(player, room);
  } else if (player.actionAnimState === 'action_punch') {
    // Zero velocity during ~0.22s punch impact
    player.vx = 0;
    player.vy = 0;
  } else {
    const targetVx = hasInput ? (input.moveX / Math.max(1, mag)) * speed : 0;
    const targetVy = hasInput ? (input.moveY / Math.max(1, mag)) * speed : 0;

    const blend = 1 - Math.exp(-ACCEL * dt);
    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;

    if (!hasInput && Math.hypot(player.vx, player.vy) < 3) {
      player.vx = 0;
      player.vy = 0;
    }

    player.x += player.vx * dt;
    resolveRoomCollisions(player, room);

    player.y += player.vy * dt;
    resolveRoomCollisions(player, room);
  }

  // True post-collision displacement velocity (stops wall/desk moonwalking 100%)
  player.actualVx = (player.x - prevX) / dt;
  player.actualVy = (player.y - prevY) / dt;
  const actualSpeed = Math.hypot(player.actualVx, player.actualVy);

  // Strictly derive horizontal facing (facingX: -1 left, +1 right) from actualVx
  if (player.actualVx < -8) {
    player.facingX = -1;
    player.lastHorizontalFacing = 'left';
  } else if (player.actualVx > 8) {
    player.facingX = 1;
    player.lastHorizontalFacing = 'right';
  }

  // Update 4-way idle facing
  if (actualSpeed > 8) {
    if (Math.abs(player.actualVx) >= Math.abs(player.actualVy)) {
      player.facing = player.facingX === -1 ? 'left' : 'right';
    } else {
      player.facing = player.actualVy < 0 ? 'back' : 'front';
    }
  } else if (hasInput && player.actionAnimState !== 'action_punch') {
    // Allow turning in place when pressed lightly against a desk/wall without moonwalking
    if (Math.abs(input.moveX) >= Math.abs(input.moveY)) {
      player.facing = input.moveX < 0 ? 'left' : 'right';
      player.facingX = input.moveX < 0 ? -1 : 1;
    } else {
      player.facing = input.moveY < 0 ? 'back' : 'front';
    }
  }

  // Update animation & expression state strictly from actualSpeed > 8
  player.isRunning = (input.run || player.dodgeTimer > 0) && actualSpeed > WALK_SPEED * 0.85;
  if (player.knockbackTimer > 0) {
    player.animState = 'hit_stumble';
  } else if (player.dodgeTimer > 0) {
    player.animState = 'dodge';
  } else if (player.actionAnimState) {
    player.animState = player.actionAnimState;
  } else if (actualSpeed > 8) {
    player.animState = player.isRunning ? 'run' : 'walk';
    if (world.toast.timer <= 0) {
      player.expression = player.isRunning ? 'smirk' : 'neutral';
    }
  } else {
    player.animState = 'idle';
    if (world.toast.timer <= 0) {
      player.expression = 'neutral';
    }
  }

  // Check nearby active events, NPCs & interactables
  world.nearbyEvent = findNearbyActiveEvent(world);
  world.nearbyNpc = findNearestNpc(player, world.npcs, world.currentRoomId);
  world.nearbyInteractable = findNearestInteractable(player, room);

  if (input.interactPressed) {
    if (world.nearbyEvent) {
      reactToActiveEvent(world, world.nearbyEvent);
    } else if (world.nearbyNpc) {
      interactWithNpc(world, world.nearbyNpc);
      player.expression = 'happy';
    } else if (world.nearbyInteractable) {
      player.actionAnimState = 'social_talk_laugh';
      player.actionTimer = 0.28;
      player.expression = 'happy';
      world.toast.text = world.nearbyInteractable.message;
      world.toast.timer = 3.2;
    }
  } else if (input.attackPressed) {
    player.actionAnimState = 'action_punch';
    player.actionTimer = 0.22;
    player.vx = 0;
    player.vy = 0;
    player.actualVx = 0;
    player.actualVy = 0;
    player.expression = 'angry';

    const hitTarget = findNearestNpc(player, world.npcs, world.currentRoomId, 76);
    if (hitTarget) {
      const dx = hitTarget.x - player.x;
      player.facingX = dx >= 0 ? 1 : -1;
      player.facing = dx >= 0 ? 'right' : 'left';
      shoveNpc(world, hitTarget);
    }
  }

  // Check doorway triggers (guarded by 0.6s cooldown + active movement into door)
  if (tr.cooldownTimer <= 0) {
    for (let i = 0; i < room.doors.length; i++) {
      const door = room.doors[i];
      const movingIntoDoor = door.edge === 'north' ? player.vy < -10 : true;
      if (
        movingIntoDoor &&
        player.x >= door.x &&
        player.x <= door.x + door.w &&
        player.y >= door.y &&
        player.y <= door.y + door.d + 4
      ) {
        if (door.targetRoomId) {
          tr.phase = 'fade_out';
          tr.elapsed = 0;
          tr.pendingDoor = door;
        } else if (door.lockedMessage && world.toast.text !== door.lockedMessage) {
          world.toast.text = door.lockedMessage;
          world.toast.timer = 2.4;
        }
        break;
      }
    }
  }
}

function findNearestInteractable(player, room) {
  if (!room.interactables) return null;
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < room.interactables.length; i++) {
    const item = room.interactables[i];
    const dx = player.x - item.x;
    const dy = player.y - item.y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= item.radius * item.radius && d2 < bestDistSq) {
      bestDistSq = d2;
      best = item;
    }
  }
  return best;
}

function resolveRoomCollisions(entity, room) {
  const r = entity.radius;
  const minX = 18 + r;
  const maxX = room.width - 18 - r;
  const minY = 6;
  const maxY = room.height - 10;

  if (entity.x < minX) entity.x = minX;
  if (entity.x > maxX) entity.x = maxX;
  if (entity.y < minY) entity.y = minY;
  if (entity.y > maxY) entity.y = maxY;

  // Circle vs AABB for solid room props
  for (let i = 0; i < room.props.length; i++) {
    const prop = room.props[i];
    if (!prop.solid) continue;

    const closestX = Math.max(prop.x, Math.min(entity.x, prop.x + prop.w));
    const closestY = Math.max(prop.y, Math.min(entity.y, prop.y + prop.d));

    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = r - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      } else {
        // Fallback push out along shortest axis
        const leftPen = entity.x - prop.x;
        const rightPen = prop.x + prop.w - entity.x;
        const topPen = entity.y - prop.y;
        const botPen = prop.y + prop.d - entity.y;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === topPen) entity.y = prop.y - r;
        else if (minPen === botPen) entity.y = prop.y + prop.d + r;
        else if (minPen === leftPen) entity.x = prop.x - r;
        else entity.x = prop.x + prop.w + r;
      }
    }
  }
}
