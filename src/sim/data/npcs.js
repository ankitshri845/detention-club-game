/**
 * Stage 4 Dedicated Character Roster (8 custom 4x2 sprite sheets + 1 un-tinted teacher fallback).
 * Zero color tinting: every student renders from their own dedicated PNG sprite sheet.
 *
 * Player: Jake (player_sheet.png, 1.00x)
 * Students:
 * - Brody   (npc_brody.png)  — Muscular brown-haired jock with wristband (1.06x)
 * - Dylan   (npc_dylan.png)  — Laid-back messy black hair, hands in pockets (1.01x)
 * - Tyler   (npc_tyler.png)  — Varsity jacket, red/white sneakers, cheek bandage (1.05x)
 * - Mason   (npc_mason.png)  — Navy bomber jacket, red sneakers, cheek bandage (0.98x)
 * - Logan   (npc_logan.png)  — Tall muscular dark-haired senior (1.09x)
 * - Kevin   (npc_kevin.png)  — Cheerful curly-haired freshman in yellow vest (0.93x)
 * - Chloe   (npc_chloe.png)  — Social ponytail girl with red bow & teal cardigan (0.96x)
 * - Hannah  (npc_hannah.png) — Petite shy freshman with dark bob, glasses & cream vest (0.90x)
 * Teacher:
 * - Mr. Henderson — Clean un-tinted procedural cartoon fallback until custom PNG is attached (1.08x)
 */
export const NPC_CONFIGS = [
  {
    id: 'npc_brody',
    name: 'Brody',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'corridor_main',
    x: 455,
    y: 120,
    facing: 'right',
    style: 'confident',
    bravery: 0.9,
    snitch: 0.05,
    curiosity: 0.4,
    sociability: 0.75,
    widthScale: 1.06,
    heightScale: 1.06,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'corridor_main', x: 455, y: 80, tag: 'lockers' },
      { roomId: 'cafeteria', x: 660, y: 224, tag: 'lunch_table' },
      { roomId: 'classroom_1a', x: 1025, y: 268, tag: 'back_desk' }
    ],
    schedule: [
      { startMod: 0, endMod: 18, roomId: 'classroom_1a', x: 1025, y: 268, activity: 'hanging_back' },
      { startMod: 18, endMod: 28, roomId: 'corridor_main', x: 455, y: 80, activity: 'locker_hangout' },
      { startMod: 28, endMod: 40, roomId: 'cafeteria', x: 660, y: 224, activity: 'eating_lunch' }
    ],
    chatLines: [
      "Don't sweat detention, Jake. Just act like you own the hall.",
      'Coach wants me at practice, not stuck in 1-A.',
      'Cafeteria pizza is worth sprinting for.'
    ],
    pairLines: [
      'Did you see that play yesterday?',
      'No way, nobody beats our squad.',
      'Keep it cool, Mr. Henderson is patrolling.'
    ]
  },
  {
    id: 'npc_dylan',
    name: 'Dylan',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 755,
    y: 266,
    facing: 'front',
    style: 'lazy',
    bravery: 0.45,
    snitch: 0.15,
    curiosity: 0.35,
    sociability: 0.8,
    widthScale: 1.0,
    heightScale: 1.01,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 755, y: 266, tag: 'desk' },
      { roomId: 'cafeteria', x: 920, y: 112, tag: 'serving_counter' },
      { roomId: 'corridor_main', x: 645, y: 265, tag: 'bench' }
    ],
    schedule: [
      { startMod: 0, endMod: 20, roomId: 'classroom_1a', x: 755, y: 266, activity: 'dozing' },
      { startMod: 20, endMod: 40, roomId: 'cafeteria', x: 920, y: 112, activity: 'grabbing_snacks' }
    ],
    chatLines: [
      'Five more minutes... wait, is it lunch yet?',
      'I’m heading to the cafeteria before the fries run out.',
      'You look way too awake for 8 AM.'
    ],
    pairLines: [
      'Tell me class is almost over...',
      'Haha, classic!',
      'Wait, did the bell ring or am I dreaming?'
    ]
  },
  {
    id: 'npc_tyler',
    name: 'Tyler',
    role: 'student',
    homeRoomId: 'classroom_1b',
    startRoomId: 'corridor_main',
    x: 1320,
    y: 120,
    facing: 'left',
    style: 'confident',
    bravery: 0.82,
    snitch: 0.05,
    curiosity: 0.55,
    sociability: 0.7,
    widthScale: 1.03,
    heightScale: 1.05,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'corridor_main', x: 1320, y: 82, tag: 'east_lockers' },
      { roomId: 'classroom_1b', x: 620, y: 165, tag: 'desk' },
      { roomId: 'cafeteria', x: 1140, y: 224, tag: 'lunch_table' }
    ],
    schedule: [
      { startMod: 0, endMod: 18, roomId: 'classroom_1b', x: 620, y: 165, activity: 'slouching' },
      { startMod: 18, endMod: 30, roomId: 'corridor_main', x: 1320, y: 82, activity: 'hall_hangout' },
      { startMod: 30, endMod: 40, roomId: 'cafeteria', x: 1140, y: 224, activity: 'lunch_crew' }
    ],
    chatLines: [
      'Watch where you swing those elbows, rookie.',
      '1-B is boring anyway. Corridor’s where the action is.',
      'You trying to join our table or what?'
    ],
    pairLines: [
      'You saw nothing near locker #15.',
      'Relax, nobody’s snitching today.',
      'Let’s grab fries before the line gets long.'
    ]
  },
  {
    id: 'npc_mason',
    name: 'Mason',
    role: 'student',
    homeRoomId: 'classroom_1b',
    startRoomId: 'classroom_1b',
    x: 495,
    y: 266,
    facing: 'right',
    style: 'playful',
    bravery: 0.65,
    snitch: 0.1,
    curiosity: 0.8,
    sociability: 0.85,
    widthScale: 0.99,
    heightScale: 0.98,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'classroom_1b', x: 495, y: 266, tag: 'desk' },
      { roomId: 'cafeteria', x: 1640, y: 86, tag: 'vending_machine' },
      { roomId: 'corridor_main', x: 1540, y: 262, tag: 'bench' }
    ],
    schedule: [
      { startMod: 0, endMod: 22, roomId: 'classroom_1b', x: 495, y: 266, activity: 'doodling' },
      { startMod: 22, endMod: 40, roomId: 'cafeteria', x: 1640, y: 86, activity: 'vending_hangout' }
    ],
    chatLines: [
      'Got this bandage from a skate wipeout—totally worth it.',
      'If the vending machine eats my coin, I’m kicking it.',
      'Wanna trade detention stories?'
    ],
    pairLines: [
      'Bet you can’t hit a paper ball into the bin from here!',
      'Haha, watch Mr. Henderson’s face!',
      'Meet you by the vending machine!'
    ]
  },
  {
    id: 'npc_logan',
    name: 'Logan',
    role: 'student',
    homeRoomId: 'classroom_1b',
    startRoomId: 'cafeteria',
    x: 900,
    y: 220,
    facing: 'left',
    style: 'angry',
    bravery: 0.95,
    snitch: 0.02,
    curiosity: 0.3,
    sociability: 0.45,
    widthScale: 1.06,
    heightScale: 1.09,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'cafeteria', x: 900, y: 220, tag: 'lunch_table' },
      { roomId: 'corridor_main', x: 1460, y: 120, tag: 'east_hall' },
      { roomId: 'classroom_1b', x: 890, y: 160, tag: 'back_desk' }
    ],
    schedule: [
      { startMod: 0, endMod: 16, roomId: 'classroom_1b', x: 890, y: 160, activity: 'glaring' },
      { startMod: 16, endMod: 40, roomId: 'cafeteria', x: 900, y: 220, activity: 'guarding_table' }
    ],
    chatLines: [
      'This is my table. Find another seat unless you brought fries.',
      'Try shoving me and see what happens.',
      'Yeah, what do you want?'
    ],
    pairLines: [
      'Nobody touches my tray.',
      'Keep walking, freshman.',
      'Wait till coach hears about that.'
    ]
  },
  {
    id: 'npc_kevin',
    name: 'Kevin',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'cafeteria',
    x: 1120,
    y: 224,
    facing: 'left',
    style: 'playful',
    bravery: 0.35,
    snitch: 0.25,
    curiosity: 0.75,
    sociability: 0.92,
    widthScale: 1.04,
    heightScale: 0.93,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'cafeteria', x: 1120, y: 224, tag: 'lunch_table' },
      { roomId: 'cafeteria', x: 930, y: 112, tag: 'serving_counter' },
      { roomId: 'classroom_1a', x: 490, y: 158, tag: 'front_desk' }
    ],
    schedule: [
      { startMod: 0, endMod: 18, roomId: 'classroom_1a', x: 490, y: 158, activity: 'snacking' },
      { startMod: 18, endMod: 40, roomId: 'cafeteria', x: 1120, y: 224, activity: 'eating_lunch' }
    ],
    chatLines: [
      'Hey Jake! I saved half a pretzel—wanna split it?',
      'Today is Pizza Friday! Best day of the week!',
      'Don’t tell Mr. Henderson I have chips in my desk.'
    ],
    pairLines: [
      'Wait, are those extra cheese fries?!',
      'Haha, save me a seat!',
      'I swear my backpack gets heavier every period.'
    ]
  },
  {
    id: 'npc_chloe',
    name: 'Chloe',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'corridor_main',
    x: 825,
    y: 145,
    facing: 'left',
    style: 'confident',
    bravery: 0.65,
    snitch: 0.25,
    curiosity: 0.85,
    sociability: 0.95,
    widthScale: 0.97,
    heightScale: 0.96,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'corridor_main', x: 825, y: 145, tag: 'gossip_spot' },
      { roomId: 'cafeteria', x: 1340, y: 215, tag: 'lunch_gossip' },
      { roomId: 'classroom_1a', x: 1025, y: 158, tag: 'desk' }
    ],
    schedule: [
      { startMod: 0, endMod: 18, roomId: 'corridor_main', x: 825, y: 145, activity: 'gossiping' },
      { startMod: 18, endMod: 30, roomId: 'classroom_1a', x: 1025, y: 158, activity: 'chatting' },
      { startMod: 30, endMod: 40, roomId: 'cafeteria', x: 1340, y: 215, activity: 'lunch_gossip' }
    ],
    chatLines: [
      'Spill it! Did you hear who got detention yesterday?',
      'Logan is hogging the middle cafeteria table again!',
      'Catch you by the lockers later!'
    ],
    pairLines: [
      'Wait—no way! Tell me everything!',
      'Haha, you’re kidding me!',
      'I heard the same thing this morning!'
    ]
  },
  {
    id: 'npc_hannah',
    name: 'Hannah',
    role: 'student',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 490,
    y: 158,
    facing: 'front',
    style: 'shy',
    bravery: 0.28,
    snitch: 0.45,
    curiosity: 0.65,
    sociability: 0.4,
    widthScale: 0.94,
    heightScale: 0.9,
    hasCustomSheet: true,
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 490, y: 158, tag: 'front_desk' },
      { roomId: 'classroom_1b', x: 755, y: 162, tag: 'quiet_desk' },
      { roomId: 'cafeteria', x: 460, y: 215, tag: 'quiet_table' }
    ],
    schedule: [
      { startMod: 0, endMod: 24, roomId: 'classroom_1a', x: 490, y: 158, activity: 'studying' },
      { startMod: 24, endMod: 40, roomId: 'cafeteria', x: 460, y: 215, activity: 'quiet_lunch' }
    ],
    chatLines: [
      'Oh, hi Jake... I was just double-checking my notes.',
      'Please don’t tell Mr. Henderson I lost my pen.',
      'It’s nice by the window when everyone is quiet.'
    ],
    pairLines: [
      'Did you understand question four?',
      'Mm-hmm, I think so too.',
      'Let’s keep our voices down.'
    ]
  },
  {
    id: 'npc_henderson',
    name: 'Mr. Henderson',
    role: 'teacher',
    homeRoomId: 'classroom_1a',
    startRoomId: 'classroom_1a',
    x: 215,
    y: 120,
    facing: 'right',
    style: 'confident',
    bravery: 0.85,
    snitch: 1.0,
    curiosity: 0.8,
    sociability: 0.55,
    widthScale: 1.04,
    heightScale: 1.08,
    hasCustomSheet: false,
    // Clean un-tinted procedural fallback until teacher PNG is attached
    fallbackAppearance: {
      skinTone: '#e5b893',
      hairStyle: 'parted',
      hairColor: '#4b5563',
      uniformColor: '#3f3d3b',
      shirtColor: '#f8f5eb',
      tieColor: '#8b2635',
      pantsColor: '#292524',
      shoeColor: '#1c1917'
    },
    favoriteSpots: [
      { roomId: 'classroom_1a', x: 215, y: 120, tag: 'podium' },
      { roomId: 'corridor_main', x: 1050, y: 115, tag: 'hall_patrol' },
      { roomId: 'classroom_1b', x: 1220, y: 120, tag: '1b_podium' },
      { roomId: 'cafeteria', x: 520, y: 110, tag: 'lunch_duty' }
    ],
    schedule: [
      { startMod: 0, endMod: 16, roomId: 'classroom_1a', x: 215, y: 120, activity: 'teaching' },
      { startMod: 16, endMod: 28, roomId: 'corridor_main', x: 1050, y: 115, activity: 'hall_patrol' },
      { startMod: 28, endMod: 40, roomId: 'cafeteria', x: 520, y: 110, activity: 'lunch_duty' }
    ],
    chatLines: [
      'Walk, don’t run, Jake. I’m keeping an eye on this wing.',
      'Detention Club is not a social hour.',
      'Keep your tie straight and stay out of trouble.'
    ],
    pairLines: [
      'Settle down and get to your assigned room.',
      'Everything in order here?',
      'Keep moving along, please.'
    ]
  }
];
