import { EVENT_TEMPLATES } from './data/events.js';
import { ROOMS } from './data/rooms.js';

/**
 * Central Ambient Event Director:
 * - Evaluates rooms every ~45-60 in-game seconds (configurable EVAL_INTERVAL_MIN).
 * - Enforces room density limits (max 1 in classroom_1a, max 2 in corridor_main).
 * - Uses event history & cooldowns so events never repeat back-to-back.
 * - Events start, progress, and resolve independently of the player.
 */
export const EVAL_INTERVAL_MIN = 0.85; // ~51 in-game seconds (~102 real seconds at 2s/min)

const ROOM_MAX_EVENTS = {
  classroom_1a: 1,
  corridor_main: 2
};

let nextEventSeq = 1;

export function createAmbientEventDirector(startTimeMin = 0) {
  return {
    evalIntervalMin: EVAL_INTERVAL_MIN,
    // First evaluation happens shortly after start (~7s real time) so rooms feel alive right away
    nextEvalAtMin: startTimeMin + 0.06,
    lastNoticeableEventMin: startTimeMin - 2,
    activeEvents: [],
    history: [], // Recent templateIds (capped at 12)
    templateCooldowns: {}, // { [templateId]: availableAfterMin }
    npcCooldowns: {} // { [npcId]: availableAfterMin }
  };
}

export function updateEventDirector(world, dt) {
  const dir = world.eventDirector;
  if (!dir) return;

  // 1. Advance active events independently (even if player is in another room)
  for (let i = dir.activeEvents.length - 1; i >= 0; i--) {
    const evt = dir.activeEvents[i];
    evt.elapsedSec += dt;

    if (evt.phase === 'setup' && evt.elapsedSec >= 0.8) {
      evt.phase = 'active';
      applyActivePhase(world, evt);
    } else if (evt.phase === 'active' && evt.elapsedSec >= evt.durationSec - 1.5) {
      evt.phase = 'resolving';
      applyResolvingPhase(world, evt);
    } else if (evt.elapsedSec >= evt.durationSec) {
      finishEvent(world, evt);
      dir.activeEvents.splice(i, 1);
    }
  }

  // 2. Periodic evaluation cadence (~45-60 in-game seconds)
  if (world.timeMin < dir.nextEvalAtMin) return;
  dir.nextEvalAtMin = world.timeMin + dir.evalIntervalMin;

  // Evaluate current room first, then adjacent room
  const roomOrder =
    world.currentRoomId === 'classroom_1a'
      ? ['classroom_1a', 'corridor_main']
      : ['corridor_main', 'classroom_1a'];

  for (let r = 0; r < roomOrder.length; r++) {
    const roomId = roomOrder[r];
    const maxCap = ROOM_MAX_EVENTS[roomId] ?? 1;
    const currentInRoom = countEventsInRoom(dir, roomId);
    if (currentInRoom >= maxCap) continue;

    // If a noticeable event is already running in this room, don't force another
    if (roomId === 'classroom_1a' && currentInRoom >= 1) continue;

    const candidate = pickEligibleTemplate(world, dir, roomId);
    if (!candidate) continue;

    const spawned = tryStartEvent(world, dir, candidate, roomId);
    if (spawned) break; // Spawn at most 1 new event per evaluation tick
  }
}

function countEventsInRoom(dir, roomId) {
  let count = 0;
  for (let i = 0; i < dir.activeEvents.length; i++) {
    if (dir.activeEvents[i].roomId === roomId) count++;
  }
  return count;
}

function pickEligibleTemplate(world, dir, roomId) {
  const lastTemplateId = dir.history.length > 0 ? dir.history[dir.history.length - 1] : null;
  const eligible = [];

  for (let i = 0; i < EVENT_TEMPLATES.length; i++) {
    const tpl = EVENT_TEMPLATES[i];
    if (!tpl.rooms.includes(roomId)) continue;
    if (tpl.id === lastTemplateId) continue; // Never repeat exact same event back-to-back
    const cd = dir.templateCooldowns[tpl.id] || 0;
    if (world.timeMin < cd) continue;
    eligible.push(tpl);
  }

  if (eligible.length === 0) return null;
  return eligible[Math.floor(Math.random() * eligible.length)];
}

function pickWeightedOutcome(outcomes) {
  let total = 0;
  for (let i = 0; i < outcomes.length; i++) total += outcomes[i].weight;
  let roll = Math.random() * total;
  for (let i = 0; i < outcomes.length; i++) {
    roll -= outcomes[i].weight;
    if (roll <= 0) return outcomes[i];
  }
  return outcomes[0];
}

function tryStartEvent(world, dir, tpl, roomId) {
  const availableStudents = world.npcs.filter(
    (n) =>
      n.role === 'student' &&
      !n.activeEventId &&
      (dir.npcCooldowns[n.id] || 0) <= world.timeMin
  );
  if (availableStudents.length < 2) return false;

  // Prefer students already in roomId for actor/reactor, or allow visitor from other room for unexpected_visitor/late_arrival
  let actor = null;
  let reactor = null;

  if (tpl.id === 'unexpected_visitor' || tpl.id === 'late_arrival') {
    const outside = availableStudents.filter((n) => n.roomId !== roomId);
    const inside = availableStudents.filter((n) => n.roomId === roomId);
    actor = outside.length > 0 ? outside[0] : availableStudents[0];
    reactor =
      inside.length > 0
        ? inside[Math.floor(Math.random() * inside.length)]
        : availableStudents.find((n) => n.id !== actor.id);
  } else {
    const inRoom = availableStudents.filter((n) => n.roomId === roomId);
    if (inRoom.length < 2) return false;
    actor = inRoom[0];
    reactor = inRoom[1];
  }

  if (!actor || !reactor) return false;

  const outcome = pickWeightedOutcome(tpl.outcomes);
  const teacher = world.npcs.find((n) => n.role === 'teacher' && n.roomId === roomId && !n.activeEventId);

  const eventId = `evt_${nextEventSeq++}`;
  const room = ROOMS[roomId];
  const anchorX =
    roomId === 'classroom_1a'
      ? 520 + Math.random() * 480
      : 480 + Math.random() * 900;
  const anchorY = roomId === 'classroom_1a' ? 152 : 165;

  const evt = {
    id: eventId,
    templateId: tpl.id,
    title: tpl.title,
    tier: tpl.tier,
    roomId,
    actorId: actor.id,
    reactorId: reactor.id,
    teacherId: teacher ? teacher.id : null,
    outcome,
    anchorX: Math.min(room.width - 120, Math.max(120, anchorX)),
    anchorY,
    phase: 'setup',
    elapsedSec: 0,
    durationSec: tpl.durationSec,
    playerReacted: false
  };

  actor.activeEventId = eventId;
  reactor.activeEventId = eventId;

  // Move actor to event anchor (walking via doorway if coming from another room)
  actor.idlePauseTimer = 0;
  actor.target = { roomId, x: evt.anchorX - 24, y: evt.anchorY };

  if (tpl.id !== 'unexpected_visitor' && tpl.id !== 'late_arrival') {
    reactor.idlePauseTimer = 0;
    reactor.target = { roomId, x: evt.anchorX + 24, y: evt.anchorY };
  }

  dir.activeEvents.push(evt);
  dir.history.push(tpl.id);
  if (dir.history.length > 12) dir.history.shift();
  dir.templateCooldowns[tpl.id] = world.timeMin + tpl.cooldownMin;
  dir.npcCooldowns[actor.id] = world.timeMin + 2.5;
  dir.npcCooldowns[reactor.id] = world.timeMin + 2.5;
  dir.lastNoticeableEventMin = world.timeMin;

  return true;
}

function applyActivePhase(world, evt) {
  const actor = world.npcs.find((n) => n.id === evt.actorId);
  const reactor = world.npcs.find((n) => n.id === evt.reactorId);
  if (!actor || !reactor) return;

  // Face each other
  const dx = reactor.x - actor.x;
  const dirA = dx >= 0 ? 'right' : 'left';
  const dirB = dx >= 0 ? 'left' : 'right';
  actor.facing = dirA;
  actor.facingX = dirA === 'left' ? -1 : 1;
  actor.idlePauseTimer = 3.2;

  if (evt.outcome.actorLine) {
    actor.speech.text = evt.outcome.actorLine;
    actor.speech.timer = 1.9;
    actor.pendingSpeech = null;
  }

  if (evt.outcome.useShove) {
    actor.actionAnimState = 'action_punch';
    actor.actionTimer = 0.25;
  } else {
    actor.actionAnimState = 'social_talk_laugh';
    actor.actionTimer = 0.9;
  }

  // Stagger reactor's response after actor finishes (2.1s > 1.9s) so bubbles never overlap
  if (evt.outcome.reactLine) {
    reactor.facing = dirB;
    reactor.facingX = dirB === 'left' ? -1 : 1;
    reactor.idlePauseTimer = 3.6;

    if (evt.templateId === 'late_arrival' && evt.outcome.id === 'teacher_lecture' && evt.teacherId) {
      const teacher = world.npcs.find((n) => n.id === evt.teacherId);
      if (teacher) {
        teacher.pendingSpeech = { text: evt.outcome.reactLine, delay: 2.1, duration: 2.2 };
        return;
      }
    }

    reactor.pendingSpeech = {
      text: evt.outcome.reactLine,
      delay: 2.1,
      duration: 2.2
    };
  }

  // Probabilistic teacher notice for unexpected_visitor (NEVER automatic detection)
  if (evt.templateId === 'unexpected_visitor' && evt.teacherId && Math.random() < 0.4) {
    const teacher = world.npcs.find((n) => n.id === evt.teacherId);
    if (teacher && !teacher.speech.timer && !teacher.pendingSpeech) {
      teacher.pendingSpeech = {
        text: `${actor.name}, shouldn’t you be in 1-B?`,
        delay: 4.4,
        duration: 2.3
      };
    }
  }
}

function applyResolvingPhase(world, evt) {
  const actor = world.npcs.find((n) => n.id === evt.actorId);
  const reactor = world.npcs.find((n) => n.id === evt.reactorId);
  if (!actor || !reactor) return;

  if (evt.outcome.id === 'helps_pick_up' || evt.outcome.id === 'share_snack') {
    actor.relationships[reactor.id] = (actor.relationships[reactor.id] || 0) + 1;
    reactor.relationships[actor.id] = (reactor.relationships[actor.id] || 0) + 1;
  } else if (evt.outcome.id === 'brief_shove' || evt.outcome.id === 'small_argument') {
    actor.relationships[reactor.id] = (actor.relationships[reactor.id] || 0) - 1;
    reactor.relationships[actor.id] = (reactor.relationships[actor.id] || 0) - 1;
  }
}

function finishEvent(world, evt) {
  const actor = world.npcs.find((n) => n.id === evt.actorId);
  const reactor = world.npcs.find((n) => n.id === evt.reactorId);
  if (actor) actor.activeEventId = null;
  if (reactor) reactor.activeEventId = null;
}

export function findNearbyActiveEvent(world, maxRadius = 115) {
  const dir = world.eventDirector;
  if (!dir) return null;
  const player = world.player;

  for (let i = 0; i < dir.activeEvents.length; i++) {
    const evt = dir.activeEvents[i];
    if (evt.roomId !== world.currentRoomId || evt.playerReacted) continue;
    const actor = world.npcs.find((n) => n.id === evt.actorId);
    if (!actor) continue;
    const dx = player.x - actor.x;
    const dy = player.y - actor.y;
    if (dx * dx + dy * dy <= maxRadius * maxRadius) {
      return evt;
    }
  }
  return null;
}

export function reactToActiveEvent(world, evt) {
  const tpl = EVENT_TEMPLATES.find((t) => t.id === evt.templateId);
  const actor = world.npcs.find((n) => n.id === evt.actorId);
  const reactor = world.npcs.find((n) => n.id === evt.reactorId);
  const player = world.player;

  evt.playerReacted = true;
  player.actionAnimState = 'social_talk_laugh';
  player.actionTimer = 0.35;
  player.expression = 'happy';

  const line =
    tpl && tpl.playerReactions
      ? tpl.playerReactions[Math.floor(Math.random() * tpl.playerReactions.length)]
      : 'Whoa, what’s going on here?';

  world.toast.text = `Alex: "${line}"`;
  world.toast.timer = 2.6;

  if (actor) {
    actor.relationships.player = (actor.relationships.player || 0) + 1;
    actor.memories.push({
      timeMin: Math.floor(world.timeMin),
      type: evt.templateId,
      actorId: 'player',
      roomId: evt.roomId,
      summary: `Alex reacted to ${evt.title}`
    });
    if (actor.memories.length > 12) actor.memories.shift();
  }
  if (reactor) {
    reactor.relationships.player = (reactor.relationships.player || 0) + 1;
  }
}
