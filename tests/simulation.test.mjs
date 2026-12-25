import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorldState } from '../src/sim/WorldState.js';
import {
  calculateNpcRetaliationChance,
  getRelationshipStage,
  interactWithNpc,
  shoveNpc,
  updateNpcs
} from '../src/sim/NpcSim.js';
import { Camera25D, MAX_ZOOM, ZOOM_PRESETS } from '../src/render/Camera25D.js';

test('relationship stages progress from stranger to close friend', () => {
  assert.equal(getRelationshipStage(0), 'stranger');
  assert.equal(getRelationshipStage(1), 'acquaintance');
  assert.equal(getRelationshipStage(3), 'friendly');
  assert.equal(getRelationshipStage(6), 'friend');
  assert.equal(getRelationshipStage(12), 'close_friend');
});

test('NPC conversation cooldown prevents button-mashing friendship farming', () => {
  const world = createWorldState();
  const npc = world.npcs.find((item) => item.id === 'npc_brody');

  interactWithNpc(world, npc);
  assert.equal(npc.relationships.player, 1);
  assert.equal(getRelationshipStage(npc.relationships.player), 'acquaintance');

  interactWithNpc(world, npc);
  assert.equal(npc.relationships.player, 1);

  // Simulate the cooldown elapsing between real conversations.
  for (let i = 0; i < 5; i++) {
    npc.playerTalkCooldown = 0;
    interactWithNpc(world, npc);
  }
  assert.equal(npc.relationships.player, 6);
  assert.equal(getRelationshipStage(npc.relationships.player), 'friend');
});

test('confident/aggressive NPCs have a higher retaliation tendency than shy NPCs', () => {
  const world = createWorldState();
  const brody = world.npcs.find((item) => item.id === 'npc_brody');
  const hannah = world.npcs.find((item) => item.id === 'npc_hannah');

  brody.provocationCount = 1;
  hannah.provocationCount = 1;
  assert.ok(calculateNpcRetaliationChance(brody) > calculateNpcRetaliationChance(hannah));
});

test('a confident NPC can land one delayed counter and then enters cooldown', () => {
  const world = createWorldState();
  const npc = world.npcs.find((item) => item.id === 'npc_brody');
  npc.roomId = world.currentRoomId;
  npc.x = world.player.x + 34;
  npc.y = world.player.y;

  const originalRandom = Math.random;
  Math.random = () => 0;
  try {
    shoveNpc(world, npc);
    assert.equal(npc.combatIntent, 'counter');

    for (let i = 0; i < 12; i++) updateNpcs(world, 0.1);

    assert.ok(world.player.knockbackTimer > 0, 'counter should briefly push the player back');
    assert.ok(npc.combatCooldown > 0, 'NPC must not chain attacks continuously');
  } finally {
    Math.random = originalRandom;
  }
});

test('camera exposes a 2.5x preset and clamps at the new maximum', () => {
  const camera = new Camera25D();
  assert.ok(ZOOM_PRESETS.includes(2.5));
  assert.equal(MAX_ZOOM, 2.5);
  assert.equal(camera.setTargetZoom(2.5), 2.5);
  assert.equal(camera.setTargetZoom(4.0), 2.5);
});
