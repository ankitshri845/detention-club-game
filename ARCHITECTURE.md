# Detention Club — Technical Architecture

## 1. Folder Structure

Strict separation between simulation (`/src/sim/`), rendering (`/src/render/`), input (`/src/input/`), and engine orchestration (`/src/core/`). Simulation modules **never** import `CanvasRenderingContext2D`, DOM APIs, or browser globals.

```text
detention-club/
├── index.html                      # Mobile-viewport entry (user-scalable=no, viewport-fit=cover)
├── package.json                    # Vite + Capacitor scripts
├── vite.config.js                  # Build config targeting ES2020, minimal bundle
├── capacitor.config.json           # Android APK packaging config
├── DESIGN_SPEC.md                  # Master design specification
├── ARCHITECTURE.md                 # This technical architecture document
├── public/
│   └── assets/
│       └── sprites/
│           ├── manifest.json       # Atlas & modular part registry
│           ├── characters/         # Optional PNG sprite sheets + frame JSON
│           └── rooms/              # Optional PNG room tiles/props + frame JSON
└── src/
    ├── main.js                     # Bootstrap, game loop, resize/DPR handler
    ├── core/
    │   ├── GameLoop.js             # Fixed-timestep sim accumulator + rAF render loop
    │   ├── Clock.js                # In-game school clock (time scale, periods, elapsed delta)
    │   └── EventBus.js             # Lightweight decoupled sim -> UI/audio pub-sub
    ├── input/
    │   ├── InputManager.js         # Unified keyboard + touch state (normalized move vector + action flags)
    │   └── TouchControls.js        # Virtual thumbstick + responsive action buttons for mobile
    ├── sim/                        # PURE CPU SIMULATION (No DOM / No Canvas)
    │   ├── WorldState.js           # Top-level serializable simulation state
    │   ├── RoomSimManager.js       # 3-tier room simulation (ACTIVE / NEARBY / ABSTRACT) & transitions
    │   ├── RoomGraph.js            # Room definitions, doors, spawn points, CCTV zones, capacities
    │   ├── PlayerSim.js            # Player movement, stamina, dodge, combat/escape state
    │   ├── NpcSim.js               # NPC state updates, steering, schedules, belonging weights
    │   ├── RelationshipGraph.js    # Pairwise affinity/respect/fear & memory log
    │   ├── AmbientEventDirector.js # 4-tier event selection, cooldowns, branching outcomes
    │   ├── WitnessSystem.js        # CCTV zones, line-of-sight, confidence-weighted reports
    │   └── data/
    │       ├── rooms.js            # Static room layouts, furniture colliders, door links
    │       ├── npcs.js             # Initial NPC roster, personalities, schedules
    │       └── events.js           # Event templates, prerequisites, cooldowns, outcomes
    └── render/                     # PURE 2.5D CANVAS RENDERING
        ├── Camera25D.js            # Elevated 3/4 projection, smooth follow, room bounds clamp
        ├── DepthSorter.js          # Feet-based Y-sorting (zero-alloc reusable render queue)
        ├── SpriteAtlasLoader.js    # Async PNG + JSON metadata loader with procedural fallback
        ├── CharacterRenderer.js    # Hybrid Sprite-Sheet + Modular Cartoon Renderer
        ├── AnimationController.js  # State machine (Basic/Social/Action), 4-dir, personality styles
        ├── RoomRenderer.js         # Offscreen-cached 2.5D floor/walls + dynamic Y-sorted props
        └── HudRenderer.js          # Minimal mobile HUD (clock, room name, subtle notifications)
```

---

## 2. Core Simulation Data Structures (`/src/sim/`)

### 2.1 NPC State Model

```js
/**
 * @typedef {Object} NpcState
 */
export function createNpcState(config) {
  return {
    id: config.id,                     // string, e.g. "npc_marcus"
    name: config.name,                 // string, e.g. "Marcus"
    role: config.role,                 // "student" | "teacher" | "staff"

    // Visual identity (consumed by CharacterRenderer)
    appearance: {
      skinTone: config.skinTone,       // hex string
      hairStyle: config.hairStyle,     // "spiky" | "bob" | "bun" | "curly" | "parted"
      hairColor: config.hairColor,     // hex string
      uniformColor: config.uniformColor,
      accentColor: config.accentColor,
      heightScale: config.heightScale ?? 1.0,
      accessories: config.accessories ?? [] // ["glasses", "backpack", "tie"]
    },

    // Personality drives movement style & event reaction weights
    personality: {
      style: config.style,             // "shy" | "confident" | "lazy" | "nervous" | "angry" | "playful"
      bravery: config.bravery ?? 0.5,  // 0..1
      snitchTendency: config.snitch ?? 0.3, // 0..1 (affects witness reporting)
      curiosity: config.curiosity ?? 0.5
    },

    // Spatial & schedule anchors
    homeRoomId: config.homeRoomId,     // e.g. "classroom_1a"
    favoriteRooms: config.favoriteRooms ?? [],
    schedule: config.schedule,         // Array<{ startMin, endMin, roomId, activity, spotTag }>

    // Live spatial state (world units, feet position on ground plane)
    roomId: config.homeRoomId,
    x: config.x ?? 0,
    y: config.y ?? 0,
    z: 0,                              // vertical offset for jumps/knockdowns
    vx: 0,
    vy: 0,
    facing: "front",                   // "front" | "back" | "left" | "right"

    // Animation & behavioral state
    animState: "idle",                 // "idle" | "walk" | "run" | "sit" | "talk" | "laugh" | ...
    mood: "neutral",                   // "neutral" | "happy" | "annoyed" | "nervous" | "angry"
    activity: "idle",                  // "studying" | "gossiping" | "wandering" | "investigating" | ...
    belongingTier: "expected",         // "expected" (80%) | "plausible" (15%) | "unusual" (5%)

    // Active goal / pathing
    target: null,                      // { roomId, x, y, spotTag, reason } | null
    activeEventId: null,               // ID of ambient event currently participating in
    cooldownUntilMin: 0,               // In-game minute before next event involvement

    // Persistent condition & memory
    health: 100,
    injuredUntilMin: 0,
    memories: []                       // Array<{ timeMin, type, actorId, roomId, summary, weight }>
  };
}
```

### 2.2 Room Simulation Manager

```js
/**
 * 3-Tier Room Simulation Manager:
 * - "active"   : Player's current room (full AI, steering, collision, animations)
 * - "nearby"   : 1 door/hop away (reduced AI ticks, door arrivals, no anim detail)
 * - "abstract" : 2+ hops away (math-only schedule catch-up & persistent incident timers)
 */
export function createRoomSimState(roomDef) {
  return {
    id: roomDef.id,                    // e.g. "classroom_1a", "corridor_main"
    type: roomDef.type,                // "classroom" | "hallway" | "cafeteria" | "library" | "gym" | "courtyard"
    simTier: "abstract",               // "active" | "nearby" | "abstract"
    lastSimulatedMin: 0,               // In-game timestamp for elapsed-time catch-up

    // Capacity & event limits
    maxMainEvents: roomDef.isLargeSocial ? 2 : 1,
    activeEventIds: [],

    // CCTV & witness metadata
    hasCctv: roomDef.hasCctv ?? false,
    cctvZones: roomDef.cctvZones ?? [], // [{ x, y, w, h }]

    // Persistent consequences (NEVER cleared on tier downgrade / unload)
    persistentIncidents: [
      // e.g. { id, type: "scorch_mark" | "broken_desk" | "investigation", x, y, createdAtMin, expiresAtMin, evidenceLevel }
    ],

    // Dynamic occupancy cache (updated on transitions & abstract ticks)
    occupantIds: []
  };
}
```

**Elapsed-Time Refresh Algorithm (On Room Entry):**
1. Compute `elapsedMin = currentGameMin - room.lastSimulatedMin`.
2. If `elapsedMin > 0`, advance any `persistentIncidents` (expire resolved messes, keep permanent/active investigations).
3. For each NPC whose schedule or travel path places them in `room.id` at `currentGameMin` (using `80/15/5` belonging weights and deterministic seeded checks, never random teleporting):
   - Place them at a valid activity spot (`desk`, `locker`, `door_entry`) proportional to how long they have been in the room.
4. Set `room.simTier = "active"`, adjacent rooms to `"nearby"`, and all others to `"abstract"`.

### 2.3 Ambient Event Director

```js
export const EVENT_TIERS = {
  NORMAL: "normal",       // Tier 1: Background life (most common)
  SOCIAL: "social",       // Tier 2: Small social moments (occasional)
  MISCHIEF: "mischief",   // Tier 3: Mischief & conflict (less common)
  MAJOR: "major"          // Tier 4: Fires, serious fights (extremely rare)
};

export function createAmbientEventDirector() {
  return {
    evalIntervalMin: 0.75,             // Evaluate every ~45-60s in-game time
    nextEvalAtMin: 0.5,
    lastNoticeableEventMin: -10,       // Target 1 noticeable moment every ~2-4 in-game mins

    // Active running events across the school
    activeEvents: [
      /* {
        id: "evt_104",
        templateId: "unexpected_visitor",
        tier: "social",
        roomId: "classroom_1a",
        participantIds: ["npc_tyler", "npc_ms_davis"],
        phase: "active",               // "setup" | "active" | "resolving" | "done"
        outcome: "awkward_smile",      // Chosen branching outcome
        startedAtMin: 512,
        endsAtMin: 513.2,
        playerJoined: false
      } */
    ],

    // Anti-repetition tracking
    history: [],                       // Recent [{ templateId, roomId, timeMin }] (capped at 30)
    templateCooldowns: {},             // { [templateId]: availableAfterMin }
    npcCooldowns: {}                   // { [npcId]: availableAfterMin }
  };
}
```

---

## 3. 2.5D Camera, Y-Sorting & Modular Animation Architecture

### 3.1 Elevated 3/4 Camera Math (`/src/render/Camera25D.js`)

- **Coordinate System:**
  - World `x`: horizontal left-right (1 unit = 1 logical pixel at zoom 1.0).
  - World `y`: ground-plane depth (north-south into/out of screen).
  - World `z`: height above the floor (0 = feet touching floor; >0 = jumping/knocked up).
- **3/4 Projection:**
  - Ground plane is foreshortened vertically by `Y_SCALE = 0.72` (gives the classic elevated 3/4 *School Days* perspective without top-down flatness).
  - Screen position from world `(x, y, z)`:
    ```js
    screenX = (x - cam.x) * zoom + viewportW * 0.5;
    screenY = (y - cam.y) * Y_SCALE * zoom - z * zoom + viewportH * 0.5;
    ```
  - **Smooth Follow:** Exponential damping `cam.x += (targetX - cam.x) * (1 - Math.exp(-followSpeed * dt))`, clamped to current room bounds so walls don't show void space.
  - **Subtle Depth Scaling:** Characters near the front of the room scale up slightly (`0.96` at back wall to `1.04` at front edge) for grounded 2.5D depth without expensive transforms.

### 3.2 Feet-Based Y-Sorting (`/src/render/DepthSorter.js`)

- Every drawable entity (player, NPCs, desks, chairs, lockers, dropped props) registers a renderable entry with `sortY = worldY + layerBias` (where `worldY` is the exact ground contact line of the feet/base).
- Rendered back-to-front (`a.sortY - b.sortY`).
- Soft oval ground shadows are drawn in a dedicated pass **after** the floor/walls and **before** the Y-sorted entities, so shadows never overlap character legs awkwardly.

### 3.3 Hybrid Sprite-Sheet + Modular Cartoon Animation (`/src/render/CharacterRenderer.js`)

1. **Sprite Atlas Check:** On boot, `SpriteAtlasLoader` checks `/public/assets/sprites/manifest.json`. If PNG sprite sheets + JSON frame metadata exist for a character part or prop, it draws the sprite frame.
2. **Modular Cartoon Fallback (Active Immediately):** Draws multi-part shaded cartoon characters using crisp Canvas 2D paths with bold `#1a1a1a` outlines (`lineWidth = 2.2`):
   - **Layers (Back-to-Front per direction):**
     - `Front` / `Left` / `Right`: Back Arm → Back Leg + Shoe → Torso (school blazer/shirt + tie/crest) → Front Leg + Shoe → Head + Ears → Eyes/Eyebrows/Mouth (expression-driven) → Hair → Front Arm → Accessories.
     - `Back`: Front Arm/Leg → Torso → Back of Head → Hair → Backpack/Accessories.
3. **Animation & Personality Timing (`AnimationController.js`):**
   - **4 Directions:** `front`, `back`, `left`, `right` (with `left` mirroring `right` cleanly where appropriate, while keeping hair/accessories consistent).
   - **Natural Timing:** Sine-driven breathing (`torsoY` ±1px), periodic blinking (every 2.5–4.5s), weight shift on idle, anticipation frames before punches/pushes, and follow-through recovery.
   - **Personality Modifiers:**
     - `shy`: narrower stance, slower walk, slight head tilt down, subtle fidgets.
     - `confident`: wider stride, upright posture, brisk arm swing.
     - `lazy`: slouching shoulders, slower leg lift, slower blink/turn.
     - `nervous`: faster micro-fidgets, quicker glance-arounds.
     - `angry`: tense fists, forward lean, sharp turns.
     - `playful`: bouncy walk cycle, expressive arms.

---

## 4. Top 5 Performance Safeguards for Low-End Android

1. **Capped DPR & Virtual Resolution Scaling:** Clamp `window.devicePixelRatio` to `Math.min(window.devicePixelRatio || 1, 1.5)` (or `1.0` in low-power mode). Keep canvas backing resolution lean so fill-rate stays fast on budget Mali/Adreno GPUs.
2. **Offscreen Static Room Caching:** Pre-render each room's static floor tiles, baseboards, walls, windows, and chalkboard onto a single offscreen `<canvas>` once on room entry. Per-frame rendering blits 1 cached image + only dynamic Y-sorted characters/props.
3. **Zero-Allocation Hot Loop:** Pre-allocate the `DepthSorter` array, reusable vector objects, and particle/shadow pools. Avoid `new Object()`, `.map()`, `.filter()`, or string concatenation inside `requestAnimationFrame`.
4. **3-Tier Simulation & Render Culling:** Only the `active` room runs full steering and animation. Off-screen rooms (`nearby` / `abstract`) never tick animation frames or Canvas draw calls, and entities outside the camera viewport are frustum-culled before drawing.
5. **Fixed-Timestep Accumulator with Frame-Drop Clamping:** Cap `dt` at `0.05s` (50ms) so backgrounding or Android GC pauses never cause physics/AI tunneling, and throttle Ambient Event Director evaluations to once every ~45–60s of in-game time.

---

## 5. Unresolved Design Decisions for Your Confirmation

Before I write Stage 1 code, please confirm your preference on these 5 quick items:

1. **Screen Orientation:** Landscape (recommended for *School Days* style 3/4 roaming + left thumbstick / right action buttons) or Portrait?
2. **Mobile Touch Controls:** Virtual floating thumbstick on the left + 3–4 tactile action buttons on the right (Run/Sprint, Interact/Talk, Attack/Push, Dodge/Escape), or tap-to-move?
3. **In-Game Time Scale:** How fast should school time pass? (e.g., `1 real second = 1 in-game minute`, so a 45-minute class period takes 45 real seconds, or slower like `2 real seconds = 1 in-game minute`?)
4. **Room Transitions:** Instant/fast fade (`150ms` black/slide transition when walking through a door) vs. seamless camera pan? (Fast fade is much lighter on low-end Android memory and fits the 3-tier room manager cleanly.)
5. **Canvas Resolution / Zoom:** Fixed virtual height (e.g., `360px` logical height scaled up crisply) for retro-cartoon sharpness and high FPS on low-end phones, or native viewport resolution?

---

## 6. Proposed File List for Stage 1 ONLY

Stage 1 delivers the **Visual & Movement Prototype**: 1 Classroom (`classroom_1a`), 1 Corridor (`corridor_main`), 1 Player, elevated 3/4 camera, smooth keyboard + mobile touch controls, feet-based Y-sorting, and the procedural *School Days*-style modular cartoon renderer (with sprite-sheet loader hooks ready).

1. `package.json` — Vite + dev/build scripts
2. `index.html` — Mobile-ready HTML shell
3. `src/main.js` — Entry point, canvas resize/DPR setup, stage 1 bootstrap
4. `src/core/GameLoop.js` — Fixed-timestep simulation + rAF render loop
5. `src/input/InputManager.js` — Keyboard (WASD/Arrows + Shift/Space/J/K) + unified input state
6. `src/input/TouchControls.js` — Mobile virtual joystick + Run/Interact/Action buttons
7. `src/sim/WorldState.js` — Stage 1 world state (player + current room + door transition)
8. `src/sim/PlayerSim.js` — Player movement, collision against room walls/desks, door triggers, facing
9. `src/sim/data/rooms.js` — Definitions for `classroom_1a` (desks, chalkboard, teacher podium, door) and `corridor_main` (lockers, benches, bulletin board, door)
10. `src/render/Camera25D.js` — Elevated 3/4 projection, smooth player follow, room clamping
11. `src/render/DepthSorter.js` — Feet-based Y-sorting queue
12. `src/render/SpriteAtlasLoader.js` — `/public/assets/sprites/` JSON + PNG loader (graceful fallback when empty)
13. `src/render/AnimationController.js` — 4-direction Basic animations (Idle, Walk, Run) with breathing/blinking/weight shift
14. `src/render/CharacterRenderer.js` — Multi-part shaded cartoon character renderer (bold outlines, uniform, face, hair, swinging limbs, oval shadow)
15. `src/render/RoomRenderer.js` — Offscreen-cached 2.5D tiled floor/walls + Y-sorted wooden desks, lockers, chalkboard
16. `public/assets/sprites/manifest.json` — Empty starter manifest documenting the sprite-sheet schema
