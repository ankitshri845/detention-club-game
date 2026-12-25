import { GameLoop } from './core/GameLoop.js';
import { InputManager } from './input/InputManager.js';
import { TouchControls } from './input/TouchControls.js';
import { createWorldState } from './sim/WorldState.js';
import { updateWorld } from './sim/PlayerSim.js';
import { ROOMS } from './sim/data/rooms.js';
import { Camera25D } from './render/Camera25D.js';
import { DepthSorter } from './render/DepthSorter.js';
import { SpriteAtlasLoader } from './render/SpriteAtlasLoader.js';
import { AnimationController } from './render/AnimationController.js';
import { CharacterRenderer } from './render/CharacterRenderer.js';
import { RoomRenderer } from './render/RoomRenderer.js';

const VIRTUAL_HEIGHT = 540;
const MAX_DPR = 1.5;

const TYPE_PROP = 1;
const TYPE_CHARACTER = 2;

const appEl = document.getElementById('app');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

// Core systems
const world = createWorldState();
const inputManager = new InputManager();
const touchControls = new TouchControls(appEl);
inputManager.attachTouchControls(touchControls);

const camera = new Camera25D();
const depthSorter = new DepthSorter(64);
const atlasLoader = new SpriteAtlasLoader('./assets/sprites');
const animController = new AnimationController();
const charRenderer = new CharacterRenderer(atlasLoader);
const roomRenderer = new RoomRenderer();

const updateZoomLabel = (z) => touchControls.setZoomDisplay(z);
touchControls.bindZoomControls({
  onZoomIn: () => updateZoomLabel(camera.stepZoom(0.15)),
  onZoomOut: () => updateZoomLabel(camera.stepZoom(-0.15)),
  onCycle: () => updateZoomLabel(camera.cycleZoomPreset())
});
updateZoomLabel(camera.targetZoom);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    updateZoomLabel(camera.stepZoom(delta));
  },
  { passive: false }
);

atlasLoader.init();

let logicalW = 960;
let logicalH = VIRTUAL_HEIGHT;
let lastRoomId = world.currentRoomId;

function resizeCanvas() {
  const rect = appEl.getBoundingClientRect();
  const aspect = Math.max(0.5, rect.width / Math.max(1, rect.height));
  logicalH = VIRTUAL_HEIGHT;
  logicalW = Math.round(VIRTUAL_HEIGHT * aspect);

  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(logicalW * dpr);
  canvas.height = Math.round(logicalH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  camera.setViewport(logicalW, logicalH);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
camera.snapTo(world.player.x, world.player.y, ROOMS[world.currentRoomId]);

const npcPoses = new Map();
const speechRects = [];
let latestPose = null;

function onUpdate(dt) {
  const input = inputManager.sample();
  updateWorld(world, input, dt);

  const room = ROOMS[world.currentRoomId];
  if (world.currentRoomId !== lastRoomId) {
    lastRoomId = world.currentRoomId;
    camera.snapTo(world.player.x, world.player.y, room);
    if (world.roomSimManager) {
      roomRenderer.evictExcept(world.roomSimManager.keepCachedRoomIds);
    }
  } else {
    camera.follow(world.player.x, world.player.y, room, dt);
  }

  latestPose = animController.updateAndSample(world.player, dt);
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId === world.currentRoomId) {
      npcPoses.set(npc.id, animController.updateAndSample(npc, dt));
    }
  }
}

function onRender() {
  const room = ROOMS[world.currentRoomId];
  const player = world.player;

  // Clear background
  ctx.fillStyle = '#14161f';
  ctx.fillRect(0, 0, logicalW, logicalH);

  // 1. Static room floor & walls (1 cached blit)
  roomRenderer.drawFloorAndWalls(ctx, camera, room);

  // 2. Ground shadows pass (player + active-room NPCs, frustum-culled)
  const px = camera.worldToScreenX(player.x);
  const py = camera.worldToScreenY(player.y, player.z);
  const pScale = camera.zoom * camera.getDepthScale(player.y, room.height);
  charRenderer.drawShadow(ctx, px, camera.worldToScreenY(player.y, 0), pScale);

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId !== world.currentRoomId) continue;
    const nx = camera.worldToScreenX(npc.x);
    if (nx < -90 || nx > logicalW + 90) continue;
    const nScale = camera.zoom * camera.getDepthScale(npc.y, room.height);
    charRenderer.drawShadow(ctx, nx, camera.worldToScreenY(npc.y, 0), nScale);
  }

  // 3. Feet-based Y-sorted props, player & active-room NPCs
  depthSorter.clear();
  for (let i = 0; i < room.props.length; i++) {
    const prop = room.props[i];
    depthSorter.push(prop.y + prop.d, TYPE_PROP, prop);
  }
  depthSorter.push(player.y, TYPE_CHARACTER, player);
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId !== world.currentRoomId) continue;
    const nx = camera.worldToScreenX(npc.x);
    if (nx < -90 || nx > logicalW + 90) continue;
    depthSorter.push(npc.y, TYPE_CHARACTER, npc);
  }

  depthSorter.sortAndDraw((type, item) => {
    if (type === TYPE_PROP) {
      roomRenderer.drawProp(ctx, camera, item, room);
    } else if (type === TYPE_CHARACTER) {
      const ix = camera.worldToScreenX(item.x);
      const iy = camera.worldToScreenY(item.y, item.z || 0);
      const iScale = camera.zoom * camera.getDepthScale(item.y, room.height);
      const pose =
        item.id === 'player'
          ? latestPose || animController.updateAndSample(item, 0)
          : npcPoses.get(item.id) || animController.updateAndSample(item, 0);
      charRenderer.drawCharacter(ctx, item, pose, ix, iy, iScale);
    }
  });

  // 4. Comic speech bubbles pass (always readable above characters, never overlapping)
  speechRects.length = 0;
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.roomId !== world.currentRoomId || npc.speech.timer <= 0 || !npc.speech.text) continue;
    const nx = camera.worldToScreenX(npc.x);
    if (nx < -120 || nx > logicalW + 120) continue;
    const ny = camera.worldToScreenY(npc.y, 0);
    const nScale = camera.zoom * camera.getDepthScale(npc.y, room.height);
    const hScale = (npc.appearance && npc.appearance.heightScale) || 1.0;
    charRenderer.drawSpeechBubble(ctx, nx, ny - 136 * nScale * hScale, npc.speech.text, npc.name, logicalW, speechRects);
  }

  // 5. Minimal HUD (Room name, clock, interact prompt, toast)
  drawHud(ctx, world, room);

  // 6. 150ms Doorway Fade Overlay
  if (world.transition.phase !== 'idle') {
    const t = Math.min(1, world.transition.elapsed / world.transition.duration);
    const alpha = world.transition.phase === 'fade_out' ? t : 1 - t;
    ctx.fillStyle = `rgba(10, 12, 18, ${alpha.toFixed(3)})`;
    ctx.fillRect(0, 0, logicalW, logicalH);
  }
}

function drawHud(ctx, world, room) {
  ctx.save();

  // Top-left pill: Room name & School Clock
  const totalMin = Math.floor(world.timeMin) % (24 * 60);
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');

  ctx.fillStyle = 'rgba(20, 22, 31, 0.76)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  roundPill(ctx, 12, 10, 232, 34, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(room.name, 24, 27);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${hh}:${mm}`, 232, 27);
  ctx.textAlign = 'left';

  // Nearby active event, NPC, or interactable prompt
  const promptText = world.nearbyEvent
    ? `[E / ACT] React: ${world.nearbyEvent.title}`
    : world.nearbyNpc
      ? `[E / ACT] Talk to ${world.nearbyNpc.name}`
      : world.nearbyInteractable
        ? `[E / ACT] ${world.nearbyInteractable.prompt}`
        : null;

  if (promptText) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    const w = ctx.measureText(promptText).width + 24;
    const x = (logicalW - w) * 0.5;
    ctx.fillStyle = world.nearbyEvent
      ? 'rgba(217, 119, 6, 0.94)'
      : world.nearbyNpc
        ? 'rgba(58, 124, 165, 0.92)'
        : 'rgba(16, 185, 129, 0.9)';
    ctx.strokeStyle = '#2A1E1A';
    ctx.lineWidth = 2;
    roundPill(ctx, x, logicalH - 86, w, 28, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(promptText, logicalW * 0.5, logicalH - 72);
    ctx.textAlign = 'left';
  }

  // Toast message
  if (world.toast.timer > 0 && world.toast.text) {
    ctx.font = '600 13px system-ui, sans-serif';
    const w = Math.min(logicalW - 40, ctx.measureText(world.toast.text).width + 28);
    const x = (logicalW - w) * 0.5;
    ctx.fillStyle = 'rgba(20, 22, 31, 0.88)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    roundPill(ctx, x, 54, w, 32, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(world.toast.text, logicalW * 0.5, 70);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

function roundPill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const loop = new GameLoop({ onUpdate, onRender });
loop.start();
