import { ROOMS } from './data/rooms.js';
import { createInitialNpcs } from './NpcSim.js';
import { createAmbientEventDirector } from './EventDirector.js';
import { createRoomSimManager } from './RoomSimManager.js';

/**
 * Configurable time scale: 2 real seconds = 1 in-game minute.
 */
export const REAL_SECONDS_PER_GAME_MINUTE = 2.0;

/**
 * Fast 150ms fade duration for doorway room transitions.
 */
export const DOOR_FADE_DURATION_SEC = 0.15;

export function createWorldState() {
  const startRoom = ROOMS.classroom_1a;
  const startTimeMin = 8 * 60 + 15;

  return {
    // School clock starts at 08:15 AM (495 minutes from midnight)
    timeMin: startTimeMin,
    realSecondsPerGameMinute: REAL_SECONDS_PER_GAME_MINUTE,

    currentRoomId: startRoom.id,

    player: {
      id: 'player',
      name: 'Jake',
      role: 'student',
      roomId: startRoom.id,
      x: startRoom.spawn.x,
      y: startRoom.spawn.y,
      z: 0,
      vx: 0,
      vy: 0,
      actualVx: 0,
      actualVy: 0,
      radius: 15, // Ground collision radius
      facing: startRoom.spawn.facing,
      lastHorizontalFacing: 'right',
      facingX: 1,
      animState: 'idle',
      actionAnimState: null,
      actionTimer: 0,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      knockbackTimer: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      expression: 'neutral',
      isRunning: false,
      personalityStyle: 'confident',
      appearance: {
        skinTone: '#f4c6a4',
        hairStyle: 'spiky',
        hairColor: '#2c221e',
        uniformColor: '#263859',
        shirtColor: '#f8fafc',
        tieColor: '#c83e3b',
        pantsColor: '#374151',
        shoeColor: '#1f2937'
      }
    },

    // Living NPCs (Stage 4: 9 NPCs across 4 rooms)
    npcs: createInitialNpcs(),

    // 3-Tier Room Simulation Manager (Stage 4)
    roomSimManager: createRoomSimManager(startRoom.id, startTimeMin),

    // Central Ambient Event Director (Stage 3)
    eventDirector: createAmbientEventDirector(startTimeMin),

    // Room transition state (150ms fade out -> swap -> 150ms fade in) + 0.6s doorway cooldown
    transition: {
      phase: 'idle', // 'idle' | 'fade_out' | 'fade_in'
      elapsed: 0,
      duration: DOOR_FADE_DURATION_SEC,
      pendingDoor: null,
      cooldownTimer: 0
    },

    // Ephemeral UI feedback message (triggered by Interact)
    toast: {
      text: '',
      timer: 0
    },

    // Nearest interactable / NPC / active event prompt for HUD
    nearbyInteractable: null,
    nearbyNpc: null,
    nearbyEvent: null
  };
}
