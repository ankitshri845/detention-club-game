import { ROOMS } from './data/rooms.js';

export const SIM_TIERS = {
  ACTIVE: 'active',     // Distance 0: Full physics, collisions, animations, events, rendering
  NEARBY: 'nearby',     // Distance 1: Reduced ~5 Hz simulation (schedules, doorways, events); no anim/render
  ABSTRACT: 'abstract'  // Distance 2+: Abstract math-only; physics paused, offscreen canvas unloaded
};

export function createRoomSimManager(startRoomId, startTimeMin) {
  const adjacency = {};
  const rooms = {};

  for (const [id, room] of Object.entries(ROOMS)) {
    adjacency[id] = [];
    for (let i = 0; i < room.doors.length; i++) {
      const target = room.doors[i].targetRoomId;
      if (target && !adjacency[id].includes(target)) {
        adjacency[id].push(target);
      }
    }
    rooms[id] = {
      id,
      type: room.type,
      simTier: SIM_TIERS.ABSTRACT,
      hopDistance: 2,
      lastVisitedTimeMin: startTimeMin,
      maxMainEvents: room.isLargeSocial ? 2 : 1
    };
  }

  const manager = {
    adjacency,
    rooms,
    nearbyTickAccum: 0,
    nearbyTickInterval: 0.2, // ~5 Hz reduced tick for Distance 1 rooms
    keepCachedRoomIds: new Set(),

    // Persistent Consequences Layer (NEVER erased by room unloading)
    consequences: {
      persistentIncidents: [],
      damagedProps: {},
      activeInvestigations: [],
      npcInjuries: {},
      importantMemories: []
    }
  };

  recomputeRoomTiers(manager, startRoomId);
  return manager;
}

/**
 * BFS hop distances from currentRoomId -> assigns active (0), nearby (1), abstract (2+).
 */
export function recomputeRoomTiers(manager, currentRoomId) {
  const dist = {};
  const queue = [currentRoomId];
  dist[currentRoomId] = 0;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const neighbors = manager.adjacency[cur] || [];
    for (let i = 0; i < neighbors.length; i++) {
      const nxt = neighbors[i];
      if (dist[nxt] === undefined) {
        dist[nxt] = dist[cur] + 1;
        queue.push(nxt);
      }
    }
  }

  manager.keepCachedRoomIds.clear();
  for (const [id, state] of Object.entries(manager.rooms)) {
    const d = dist[id] !== undefined ? dist[id] : 99;
    state.hopDistance = d;
    if (d === 0) {
      state.simTier = SIM_TIERS.ACTIVE;
      manager.keepCachedRoomIds.add(id);
    } else if (d === 1) {
      state.simTier = SIM_TIERS.NEARBY;
      manager.keepCachedRoomIds.add(id);
    } else {
      state.simTier = SIM_TIERS.ABSTRACT;
    }
  }
}

/**
 * Called right before switching rooms: stamps outgoing room & performs elapsed-time refresh on incoming room.
 */
export function handleRoomTransition(world, fromRoomId, toRoomId) {
  const mgr = world.roomSimManager;
  if (!mgr) return;

  const fromState = mgr.rooms[fromRoomId];
  if (fromState) {
    fromState.lastVisitedTimeMin = world.timeMin;
  }

  recomputeRoomTiers(mgr, toRoomId);

  const toState = mgr.rooms[toRoomId];
  if (!toState) return;

  const elapsedMin = Math.max(0, world.timeMin - toState.lastVisitedTimeMin);
  toState.lastVisitedTimeMin = world.timeMin;

  // Clean up expired temporary incidents, NEVER erasing serious/active consequences
  const incidents = mgr.consequences.persistentIncidents;
  for (let i = incidents.length - 1; i >= 0; i--) {
    if (incidents[i].expiresAtMin !== null && world.timeMin >= incidents[i].expiresAtMin) {
      incidents.splice(i, 1);
    }
  }

  // If < 2 in-game minutes elapsed, keep NPCs near their previous spots
  if (elapsedMin < 2.0) return;

  // Otherwise plausibly advance NPCs scheduled for toRoomId (or who should have moved out)
  const mod = ((world.timeMin % 40) + 40) % 40;
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.activeEventId) continue;

    let scheduledBlock = npc.schedule[0] || null;
    for (let s = 0; s < npc.schedule.length; s++) {
      const b = npc.schedule[s];
      if (mod >= b.startMod && mod < b.endMod) {
        scheduledBlock = b;
        break;
      }
    }

    // If NPC belongs in toRoomId per current schedule and enough elapsed time passed, settle them near spot
    if (scheduledBlock && scheduledBlock.roomId === toRoomId && npc.roomId !== toRoomId) {
      // Only move if they aren't right at the doorway of another room with active player view
      npc.roomId = toRoomId;
      npc.x = scheduledBlock.x + (Math.random() - 0.5) * 26;
      npc.y = scheduledBlock.y + (Math.random() - 0.5) * 18;
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = 'idle';
      npc.target = null;
      npc.currentActivity = scheduledBlock.activity;
    } else if (npc.roomId === toRoomId && scheduledBlock && scheduledBlock.roomId === toRoomId) {
      // Plausibly settle near their scheduled activity spot
      npc.x = scheduledBlock.x + (Math.random() - 0.5) * 32;
      npc.y = scheduledBlock.y + (Math.random() - 0.5) * 20;
      npc.vx = 0;
      npc.vy = 0;
      npc.actualVx = 0;
      npc.actualVy = 0;
      npc.animState = 'idle';
    }
  }
}

export function getRoomSimTier(world, roomId) {
  const mgr = world.roomSimManager;
  if (!mgr || !mgr.rooms[roomId]) return SIM_TIERS.ACTIVE;
  return mgr.rooms[roomId].simTier;
}

export function recordPersistentConsequence(world, { type, roomId, actorId, targetId, summary, severity = 'minor' }) {
  const mgr = world.roomSimManager;
  if (!mgr) return;

  const isSerious = severity === 'serious';
  mgr.consequences.persistentIncidents.push({
    id: `inc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    type,
    roomId,
    actorId,
    targetId,
    summary,
    createdAtMin: world.timeMin,
    expiresAtMin: isSerious ? null : world.timeMin + 15
  });

  if (mgr.consequences.persistentIncidents.length > 30) {
    mgr.consequences.persistentIncidents.shift();
  }

  if (isSerious) {
    mgr.consequences.importantMemories.push({
      timeMin: Math.floor(world.timeMin),
      roomId,
      actorId,
      targetId,
      summary
    });
    if (mgr.consequences.importantMemories.length > 30) {
      mgr.consequences.importantMemories.shift();
    }
  }
}
