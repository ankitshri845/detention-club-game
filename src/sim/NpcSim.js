import { ROOMS } from './data/rooms.js';
import { NPC_CONFIGS } from './data/npcs.js';
import { getRoomSimTier, SIM_TIERS, recordPersistentConsequence } from './RoomSimManager.js';

const STYLE_SPEED = {
  confident: 122,
  playful: 114,
  nervous: 126,
  shy: 96,
  lazy: 84,
  angry: 118
};

const RELATIONSHIP_STAGES = [
  { min: 12, id: 'close_friend' },
  { min: 6, id: 'friend' },
  { min: 3, id: 'friendly' },
  { min: 1, id: 'acquaintance' },
  { min: -Infinity, id: 'stranger' }
];

const RETALIATION_BASE = {
  angry: 0.50,
  confident: 0.34,
  playful: 0.22,
  lazy: 0.14,
  nervous: 0.07,
  shy: 0.05
};

export function getRelationshipStage(score = 0) {
  for (let i = 0; i < RELATIONSHIP_STAGES.length; i++) {
    if (score >= RELATIONSHIP_STAGES[i].min) return RELATIONSHIP_STAGES[i].id;
  }
  return 'stranger';
}

export function calculateNpcRetaliationChance(npc) {
  if (!npc || npc.role !== 'student') return 0;
  const style = npc.personality?.style || npc.personalityStyle || 'confident';
  const bravery = Math.max(0, Math.min(1, npc.personality?.bravery ?? 0.5));
  const relationship = npc.relationships?.player || 0;
  const repeatedProvocations = Math.max(0, (npc.provocationCount || 0) - 1);
  const trustModifier = relationship >= 6 ? -0.18 : relationship <= -3 ? 0.08 : 0;
  const chance = (RETALIATION_BASE[style] ?? 0.25)
    + bravery * 0.12
    + Math.min(0.24, repeatedProvocations * 0.08)
    + trustModifier;
  return Math.max(0.03, Math.min(0.78, chance));
}

export function createNpcState(config) {
  return {
    id: config.id,
    name: config.name,
    role: config.role,
    appearance: {
      ...(config.fallbackAppearance || {}),
      hasCustomSheet: !!config.hasCustomSheet,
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
    actualVx: 0,
    actualVy: 0,
    radius: 15,
    facing: config.facing || 'front',
    lastHorizontalFacing: config.facing === 'left' ? 'left' : 'right',
    facingX: config.facing === 'left' ? -1 : 1,

    animState: 'idle',
    actionAnimState: null,
    actionTimer: 0,
    knockbackTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    expression: 'neutral',
    mood: 'neutral',
    currentActivity: 'idle',
    belongingTier: 'expected',

    target: null,
    activeEventId: null,
    decisionTimer: 1.5 + Math.random() * 3.0,
    idlePauseTimer: 0,
    socialCooldown: 3 + Math.random() * 5,
    playerNoticeCooldown: 4 + Math.random() * 6,
    playerTalkCooldown: 0,
    combatCooldown: 0,
    combatIntent: null,
    combatIntentTimer: 0,
    combatHitDelay: 0,
    provocationCount: 0,
    provocationDecayTimer: 0,

    stuckTimer: 0,
    stuckOriginX: config.x,
    stuckOriginY: config.y,
    escapeAisleTimer: 0,
    escapeAisleY: config.y,

    speech: { text: '', timer: 0 },
    pendingSpeech: null,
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

  const mgr = world.roomSimManager;
  let nearbyStepDt = 0;
  if (mgr) {
    mgr.nearbyTickAccum += dt;
    if (mgr.nearbyTickAccum >= mgr.nearbyTickInterval) {
      nearbyStepDt = mgr.nearbyTickAccum;
      mgr.nearbyTickAccum = 0;
    }
  }

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const tier = getRoomSimTier(world, npc.roomId);

    // Distance 2+ (ABSTRACT): pause per-frame physics & steering; minimal timer decay only
    if (tier === SIM_TIERS.ABSTRACT) {
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = 'idle';
      if (npc.speech.timer > 0) npc.speech.timer = Math.max(0, npc.speech.timer - dt);
      if (npc.actionTimer > 0) {
        npc.actionTimer = Math.max(0, npc.actionTimer - dt);
        if (npc.actionTimer === 0) npc.actionAnimState = null;
      }
      continue;
    }

    // Distance 1 (NEARBY): reduced ~5 Hz tick rate (skip off-ticks)
    let stepDt = dt;
    if (tier === SIM_TIERS.NEARBY) {
      if (nearbyStepDt <= 0) continue;
      stepDt = nearbyStepDt;
    }

    // Decay speech bubble, pendingSpeech & action timers
    if (npc.speech.timer > 0) {
      npc.speech.timer = Math.max(0, npc.speech.timer - stepDt);
    }
    if (npc.pendingSpeech) {
      npc.pendingSpeech.delay -= stepDt;
      if (npc.pendingSpeech.delay <= 0) {
        npc.speech.text = npc.pendingSpeech.text;
        npc.speech.timer = npc.pendingSpeech.duration;
        npc.pendingSpeech = null;
      }
    }
    if (npc.actionTimer > 0) {
      npc.actionTimer = Math.max(0, npc.actionTimer - stepDt);
      if (npc.actionTimer === 0) npc.actionAnimState = null;
    }
    if (npc.socialCooldown > 0) npc.socialCooldown = Math.max(0, npc.socialCooldown - stepDt);
    if (npc.playerNoticeCooldown > 0) npc.playerNoticeCooldown = Math.max(0, npc.playerNoticeCooldown - stepDt);
    if (npc.playerTalkCooldown > 0) npc.playerTalkCooldown = Math.max(0, npc.playerTalkCooldown - stepDt);

    // Knockback physics (slapstick shove)
    if (npc.knockbackTimer > 0) {
      npc.knockbackTimer = Math.max(0, npc.knockbackTimer - stepDt);
      const room = ROOMS[npc.roomId];
      const prevX = npc.x;
      const prevY = npc.y;
      npc.x += npc.knockbackVx * stepDt;
      npc.y += npc.knockbackVy * stepDt;
      npc.knockbackVx *= 0.85;
      npc.knockbackVy *= 0.85;
      if (room) resolveNpcCollisions(npc, room);
      npc.actualVx = (npc.x - prevX) / stepDt;
      npc.actualVy = (npc.y - prevY) / stepDt;
      npc.animState = npc.actionAnimState || 'hit_stumble';
      continue;
    }

    // Periodic schedule + 80/15/5 destination check (paused while in an active ambient event)
    npc.decisionTimer -= stepDt;
    if (npc.decisionTimer <= 0) {
      npc.decisionTimer = 6.0 + Math.random() * 5.0;
      if (!npc.actionAnimState && !npc.activeEventId) {
        pickNextDestination(npc, world.timeMin);
      }
    }

    // Idle pause before moving again
    if (npc.idlePauseTimer > 0) {
      npc.idlePauseTimer = Math.max(0, npc.idlePauseTimer - stepDt);
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = npc.actionAnimState || 'idle';
      continue;
    }

    // Steer toward target (walking through doorways if in another room)
    if (npc.target) {
      steerNpc(npc, stepDt, world.roomSimManager);
    } else {
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = npc.actionAnimState || 'idle';
    }
  }

  // Contextual one-off NPC retaliation/escape responses to player aggression.
  updatePlayerCombatResponses(world, dt);

  // Independent pair social moments (active & nearby rooms only)
  updatePairInteractions(npcs, world);

  // Occasional selective player awareness (active room only)
  updateSelectivePlayerNotice(world);
}

function updatePlayerCombatResponses(world, dt) {
  const player = world.player;

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId !== world.currentRoomId || npc.role !== 'student') continue;

    if (npc.combatCooldown > 0) {
      npc.combatCooldown = Math.max(0, npc.combatCooldown - dt);
    }

    if (npc.provocationDecayTimer > 0) {
      npc.provocationDecayTimer = Math.max(0, npc.provocationDecayTimer - dt);
    } else if (npc.provocationCount > 0) {
      npc.provocationCount -= 1;
      npc.provocationDecayTimer = 8.0;
    }

    if (npc.combatIntentTimer > 0) {
      npc.combatIntentTimer = Math.max(0, npc.combatIntentTimer - dt);
    }

    // A shoved NPC first regains their footing, then decides whether to counter or retreat.
    if (
      npc.combatIntent &&
      npc.combatIntentTimer <= 0 &&
      npc.knockbackTimer <= 0
    ) {
      const intent = npc.combatIntent;
      npc.combatIntent = null;

      if (intent === 'counter') {
        const dx = player.x - npc.x;
        const dy = player.y - npc.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (
          player.roomId === npc.roomId &&
          dist <= 132 &&
          player.dodgeTimer <= 0 &&
          player.knockbackTimer <= 0
        ) {
          const face = dx >= 0 ? 'right' : 'left';
          npc.facing = face;
          npc.facingX = face === 'left' ? -1 : 1;
          npc.lastHorizontalFacing = face;
          npc.actionAnimState = 'action_punch';
          npc.actionTimer = 0.30;
          npc.idlePauseTimer = 0.38;
          npc.combatHitDelay = 0.16;
        } else {
          npc.speech.text = 'Stay away from me!';
          npc.speech.timer = 1.8;
        }
      } else if (intent === 'retreat') {
        const room = ROOMS[npc.roomId];
        if (room) {
          const awayX = npc.x >= player.x ? 1 : -1;
          const awayY = npc.y >= player.y ? 1 : -1;
          npc.target = {
            roomId: npc.roomId,
            x: Math.max(40, Math.min(room.width - 40, npc.x + awayX * 170)),
            y: Math.max(24, Math.min(room.height - 24, npc.y + awayY * 55))
          };
          npc.currentActivity = 'retreating';
          npc.decisionTimer = 7.0;
        }
        npc.speech.text = 'I don’t want trouble. Leave me alone!';
        npc.speech.timer = 2.2;
      }
    }

    if (npc.combatHitDelay > 0) {
      npc.combatHitDelay = Math.max(0, npc.combatHitDelay - dt);
      if (
        npc.combatHitDelay === 0 &&
        player.roomId === npc.roomId &&
        player.dodgeTimer <= 0 &&
        player.knockbackTimer <= 0
      ) {
        const dx = player.x - npc.x;
        const dy = player.y - npc.y;
        const dist = Math.hypot(dx, dy) || 1;

        // The counter is a short shove/punch, not an infinite combo.
        if (dist <= 138) {
          player.knockbackVx = (dx / dist) * 205;
          player.knockbackVy = (dy / dist) * 105;
          player.knockbackTimer = 0.23;
          player.actionAnimState = 'hit_stumble';
          player.actionTimer = 0.25;
          player.expression = 'angry';

          npc.relationships.player = Math.max(-20, (npc.relationships.player || 0) - 1);
          npc.memories.push({
            timeMin: Math.floor(world.timeMin),
            type: 'fought_back',
            actorId: npc.id,
            roomId: world.currentRoomId,
            summary: `${npc.name} fought back after Jake shoved them`
          });
          if (npc.memories.length > 12) npc.memories.shift();

          world.toast.text = `${npc.name} hit back! Move away!`;
          world.toast.timer = 1.8;

          recordPersistentConsequence(world, {
            type: 'npc_fight_back',
            roomId: world.currentRoomId,
            actorId: npc.id,
            targetId: 'player',
            summary: `${npc.name} defended themself after Jake shoved them`,
            severity: 'minor'
          });
        } else {
          npc.speech.text = 'You got lucky. Stay back!';
          npc.speech.timer = 1.8;
        }
      }
    }
  }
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
    const roomKeys = Object.keys(ROOMS).filter((id) => id !== npc.roomId);
    const otherRoomId = roomKeys[Math.floor(Math.random() * roomKeys.length)] || 'corridor_main';
    const otherRoom = ROOMS[otherRoomId];
    npc.currentActivity = 'wandering';
    npc.target = {
      roomId: otherRoomId,
      x: 240 + Math.random() * (otherRoom.width - 480),
      y: 78 + Math.random() * 190
    };
  }
}

function findNextDoorToward(roomSimManager, fromRoomId, toRoomId) {
  const room = ROOMS[fromRoomId];
  if (!room) return null;
  for (let i = 0; i < room.doors.length; i++) {
    if (room.doors[i].targetRoomId === toRoomId) return room.doors[i];
  }
  // BFS next hop when target is 2+ hops away (e.g. classroom_1a -> corridor_main -> cafeteria)
  if (roomSimManager && roomSimManager.adjacency) {
    const queue = [[fromRoomId]];
    const visited = new Set([fromRoomId]);
    while (queue.length > 0) {
      const path = queue.shift();
      const cur = path[path.length - 1];
      const neighbors = roomSimManager.adjacency[cur] || [];
      for (let i = 0; i < neighbors.length; i++) {
        const nxt = neighbors[i];
        if (nxt === toRoomId) {
          const firstHop = path.length > 1 ? path[1] : nxt;
          for (let d = 0; d < room.doors.length; d++) {
            if (room.doors[d].targetRoomId === firstHop) return room.doors[d];
          }
        }
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push([...path, nxt]);
        }
      }
    }
  }
  return null;
}

function steerNpc(npc, dt, roomSimManager) {
  const room = ROOMS[npc.roomId];
  if (!room) return;

  let goalX = npc.target.x;
  let goalY = npc.target.y;
  let headingThroughDoor = null;

  if (npc.target.roomId !== npc.roomId) {
    const door = findNextDoorToward(roomSimManager, npc.roomId, npc.target.roomId);
    if (door) {
      headingThroughDoor = door;
      goalX = door.x + door.w * 0.5;
      goalY = door.y + door.d * 0.5;
    } else {
      npc.target = null;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = npc.actionAnimState || 'idle';
      return;
    }
  }

  const dx = goalX - npc.x;
  const dy = goalY - npc.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 18) {
    if (headingThroughDoor) {
      npc.roomId = headingThroughDoor.targetRoomId;
      npc.x = headingThroughDoor.targetX + (Math.random() - 0.5) * 14;
      npc.y = headingThroughDoor.targetY + 8;
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.facing = headingThroughDoor.targetFacing || 'front';
      return;
    }

    npc.vx = 0;
    npc.vy = 0;
    npc.actualVx = 0;
    npc.actualVy = 0;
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
        const aisles =
          room.id === 'classroom_1a' || room.id === 'classroom_1b'
            ? [58, 152, 258, 340]
            : room.id === 'cafeteria'
              ? [96, 212, 330]
              : [72, 165, 295];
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

  // Lightweight prop avoidance nudge so NPCs steer around desks/tables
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

  // True post-collision displacement velocity (stops wall/desk moonwalking 100%)
  const prevX = npc.x;
  const prevY = npc.y;

  npc.x += npc.vx * dt;
  npc.y += npc.vy * dt;
  resolveNpcCollisions(npc, room);

  npc.actualVx = (npc.x - prevX) / dt;
  npc.actualVy = (npc.y - prevY) / dt;
  const actualSpeed = Math.hypot(npc.actualVx, npc.actualVy);

  if (npc.actualVx < -8) {
    npc.facingX = -1;
    npc.lastHorizontalFacing = 'left';
  } else if (npc.actualVx > 8) {
    npc.facingX = 1;
    npc.lastHorizontalFacing = 'right';
  }

  if (actualSpeed > 8) {
    if (Math.abs(npc.actualVx) >= Math.abs(npc.actualVy)) {
      npc.facing = npc.facingX === -1 ? 'left' : 'right';
    } else {
      npc.facing = npc.actualVy < 0 ? 'back' : 'front';
    }
    npc.animState = npc.actionAnimState || 'walk';
  } else {
    npc.animState = npc.actionAnimState || 'idle';
  }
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

function updatePairInteractions(npcs, world) {
  for (let i = 0; i < npcs.length; i++) {
    const a = npcs[i];
    if (getRoomSimTier(world, a.roomId) === SIM_TIERS.ABSTRACT) continue;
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

        // Repeated voluntary conversations gradually build NPC-to-NPC familiarity.
        a.relationships[b.id] = Math.min(20, (a.relationships[b.id] || 0) + 1);
        b.relationships[a.id] = Math.min(20, (b.relationships[a.id] || 0) + 1);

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
  const previousScore = npc.relationships.player || 0;
  const previousStage = getRelationshipStage(previousScore);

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

  // Prevent button-mashing from farming friendship or repeating a full conversation.
  if (npc.playerTalkCooldown > 0) {
    const repeatLine = previousScore >= 6
      ? 'Haha, we just talked, Jake. What’s up?'
      : 'Give me a minute, Jake. We just spoke.';
    npc.speech.text = repeatLine;
    npc.speech.timer = 2.0;
    return;
  }

  npc.playerTalkCooldown = 8.0;
  npc.relationships.player = Math.min(20, previousScore + 1);
  const nextStage = getRelationshipStage(npc.relationships.player);

  const friendshipLines = {
    acquaintance: ['Hey again, Jake.', 'Good to see you around.', 'What’s going on?'],
    friendly: ['Hey! It’s getting easier talking to you.', 'You seem alright, Jake.', 'Good timing. What’s up?'],
    friend: ['Jake! Come sit with us sometime.', 'Always good seeing you, buddy.', 'You can count on me.'],
    close_friend: ['There you are! I was hoping you’d show up.', 'You’re one of my favourite people here.', 'What’s the plan today, bestie?']
  };

  const lines = friendshipLines[nextStage] || npc.chatLines || ['Hey.'];
  const line = lines[Math.floor(Math.random() * lines.length)];
  npc.speech.text = line;
  npc.speech.timer = 3.0;

  npc.memories.push({
    timeMin: Math.floor(world.timeMin),
    type: 'chat',
    actorId: 'player',
    roomId: world.currentRoomId,
    summary: `Chatted with Jake in ${world.currentRoomId}`
  });
  if (npc.memories.length > 12) npc.memories.shift();

  if (nextStage !== previousStage && ['friendly', 'friend', 'close_friend'].includes(nextStage)) {
    const notices = {
      friendly: `${npc.name} is starting to feel comfortable around you.`,
      friend: `You and ${npc.name} are now friends!`,
      close_friend: `You and ${npc.name} have become close friends!`
    };
    world.toast.text = notices[nextStage];
    world.toast.timer = 2.8;
  }
}

const SHOVE_LINES = {
  confident: ['Hey! Watch it, pal!', 'Seriously?! Back off!'],
  playful: ['Whoa—hey! Easy there!', 'Uncool, man!'],
  nervous: ['Eek! Why did you push me?!', 'S-sorry! Please don’t!'],
  shy: ['Ow... what was that for?!', 'Hey! Leave me alone...'],
  lazy: ['Dude... not cool...', 'Ugh, why’d you shove me?'],
  angry: ['You’re asking for detention!', 'Touch me again and see what happens!']
};

export function shoveNpc(world, npc) {
  const player = world.player;
  const dx = npc.x - player.x;
  const dy = npc.y - player.y;
  const dist = Math.hypot(dx, dy) || 1;

  // Slapstick knockback away from player.
  npc.knockbackVx = (dx / dist) * 260;
  npc.knockbackVy = (dy / dist) * 180;
  npc.knockbackTimer = 0.28;
  npc.idlePauseTimer = 0.8;
  npc.actionAnimState = 'hit_stumble';
  npc.actionTimer = 0.35;
  npc.pendingSpeech = null;
  npc.playerTalkCooldown = Math.max(npc.playerTalkCooldown || 0, 2.5);

  // Face player while reacting.
  const faceToPlayer = dx >= 0 ? 'left' : 'right';
  npc.facing = faceToPlayer;
  npc.lastHorizontalFacing = faceToPlayer;
  npc.facingX = faceToPlayer === 'left' ? -1 : 1;

  const lines = SHOVE_LINES[npc.personality.style] || SHOVE_LINES.confident;
  npc.speech.text = lines[Math.floor(Math.random() * lines.length)];
  npc.speech.timer = 2.6;
  npc.mood = 'annoyed';

  npc.relationships.player = Math.max(-20, (npc.relationships.player || 0) - 2);
  npc.memories.push({
    timeMin: Math.floor(world.timeMin),
    type: 'shoved',
    actorId: 'player',
    roomId: world.currentRoomId,
    summary: `Jake shoved ${npc.name} in ${world.currentRoomId}`
  });
  if (npc.memories.length > 12) npc.memories.shift();

  // Repeated provocation makes a defensive response more likely, but it fades with time.
  npc.provocationCount = Math.min(4, (npc.provocationCount || 0) + 1);
  npc.provocationDecayTimer = 10.0;

  if (npc.role === 'student' && npc.combatCooldown <= 0 && !npc.combatIntent) {
    const retaliationChance = calculateNpcRetaliationChance(npc);
    if (Math.random() < retaliationChance) {
      npc.combatIntent = 'counter';
      npc.combatIntentTimer = 0.46 + Math.random() * 0.18;
      npc.combatCooldown = 5.2;
      npc.speech.text = 'You wanna try that again?';
      npc.speech.timer = 2.2;
    } else {
      const timid = ['shy', 'nervous'].includes(npc.personality.style) || npc.personality.bravery < 0.4;
      if (timid || Math.random() < 0.28) {
        npc.combatIntent = 'retreat';
        npc.combatIntentTimer = 0.30;
        npc.combatCooldown = 3.2;
        npc.speech.text = 'I don’t want trouble. Leave me alone!';
        npc.speech.timer = 2.2;
      } else {
        npc.combatIntent = null;
        npc.combatIntentTimer = 0;
        npc.combatCooldown = 2.6;
      }
    }
  }

  recordPersistentConsequence(world, {
    type: 'slapstick_shove',
    roomId: world.currentRoomId,
    actorId: 'player',
    targetId: npc.id,
    summary: `Jake shoved ${npc.name} in ${world.currentRoomId}`,
    severity: npc.role === 'teacher' ? 'serious' : 'minor'
  });

  // Teacher reacts only when witnessing the shove in the same room.
  for (let i = 0; i < world.npcs.length; i++) {
    const other = world.npcs[i];
    if (other.id === npc.id || other.role !== 'teacher' || other.roomId !== world.currentRoomId) continue;
    const tx = other.x - player.x;
    const ty = other.y - player.y;
    if (tx * tx + ty * ty < 480 * 480) {
      other.idlePauseTimer = 2.2;
      other.facing = tx >= 0 ? 'left' : 'right';
      other.facingX = tx >= 0 ? -1 : 1;
      other.pendingSpeech = {
        text: 'Hey! Keep your hands to yourself, Jake!',
        delay: 0.65,
        duration: 2.8
      };
      other.relationships.player = Math.max(-20, (other.relationships.player || 0) - 2);
      recordPersistentConsequence(world, {
        type: 'teacher_witnessed_shove',
        roomId: world.currentRoomId,
        actorId: 'player',
        targetId: npc.id,
        summary: `${other.name} witnessed Jake shoving ${npc.name}`,
        severity: 'serious'
      });
    }
  }
}
