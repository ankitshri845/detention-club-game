import { ROOMS } from './data/rooms.js';
import { NPC_CONFIGS } from './data/npcs.js';

const STYLE_SPEED = {
  confident: 122,
  playful: 114,
  nervous: 126,
  shy: 96,
  lazy: 84
};

export function createNpcState(config) {
  return {
    id: config.id,
    name: config.name,
    role: config.role,
    appearance: {
      palette: config.palette,
      widthScale: config.widthScale ?? 1.0,
      heightScale: config.heightScale ?? 1.0
    },
    personality: {
      style: config.style,
      bravery: config.bravery ?? 0.5,
      snitchTendency: config.snitch ?? 0.3,
      curiosity: config.curiosity ?? 0.5,
      sociability: config.sociability ?? 0.5
    },
    personalityStyle: config.style,
    homeRoomId: config.homeRoomId,
    favoriteSpots: config.favoriteSpots || [],
    schedule: config.schedule || [],
    chatLines: config.chatLines || ['Hey.'],
    pairLines: config.pairLines || ['Yeah, totally.'],

    roomId: config.startRoomId || config.homeRoomId,
    x: config.x,
    y: config.y,
    z: 0,
    vx: 0,
    vy: 0,
    radius: 15,
    facing: config.facing || 'front',
    lastHorizontalFacing: config.facing === 'left' ? 'left' : 'right',
    facingX: config.facing === 'left' ? -1 : 1,

    animState: 'idle',
    actionAnimState: null,
    actionTimer: 0,
    expression: 'neutral',
    mood: 'neutral',
    currentActivity: 'idle',
    belongingTier: 'expected',

    target: null, // { roomId, x, y, activity }
    activeEventId: null,
    decisionTimer: 1.5 + Math.random() * 3.0,
    idlePauseTimer: 0,
    socialCooldown: 3 + Math.random() * 5,
    playerNoticeCooldown: 4 + Math.random() * 6,

    stuckTimer: 0,
    stuckOriginX: config.x,
    stuckOriginY: config.y,
    escapeAisleTimer: 0,
    escapeAisleY: config.y,

    speech: { text: '', timer: 0 },
    pendingSpeech: null, // { text, delay, duration }
    relationships: { player: 0 },
    memories: []
  };
}

export function createInitialNpcs() {
  return NPC_CONFIGS.map((cfg) => createNpcState(cfg));
}

export function updateNpcs(world, dt) {
  const npcs = world.npcs;
  if (!npcs || npcs.length === 0) return;

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];

    // Decay speech bubble, pendingSpeech & action timers
    if (npc.speech.timer > 0) {
      npc.speech.timer = Math.max(0, npc.speech.timer - dt);
    }
    if (npc.pendingSpeech) {
      npc.pendingSpeech.delay -= dt;
      if (npc.pendingSpeech.delay <= 0) {
        npc.speech.text = npc.pendingSpeech.text;
        npc.speech.timer = npc.pendingSpeech.duration;
        npc.pendingSpeech = null;
      }
    }
    if (npc.actionTimer > 0) {
      npc.actionTimer = Math.max(0, npc.actionTimer - dt);
      if (npc.actionTimer === 0) npc.actionAnimState = null;
    }
    if (npc.socialCooldown > 0) npc.socialCooldown = Math.max(0, npc.socialCooldown - dt);
    if (npc.playerNoticeCooldown > 0) npc.playerNoticeCooldown = Math.max(0, npc.playerNoticeCooldown - dt);

    // Periodic schedule + 80/15/5 destination check (paused while in an active ambient event)
    npc.decisionTimer -= dt;
    if (npc.decisionTimer <= 0) {
      npc.decisionTimer = 6.0 + Math.random() * 5.0;
      if (!npc.actionAnimState && !npc.activeEventId) {
        pickNextDestination(npc, world.timeMin);
      }
    }

    // Idle pause before moving again
    if (npc.idlePauseTimer > 0) {
      npc.idlePauseTimer = Math.max(0, npc.idlePauseTimer - dt);
      npc.vx = 0;
      npc.vy = 0;
      npc.animState = npc.actionAnimState || 'idle';
      continue;
    }

    // Steer toward target (walking through doorways if in another room)
    if (npc.target) {
      steerNpc(npc, dt);
    } else {
      npc.vx = 0;
      npc.vy = 0;
      npc.animState = npc.actionAnimState || 'idle';
    }
  }

  // Independent pair social moments (works in both active and non-active rooms)
  updatePairInteractions(npcs);

  // Occasional selective player awareness (only nearby & socially inclined NPCs)
  updateSelectivePlayerNotice(world);
}

function getActiveScheduleBlock(npc, timeMin) {
  const mod = ((timeMin % 40) + 40) % 40;
  for (let i = 0; i < npc.schedule.length; i++) {
    const b = npc.schedule[i];
    if (mod >= b.startMod && mod < b.endMod) return b;
  }
  return npc.schedule[0] || null;
}

/**
 * Selects next destination using 80% expected / 15% plausible / 5% unusual belonging weights.
 */
function pickNextDestination(npc, timeMin) {
  const block = getActiveScheduleBlock(npc, timeMin);
  const roll = Math.random();

  if (roll < 0.8 && block) {
    // 80% Expected scheduled location
    npc.belongingTier = 'expected';
    npc.currentActivity = block.activity;
    npc.target = {
      roomId: block.roomId,
      x: block.x + (Math.random() - 0.5) * 28,
      y: block.y + (Math.random() - 0.5) * 20
    };
  } else if (roll < 0.95 && npc.favoriteSpots.length > 0) {
    // 15% Plausible alternative spot
    npc.belongingTier = 'plausible';
    const spot = npc.favoriteSpots[Math.floor(Math.random() * npc.favoriteSpots.length)];
    npc.currentActivity = spot.tag;
    npc.target = {
      roomId: spot.roomId,
      x: spot.x + (Math.random() - 0.5) * 32,
      y: spot.y + (Math.random() - 0.5) * 24
    };
  } else {
    // 5% Unusual/unexpected room wander (no teleporting — walks via doorway)
    npc.belongingTier = 'unusual';
    const otherRoomId = npc.roomId === 'classroom_1a' ? 'corridor_main' : 'classroom_1a';
    const otherRoom = ROOMS[otherRoomId];
    npc.currentActivity = 'wandering';
    npc.target = {
      roomId: otherRoomId,
      x: 240 + Math.random() * (otherRoom.width - 480),
      y: 70 + Math.random() * 190
    };
  }
}

function findConnectingDoor(fromRoomId, toRoomId) {
  const room = ROOMS[fromRoomId];
  if (!room) return null;
  for (let i = 0; i < room.doors.length; i++) {
    if (room.doors[i].targetRoomId === toRoomId) return room.doors[i];
  }
  return null;
}

function steerNpc(npc, dt) {
  const room = ROOMS[npc.roomId];
  if (!room) return;

  let goalX = npc.target.x;
  let goalY = npc.target.y;
  let headingThroughDoor = null;

  if (npc.target.roomId !== npc.roomId) {
    const door = findConnectingDoor(npc.roomId, npc.target.roomId);
    if (door) {
      headingThroughDoor = door;
      goalX = door.x + door.w * 0.5;
      goalY = door.y + door.d * 0.5;
    } else {
      npc.target = null;
      return;
    }
  }

  const dx = goalX - npc.x;
  const dy = goalY - npc.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 18) {
    if (headingThroughDoor) {
      // Transition cleanly through the doorway into the connected room
      npc.roomId = headingThroughDoor.targetRoomId;
      npc.x = headingThroughDoor.targetX + (Math.random() - 0.5) * 14;
      npc.y = headingThroughDoor.targetY + 8;
      npc.vx = 0;
      npc.vy = 0;
      npc.facing = headingThroughDoor.targetFacing || 'front';
      return;
    }

    // Arrived at destination spot
    npc.vx = 0;
    npc.vy = 0;
    npc.animState = npc.actionAnimState || 'idle';
    npc.idlePauseTimer =
      npc.personality.style === 'lazy'
        ? 4.0 + Math.random() * 4.0
        : 2.0 + Math.random() * 3.0;
    npc.target = null;
    return;
  }

  const baseSpeed = STYLE_SPEED[npc.personality.style] || 110;

  // Stuck detector: if walking NPC moves <8px over 0.7s, steer vertically into nearest open aisle
  if (npc.escapeAisleTimer > 0) {
    npc.escapeAisleTimer = Math.max(0, npc.escapeAisleTimer - dt);
    goalX = npc.x;
    goalY = npc.escapeAisleY;
  } else {
    npc.stuckTimer += dt;
    if (npc.stuckTimer >= 0.7) {
      const moved = Math.hypot(npc.x - npc.stuckOriginX, npc.y - npc.stuckOriginY);
      npc.stuckOriginX = npc.x;
      npc.stuckOriginY = npc.y;
      npc.stuckTimer = 0;
      if (moved < 8) {
        const aisles = room.id === 'classroom_1a' ? [58, 152, 258, 340] : [72, 165, 295];
        let bestY = aisles[0];
        let bestDiff = Math.abs(npc.y - aisles[0]);
        for (let k = 1; k < aisles.length; k++) {
          const diff = Math.abs(npc.y - aisles[k]);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestY = aisles[k];
          }
        }
        npc.escapeAisleY = bestY;
        npc.escapeAisleTimer = 0.75;
      }
    }
  }

  const steerDx = goalX - npc.x;
  const steerDy = goalY - npc.y;
  const steerDist = Math.hypot(steerDx, steerDy) || 1;
  let dirX = steerDx / steerDist;
  let dirY = steerDy / steerDist;

  // Lightweight prop avoidance nudge so NPCs steer around desks
  for (let i = 0; i < room.props.length; i++) {
    const p = room.props[i];
    if (!p.solid) continue;
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.d * 0.5;
    const rx = p.w * 0.5 + 24;
    const ry = p.d * 0.5 + 20;
    const ox = npc.x - cx;
    const oy = npc.y - cy;
    if (Math.abs(ox) < rx && Math.abs(oy) < ry) {
      if (Math.abs(oy) / ry > Math.abs(ox) / rx) {
        dirY += oy >= 0 ? 0.85 : -0.85;
      } else {
        dirX += ox >= 0 ? 0.85 : -0.85;
      }
    }
  }

  const len = Math.hypot(dirX, dirY) || 1;
  npc.vx = (dirX / len) * baseSpeed;
  npc.vy = (dirY / len) * baseSpeed;

  npc.x += npc.vx * dt;
  npc.y += npc.vy * dt;
  resolveNpcCollisions(npc, room);

  if (npc.vx < -5) {
    npc.facingX = -1;
    npc.lastHorizontalFacing = 'left';
  } else if (npc.vx > 5) {
    npc.facingX = 1;
    npc.lastHorizontalFacing = 'right';
  }

  if (Math.abs(npc.vx) > Math.abs(npc.vy)) {
    npc.facing = npc.vx < 0 ? 'left' : 'right';
  } else {
    npc.facing = npc.vy < 0 ? 'back' : 'front';
  }

  npc.animState = npc.actionAnimState || 'walk';
}

function resolveNpcCollisions(entity, room) {
  const r = entity.radius;
  entity.x = Math.max(20 + r, Math.min(room.width - 20 - r, entity.x));
  entity.y = Math.max(8, Math.min(room.height - 10, entity.y));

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
      }
    }
  }
}

function updatePairInteractions(npcs) {
  for (let i = 0; i < npcs.length; i++) {
    const a = npcs[i];
    if (a.activeEventId || a.socialCooldown > 0 || a.actionAnimState || a.speech.timer > 0) continue;

    for (let j = i + 1; j < npcs.length; j++) {
      const b = npcs[j];
      if (
        b.activeEventId ||
        b.roomId !== a.roomId ||
        b.socialCooldown > 0 ||
        b.actionAnimState ||
        b.speech.timer > 0 ||
        b.pendingSpeech
      ) {
        continue;
      }

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (dx * dx + dy * dy < 88 * 88) {
        // Avoid starting a new conversation if another nearby NPC is already speaking
        let nearbySpeaking = false;
        for (let k = 0; k < npcs.length; k++) {
          const other = npcs[k];
          if (other.roomId !== a.roomId) continue;
          if (other.speech.timer > 0 || other.pendingSpeech) {
            const ox = other.x - a.x;
            const oy = other.y - a.y;
            if (ox * ox + oy * oy < 200 * 200) {
              nearbySpeaking = true;
              break;
            }
          }
        }
        if (nearbySpeaking) continue;

        // Trigger independent pair conversation!
        const dirA = dx >= 0 ? 'right' : 'left';
        const dirB = dx >= 0 ? 'left' : 'right';
        a.facing = dirA;
        a.lastHorizontalFacing = dirA;
        a.facingX = dirA === 'left' ? -1 : 1;
        b.facing = dirB;
        b.lastHorizontalFacing = dirB;
        b.facingX = dirB === 'left' ? -1 : 1;

        a.idlePauseTimer = 2.4;
        b.idlePauseTimer = 3.2;
        a.actionAnimState = 'social_talk_laugh';
        a.actionTimer = 0.8;
        b.actionAnimState = 'social_talk_laugh';
        b.actionTimer = 0.8;

        a.socialCooldown = 14 + Math.random() * 10;
        b.socialCooldown = 14 + Math.random() * 10;

        const lineA = a.pairLines[Math.floor(Math.random() * a.pairLines.length)];
        a.speech.text = lineA;
        a.speech.timer = 1.8;

        // Stagger NPC B's reply after NPC A finishes (2.0s delay > 1.8s) so bubbles never overlap
        const lineB = b.pairLines[Math.floor(Math.random() * b.pairLines.length)];
        b.pendingSpeech = {
          text: lineB,
          delay: 2.0,
          duration: 2.2
        };
        break;
      }
    }
  }
}

function updateSelectivePlayerNotice(world) {
  const player = world.player;
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId !== world.currentRoomId) continue;
    if (npc.playerNoticeCooldown > 0 || npc.speech.timer > 0) continue;

    const dx = player.x - npc.x;
    const dy = player.y - npc.y;
    if (dx * dx + dy * dy < 72 * 72) {
      npc.playerNoticeCooldown = 14 + Math.random() * 12;
      // Only socially inclined or curious NPCs glance/comment; others ignore the player
      if (Math.random() < npc.personality.sociability * 0.45) {
        const glanceDir = dx >= 0 ? 'right' : 'left';
        npc.facing = glanceDir;
        npc.lastHorizontalFacing = glanceDir;
        npc.facingX = glanceDir === 'left' ? -1 : 1;
        if (npc.role === 'teacher' && player.isRunning) {
          npc.speech.text = 'Slow down in my hall!';
          npc.speech.timer = 2.4;
        }
      }
    }
  }
}

export function findNearestNpc(player, npcs, roomId, maxRadius = 78) {
  let best = null;
  let bestDistSq = maxRadius * maxRadius;
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    if (npc.roomId !== roomId) continue;
    const dx = player.x - npc.x;
    const dy = player.y - npc.y;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDistSq) {
      bestDistSq = d2;
      best = npc;
    }
  }
  return best;
}

export function interactWithNpc(world, npc) {
  const player = world.player;
  const dx = player.x - npc.x;
  const faceToPlayer = dx >= 0 ? 'right' : 'left';
  const faceToNpc = dx >= 0 ? 'left' : 'right';

  player.facing = faceToNpc;
  player.lastHorizontalFacing = faceToNpc;
  player.facingX = faceToNpc === 'left' ? -1 : 1;
  player.actionAnimState = 'social_talk_laugh';
  player.actionTimer = 0.45;

  npc.facing = faceToPlayer;
  npc.lastHorizontalFacing = faceToPlayer;
  npc.facingX = faceToPlayer === 'left' ? -1 : 1;
  npc.idlePauseTimer = 2.4;
  npc.actionAnimState = 'social_talk_laugh';
  npc.actionTimer = 0.85;

  const line = npc.chatLines[Math.floor(Math.random() * npc.chatLines.length)];
  npc.speech.text = line;
  npc.speech.timer = 3.0;

  npc.relationships.player = (npc.relationships.player || 0) + 1;
  npc.memories.push({
    timeMin: Math.floor(world.timeMin),
    type: 'chat',
    actorId: 'player',
    roomId: world.currentRoomId,
    summary: `Chatted with Alex in ${world.currentRoomId}`
  });
  if (npc.memories.length > 12) npc.memories.shift();
}
