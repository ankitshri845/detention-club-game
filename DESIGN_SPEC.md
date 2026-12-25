# Detention Club — Master Design Specification

## 1. Project Overview & Tech Stack

- **Title:** Detention Club
- **Genre:** Open-world school-life sandbox, social simulation, PG-13 comedy, light slapstick action
- **Target Platform:** Android (developed primarily from an Android phone; targeting smooth performance on low-end Android devices)
- **Tech Stack (Locked):**
  - **Build & Runtime:** Vite + Modular JavaScript (ES Modules) + HTML5 Canvas 2D
  - **Mobile Packaging:** Capacitor + GitHub Actions for Android APK builds
  - **Architecture Boundary:** Strict separation between:
    - `/src/sim/` — Pure CPU simulation logic (NPC decisions, schedules, relationships, Ambient Event Director, room simulation, consequences). Zero Canvas/DOM dependencies.
    - `/src/render/` — 2.5D HTML5 Canvas rendering (sprites, modular layered characters, depth sorting, shadows, camera, room visuals).

---

## 2. Visual & Art Direction (Strict Rule: No Stickmen)

- **Style Inspiration:** MDickie's *School Days* — stylized full-body cartoon characters with bold dark outlines, clear facial expressions, recognizable school uniforms, and warm, detailed 2.5D school rooms.
- **Hard Prohibitions:** NEVER draw characters as stickmen, wireframes, plain circles, or untextured boxes.
- **Camera & Projection:**
  - Fixed elevated **3/4 camera** with smooth player following (NOT top-down, NOT flat side-scroller).
  - **Feet-based Y-sorting** for all characters and depth props.
  - Soft oval ground shadows under characters and props.
  - Subtle depth scaling where appropriate.
  - Zero unnecessary heavy VFX (keep rendering lean for low-end Android GPUs).
- **Hybrid Sprite-Sheet + Modular Layered Character Renderer:**
  - Loads PNG sprite sheets and modular parts (hair, face expressions, outfits, accessories, room props) from `/public/assets/sprites/` with JSON frame metadata.
  - **Procedural Cartoon Fallback:** Until custom PNG sprite sheets are dropped into `/public/assets/sprites/`, render clean multi-part shaded cartoon characters (head, hair, eyes/mouth, uniform torso, swinging arms, legs, shoes) and textured 2.5D rooms (tiled floor, walls, wooden desks, lockers, chalkboard).

---

## 3. Core Game Identity & Pillars

1. **No Forced Mission Loop:** Free roaming itself must feel alive, unpredictable, and entertaining without becoming chaotic or artificial.
2. **NPC-Driven World:** Events start, continue, and resolve independently of the player. The player can observe, join, escalate, help, or ignore.
3. **PG-13 Comedy & Light Slapstick:** Humorous social mishaps, awkward encounters, petty rivalries, and occasional scuffles without grimdark tone or excessive violence.
4. **Responsive Player Controls:** Running, fighting, dodging, and escaping must always feel instant and responsive.

---

## 4. Character & Animation System

- **Modular & Reusable:** Shared animation system across the player and all NPCs.
- **Directional Views (Initial):** 4 directions — `Front` (down), `Back` (up), `Left`, `Right`.
- **Animation Categories:**
  - **Basic:** Idle, Walk, Run, Turn, Sit, Stand, Look around
  - **Social:** Talk, Laugh, Smile, Angry, Nervous, Pointing, Confused, Reading, Looking at another character
  - **Action:** Punch, Kick, Push, Hit reaction, Knockdown, Get up, Grab/escape
- **Natural Timing & Juice:**
  - Subtle breathing, blinking, weight shift, anticipation, and follow-through.
- **Personality-Based Movement Styles:**
  - Modifiers for `shy`, `confident`, `lazy`, `nervous`, `angry`, `playful` (affecting posture, stride speed, arm swing, idle fidgets, and turn cadence).

---

## 5. Living NPC System

Each NPC maintains persistent state:
- **Identity:** Name, role (`student`, `teacher`, `staff`), appearance profile (hair, skin tone, uniform variant, accessories).
- **Personality:** Traits (`shy`, `confident`, `lazy`, `nervous`, `angry`, `playful`, etc.) driving movement style and event reactions.
- **Schedule & Spatial Habits:**
  - Daily schedule blocks mapped to rooms and activities.
  - `homeRoomId` (assigned homeroom/classroom).
  - `favoriteRooms` (preferred hangout spots).
- **Social Graph & Memory:**
  - Relationships (affinity, respect, fear/rivalry) with other NPCs and the player.
  - Memory log of important interactions (who helped, teased, fought, or snitched on them).
- **Dynamic State:** Mood, current activity, current room, target position/intent.
- **Autonomous Behavior:** NPCs talk, befriend, tease, argue, share food, help friends, and ignore or react to the player independently.
- **Location Belonging Weights (Initial):**
  - `80%` expected/assigned location (per schedule/homeroom)
  - `15%` plausible alternative (nearby hallway, restroom, locker, library)
  - `5%` unusual/unexpected location (context-sensitive; **never** random teleporting—NPCs walk or arrive plausibly).

---

## 6. Unexpected Classroom Situations

- Occasionally, a student enters a classroom they do not belong in.
- **Varied Outcomes (Non-Deterministic):**
  - Awkward smile and quick exit
  - Smirk / playing it cool
  - Confused look (wrong room)
  - Classmates laugh or whisper
  - Someone asks why they are there
  - Small verbal argument
  - Rare slapstick fight
  - Nobody notices at all
- **Realistic Teacher Detection:** Teachers do **not** automatically detect every visitor; detection depends on line of sight, teacher attention/activity, and distance.

---

## 7. Ambient Event Director (Central System)

- **4 Activity Tiers:**
  1. **Normal background life** (most common): studying, chatting, locker visits, passing notes, napping.
  2. **Small social moments** (occasional): sharing snacks, teasing, gossiping, awkward greetings, helping drop/pick up books.
  3. **Mischief & conflict** (less common): shoving, prank, argument, food dispute, skipping class.
  4. **Major incidents** (extremely rare): fires, serious multi-person fights, major disciplinary lockdowns.
- **Autonomy:** Events start, continue, and resolve independently of the player; never force player participation.
- **Pacing & Cadence:**
  - Evaluate nearby area every **~45–60 seconds** of in-game time.
  - Aim for a noticeable optional moment every **~2–4 in-game minutes** during free roam.
  - **Room Cap:** Max `1` noticeable main event in a normal room (`1–2` in large social spaces like the Cafeteria or Courtyard).
- **Anti-Repetition:**
  - Track event history, per-event and per-NPC cooldowns, and branching outcomes so events feel fresh and don't repeat back-to-back.

---

## 8. Room Simulation & Refresh (3-Tier Model)

| Tier | Scope | Simulation & Rendering Behavior |
| :--- | :--- | :--- |
| **Tier 1: Current Room** | Room the player is currently in | Full simulation + full 2.5D animation & rendering |
| **Tier 2: Nearby Room** | Adjacent rooms (1 hop away) | Reduced simulation (timers, state transitions, audio/door cues), no unnecessary animations |
| **Tier 3: Distant Room** | 2+ rooms away | Abstract simulation only (schedules, goals, relationships, ongoing incidents update mathematically; visual scene unloaded) |

- **Elapsed-Time Refresh:** Returning to a room updates NPC positions and states based on elapsed time and schedules—**never** random regeneration.
- **Persistent Consequences:** Injuries, fire/property damage, physical evidence, active investigations, and major relationship shifts must **never** be erased by room unloading.

---

## 9. CCTV, Witnesses & Consequences

- **Non-Omniscient Detection:** No magical auto-blame.
- **CCTV Coverage:** Only covers specific zones (e.g., main hallways, courtyard entrance, cafeteria). Classrooms or blind spots may have no cameras.
- **Evidence Sources:**
  - CCTV footage (zone-limited)
  - Teacher witnesses (line-of-sight & attention-based)
  - Student witnesses (loyalty/personality affects whether they snitch)
  - NPC reports with **confidence levels** (e.g., uncertain rumor vs. direct eyewitness)
- **Teacher Response Rules:**
  - Only eligible, available teachers respond (~80% cap filtered by distance, current duty, and class responsibility).
  - **No teleporting:** Responding teachers physically travel from their current room/corridor.

---

## 10. Room Types & Activities

- **Classrooms:** Study, pass notes, sleep at desk, quiet talk, teacher lectures, unexpected visitors.
- **Hallways:** Gossip, locker interactions, teasing, accidental bumps, hall monitoring.
- **Cafeteria:** Eating food, lunch group seating, food disputes, socializing.
- **Library:** Quiet reading, studying, hushed conversations, shushing.
- **Gym:** Basketball, sports practice, physical rivalries, PE drills.
- **Courtyard:** Outdoor hangouts, mischief, sneaking around, casual sports/chat.

---

## 11. 6-Stage Development Roadmap

1. **Stage 1:** Visual & movement prototype (1 classroom, 1 corridor, 1 player, 3/4 camera, smooth controls, Y-sorting).
2. **Stage 2:** 3–6 living NPCs with personalities, schedules, idle/walk, basic social behavior.
3. **Stage 3:** Ambient Event Director, unexpected visitors, cooldowns, varied reactions.
4. **Stage 4:** 3-tier Room Simulation Manager + elapsed-time refresh + persistent incidents.
5. **Stage 5:** Relationships, memories, witnesses/CCTV, rare conflicts, teacher investigations.
6. **Stage 6:** Expanded school (Cafeteria, Library, Gym, Courtyard, more NPCs).

---

## 12. Acceptance Criteria

- Free exploration without forced missions.
- Lively, believable rooms that never feel overcrowded or chaotic.
- Non-repetitive ambient events with varied outcomes.
- Independent NPCs pursuing their own schedules and social lives.
- Plausible unusual classroom visitors who are not automatically caught.
- Minor conflicts that do not auto-escalate into brawls every time.
- Off-screen events continue and resolve plausibly.
- Returning to a room reflects elapsed time rather than random resets.
- Serious consequences (injuries, damage, investigations, relationships) persist across room unloads.
- Instant, responsive player controls (move, run, fight, dodge, escape).
- Smooth, steady frame rate on low-end Android devices.
